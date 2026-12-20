# VULN 5 — Brute force / missing rate limiting on login

## What this demonstrates
Without (a) the gateway's per-route login rate limit and (b) the Auth service's
account lockout, `/api/auth/login` accepts unlimited password guesses with no
penalty. An attacker with a list of common passwords (or a leaked list of emails)
could eventually guess a weak password with no detection and no slowdown.

- Threat category: Spoofing (STRIDE) / Elevation of Privilege if a guess succeeds.
- OWASP Top 10:2025: A07 Authentication Failures.
- Vulnerable endpoint: `POST /api/auth/login`.

## Files here
- `gateway-index.VULNERABLE.js` / `gateway-index.SECURE.js` — gateway, with/without the login+register rate limiters.
- `auth-routes.VULNERABLE.js` / `auth-routes.SECURE.js` — Auth service, with/without the lockout check.
- `brute-force-test.js` — sends N wrong-password login attempts and reports what happened.
- `swap.ps1` — PowerShell helper that swaps the vulnerable/secure files in and rebuilds the two containers.

## How to run the demo (PowerShell, from the `secure-recruit` project root)

### 1. Make sure you have a target account
Use the throwaway account your auth-smoke.js test created, or register one:
```powershell
docker run --rm -e NODE_TLS_REJECT_UNAUTHORIZED=0 -v "${PWD}/docs/vulnerabilities/vuln5-rate-limiting:/v" node:20-alpine `
  node -e "fetch('https://host.docker.internal:8443/api/auth/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'victim@example.com',password:'Str0ng!Passw0rd#1',role:'applicant'})}).then(r=>r.json()).then(console.log)"
```
(If it already exists you'll get a 409 — that's fine, just reuse that email/password below.)

### 2. BEFORE: switch to the vulnerable version
```powershell
.\docs\vulnerabilities\vuln5-rate-limiting\swap.ps1 -To vulnerable
docker compose up -d --build gateway auth
```
Run the attack:
```powershell
docker run --rm -e NODE_TLS_REJECT_UNAUTHORIZED=0 -e BASE=https://host.docker.internal:8443 -e EMAIL=victim@example.com -e CORRECT_PASSWORD='Str0ng!Passw0rd#1' -v "${PWD}/docs/vulnerabilities/vuln5-rate-limiting:/v" node:20-alpine node /v/brute-force-test.js 30
```
**Expected (vulnerable) result:** all 30 attempts return `401 INVALID_CREDENTIALS`, none return `423` or `429`,
and the script prints "VULNERABLE". Screenshot this output — this is your "before" evidence. Also screenshot
the faulty code: the commented-out lockout block in `auth-routes.VULNERABLE.js` and the commented-out
limiters in `gateway-index.VULNERABLE.js`.

### 3. AFTER: switch back to the secure version
```powershell
.\docs\vulnerabilities\vuln5-rate-limiting\swap.ps1 -To secure
docker compose up -d --build gateway auth
docker compose restart gateway
```
Run the SAME attack again (use a different throwaway email so the account isn't already locked from testing):
```powershell
docker run --rm -e NODE_TLS_REJECT_UNAUTHORIZED=0 -v "${PWD}/docs/vulnerabilities/vuln5-rate-limiting:/v" node:20-alpine `
  node -e "fetch('https://host.docker.internal:8443/api/auth/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'victim2@example.com',password:'Str0ng!Passw0rd#1',role:'applicant'})}).then(r=>r.json()).then(console.log)"
docker run --rm -e NODE_TLS_REJECT_UNAUTHORIZED=0 -e BASE=https://host.docker.internal:8443 -e EMAIL=victim2@example.com -e CORRECT_PASSWORD='Str0ng!Passw0rd#1' -v "${PWD}/docs/vulnerabilities/vuln5-rate-limiting:/v" node:20-alpine node /v/brute-force-test.js 30
```
**Expected (secure) result:** the first several attempts return `401`, then responses switch to `423 ACCOUNT_LOCKED`
(from the Auth service) and/or `429 RATE_LIMITED` (from the gateway) for the rest. The script prints "SECURE".
Screenshot this output — this is your "after" evidence.

### 4. Retesting evidence for the report
Also query the audit log to show the lockout/suspicious-activity events were recorded for the secure run:
```powershell
# (use the admin login flow from tests/audit-smoke.js, or Postman, to GET /api/audit/logs?eventType=ACCOUNT_LOCKED)
```

### 5. Clean up
```powershell
.\docs\vulnerabilities\vuln5-rate-limiting\swap.ps1 -To secure
docker compose up -d --build gateway auth
```
Confirm `git status` shows no changes to `gateway/src/index.js` or `services/auth/src/routes.js` before committing anything else.

## Report table (fill in your screenshots)
| Field | Content |
|---|---|
| Vulnerability identified | Missing rate limiting / account lockout on login (brute force) |
| Threat Category (STRIDE) | Spoofing |
| Vulnerable URL/Parameter | `POST /api/auth/login` — `email`, `password` |
| Severity | High |
| Steps to identify | 1. Sent 30 wrong-password requests to `/api/auth/login`. 2. Observed every request returned 401 with no 423/429. 3. Confirmed the correct password still logged in immediately after. |
| Screenshots | (before) all-401 run; (after) 401s then 423/429 |
| Faulty/unsecure coding | Lockout check and gateway rate limiter removed — see `auth-routes.VULNERABLE.js` / `gateway-index.VULNERABLE.js` |
| Remediation/Mitigation | Re-enable gateway rate limiting on `/api/auth/login` (10/15min) and Auth service lockout (5 attempts -> 15 min lock); log `ACCOUNT_LOCKED` to the Audit service |
