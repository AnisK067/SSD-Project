'use strict';
// audit routes. Replace each todo() with the real handler.
const express = require('express');
const { authenticate, requireRole, requireInternalKey } = require('../shared/authMiddleware');
const { AppError } = require('../shared/errors');

const router = express.Router();
const todo = (name) => (req, res, next) =>
  next(new AppError(501, `${name} not implemented yet`, 'NOT_IMPLEMENTED'));

// POST /audit/events [internal] - receive events from other services (internal key)
router.post('/events', requireInternalKey, todo('POST /audit/events'));
// GET /audit/logs [roles:admin] - admin-only audit log viewer
router.get('/logs', authenticate, requireRole('admin'), todo('GET /audit/logs'));

module.exports = router;
