'use strict';
// Auth smoke test. Runs against the gateway. Needs Node 18+ (global fetch).
// Windows + Docker:  see README step "Run the auth tests".
const BASE = process.env.BASE || 'https://localhost:8443';
const email = `tester${Date.now()}@example.com`;
const goodPw = 'Str0ng!Passw0rd#1';
const newPw = 'An0ther!Str0ngOne#2';
let pass = 0; let fail = 0; let skipped = 0;

async function call(method, path, body, cookie, extra = {}) {
  const headers = { 'content-type': 'application/json', ...extra };
  if (cookie) headers.cookie = `access_token=${cookie}`;
  const res = await fetch(BASE + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  let json = null; try { json = await res.json(); } catch (e) { /* no body */ }
  const setCookie = (res.headers.getSetCookie ? res.headers.getSetCookie() : []).find((c) => c.startsWith('access_token=')) || '';
  const token = setCookie.split(';')[0].split('=')[1] || '';
  return { status: res.status, json, setCookie, token };
}
function check(name, cond, info = '') {
  if (cond) { pass += 1; console.log(`PASS  ${name}`); } else { fail += 1; console.log(`FAIL  ${name} ${info}`); }
}

(async () => {
  console.log(`Testing ${BASE} with ${email}\n`);
  let r = await call('POST', '/api/auth/register', { email, password: 'weak', role: 'applicant' });
  check('weak password rejected (400)', r.status === 400, `got ${r.status}`);
  r = await call('POST', '/api/auth/register', { email, password: goodPw, role: 'admin' });
  check('role=admin at registration rejected (400)', r.status === 400, `got ${r.status}`);
  r = await call('POST', '/api/auth/register', { email, password: goodPw, role: 'applicant' });
  check('valid registration (201)', r.status === 201, `got ${r.status}`);
  check('response never contains password hash', !JSON.stringify(r.json).includes('hash'));
  r = await call('POST', '/api/auth/register', { email, password: goodPw, role: 'applicant' });
  check('duplicate email rejected (409)', r.status === 409, `got ${r.status}`);

  r = await call('POST', '/api/auth/login', { email, password: 'Wrong!Passw0rd#9' });
  const wrongMsg = r.json && r.json.error && r.json.error.message;
  check('wrong password -> 401', r.status === 401, `got ${r.status}`);
  r = await call('POST', '/api/auth/login', { email: 'nobody@example.com', password: 'Wrong!Passw0rd#9' });
  check('unknown user -> same 401 and message', r.status === 401 && r.json.error.message === wrongMsg, `got ${r.status}`);

  r = await call('POST', '/api/auth/login', { email, password: goodPw });
  check('login success (200)', r.status === 200, `got ${r.status}`);
  const cookie = r.token; const csrf = r.json && r.json.data && r.json.data.csrfToken;
  console.log(`      Set-Cookie: ${r.setCookie.replace(cookie, '<token>')}`);
  check('cookie HttpOnly', /httponly/i.test(r.setCookie));
  check('cookie Secure', /secure/i.test(r.setCookie));
  check('cookie SameSite=Strict', /samesite=strict/i.test(r.setCookie));
  check('cookie has expiry (Max-Age/Expires)', /max-age|expires/i.test(r.setCookie));

  r = await call('GET', '/api/auth/csrf-token', null, cookie);
  check('csrf-token with session (200)', r.status === 200, `got ${r.status}`);
  r = await call('GET', '/api/auth/csrf-token', null, cookie + 'x');
  check('tampered cookie rejected (401)', r.status === 401, `got ${r.status}`);
  r = await call('POST', '/api/auth/password', { oldPassword: goodPw, newPassword: newPw }, cookie);
  check('password change WITHOUT CSRF token blocked (403)', r.status === 403, `got ${r.status}`);
  r = await call('POST', '/api/auth/password', { oldPassword: 'Wrong!Passw0rd#9', newPassword: newPw }, cookie, { 'x-csrf-token': csrf });
  check('password change with wrong old password (401)', r.status === 401, `got ${r.status}`);
  r = await call('POST', '/api/auth/password', { oldPassword: goodPw, newPassword: newPw }, cookie, { 'x-csrf-token': csrf });
  check('password change with CSRF token (200)', r.status === 200, `got ${r.status}`);

  r = await call('POST', '/api/auth/login', { email, password: newPw });
  check('login with new password (200)', r.status === 200, `got ${r.status}`);
  const c2 = r.token; const csrf2 = r.json.data.csrfToken;
  r = await call('POST', '/api/auth/logout', null, c2, { 'x-csrf-token': csrf2 });
  check('logout (200) clears cookie', r.status === 200 && /expires=|max-age=0/i.test(r.setCookie), `got ${r.status}`);

  let locked = false; let limited = false;
  for (let i = 0; i < 5; i += 1) {
    r = await call('POST', '/api/auth/login', { email, password: 'Wrong!Passw0rd#9' });
    if (r.status === 429) limited = true;
  }
  r = await call('POST', '/api/auth/login', { email, password: newPw });
  if (r.status === 429) limited = true;
  locked = r.status === 423;
  if (limited) { skipped += 1; console.log('SKIP  lockout test: gateway rate limit (10 logins/15 min) hit first. Run: docker compose restart gateway'); }
  else check('account locked after 5 failures, even with correct password (423)', locked, `got ${r.status}`);

  console.log(`\n${pass} passed, ${fail} failed, ${skipped} skipped`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('Test error:', e.message); process.exit(1); });
