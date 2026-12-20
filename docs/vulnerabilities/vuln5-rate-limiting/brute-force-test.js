'use strict';
// Brute-force demo for VULN 5. Attempts many wrong passwords against one known account.
// Usage: BASE=https://host.docker.internal:8443 EMAIL=target@example.com node brute-force-test.js [attempts]
const BASE = process.env.BASE || 'https://localhost:8443';
const EMAIL = process.env.EMAIL;
const ATTEMPTS = Number(process.argv[2] || process.env.ATTEMPTS || 30);
const CORRECT_PASSWORD = process.env.CORRECT_PASSWORD || null; // optional: prove the account still works after

if (!EMAIL) { console.error('Set EMAIL to an existing account to attack (e.g. the test user you registered).'); process.exit(1); }

async function login(password) {
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: EMAIL, password }),
  });
  let body = null; try { body = await res.json(); } catch (e) { /* ignore */ }
  return { status: res.status, code: body && body.error && body.error.code };
}

(async () => {
  console.log(`Target: ${EMAIL}`);
  console.log(`Sending ${ATTEMPTS} wrong-password login attempts to ${BASE}/api/auth/login ...\n`);
  const counts = {};
  for (let i = 1; i <= ATTEMPTS; i += 1) {
    const r = await login(`WrongGuess#${i}!Aa`);
    const key = `${r.status} ${r.code || ''}`.trim();
    counts[key] = (counts[key] || 0) + 1;
    process.stdout.write(`${r.status} `);
    if ((i) % 15 === 0) process.stdout.write('\n');
  }
  console.log('\n\nResult summary:');
  for (const [k, v] of Object.entries(counts)) console.log(`  ${v.toString().padStart(3)} x  ${k}`);

  console.log('\nInterpretation:');
  if (counts['423 ACCOUNT_LOCKED'] || counts['429 RATE_LIMITED']) {
    console.log('  SECURE: the attack was stopped (account lockout and/or rate limiting kicked in).');
  } else {
    console.log('  VULNERABLE: every attempt reached the password check with no lockout or rate limit.');
    console.log('  An attacker could keep guessing indefinitely (e.g. with a password list) with no cost.');
  }

  if (CORRECT_PASSWORD) {
    const r = await login(CORRECT_PASSWORD);
    console.log(`\nLogin with the CORRECT password after the attack: HTTP ${r.status}` +
      (r.status === 200 ? ' (account still usable)' : r.status === 423 ? ' (locked out, as expected on the secure version)' : ''));
  }
})();
