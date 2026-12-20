'use strict';
// CSRF protection bound to the session cookie (stateless, no DB needed).
// token = HMAC(JWT_SECRET, "csrf:" + access_token). The frontend gets it from
// POST /api/auth/login or GET /api/auth/csrf-token and sends it as header X-CSRF-Token
// on every POST/PUT/PATCH/DELETE. Use AFTER authenticate().
const crypto = require('crypto');
const { AppError } = require('./errors');

function csrfTokenFor(accessToken) {
  return crypto.createHmac('sha256', process.env.JWT_SECRET)
    .update(`csrf:${accessToken}`).digest('hex');
}

function csrfProtection(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const session = req.cookies && req.cookies.access_token;
  if (!session) return next(new AppError(401, 'Authentication required', 'UNAUTHENTICATED'));
  const given = Buffer.from(String(req.get('x-csrf-token') || ''));
  const expected = Buffer.from(csrfTokenFor(session));
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) {
    return next(new AppError(403, 'Invalid or missing CSRF token', 'CSRF_INVALID'));
  }
  return next();
}

module.exports = { csrfTokenFor, csrfProtection };
