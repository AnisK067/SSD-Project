'use strict';
// Audit smoke test (run AFTER creating the admin account).
// Needs env: ADMIN_EMAIL, ADMIN_PASSWORD, BASE (default https://localhost:8443)
const BASE = process.env.BASE || 'https://localhost:8443';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL; const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const email = `audit${Date.now()}@example.com`;
const goodPw = 'Str0ng!Passw0rd#1';
const secretGuess = 'SecretGuess!Marker#77';
let pass = 0; let fail = 0;

async function call(method, path, body, cookie) {
  const headers = { 'content-type': 'application/json' };
  if (cookie) headers.cookie = `access_token=${cookie}`;
  const res = await fetch(BASE + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  let json = null; try { json = await res.json(); } catch (e) { /* none */ }
  const sc = (res.headers.getSetCookie ? res.headers.getSetCookie() : []).find((c) => c.startsWith('access_token=')) || '';
  return { status: res.status, json, token: sc.split(';')[0].split('=')[1] || '' };
}
const check = (name, ok, info = '') => { if (ok) { pass += 1; console.log(`PASS  ${name}`); } else { fail += 1; console.log(`FAIL  ${name} ${info}`); } };

(async () => {
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) { console.log('Set ADMIN_EMAIL and ADMIN_PASSWORD'); process.exit(1); }
  console.log(`Testing ${BASE}\n(Tip: run "docker compose restart gateway" first so the login rate limit is fresh)\n`);

  let r = await call('POST', '/api/auth/login', { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
  check('admin login (200)', r.status === 200, `got ${r.status}`);
  const admin = r.token;

  await call('POST', '/api/auth/register', { email, password: goodPw, role: 'applicant' });
  r = await call('POST', '/api/auth/login', { email, password: goodPw });
  const user = r.token;

  r = await call('GET', '/api/audit/logs');
  check('logs without login rejected (401)', r.status === 401, `got ${r.status}`);
  r = await call('GET', '/api/audit/logs', null, user);
  check('logs as normal user rejected (403)', r.status === 403, `got ${r.status}`);
  r = await call('POST', '/api/audit/events', { eventType: 'LOGIN_FAILED' });
  check('event ingest not reachable through the gateway (404)', r.status === 404, `got ${r.status}`);

  for (let i = 0; i < 6; i += 1) await call('POST', '/api/auth/login', { email, password: secretGuess });
  await new Promise((s) => setTimeout(s, 1500));

  r = await call('GET', '/api/audit/logs?eventType=LOGIN_FAILED&limit=50', null, admin);
  check('admin can read failed-login events (200)', r.status === 200 && r.json.data.length >= 5, `got ${r.status}`);
  check('every row is a LOGIN_FAILED event (filter works)', r.json.data.every((e) => e.eventType === 'LOGIN_FAILED'));
  check('the wrong password is NOT stored in the logs', !JSON.stringify(r.json).includes(secretGuess));

  r = await call('GET', '/api/audit/logs?eventType=ACCOUNT_LOCKED', null, admin);
  check('lockout event recorded', r.status === 200 && r.json.data.length >= 1, `got ${r.status}`);

  r = await call('GET', '/api/audit/logs?eventType=SUSPICIOUS_ACTIVITY', null, admin);
  check('repeated failures flagged as SUSPICIOUS_ACTIVITY', r.status === 200 && r.json.data.length >= 1, `got ${r.status}`);

  r = await call('GET', '/api/audit/logs?eventType=NOT_A_TYPE', null, admin);
  check('invalid filter rejected (400)', r.status === 400, `got ${r.status}`);
  r = await call('GET', "/api/audit/logs?ip=1'%20OR%20'1'='1", null, admin);
  check('SQL injection attempt in filter returns no data (parameterised)', r.status === 200 && r.json.data.length === 0, `got ${r.status}`);

  r = await call('GET', '/api/audit/logs?eventType=AUDIT_LOG_VIEWED', null, admin);
  check('admin viewing the logs is itself audited', r.status === 200 && r.json.data.length >= 1, `got ${r.status}`);

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('Test error:', e.message); process.exit(1); });
