'use strict';
// user routes. Replace each todo() with the real handler.
const express = require('express');
const { authenticate, requireRole, requireInternalKey } = require('../shared/authMiddleware');
const { csrfProtection } = require('../shared/csrf');
const { AppError } = require('../shared/errors');

const router = express.Router();
const todo = (name) => (req, res, next) =>
  next(new AppError(501, `${name} not implemented yet`, 'NOT_IMPLEMENTED'));

// GET /users/me [auth] - own profile
router.get('/me', authenticate, todo('GET /users/me'));
// PUT /users/me [auth] - update OWN profile only; validate input
router.put('/me', authenticate, csrfProtection, todo('PUT /users/me'));
// GET /users [roles:admin] - list users
router.get('/', authenticate, requireRole('admin'), todo('GET /users'));
// PATCH /users/:id/role [roles:admin] - change role; write audit event
router.patch('/:id/role', authenticate, requireRole('admin'), csrfProtection, todo('PATCH /users/:id/role'));
// PATCH /users/:id/status [roles:admin] - enable/disable account; write audit event
router.patch('/:id/status', authenticate, requireRole('admin'), csrfProtection, todo('PATCH /users/:id/status'));

module.exports = router;
