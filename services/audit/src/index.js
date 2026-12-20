'use strict';
// Audit & monitoring service. Owner: Leader
const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const { notFound, errorHandler } = require('../shared/errors');
const { init } = require('./db');
const routes = require('./routes');

const PORT = Number(process.env.PORT || 4006);
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(helmet());
app.use(express.json({ limit: '20kb' }));
app.use(cookieParser());

app.get('/health', (req, res) => res.json({ status: 'ok', service: 'audit' }));
app.use('/audit', routes);

app.use(notFound);
app.use(errorHandler);

init()
  .then(() => app.listen(PORT, () => console.log(`[audit] listening on :${PORT}`)))
  .catch((e) => { console.error('[audit] startup failed:', e.message); process.exit(1); });
