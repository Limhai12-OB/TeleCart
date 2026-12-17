# TeleCart — Threat Model

| Attribute | Value |
|---|---|
| Document ID | TD-019 |
| Version | 1.0.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Structured STRIDE threat model of the proposed architecture with controls, residual risks and validation tests. |
| Related documents | [System Architecture §4](SYSTEM_ARCHITECTURE.md#4-boundaries), [Security Architecture](SECURITY_ARCHITECTURE.md), [Authorization and Tenant Isolation](AUTHORIZATION_AND_TENANT_ISOLATION.md), [Risks and Assumptions](../00-discovery/RISKS_AND_ASSUMPTIONS.md) |
| Source references | PROMPT-005 §27 |

---

Method: STRIDE per element of the data flows in [System Architecture](SYSTEM_ARCHITECTURE.md), with qualitative likelihood (L) and impact (I) rated Low/Medium/High by the design author (not measured). Risk = combination (High if either is High and the other at least Medium). This is a design-time model, not a penetration test.

## 1. Assets

| Asset | Why it matters |
|---|---|
| Store tenant data (orders, customers, stock, cost prices) | Confidentiality between competing sellers (KPI-010) |
| Customer personal data (Telegram id, phone, address, map pin) | Privacy (RD-E06) |
| Payment configuration and instruction snapshots | Misdirection of customer payments |
| Payment evidence | Sensitive financial and personal data |
| Inventory and order integrity | Overselling, duplicate orders (KPI-008, KPI-009) |
| Credentials, sessions, MFA secrets, bot token, webhook secret | Account and platform takeover |
| Audit log | Accountability |
| Backups | Contain everything above |
| Availability of storefront and checkout | KPI-011 |

## 2. Actors and entry points

Actors: anonymous internet users, customers, sellers, compromised seller accounts, malicious sellers, administrators, malicious insiders, Telegram (trusted platform, untrusted input), provider outages, opportunistic bots. Entry points: public catalog API, customer API, seller API, admin API, Telegram webhook, file uploads, import files, presigned download URLs, email links, CI/CD pipeline, hosting console, database and storage credentials, backups.

## 3. Threat register

| ID | STRIDE | Threat scenario | L | I | Risk | Preventive controls | Detective controls | Recovery controls | Residual risk | Validation tests |
|---|---|---|---|---|---|---|---|---|---|---|
| T-01 | Information disclosure / Elevation | Cross-store access: seller requests another store's order or export by id (IDOR) | M | H | High | Ownership check on every call; composite tenant FKs; RLS fail-closed; identical 404 | Authorization refusal metrics; audit of refusals | Incident runbook (cross-tenant); notify affected sellers per legal advice | Low | TD-017 §7 N1–N17 |
| T-02 | Spoofing | Seller account takeover by credential stuffing | M | H | High | Argon2id; throttles per account+IP prefix; generic errors; security emails; session list | Failed-login metrics and alerts | Logout-all; lockdown; password reset | Medium (no MFA for sellers in MVP) | Brute-force and stuffing simulation |
| T-03 | Spoofing | Forged Telegram identity (tampered initData or `initDataUnsafe`) | M | H | High | Server HMAC validation of raw initData; bot token secret | Invalid-init-data security events | Rotate bot token on suspicion | Low | Tampered hash/user/auth_date tests |
| T-04 | Spoofing / Repudiation | Replayed init data to create sessions | M | M | Medium | 5-min freshness; payload hash receipts | Replay events | — | Low | Replay test |
| T-05 | Elevation | Unauthorized bot callback (forged callback_data, other seller presses button in a shared chat) | M | H | High | Callback must come via authenticated webhook; `from.id` must equal the linked seller's Telegram id; single-use action token bound to seller/store/order/action; same service guards | Callback refusal logs | — | Low | Forged and replayed callback tests |
| T-06 | Tampering | Payment evidence manipulation (edited screenshot) | H | M | High | Evidence never verifies payment; seller checks actual receipt; duplicate reference detection; hash of file | Duplicate reference warnings | Reconciliation and refund flows | Medium (depends on seller diligence) | INV-020 tests |
| T-07 | Tampering / Spoofing | Payment account replacement by an attacker in a seller session | M | H | High | Recent re-authentication; other sessions revoked; suspicious-change flags disable online methods; snapshots for existing orders; security notification | Admin review queue; audit | Revert change; lockdown | Medium (ownership verification capability open, OI-028) | PAC-PAY-017, PAC-PAY-021 |
| T-08 | Tampering | Duplicate orders via retries or double submission | H | M | High | Idempotency keys; unique constraints | Duplicate-order metric (should be 0) | Admin cancellation with audit | Low | Replay tests (KPI-008) |
| T-09 | Tampering | Overselling under concurrency | M | H | High | Conditional reservation updates; CHECKs; lock order | Integrity check job | Missing-stock workflow (RD-A04) | Low | 50-concurrent test |
| T-10 | Tampering / Elevation | Unauthorized refunds or refund over-recording | L | M | Medium | Owner-only; refund ≤ received; allocations within snapshot; audit | Refund anomaly report (proposed) | Case handling | Low | PAC-RET-008, PAC-RET-013 |
| T-11 | Tampering | Test-order contamination of sales, KPIs, stock or customers | M | M | Medium | Immutable mode; CHECK/FK constraints; reporting views; notification CHECK | Analytics tests; admin audit view | Data correction migration | Low | TD-024 §8 |
| T-12 | Elevation / DoS | Malicious uploads (polyglot, decompression bomb, script in SVG, huge images) | M | M | Medium | Allowed types by magic bytes; SVG not accepted; pixel-count limit before decode; re-encode; size limits; no execution permissions; private by default | Upload rejection metrics | Delete object; ban | Low | Upload abuse tests |
| T-13 | Tampering | Malicious import file (formula injection, XXE, zip bomb) | M | M | Medium | Streaming parsers with limits; no external entities; formula escaping on export | Import failure logs | Discard import | Low | Import abuse tests |
| T-14 | Elevation / Information disclosure | Privileged insider misuse (administrator browsing customer data) | L | H | Medium | Individual accounts; MFA; case-bound time-limited grants; audit of every read; no direct DB access for admins | Audit review (monthly, proposed) | Revoke access; disciplinary/legal | Medium | Grant tests; audit completeness tests |
| T-15 | Information disclosure | Backup exposure | L | H | Medium | Encryption before upload; separate account; restricted keys | Access logs on backup storage | Rotate keys; re-encrypt | Low | Restore drill verifies encryption |
| T-16 | Denial of service | Request floods, expensive search, upload floods | M | M | Medium | Proxy limits; app rate limits; pagination caps; statement timeouts; search limited to one store | Latency/error alerts | Scale up; block ranges at provider | Medium (single host) | Load and abuse tests |
| T-17 | Information disclosure | Secrets leaked in public repository or logs | M | H | High | Secret scanning on staged diffs and CI; redaction; no secrets in examples (AGENTS.md §8.1) | Gitleaks alerts | Rotate secrets; incident report | Low | CI secret scan; log redaction tests |
| T-18 | Spoofing | Webhook spoofing (fake Telegram updates) | M | H | High | Secret-token header (constant-time); TLS; optional Telegram IP allow-list not relied upon | Secret-mismatch events | Rotate webhook secret | Low | Webhook tests |
| T-19 | Repudiation | Seller denies an action (accept, refund, closure) | M | M | Medium | Hash-chained audit with actor, time, correlation; re-auth evidence on closure | Chain verification job | — | Low | Audit tests |
| T-20 | Elevation | Session fixation / theft / idle-lock bypass using remembered cookie | M | H | High | Secret rotation; HttpOnly `__Host-` cookies; remembered cookie cannot authorize; server idle check | Session anomaly logs | Revoke sessions | Low | PAC-AUTH-013, fixation tests |
| T-21 | Elevation | CSRF on seller/admin actions | L | H | Medium | SameSite=Strict + CSRF token + Origin check | CSRF refusal logs | — | Low | CSRF tests |
| T-22 | Information disclosure | Enumeration of accounts or stores via errors/timing | M | L | Low | Generic auth errors; 404 for cross-tenant; timing-equalized password checks | — | — | Low | Enumeration tests |
| T-23 | Tampering | Customer manipulates prices/totals/mode in checkout payload | M | H | High | Server recomputes everything; unknown fields rejected; `expectedTotal` only for confirmation | Price-changed metrics | — | Low | Payload tampering tests |
| T-24 | Information disclosure | Presigned URL sharing or leakage via referrer | M | M | Medium | 5-min TTL; `Referrer-Policy`; download endpoint audited | — | — | Medium (links usable until expiry) | Expiry tests |
| T-25 | DoS / Tampering | Telegram outage or rate limiting (429) delays notifications | M | M | Medium | Outbox retries honoring `retry_after`; dashboard fallback | Backlog alerts | Manual retry | Medium | Provider failure tests |
| T-26 | Elevation | CI/CD compromise deploys malicious code | L | H | Medium | Branch protection; required reviews; environment approvals; least-privilege deploy keys; pinned actions | Deployment audit | Rollback | Medium | Pipeline review |

## 4. Highest residual risks

1. Seller account takeover without MFA (T-02) — sellers use username and password only (RD-B01); mitigations are throttling, notifications and session control. A seller MFA option would need product owner approval.
2. Payment account replacement (T-07) while ownership verification remains undefined (OI-028).
3. Payment evidence forgery (T-06) — inherent in manual verification; controlled by process, not technology.
4. Single-host availability (T-16) — documented in TD-025.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-005 | Initial draft. |
