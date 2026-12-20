'use strict';
// Auth routes: register, login, logout, password change, CSRF token.
const crypto = require('crypto');
const express = require('express');
const jwt = require('jsonwebtoken');
const { authenticate } = require('../shared/authMiddleware');
const { csrfProtection, csrfTokenFor } = require('../shared/csrf');
const { AppError, asyncHandler: ah } = require('../shared/errors');
const { logEvent } = require('../shared/auditClient');
const { pool } = require('./db');
const { hashPassword, verifyPassword, verifyDummy } = require('./passwords');
const { registerSchema, loginSchema, changePasswordSchema, validate, assertNotEmailBased } = require('./validators');

const SESSION_MINUTES = Number(process.env.SESSION_MINUTES || 30);
const MAX_ATTEMPTS = Number(process.env.LOGIN_MAX_ATTEMPTS || 5);
const LOCKOUT_MINUTES = Number(process.env.LOCKOUT_MINUTES || 15);

const cookieOptions = {
  httpOnly: true,                                        // JavaScript cannot read it (XSS)
  secure: process.env.COOKIE_SECURE !== 'false',         // HTTPS only
  sameSite: 'strict',                                    // not sent on cross-site requests (CSRF)
  path: '/',
};

const invalid = () => new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
const router = express.Router();

// POST /auth/register
router.post('/register', ah(async (req, res) => {
  const { email, password, role } = validate(registerSchema, req.body);
  assertNotEmailBased(password, email);
  const hash = await hashPassword(password);
  try {
    const { rows } = await pool.query(
      'INSERT INTO auth.credentials (email, password_hash, role) VALUES ($1, $2, $3) RETURNING id, email, role',
      [email, hash, role]);
    logEvent({ eventType: 'USER_REGISTERED', actorId: rows[0].id, ip: req.ip, resource: '/auth/register', outcome: 'success', details: { role } });
    res.status(201).json({ data: rows[0] });
  } catch (e) {
    if (e.code === '23505') throw new AppError(409, 'Unable to register with these details', 'CONFLICT');
    throw e;
  }
}));

// POST /auth/login
router.post('/login', ah(async (req, res) => {
  const { email, password } = validate(loginSchema, req.body);
  const { rows } = await pool.query(
    'SELECT id, email, password_hash, role, locked_until FROM auth.credentials WHERE email = $1', [email]);
  const user = rows[0];

  if (!user) {
    await verifyDummy(password); // same timing as a real check
    logEvent({ eventType: 'LOGIN_FAILED', ip: req.ip, resource: '/auth/login', outcome: 'failure', details: { reason: 'unknown_user', email: email.slice(0, 100) } });
    throw invalid();
  }

  if (user.locked_until && new Date(user.locked_until) > new Date()) {
    logEvent({ eventType: 'ACCOUNT_LOCKED', actorId: user.id, ip: req.ip, resource: '/auth/login', outcome: 'blocked', details: { reason: 'login_while_locked' } });
    throw new AppError(423, 'Account temporarily locked. Try again later.', 'ACCOUNT_LOCKED');
  }

  if (!(await verifyPassword(user.password_hash, password))) {
    // atomic increment (safe against parallel guessing)
    const r = await pool.query(
      'UPDATE auth.credentials SET failed_attempts = failed_attempts + 1 WHERE id = $1 RETURNING failed_attempts', [user.id]);
    logEvent({ eventType: 'LOGIN_FAILED', actorId: user.id, ip: req.ip, resource: '/auth/login', outcome: 'failure', details: { reason: 'bad_password', attempts: r.rows[0].failed_attempts } });
    if (r.rows[0].failed_attempts >= MAX_ATTEMPTS) {
      await pool.query(
        'UPDATE auth.credentials SET failed_attempts = 0, locked_until = now() + make_interval(mins => $2::int) WHERE id = $1',
        [user.id, LOCKOUT_MINUTES]);
      logEvent({ eventType: 'ACCOUNT_LOCKED', actorId: user.id, ip: req.ip, resource: '/auth/login', outcome: 'locked', details: { minutes: LOCKOUT_MINUTES } });
    }
    throw invalid();
  }

  await pool.query('UPDATE auth.credentials SET failed_attempts = 0, locked_until = NULL, last_login_at = now() WHERE id = $1', [user.id]);

  const token = jwt.sign({ role: user.role }, process.env.JWT_SECRET, {
    algorithm: 'HS256', issuer: 'recruit-auth', subject: user.id,
    expiresIn: `${SESSION_MINUTES}m`, jwtid: crypto.randomUUID(),
  });
  res.cookie('access_token', token, { ...cookieOptions, maxAge: SESSION_MINUTES * 60 * 1000 });
  logEvent({ eventType: 'LOGIN_SUCCESS', actorId: user.id, ip: req.ip, resource: '/auth/login', outcome: 'success' });
  res.json({ data: { id: user.id, email: user.email, role: user.role, csrfToken: csrfTokenFor(token) } });
}));

// POST /auth/logout
router.post('/logout', authenticate, csrfProtection, (req, res) => {
  res.clearCookie('access_token', cookieOptions);
  logEvent({ eventType: 'LOGOUT', actorId: req.user.id, ip: req.ip, resource: '/auth/logout', outcome: 'success' });
  res.json({ data: { message: 'Logged out' } });
});

// POST /auth/password
router.post('/password', authenticate, csrfProtection, ah(async (req, res) => {
  const { oldPassword, newPassword } = validate(changePasswordSchema, req.body);
  const { rows } = await pool.query('SELECT id, email, password_hash FROM auth.credentials WHERE id = $1', [req.user.id]);
  const user = rows[0];
  if (!user) throw new AppError(401, 'Invalid or expired session', 'UNAUTHENTICATED');
  if (!(await verifyPassword(user.password_hash, oldPassword))) {
    logEvent({ eventType: 'LOGIN_FAILED', actorId: user.id, ip: req.ip, resource: '/auth/password', outcome: 'failure', details: { reason: 'bad_old_password' } });
    throw invalid();
  }
  if (newPassword === oldPassword) {
    throw new AppError(400, 'Validation failed', 'VALIDATION_ERROR', [{ field: 'newPassword', message: 'New password must be different' }]);
  }
  assertNotEmailBased(newPassword, user.email);
  await pool.query('UPDATE auth.credentials SET password_hash = $1 WHERE id = $2', [await hashPassword(newPassword), user.id]);
  res.clearCookie('access_token', cookieOptions); // force a fresh login
  logEvent({ eventType: 'PASSWORD_CHANGED', actorId: user.id, ip: req.ip, resource: '/auth/password', outcome: 'success' });
  res.json({ data: { message: 'Password changed. Please log in again.' } });
}));

// GET /auth/csrf-token
router.get('/csrf-token', authenticate, (req, res) => {
  res.json({ data: { csrfToken: csrfTokenFor(req.cookies.access_token) } });
});

module.exports = router;
