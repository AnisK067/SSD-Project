'use strict';
// job routes. Replace each todo() with the real handler.
const express = require('express');
const { authenticate, requireRole, requireInternalKey } = require('../shared/authMiddleware');
const { csrfProtection } = require('../shared/csrf');
const { AppError } = require('../shared/errors');

const router = express.Router();
const todo = (name) => (req, res, next) =>
  next(new AppError(501, `${name} not implemented yet`, 'NOT_IMPLEMENTED'));

// GET /jobs [public] - search/list jobs (use ORM or parameterised queries only)
router.get('/', todo('GET /jobs'));
// GET /jobs/mine [roles:employer] - employer own vacancies
router.get('/mine', authenticate, requireRole('employer'), todo('GET /jobs/mine'));
// GET /jobs/:id [public] - job detail
router.get('/:id', todo('GET /jobs/:id'));
// POST /jobs [roles:employer] - create vacancy; validate + sanitise; set employer_id from token
router.post('/', authenticate, requireRole('employer'), csrfProtection, todo('POST /jobs'));
// PUT /jobs/:id [roles:employer] - update vacancy: ownership check
router.put('/:id', authenticate, requireRole('employer'), csrfProtection, todo('PUT /jobs/:id'));
// DELETE /jobs/:id [roles:employer] - delete vacancy: ownership check (admin may also delete)
router.delete('/:id', authenticate, requireRole('employer'), csrfProtection, todo('DELETE /jobs/:id'));

module.exports = router;
