'use strict';
// Argon2id password hashing (OWASP minimum: 19 MiB memory, 2 iterations, 1 thread).
const argon2 = require('argon2');

const OPTIONS = { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 };

const hashPassword = (plain) => argon2.hash(plain, OPTIONS);

async function verifyPassword(hash, plain) {
  try { return await argon2.verify(hash, plain); } catch (e) { return false; }
}

// Used when the email does not exist, so response time does not reveal valid accounts.
let dummyHash;
async function verifyDummy(plain) {
  if (!dummyHash) dummyHash = await argon2.hash('dummy-password-for-timing', OPTIONS);
  await verifyPassword(dummyHash, plain);
}

module.exports = { hashPassword, verifyPassword, verifyDummy };
