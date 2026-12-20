'use strict';
// Consistent, safe error handling for every service (400/401/403/404/500).
class AppError extends Error {
  constructor(status, message, code = 'ERROR') {
    super(message);
    this.status = status;
    this.code = code;
    this.expose = true; // message is safe to show to clients
  }
}

function notFound(req, res, next) {
  next(new AppError(404, 'Resource not found', 'NOT_FOUND'));
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let status = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'Something went wrong';

  if (err instanceof AppError) {
    status = err.status; code = err.code; message = err.message;
  } else if (err && err.type === 'entity.parse.failed') {
    status = 400; code = 'BAD_REQUEST'; message = 'Malformed JSON body';
  } else if (err && err.type === 'entity.too.large') {
    status = 413; code = 'PAYLOAD_TOO_LARGE'; message = 'Request body too large';
  }

  if (status >= 500) {
    // Log server-side only. Never send stack traces or internals to the client.
    console.error(`[error] ${req.method} ${req.path}: ${err && err.message}`);
  }
  if (res.headersSent) return;
  res.status(status).json({ error: { code, message } }); // fail securely: generic body
}

module.exports = { AppError, notFound, errorHandler };
