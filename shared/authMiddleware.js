'use strict';
// Shared JWT verification + RBAC helpers. Every service re-checks the token
// (defence in depth): do NOT rely on the gateway alone.
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { AppError } = require('./errors');

const SECRET = process.env.JWT_SECRET;
if (!SECRET || SECRET.length < 32) {
  // Fail closed: refuse to start without a strong secret.
  throw new Error('JWT_SECRET must be set and at least 32 characters long');
}
const ROLES = ['applicant', 'employer', 'admin'];

function authenticate(req, res, next) {
  const token = req.cookies && req.cookies.access_token;
  if (!token) return next(new AppError(401, 'Authentication required', 'UNAUTHENTICATED'));
  try {
    const p = jwt.verify(token, SECRET, { algorithms: ['HS256'], issuer: 'recruit-auth' });
    if (!p.sub || !ROLES.includes(p.role)) throw new Error('bad claims');
    req.user = { id: String(p.sub), role: p.role };
    return next();
  } catch (e) {
    return next(new AppError(401, 'Invalid or expired session', 'UNAUTHENTICATED'));
  }
}

function requireRole(...allowed) {
  return (req, res, next) => {
    if (!req.user) return next(new AppError(401, 'Authentication required', 'UNAUTHENTICATED'));
    if (!allowed.includes(req.user.role)) return next(new AppError(403, 'Forbidden', 'FORBIDDEN'));
    return next();
  };
}

// Ownership check (IDOR prevention): call after loading the record.
function assertOwnerOrAdmin(req, ownerId) {
  if (req.user.role === 'admin') return;
  if (String(ownerId) !== req.user.id) throw new AppError(403, 'Forbidden', 'FORBIDDEN');
}

// For service-to-service calls (e.g. posting audit events).
function requireInternalKey(req, res, next) {
  const expected = process.env.INTERNAL_API_KEY || '';
  const given = String(req.get('x-internal-key') || '');
  const a = Buffer.from(given); const b = Buffer.from(expected);
  if (!expected || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return next(new AppError(403, 'Forbidden', 'FORBIDDEN'));
  }
  return next();
}

module.exports = { authenticate, requireRole, assertOwnerOrAdmin, requireInternalKey, ROLES };
