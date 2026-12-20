'use strict';
// Auth service. Owner: Leader
const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const { notFound, errorHandler } = require('../shared/errors');
const { init } = require('./db');
const routes = require('./routes');

const PORT = Number(process.env.PORT || 4001);
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // one hop: the gateway (sets X-Forwarded-For with the client IP)
app.use(helmet());
app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());

app.get('/health', (req, res) => res.json({ status: 'ok', service: 'auth' }));
app.use('/auth', routes);

app.use(notFound);
app.use(errorHandler);

init()
  .then(() => app.listen(PORT, () => console.log(`[auth] listening on :${PORT}`)))
  .catch((e) => { console.error('[auth] startup failed:', e.message); process.exit(1); });
