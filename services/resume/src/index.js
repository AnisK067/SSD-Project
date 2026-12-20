'use strict';
// resume service. Owner: Member 3
const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const { notFound, errorHandler } = require('../shared/errors');
const routes = require('./routes');

const PORT = Number(process.env.PORT || 4005);
const app = express();
app.disable('x-powered-by');
app.use(helmet());
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

app.get('/health', (req, res) => res.json({ status: 'ok', service: 'resume' }));
app.use('/resumes', routes);

app.use(notFound);
app.use(errorHandler);

app.listen(PORT, () => console.log(`[resume] listening on :${PORT}`));
