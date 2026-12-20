'use strict';
// PostgreSQL access. ALL queries use parameters ($1, $2...) => no SQL injection.
const { Pool } = require('pg');

function connectionString() {
  const u = new URL(process.env.DATABASE_URL);
  u.searchParams.delete('schema'); // "schema" is not a pg option; we qualify tables with auth.
  return u.toString();
}

const pool = new Pool({ connectionString: connectionString(), max: 10, connectionTimeoutMillis: 5000 });

const DDL = `
CREATE SCHEMA IF NOT EXISTS auth;
CREATE TABLE IF NOT EXISTS auth.credentials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(254) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('applicant','employer','admin')),
  failed_attempts INT NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_login_at TIMESTAMPTZ
);`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function init() {
  for (let i = 0; i < 30; i += 1) {
    try { await pool.query(DDL); return; } catch (e) {
      console.log('[auth] waiting for database...');
      await sleep(2000);
    }
  }
  throw new Error('database not reachable');
}

module.exports = { pool, init };
