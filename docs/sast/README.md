# Static Application Security Testing (SAST) — Semgrep

## What's here
- `semgrep.yml` — a custom Semgrep ruleset written for this codebase (8 rules).
- `sample-finding-console-output.txt` — real output from running it on this project.
- This README — how to run it, what it found, and how to write it up.

## Why a custom ruleset
Semgrep's own public rule registry (`semgrep --config p/owasp-top-ten`) needs internet
access to `semgrep.dev`, which may be blocked on some networks or in CI. These 8 rules
run fully offline and are written specifically against the patterns this project uses
(Express, cookies, JWT, PostgreSQL via `pg`, React), so the findings are easy to explain
in the report.

| Rule | Checks for | OWASP Top 10:2025 |
|---|---|---|
| no-hardcoded-secret-assignment | Password/secret/key/token literals in code | A02 |
| express-missing-helmet | An Express app created without `helmet` | A02 |
| raw-sql-string-concat | SQL built by string concatenation instead of parameters | A05 |
| dangerously-set-inner-html | React's `dangerouslySetInnerHTML` (stored/reflected XSS) | A03 |
| insecure-cookie-flags | `res.cookie()` with a literal object missing `httpOnly: true` | A07 |
| jwt-verify-no-algorithm | `jwt.verify()` without restricting `algorithms` | A07 |
| disabled-tls-rejection | `NODE_TLS_REJECT_UNAUTHORIZED` disabled in app code | A02 |
| eval-or-new-function | `eval()` / `new Function()` (code injection) | A03 |

## How to run it (PowerShell, from the `secure-recruit` project root)
No install needed — it runs in a throwaway container:
```powershell
docker run --rm -v "${PWD}:/src" returntocorp/semgrep semgrep --config /src/docs/sast/semgrep.yml `
  --exclude node_modules --exclude "docs/vulnerabilities/**/*.VULNERABLE.js" --exclude tests /src
```
This prints a scan summary and any findings with file, line and the matched code.

To save it as evidence for the report:
```powershell
docker run --rm -v "${PWD}:/src" returntocorp/semgrep semgrep --config /src/docs/sast/semgrep.yml `
  --exclude node_modules --exclude "docs/vulnerabilities/**/*.VULNERABLE.js" --exclude tests `
  --text --output /src/docs/sast/my-scan-result.txt /src
type docs\sast\my-scan-result.txt
```
Screenshot the output (or attach `my-scan-result.txt` as an appendix).

## Result on the current codebase (I ran this directly, not in Docker, before packaging)
**1 finding, 0 parser errors, 26 files scanned.**

| # | Rule | File : line | Classification |
|---|---|---|---|
| 1 | raw-sql-string-concat | `services/audit/src/routes.js:100` | **False positive — see below** |

### Finding #1 — manual review
The rule flags any `pool.query(` call whose first argument is a template literal, because
that is usually how SQL injection happens. Here the template literal only inserts the
**pre-built WHERE clause string** (`${where.join(' AND ')}`) and **parameter position numbers**
(`$${params.length}`) — never a raw value. Every actual value (the email, IP, date, etc. the
admin searched for) goes into the separate `params` array, which `pg` binds safely as
`$1`, `$2`, ... placeholders. I confirmed this is safe by re-running the injection test in
`tests/audit-smoke.js` ("SQL injection attempt in filter returns no data"), which passed.

**This is exactly what "findings analysis and remediation" (rubric item C) asks for**:
a SAST tool finds something, you read the code, and either fix it or justify why it's safe.
Write this up as: finding → why it looks risky → why manual review shows it is not → test
that proves it (cite the audit-smoke.js SQL-injection check).

### Rules I verified actually work (for your report's methodology section)
Before trusting this ruleset, I tested it against known-bad code to confirm each rule
actually fires (true positives), and against our own secure code to confirm it does not
fire where it shouldn't (no false positives on secure patterns like our shared
`cookieOptions` object or our `authenticate()` middleware's `jwt.verify(..., {algorithms...})`
call). You can mention in the report that the ruleset was validated this way before use.

## Suggested report text (3.9 / Passive Security Validation — SAST)
> A custom Semgrep ruleset of 8 rules, covering OWASP Top 10:2025 categories A02, A03, A05
> and A07, was run against the full codebase (26 files). The scan produced one finding: a
> template-literal SQL query in the Audit service's log-filtering endpoint. Manual code
> review confirmed all user-supplied values in that query are passed as parameterised
> arguments, not concatenated into the SQL string, and the existing SQL-injection test
> case confirms this is not exploitable. The finding is therefore classified as a false
> positive. No other issues were found in the hard-coded secrets, insecure cookie, missing
> security headers, unrestricted JWT algorithm, disabled TLS verification or code-injection
> checks.
