# API Contract (agree on this BEFORE coding; changes need the whole team)

All requests go through the gateway: `https://localhost:8443/api/...`
The gateway strips `/api`, so `POST /api/auth/login` reaches the auth service as `POST /auth/login`.

## Conventions
- JSON only. Success: `{ "data": ... }`. Error: `{ "error": { "code": "...", "message": "..." } }`.
- Error codes: 400 `BAD_REQUEST`/`VALIDATION_ERROR`, 401 `UNAUTHENTICATED`, 403 `FORBIDDEN`,
  404 `NOT_FOUND`, 413 `PAYLOAD_TOO_LARGE`, 429 `RATE_LIMITED`, 500 `INTERNAL_ERROR`. Never return stack traces.
- Auth: JWT (HS256, issuer `recruit-auth`) in HttpOnly cookie `access_token`.
  Claims: `sub` (user id), `role` (`applicant` | `employer` | `admin`), `iat`, `exp`.
- State-changing requests (POST/PUT/PATCH/DELETE) will require header `X-CSRF-Token` (from `GET /api/auth/csrf-token`).
- Never trust `userId`/`employerId`/`applicantId` from the body: take it from the token (`req.user.id`).
- Service-to-service calls send `X-Internal-Key` (env `INTERNAL_API_KEY`).

## Endpoints
Guard: public = no login, auth = any logged-in user, role = that role only. "Owner" = must own the record (or be admin).

| Service (owner) | Method + path | Guard | Notes |
|---|---|---|---|
| Auth (Leader) | POST /api/auth/register | public | email, password, role (`applicant`/`employer` only) |
| | POST /api/auth/login | public | sets cookie; lockout after repeated failures |
| | POST /api/auth/logout | auth | |
| | POST /api/auth/password | auth | oldPassword, newPassword |
| | GET /api/auth/csrf-token | auth | |
| User (M2) | GET /api/users/me | auth | |
| | PUT /api/users/me | auth | own profile only |
| | GET /api/users | admin | |
| | PATCH /api/users/:id/role | admin | audited |
| | PATCH /api/users/:id/status | admin | audited |
| Job (M2) | GET /api/jobs?q= | public | search |
| | GET /api/jobs/mine | employer | |
| | GET /api/jobs/:id | public | |
| | POST /api/jobs | employer | title, description, location |
| | PUT /api/jobs/:id | employer + owner | |
| | DELETE /api/jobs/:id | employer + owner / admin | |
| Application (M3) | POST /api/applications | applicant | jobId, resumeId, coverNote |
| | GET /api/applications/mine | applicant | |
| | GET /api/applications/job/:jobId | employer + owns job | |
| | GET /api/applications/:id | applicant owner / job's employer / admin | IDOR target |
| | PATCH /api/applications/:id/status | employer + owns job | `submitted`,`reviewing`,`shortlisted`,`rejected`,`hired` |
| Resume (M3) | POST /api/resumes | applicant | multipart `file`; PDF/DOCX, max 2 MB |
| | GET /api/resumes/:id | owner / employer with application / admin | IDOR target |
| | DELETE /api/resumes/:id | applicant + owner | |
| Audit (Leader) | POST /audit/events | internal key only | not routed publicly in practice |
| | GET /api/audit/logs | admin | |

## Audit event types
`LOGIN_SUCCESS`, `LOGIN_FAILED`, `ACCOUNT_LOCKED`, `LOGOUT`, `ACCESS_DENIED`, `ADMIN_ACTION`,
`UPLOAD_REJECTED`, `RATE_LIMITED`, `SUSPICIOUS_ACTIVITY`. Never put passwords/tokens in `details`.

## Database (one schema per service; connection via `DATABASE_URL?schema=...`)
| Schema | Table | Columns |
|---|---|---|
| auth | credentials | id, email (unique), password_hash, role, failed_attempts, locked_until, created_at |
| users | profiles | user_id, full_name, phone, skills, company_name, status |
| jobs | jobs | id, employer_id, title, description, location, status, created_at |
| applications | applications | id, job_id, applicant_id, resume_id, status, cover_note, created_at |
| resumes | resumes | id (UUID), owner_id, original_name, mime_type, size_bytes, stored_path, created_at |
| audit | audit_logs | id, event_type, actor_id, ip, resource, outcome, details (JSON), created_at |
