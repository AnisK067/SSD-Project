'use strict';
// Send security events to the Audit service. Secrets are redacted before sending.
const SENSITIVE = /pass(word)?|token|secret|authorization|cookie|api[-_]?key/i;

function redact(value) {
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, SENSITIVE.test(k) ? '[REDACTED]' : redact(v)])
    );
  }
  return value;
}

// eventType examples: LOGIN_FAILED, LOGIN_SUCCESS, ADMIN_ACTION, ACCESS_DENIED, UPLOAD_REJECTED
async function logEvent({ eventType, actorId = null, ip = null, resource = null, outcome = 'unknown', details = {} }) {
  try {
    await fetch(`${process.env.AUDIT_URL || 'http://audit:4006'}/audit/events`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-internal-key': process.env.INTERNAL_API_KEY || '' },
      body: JSON.stringify({ eventType, actorId, ip, resource, outcome, details: redact(details) }),
    });
  } catch (e) {
    console.error('[audit] could not deliver event:', eventType);
  }
}

module.exports = { logEvent, redact };
