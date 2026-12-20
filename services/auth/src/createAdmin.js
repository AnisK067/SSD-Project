'use strict';
// Create the first admin account (admins cannot self-register).
// Run: docker compose exec -e ADMIN_EMAIL=admin@example.com -e ADMIN_PASSWORD='Str0ng!Passw0rd#' auth node src/createAdmin.js
const { pool, init } = require('./db');
const { hashPassword } = require('./passwords');
const { z } = require('zod');

(async () => {
  const email = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = String(process.env.ADMIN_PASSWORD || '');
  if (!z.string().email().safeParse(email).success || password.length < 12) {
    console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD (min 12 chars).'); process.exit(1);
  }
  await init();
  const r = await pool.query(
    "INSERT INTO auth.credentials (email, password_hash, role) VALUES ($1, $2, 'admin') ON CONFLICT (email) DO NOTHING RETURNING id",
    [email, await hashPassword(password)]);
  console.log(r.rowCount ? `Admin created: ${email}` : 'An account with that email already exists.');
  await pool.end();
})().catch((e) => { console.error(e.message); process.exit(1); });
