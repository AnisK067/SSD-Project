# Team task sheets
Names: Leader = ______  Member 2 = ______  Member 3 = ______  Member 4 = ______
Everyone: work on your own branch, commit regularly, write the report sections for your own area, and be ready to explain your code.

## Leader: platform, Auth, Audit
Build: gateway (done in skeleton, extend), Auth service, Audit service, Docker/README/GitHub, real DB tables (Prisma).
Security: bcrypt/Argon2, strong password policy, JWT in HttpOnly+Secure+SameSite cookie, session expiry, CSRF token,
lockout, rate limiting, HTTPS, env secrets, security headers, audit logging (no secrets in logs), admin-only log API.
Tests: brute force/rate limiting (VULN 5 before/after), auth bypass, session/cookie review, CSRF, SAST (Semgrep/SonarQube),
configuration review. Report: 3.2, 3.7, 3.8, merge final report.

## Member 2: User and Job services
Build: profile endpoints, admin user management, job CRUD + search.
Security: server-side validation (whitelist/regex/length), Prisma or parameterised queries only, output encoding/sanitising
of job text, RBAC on endpoints. Tests: SQL injection on job search (VULN 1), stored XSS in job description (VULN 2), RBAC bypass.
Report: 3.1, 3.3 (RBAC part), 3.9.

## Member 3: Application and Resume services
Build: apply flow, status changes, resume upload/download.
Security: ownership checks (IDOR), file extension + MIME + magic-byte + 2 MB limit, UUID rename, storage outside web root,
authorised download only, safe errors. Tests: IDOR on applications and resumes (VULN 3), malicious/oversized file upload (VULN 4),
error handling (no stack traces). Report: 3.3 (IDOR part), 3.4, 3.6.

## Member 4: Frontend, SCA, ZAP, docs
Build: React UI (login/register, job list, apply, upload, employer dashboard, admin audit view), Postman collection, slides.
Security: client-side validation, no dangerouslySetInnerHTML, CSRF header on requests, friendly error pages.
Tests: SCA (Snyk/Dependency-Check + npm audit, before/after update), OWASP ZAP scan, manual code review checklist (10 items),
header review. Report: 4.1, 4.2, 4.4, presentation slides.

## Required minimums (from the brief)
5 passive activities, 10 active tests, 5 vulnerabilities before/after, severity classification, retesting evidence.
Screenshots and scan results must be real. Do not fabricate.
