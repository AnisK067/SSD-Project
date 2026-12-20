#!/usr/bin/env node
'use strict';
// Mint a test JWT so you can call your service before the Auth service is finished.
// Usage: node tools/dev-token.js <applicant|employer|admin> <userId>
// Reads JWT_SECRET from the environment or from ./.env
const crypto = require('crypto');
const fs = require('fs');

let secret = process.env.JWT_SECRET;
if (!secret && fs.existsSync('.env')) {
  const m = fs.readFileSync('.env', 'utf8').match(/^JWT_SECRET=(.+)$/m);
  if (m) secret = m[1].trim();
}
if (!secret) { console.error('JWT_SECRET not found (set it in .env)'); process.exit(1); }

const role = process.argv[2] || 'applicant';
const sub = process.argv[3] || 'test-user-1';
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const now = Math.floor(Date.now() / 1000);
const head = b64({ alg: 'HS256', typ: 'JWT' });
const body = b64({ sub, role, iss: 'recruit-auth', iat: now, exp: now + 3600 });
const sig = crypto.createHmac('sha256', secret).update(`${head}.${body}`).digest('base64url');
const token = `${head}.${body}.${sig}`;
console.log(token);
console.log(`\nPostman/curl header:\nCookie: access_token=${token}`);
