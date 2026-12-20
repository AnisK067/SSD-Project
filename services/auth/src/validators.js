'use strict';
// Server-side input validation (whitelist approach) using zod.
const { z } = require('zod');
const { AppError } = require('../shared/errors');

const COMMON = new Set(['password123!', 'password1234', 'qwerty123456', 'welcome12345',
  'admin1234567', 'letmein12345', 'iloveyou1234', 'p@ssw0rd1234', 'password@123']);

const email = z.string({ required_error: 'Email is required' }).trim().toLowerCase()
  .max(254, 'Email too long').email('Invalid email format');

const newPassword = z.string({ required_error: 'Password is required' })
  .min(12, 'Password must be at least 12 characters')
  .max(128, 'Password must be at most 128 characters')
  .regex(/[a-z]/, 'Password needs a lowercase letter')
  .regex(/[A-Z]/, 'Password needs an uppercase letter')
  .regex(/[0-9]/, 'Password needs a digit')
  .regex(/[^A-Za-z0-9]/, 'Password needs a special character')
  .refine((p) => !COMMON.has(p.toLowerCase()), 'Password is too common');

// .strict() rejects unknown fields (blocks mass assignment such as {"role":"admin"} abuse)
const registerSchema = z.object({
  email, password: newPassword, role: z.enum(['applicant', 'employer']),
}).strict();

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1).max(254),
  password: z.string().min(1).max(128),
}).strict();

const changePasswordSchema = z.object({
  oldPassword: z.string().min(1).max(128),
  newPassword,
}).strict();

function validate(schema, data) {
  const r = schema.safeParse(data);
  if (!r.success) {
    const details = r.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
    throw new AppError(400, 'Validation failed', 'VALIDATION_ERROR', details);
  }
  return r.data;
}

// Password must not contain the part of the email before the @
function assertNotEmailBased(password, emailAddr) {
  const local = emailAddr.split('@')[0];
  if (local.length >= 4 && password.toLowerCase().includes(local)) {
    throw new AppError(400, 'Validation failed', 'VALIDATION_ERROR',
      [{ field: 'password', message: 'Password must not contain your email name' }]);
  }
}

module.exports = { registerSchema, loginSchema, changePasswordSchema, validate, assertNotEmailBased };
