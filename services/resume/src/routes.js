'use strict';
// resume routes. Replace each todo() with the real handler.
const express = require('express');
const { authenticate, requireRole, requireInternalKey } = require('../shared/authMiddleware');
const { csrfProtection } = require('../shared/csrf');
const { AppError } = require('../shared/errors');

const router = express.Router();
const todo = (name) => (req, res, next) =>
  next(new AppError(501, `${name} not implemented yet`, 'NOT_IMPLEMENTED'));

// POST /resumes [roles:applicant] - upload: ext+MIME+size checks, UUID name, store outside web root
router.post('/', authenticate, requireRole('applicant'), csrfProtection, todo('POST /resumes'));
// GET /resumes/:id [auth] - owner, employer with an application using it, or admin ONLY (IDOR)
router.get('/:id', authenticate, todo('GET /resumes/:id'));
// DELETE /resumes/:id [roles:applicant] - delete own resume
router.delete('/:id', authenticate, requireRole('applicant'), csrfProtection, todo('DELETE /resumes/:id'));

module.exports = router;
