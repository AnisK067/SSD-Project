'use strict';
// application routes. Replace each todo() with the real handler.
const express = require('express');
const { authenticate, requireRole, requireInternalKey } = require('../shared/authMiddleware');
const { csrfProtection } = require('../shared/csrf');
const { AppError } = require('../shared/errors');

const router = express.Router();
const todo = (name) => (req, res, next) =>
  next(new AppError(501, `${name} not implemented yet`, 'NOT_IMPLEMENTED'));

// POST /applications [roles:applicant] - apply (body: jobId, resumeId, coverNote); applicant_id from token
router.post('/', authenticate, requireRole('applicant'), csrfProtection, todo('POST /applications'));
// GET /applications/mine [roles:applicant] - own applications
router.get('/mine', authenticate, requireRole('applicant'), todo('GET /applications/mine'));
// GET /applications/job/:jobId [roles:employer] - applications for a job the employer owns
router.get('/job/:jobId', authenticate, requireRole('employer'), todo('GET /applications/job/:jobId'));
// GET /applications/:id [auth] - applicant owner, employer of the job, or admin ONLY (IDOR)
router.get('/:id', authenticate, todo('GET /applications/:id'));
// PATCH /applications/:id/status [roles:employer] - change status; employer must own the job
router.patch('/:id/status', authenticate, requireRole('employer'), csrfProtection, todo('PATCH /applications/:id/status'));

module.exports = router;
