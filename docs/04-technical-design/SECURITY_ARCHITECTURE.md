# TeleCart — Security Architecture

| Attribute | Value |
|---|---|
| Document ID | TD-018 |
| Version | 1.2.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-18 |
| Purpose | Define security controls, proposed security parameters and logging/redaction rules. |
| Related documents | [Authentication Architecture](AUTHENTICATION_ARCHITECTURE.md), [Authorization and Tenant Isolation](AUTHORIZATION_AND_TENANT_ISOLATION.md), [Threat Model](THREAT_MODEL.md), [File Storage Architecture](FILE_STORAGE_ARCHITECTURE.md) |
| Source references | PROMPT-005 §26; NFR-SEC-001 to NFR-SEC-018; OI-036; OWASP ASVS, OWASP Cheat Sheet Series (consulted as guidance; no conformance claimed) |

---

## 1. Approach

Controls follow OWASP guidance (ASVS levels and the Cheat Sheet Series topics named below) as design input. **No compliance or conformance is claimed.** Parameter values are labelled *approved* only where a review decision approved them; everything else is *proposed* pending OI-036.

## 2. Control catalog

| Area | Control (proposed unless noted) | Requirement / decision |
|---|---|---|
| Authentication | Realm separation; opaque sessions; MFA for administrators | TD-016, RD-B10 |
| Password storage | Argon2id; per-hash salt; encoded parameters to allow rehash on login when parameters change | NFR-SEC-001 |
| Session management | `__Host-` HttpOnly Secure SameSite=Strict cookies; rotation on login/unlock/re-auth; server-side idle and absolute expiry; revocation | NFR-SEC-005, RD-G08 |
| Account recovery | Single-use hashed tokens to verified email only; generic responses; all sessions revoked after reset | NFR-SEC-018 |
| Rate limiting / brute force / credential stuffing | Per account and per IP-prefix throttles (shared mobile IPs considered: limits apply per /24 IPv4 or /56 IPv6 prefix combined with account, never IP alone for authenticated limits); exponential delays; breached-password check against a local k-anonymity range list is a candidate (no third-party call without approval) | NFR-SEC-010, RD-D08 |
| CSRF | SameSite=Strict + synchronizer token; Origin check | TD-016 §5 |
| CORS | Same-origin deployment preferred; explicit allow-list otherwise | — |
| XSS | React escaping; no HTML from users; strict CSP (§6); `X-Content-Type-Options: nosniff`; sanitized localized content | NFR-SEC-006 |
| SQL injection | Parameterized JPA/JdbcClient only; no string-built SQL; dynamic sort/filter from whitelists | NFR-SEC-006 |
| SSRF | Server never fetches client-supplied URLs; outbound HTTP only to configured provider hosts (egress allow-list at host firewall where possible) | — |
| Unsafe redirects | No open redirect parameters; slug redirects only to internal store paths | — |
| File upload abuse / path traversal | Content sniffing (magic bytes), size limits, decode-and-re-encode images, random object keys (no user file names in keys), private buckets, `Content-Disposition: attachment` for private downloads | NFR-SEC-007, TD-023 |
| Malicious import files (P1) | Size and row limits; streaming parsers; XLSX zip-bomb protection (entry count, inflated size ratio); macros never executed; no external entities | FR-DATA-001 to FR-DATA-006 |
| CSV formula injection | Cells starting with `=`, `+`, `-`, `@`, tab or CR are prefixed with `'` in exports | FR-DATA-012 |
| Mass assignment | Explicit DTOs; unknown fields rejected | — |
| Sensitive data exposure | Minimal responses; masked account numbers; no PII in URLs; private evidence; cache headers `no-store` for authenticated responses | NFR-PRIV-003 |
| Secret management | Secrets only in environment-specific secret stores (GitHub Environments for CI/CD, host secret files or provider secret manager at runtime); `.env.example` placeholders only; rotation runbooks | NFR-SEC-012, AGENTS.md §8 |
| Dependency vulnerabilities | Lockfiles; automated update PRs; dependency and image scanning in CI; critical fixes within 14 days (proposed) | NFR-SEC-014 |
| Transport encryption | TLS 1.2+ everywhere (1.3 preferred); HSTS (max-age 1 year after pilot stabilization; start with 1 day); TLS to DB and storage | NFR-SEC-013 |
| Data encryption at rest | Provider disk/database encryption; storage server-side encryption; envelope encryption for bank account numbers and MFA secrets; encrypted backups | NFR-PRIV-007 |
| Audit integrity | Insert-only grants; hash chain (`prev_hash`, `hash`); daily chain verification job; audit separate from logs | FR-GOV-002 |
| Administrative security | Separate origin, MFA, step-up, case-bound data access, no shared accounts, IP allow-list option | NFR-SEC-015, FR-ADMIN-016 |
| Telegram callback authorization | Bot link + single-use action token + same service-layer guards | NFR-SEC-009, TD-020 |
| Webhook replay | Secret header; `update_id` de-duplication; tokens single-use | NFR-SEC-009 |
| Payment evidence security | Private bucket; hash; presigned GET ≤ 5 min after ownership check; every view audited; never public, never in logs | FR-PAY-024 |
| Resource exhaustion | Proxy body limits; request timeouts; DB statement timeouts; pagination caps; upload concurrency limits; per-category rate limits; outbox batch sizes | NFR-AVAIL-004 |
| Backup security | Encrypted before upload; separate account; write-only credentials from production; restore access restricted | NFR-BDR-001 |

## 3. Security parameters (OI-036) — IM1 reconciliation (Checkpoint I5)

Checkpoint I5 approved the parameter baseline *in principle* and asked for reconciliation against authoritative guidance without silently overriding approved decisions. Sources checked on 2026-12-18 (fetched pages, quoted in the IM1 report): NIST SP 800-63B rev. 4 (page dated 2025-08-26), OWASP Password Storage, Authentication, Session Management, Forgot Password and Multifactor Authentication cheat sheets (no version shown), RFC 6238, and the Telegram Mini Apps documentation. **No compliance or conformance is claimed.** Every value is configuration (`telecart.identity.*`, see [Environment Configuration](../05-implementation-planning/ENVIRONMENT_CONFIGURATION.md)) and is validated at startup; the bounds marked *hard limit* cannot be exceeded by configuration.

| Parameter | TD-018 1.0.0 proposal | Implemented in IM1 | Basis | Status |
|---|---|---|---|---|
| Password hashing | Argon2id m=19 MiB, t=2, p=1 | Argon2id **m=19,456 KiB, t=2, p=1**, 16-byte salt, 32-byte hash (Spring Security `Argon2PasswordEncoder` + Bouncy Castle 1.87); parameters encoded in each hash; transparent re-hash on login | OWASP Password Storage minimum (quoted); local benchmark (Apple M4, JDK 21): 19.0 ms per verification; m=46 MiB/t=1: 26.1 ms; m=64 MiB/t=2: 71.8 ms. Production host benchmark still required (OI-053) | Implemented; re-benchmark on production host |
| Minimum password length | 10 | **15** (seller and administrator; hard limit ≥ 15) | I5 baseline; NIST rev. 4: single-factor passwords "a minimum of 15 characters"; sellers have no second factor | Approved (I5) |
| Maximum password length | 128 | **128** code points (hard limit ≥ 64); input above 2 × maximum refused before hashing; never truncated | I5 (≥ 64); NIST "at least 64"; OWASP "do not silently truncate" | Approved (I5) |
| Composition rules | None | None; Unicode and spaces allowed; paste allowed | NIST "SHALL NOT impose other composition rules" | Approved (I5) |
| Blocklist | Local common list | 11,174 entries (SecLists, MIT, filtered to ≥ 15 characters, bundled; no network lookup), plus username, "TeleCart" and repeated-character checks | NIST blocklist requirement; breached-password API not used (no external data sharing) | Implemented |
| Username normalization | NFKC, lower-case, `[a-z0-9._]`, 3–32 | Same | — | Implemented (proposal unchanged) |
| Reset token | 256-bit, hash stored, 30 min, single use | 256-bit, SHA-256 stored, **15 min**, single use, superseded by newer requests; consumed by POST only | I5 baseline (15 min) supersedes the 30-min proposal | Approved (I5) |
| Email verification token | 24 h | 24 h, single use, bound to the address it was sent to | I5 | Approved (I5) |
| Seller idle / absolute session | 30 min / 12 h (non-remembered) | **30 min / 24 h** | RD-B03 and I5 (24 h); NIST AAL2 overall ≤ 24 h, inactivity ≤ 1 h | Approved (RD-B03, I5) |
| Remembered device | 30 days | 30 days from creation (never extended), password always required after idle lock or session end | RD-B03, RD-G08, I2 | Approved |
| Recent re-authentication | 10 min | 10 min | I5 | Approved (I5) |
| Administrator idle / absolute | 15 min / 8 h | 15 min / 8 h (hard limits) | I5 | Approved (I5) |
| Administrator MFA challenge / enrolment window | — | 5 min / 10 min; challenge revoked after 5 failed codes | Proposed in IM1 | Proposed |
| Administrator MFA step-up freshness | 5 min | 5 min | TD-016 §4 | Proposed |
| TOTP | RFC 6238, 30 s, ±1 step | HMAC-SHA-1, **6 digits, 30 s**, current and **one previous** step accepted (no future step), last used step stored (no reuse) | I5; RFC 6238 ("at most one time step … network delay", replay rule); OWASP MFA ("current time step and at most one previous step") | Approved (I5) |
| Recovery codes | — | **10** single-use codes, 80 random bits each, SHA-256 stored, shown once; regeneration requires MFA step-up and invalidates the previous set | I3 | Approved (I3) |
| TOTP secret storage | Envelope-encrypted | AES-256-GCM with key ring `TELECART_ENCRYPTION_KEYS` (outside the database and source control), associated data binds ciphertext to the administrator | I3; OWASP MFA ("store TOTP seeds encrypted") | Implemented |
| Telegram init-data maximum age | 5 min | 5 min; future skew ≤ 30 s | RD-B11, I4 | Approved |
| Telegram replay | Hash stored | Digest of canonical data-check-string + hash stored until expiry; second use refused (also concurrently) | I4 | Approved (I4) |
| Customer session | ≤ 24 h | 24 h bearer token, memory only | RD-B11 | Approved |
| Login throttling | 5 / 15 min per account and IP prefix | Per account: 5 failures in 15 min → 15-min block, doubling per repeated block up to 4 h, block counter reset after 24 h without failures; per IPv4 /24 (IPv6 /64-ish): 50 / 15 min. Temporary only; no permanent lockout | RD-D08, I5 | Provisional approved (RD-D08); validation open (OI-015/OI-036) |
| Other throttles | — | Registration 10/h per network; reset requests 3/h per identifier and 20/h per network; verification resend 3/h per seller; MFA 5/15 min per administrator; Telegram session creation 60/min per network; token submissions 20/15 min per network | RD-D08 (resets 3/h); others proposed | Proposed |
| Revocation | Immediate | Immediate: every request reads the session row; password change/reset increments the credential version | I1 | Approved (I1) |
| Account lockout | None | None | PROMPT-005 | — |

Remaining owner decisions for OI-036 (not resolved by IM1): suspicious payment-change rules, evidence URL lifetime, upload limits other than images, the "other throttles" values, MFA challenge window and step-up freshness, and validation of rate limits under carrier-grade NAT. **OI-036 therefore remains open (partially resolved).**

### 3.1 Earlier proposals kept for traceability

| Parameter | Proposed value (TD-018 1.0.0) | Status |
|---|---|---|
| Suspicious payment-change rules | Flag when: change within 24 h of a password reset or new-device login; change of account holder name; more than 2 changes in 7 days; change while unverified online orders are open | Proposed (owner and security approval needed) |
| Evidence/presigned URL lifetime | 5 min | Proposed |
| Upload limits | Images 10 MB (approved RD-C09); evidence 10 MB; imports 5 MB / 5,000 rows | Image approved; others proposed |
| Data retention | RD-E07 provisional values; destructive jobs disabled until OI-008 | Provisional |

### 3.2 Implemented browser and API controls (IM1)

| Control | Implementation |
|---|---|
| Session cookies | `HttpOnly`, `SameSite=Strict`, no `Domain`; production: `Secure` and `__Host-` prefix with `Path=/` (enforced at startup outside local/test/ci); local: `tc_sid` (Path `/api/v1/seller`), `tc_asid` (`/api/v1/admin`), `tc_rd` (`/api/v1/seller/auth`) because the local apps share the host `localhost` |
| CSRF | Spring Security `CsrfFilter` kept enabled; signed double-submit token (HMAC) in an HttpOnly cookie, given to the SPA in the session-state response and sent as `X-CSRF-Token`; BREACH-masked value; only `/api/v1/customer/**` (bearer token, no ambient credential) is exempt |
| Origin check | Unsafe requests with an `Origin` header must come from an allow-listed origin or the same origin as the request |
| CORS | Allow-listed origins only (no wildcard), credentials allowed only for those origins |
| Client address | `X-Forwarded-For` is honoured only from configured `TELECART_TRUSTED_PROXIES` |
| Generic failures | Login, MFA and reset responses do not reveal whether an account exists; unknown accounts are verified against a dummy Argon2id hash |
| Secrets in storage | Only SHA-256 digests of session, device, customer, reset and verification secrets; HMAC-keyed digests for throttle keys; AES-GCM for TOTP secrets and queued email recipient/link (removed after delivery) |

### 3.1 IM2 additions (Checkpoint J, 2026-12-18)

- RD-J05: administrator MFA challenge 5 minutes and step-up freshness 5 minutes confirmed as configuration; the 10-minute enrolment session is unchanged.
- RD-J06: administrator lifecycle (OI-054) remains deferred to IM8; two active administrators are a pilot prerequisite, not a local-development requirement.
- RD-J01 to RD-J03: suspicious payment-change flags, five-minute administrator-bound evidence links and upload limits are implemented as described in [IMP-007](../05-implementation-planning/IM2_IMPLEMENTATION_RECORD.md) §2 (coverage gaps: OI-063, OI-064).
- New rate limits (configuration): phone code requests 3 per 15 minutes, phone confirmations 10 per 15 minutes, Telegram link creation 10 per hour, store uploads 60 per hour.

## 4. Logging and redaction

**Never logged** (INV-037, NFR-OBS-001): passwords, password hashes, session secrets and cookies, CSRF tokens, bearer tokens, recovery/reset/verification tokens, TOTP secrets and codes, Telegram bot token and webhook secret, Telegram `initData` (only its hash prefix and user id may be logged), full bank account numbers, payment evidence content or object URLs, presigned URLs, request bodies of authentication and payment endpoints, full phone numbers and addresses (masked).

| Rule | Implementation |
|---|---|
| Structured JSON logs | Fields: timestamp, level, logger, message, correlationId, actorType, actorId (UUID), storeId, operationId, httpStatus, durationMs, errorCode |
| Allow-list logging | Request/response bodies are never logged; only whitelisted fields |
| Redaction filter | Pattern-based masking for emails, phone numbers, long digit sequences, `Bearer …`, cookie headers; unit-tested with fixtures |
| Error tracking | Scrubbing hooks remove headers, cookies, bodies and query strings before sending |
| Security events | Authentication failures, authorization refusals, invalid init data, webhook secret failures, rate-limit hits, MFA failures, re-authentication refusals — logged as `security_event` category and counted in metrics (NFR-OBS-004) |
| Retention | Application logs 30 days (provisional RD-E07) |

## 5. Rate-limit validation plan

Thresholds from RD-D08 are configuration. Validation (OI-015/OI-036): replay realistic traffic in staging including many customers behind one carrier NAT; confirm public catalog limit does not block normal Mini App use (120/min/IP may be low for carrier-grade NAT — fall back to per-session limits for authenticated customers); simulate credential stuffing and account enumeration; record results before pilot.

## 6. HTTP security headers (proposed)

| Header | Value |
|---|---|
| Content-Security-Policy (dashboards) | `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' https://<media-cdn> data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'` |
| Content-Security-Policy (Mini App) | As above plus `script-src 'self' https://telegram.org` (Telegram WebApp script origin to verify at IM0); `frame-ancestors` per Telegram Web client embedding requirements (to verify; Telegram Web K/A load Mini Apps in iframes) |
| Strict-Transport-Security | `max-age=86400` initially, raised after stabilization |
| X-Content-Type-Options | `nosniff` |
| Referrer-Policy | `strict-origin-when-cross-origin` (`no-referrer` for admin) |
| Permissions-Policy | Disable camera, microphone, geolocation except Mini App geolocation if map pin uses it (OI-040) |
| Cache-Control | `no-store` on authenticated API responses |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-005 | Initial draft. |
| 1.1.0 | 2026-12-18 | TASK-007 | §3 reconciled against NIST SP 800-63B rev. 4, OWASP cheat sheets and RFC 6238 (Checkpoint I5); implemented values recorded; §3.1 earlier proposals; §3.2 implemented browser and API controls. |
| 1.2.0 | 2026-12-18 | TASK-008 | §3.1 IM2 additions: RD-J05 MFA values, RD-J06 deferral, payment-change flags, evidence links, new rate limits. |
