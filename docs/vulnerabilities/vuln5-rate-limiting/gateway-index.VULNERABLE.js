'use strict';
// API gateway: the only public entry point. Owner: Leader.
const fs = require('fs');
const path = require('path');
const https = require('https');
const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { createProxyMiddleware } = require('http-proxy-middleware');

const PORT = Number(process.env.PORT || 8443);
const app = express();
app.disable('x-powered-by');
app.use(helmet());

const tooMany = { error: { code: 'RATE_LIMITED', message: 'Too many requests, try again later' } };
const limiter = (limit) => rateLimit({
  windowMs: 15 * 60 * 1000, limit, standardHeaders: true, legacyHeaders: false, message: tooMany,
});
app.use('/api', limiter(300));                      // general API limit
// VULNERABLE (for demo only): no per-route limiter on /api/auth/login.
// An attacker can send unlimited login attempts through the gateway.
// app.use('/api/auth/login', limiter(10));
// app.use('/api/auth/register', limiter(20));

// Internal-only endpoint: services call it directly on the Docker network, never via the gateway
app.use('/api/audit/events', (req, res) => res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Resource not found' } }));

const targets = {
  auth: process.env.AUTH_URL || 'http://auth:4001',
  users: process.env.USER_URL || 'http://user:4002',
  jobs: process.env.JOB_URL || 'http://job:4003',
  applications: process.env.APPLICATION_URL || 'http://application:4004',
  resumes: process.env.RESUME_URL || 'http://resume:4005',
  audit: process.env.AUDIT_URL || 'http://audit:4006',
};

for (const [name, target] of Object.entries(targets)) {
  app.use(createProxyMiddleware({
    target,
    pathFilter: `/api/${name}`,
    xfwd: true,                       // pass client IP (X-Forwarded-For) for audit logs
    pathRewrite: { '^/api': '' },     // /api/auth/login -> /auth/login
    on: {
      error: (err, req, res) => {
        console.error(`[gateway] upstream error for ${name}: ${err.code || err.message}`);
        if (res && !res.headersSent && res.writeHead) {
          res.writeHead(502, { 'content-type': 'application/json' });
          res.end(JSON.stringify({ error: { code: 'BAD_GATEWAY', message: 'Service unavailable' } }));
        }
      },
    },
  }));
}

app.use('/api', (req, res) => res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Resource not found' } }));

// Serve the built React app (mounted at /app/public) if present
const publicDir = path.join(__dirname, '..', 'public');
if (fs.existsSync(path.join(publicDir, 'index.html'))) {
  app.use(express.static(publicDir));
  app.get(/^(?!\/api).*/, (req, res) => res.sendFile(path.join(publicDir, 'index.html')));
}

// Last-resort handler: never leak internals
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error('[gateway] error:', err.message);
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' } });
});

const keyPath = process.env.TLS_KEY_PATH;
const certPath = process.env.TLS_CERT_PATH;
if (keyPath && certPath && fs.existsSync(keyPath) && fs.existsSync(certPath)) {
  https.createServer({ key: fs.readFileSync(keyPath), cert: fs.readFileSync(certPath) }, app)
    .listen(PORT, () => console.log(`[gateway] HTTPS on :${PORT}`));
} else if (process.env.NODE_ENV === 'production') {
  console.error('[gateway] TLS certificate missing in production. Refusing to start.');
  process.exit(1);
} else {
  app.listen(PORT, () => console.warn(`[gateway] WARNING: plain HTTP on :${PORT} (run tools/gen-cert.sh for HTTPS)`));
}
