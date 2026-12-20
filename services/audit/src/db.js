'use strict';
// PostgreSQL access (parameterised queries only).
const { Pool } = require('pg');

function connectionString() {
  const u = new URL(process.env.DATABASE_URL);
  u.searchParams.delete('schema');
  return u.toString();
}
const pool = new Pool({ connectionString: connectionString(), max: 10, connectionTimeoutMillis: 5000 });

// The table is append-only: a trigger blocks UPDATE and DELETE, so log entries cannot be
// edited or erased through the application (audit log integrity).
const DDL = `
CREATE SCHEMA IF NOT EXISTS audit;
CREATE TABLE IF NOT EXISTS audit.audit_logs (
  id BIGSERIAL PRIMARY KEY,
  event_type VARCHAR(40) NOT NULL,
  actor_id VARCHAR(64),
  ip VARCHAR(64),
  resource VARCHAR(200),
  outcome VARCHAR(30) NOT NULL DEFAULT 'unknown',
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit.audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_ip_type ON audit.audit_logs (ip, event_type, created_at);
CREATE OR REPLACE FUNCTION audit.prevent_change() RETURNS trigger AS $$
BEGIN RAISE EXCEPTION 'audit_logs is append-only'; END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS audit_logs_immutable ON audit.audit_logs;
CREATE TRIGGER audit_logs_immutable BEFORE UPDATE OR DELETE ON audit.audit_logs
  FOR EACH ROW EXECUTE FUNCTION audit.prevent_change();`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function init() {
  for (let i = 0; i < 30; i += 1) {
    try { await pool.query(DDL); return; } catch (e) {
      console.log('[audit] waiting for database...');
      await sleep(2000);
    }
  }
  throw new Error('database not reachable');
}
module.exports = { pool, init };
