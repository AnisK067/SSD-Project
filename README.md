# Secure Recruitment & Job Application System
IKB 21503 Secure Software Development (Oct 2026), UniKL MIIT. Group project, Option 6.

## Project description
A microservices web application where employers publish vacancies and applicants apply and upload resumes.
Built with secure coding practices guided by OWASP Top 10:2025 and ASVS 5.0.0.

## Architecture
Browser -> API gateway (TLS, rate limit, headers) -> internal services -> PostgreSQL (one schema per service)

| Service | Port | Purpose |
|---|---|---|
| gateway | 8443 (public) | single entry point, rate limiting, serves frontend |
| auth | 4001 | register, login, logout, password, sessions, CSRF |
| user | 4002 | profiles, roles, account management |
| job | 4003 | vacancies |
| application | 4004 | job applications and status |
| resume | 4005 | secure resume upload and retrieval |
| audit | 4006 | security event logging, admin log viewer |

## Installation and how to run
1. Install Docker and Docker Compose.
2. `cp .env.example .env` and replace every `CHANGE_ME` value (`openssl rand -hex 32` for secrets).
3. `sh tools/gen-cert.sh` to create a local self-signed TLS certificate.
4. `docker compose up --build`
5. Open `https://localhost:8443` (accept the self-signed certificate warning).
6. Health check of a service from inside the network: `docker compose exec gateway wget -qO- http://auth:4001/health`

Testing a service before Auth is finished: `node tools/dev-token.js employer user-1` prints a JWT and a `Cookie:` header for Postman.

## Security features summary
Filled in as controls are implemented: input validation, bcrypt/Argon2 hashing, HttpOnly/Secure/SameSite cookies, CSRF,
RBAC + ownership checks (IDOR), safe error handling, secure file upload, env-based secrets, security headers (helmet),
audit logging, dependency scanning, output encoding.

## Dependencies
Node.js 20, Express 4, helmet, cookie-parser, jsonwebtoken, express-rate-limit, http-proxy-middleware, PostgreSQL 16.
Run `npm audit` and Snyk/OWASP Dependency-Check per service for the SCA report.

## Repository structure
```
gateway/        API gateway
services/       auth, user, job, application, resume, audit
shared/         auth middleware, error handling, audit client (copied into each image)
frontend/       React app (builds to frontend/dist)
db/init.sql     creates one schema per service
docs/           API contract, team tasks, report material
tests/          test cases, Postman collections, scan reports
tools/          gen-cert.sh, dev-token.js
.env.example    required environment variables
```

## Git workflow
- `main` = secure, reviewed code. Work on `feature/<name>` branches and open pull requests.
- For each before/after demo keep a branch `vuln/<name>` (deliberately insecure, for testing only, never merged to main).
  Tag evidence commits, e.g. `before-sqli` and `after-sqli`.
- Commit often with clear messages. Everyone must have commits (the report needs commit history screenshots).

## Screenshots
(Add screenshots of the running system here, and include a screenshot of this README in the report.)
