'use strict';
// auth routes. Replace each todo() with the real handler.
const express = require('express');
const { authenticate, requireRole, requireInternalKey } = require('../shared/authMiddleware');
const { AppError } = require('../shared/errors');

const router = express.Router();
const todo = (name) => (req, res, next) =>
  next(new AppError(501, `${name} not implemented yet`, 'NOT_IMPLEMENTED'));

// POST /auth/register [public] - create account; strong password policy; bcrypt/argon2 hash
router.post('/register', todo('POST /auth/register'));
// POST /auth/login [public] - verify credentials; lockout; set HttpOnly+Secure+SameSite cookie; log failures
router.post('/login', todo('POST /auth/login'));
// POST /auth/logout [auth] - clear cookie / invalidate session
router.post('/logout', authenticate, todo('POST /auth/logout'));
// POST /auth/password [auth] - change password (verify old password first)
router.post('/password', authenticate, todo('POST /auth/password'));
// GET /auth/csrf-token [auth] - issue CSRF token for state-changing requests
router.get('/csrf-token', authenticate, todo('GET /auth/csrf-token'));

module.exports = router;
