# TeleCart — Security Architecture

| Attribute | Value |
|---|---|
| Document ID | TD-018 |
| Version | 1.0.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-17 |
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

## 3. Proposed security parameters (OI-036)

| Parameter | Proposed value | Rationale | Status |
|---|---|---|---|
| Password hashing | Argon2id, memory 19 MiB, iterations 2, parallelism 1 (minimum configuration in the OWASP Password Storage Cheat Sheet as understood; verify at IM1) | Memory-hard, affordable on small VMs | Proposed |
| Password policy | Minimum 10 characters, maximum 128; no composition rules; reject the username and a local list of common passwords | NIST-style length-based policy | Proposed |
| Username normalization | Unicode NFKC, lower-case, allowed `[a-z0-9._]`, 3–32 chars | Prevents look-alike duplicates | Proposed |
| Recovery/reset tokens | 256-bit random, SHA-256 hash stored, 30 min (reset), 24 h (email verification), single use | NFR-SEC-018 | Proposed |
| Recent re-authentication | 10 min | Balance of security and usability | Proposed |
| Seller idle / remembered | 30 min / 30 days | — | Approved (RD-B03, RD-G08) |
| Admin idle / absolute / step-up | 15 min / 8 h / 5 min | Higher privilege | Proposed |
| Rate limits | RD-D08 values; failed logins counted per account+IP prefix | — | Provisional approved; validation in load/security tests |
| Suspicious payment-change rules | Flag when: change within 24 h of a password reset or new-device login; change of account holder name; more than 2 changes in 7 days; change while unverified online orders are open | Feeds FR-PAY-031 review | Proposed (owner and security approval needed) |
| Evidence/presigned URL lifetime | 5 min | Limits link sharing | Proposed |
| Upload limits | Images 10 MB (approved RD-C09); evidence 10 MB; imports 5 MB / 5,000 rows | — | Image approved; others proposed |
| Account lockout | None (throttling only) | PROMPT-005 forbids unapproved lockout policy | — |
| Data retention | RD-E07 provisional values; destructive jobs disabled until OI-008 | — | Provisional |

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
