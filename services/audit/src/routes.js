'use strict';
// Audit routes: receive events (internal only) and an admin-only log viewer.
const express = require('express');
const { z } = require('zod');
const { authenticate, requireRole, requireInternalKey } = require('../shared/authMiddleware');
const { AppError, asyncHandler: ah } = require('../shared/errors');
const { redact } = require('../shared/auditClient');
const { pool } = require('./db');

const EVENT_TYPES = ['LOGIN_SUCCESS', 'LOGIN_FAILED', 'ACCOUNT_LOCKED', 'LOGOUT', 'ACCESS_DENIED',
  'ADMIN_ACTION', 'UPLOAD_REJECTED', 'RATE_LIMITED', 'SUSPICIOUS_ACTIVITY', 'USER_REGISTERED',
  'PASSWORD_CHANGED', 'AUDIT_LOG_VIEWED'];

const WINDOW_MIN = Number(process.env.SUSPICIOUS_WINDOW_MINUTES || 10);
const THRESHOLD = Number(process.env.SUSPICIOUS_THRESHOLD || 5);
const WATCHED = ['LOGIN_FAILED', 'ACCESS_DENIED', 'UPLOAD_REJECTED'];

// Remove control characters (log injection / log forging) and cap length.
const clean = (v, max) => (v == null ? null : String(v).replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, max));

const eventSchema = z.object({
  eventType: z.enum(EVENT_TYPES),
  actorId: z.string().max(64).nullable().optional(),
  ip: z.string().max(64).nullable().optional(),
  resource: z.string().max(200).nullable().optional(),
  outcome: z.string().max(30).optional(),
  details: z.record(z.any()).optional(),
}).strict();

const querySchema = z.object({
  eventType: z.enum(EVENT_TYPES).optional(),
  actorId: z.string().max(64).optional(),
  ip: z.string().max(64).optional(),
  outcome: z.string().max(30).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  offset: z.coerce.number().int().min(0).max(100000).default(0),
}).strict();

function parse(schema, data) {
  const r = schema.safeParse(data);
  if (!r.success) {
    throw new AppError(400, 'Validation failed', 'VALIDATION_ERROR',
      r.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })));
  }
  return r.data;
}

async function record(e) {
  let details = redact(e.details || {});          // never store passwords, tokens, cookies, keys
  if (JSON.stringify(details).length > 2000) details = { truncated: true };
  await pool.query(
    `INSERT INTO audit.audit_logs (event_type, actor_id, ip, resource, outcome, details)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [e.eventType, clean(e.actorId, 64), clean(e.ip, 64), clean(e.resource, 200), clean(e.outcome || 'unknown', 30), JSON.stringify(details)]);
}

// Flag an IP that causes many failures of the same kind in a short time.
async function checkSuspicious(e) {
  if (!e.ip || !WATCHED.includes(e.eventType)) return;
  const ip = clean(e.ip, 64);
  const { rows } = await pool.query(
    `SELECT count(*)::int AS n FROM audit.audit_logs
     WHERE ip = $1 AND event_type = $2 AND created_at > now() - make_interval(mins => $3::int)`,
    [ip, e.eventType, WINDOW_MIN]);
  if (rows[0].n < THRESHOLD) return;
  const seen = await pool.query(
    `SELECT 1 FROM audit.audit_logs
     WHERE ip = $1 AND event_type = 'SUSPICIOUS_ACTIVITY' AND details->>'trigger' = $2
       AND created_at > now() - make_interval(mins => $3::int) LIMIT 1`,
    [ip, e.eventType, WINDOW_MIN]);
  if (seen.rowCount) return;
  await record({ eventType: 'SUSPICIOUS_ACTIVITY', ip, resource: e.resource, outcome: 'flagged',
    details: { trigger: e.eventType, count: rows[0].n, windowMinutes: WINDOW_MIN } });
}

const router = express.Router();

// POST /audit/events (internal key only)
router.post('/events', requireInternalKey, ah(async (req, res) => {
  const e = parse(eventSchema, req.body);
  await record(e);
  await checkSuspicious(e);
  res.status(201).json({ data: { stored: true } });
}));

// GET /audit/logs (admin only)
router.get('/logs', authenticate, requireRole('admin'), ah(async (req, res) => {
  const q = parse(querySchema, req.query);
  const where = []; const params = [];
  const add = (sql, v) => { params.push(v); where.push(sql.replace('?', `$${params.length}`)); };
  if (q.eventType) add('event_type = ?', q.eventType);
  if (q.actorId) add('actor_id = ?', q.actorId);
  if (q.ip) add('ip = ?', q.ip);
  if (q.outcome) add('outcome = ?', q.outcome);
  if (q.from) add('created_at >= ?', q.from);
  if (q.to) add('created_at <= ?', q.to);
  params.push(q.limit, q.offset);
  const { rows } = await pool.query(
    `SELECT id, event_type AS "eventType", actor_id AS "actorId", ip, resource, outcome, details, created_at AS "createdAt"
     FROM audit.audit_logs ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
     ORDER BY created_at DESC, id DESC LIMIT $${params.length - 1} OFFSET $${params.length}`, params);
  await record({ eventType: 'AUDIT_LOG_VIEWED', actorId: req.user.id, ip: req.ip, resource: '/audit/logs', outcome: 'success',
    details: { filters: Object.keys(req.query) } });
  res.json({ data: rows, paging: { limit: q.limit, offset: q.offset, returned: rows.length } });
}));

module.exports = router;
