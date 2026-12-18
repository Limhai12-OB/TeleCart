# TeleCart — Authentication Architecture

| Attribute | Value |
|---|---|
| Document ID | TD-016 |
| Version | 1.1.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-18 |
| Purpose | Define authentication for sellers, customers and administrators, sessions, idle lock, remembered login, re-authentication, recovery and MFA. |
| Related documents | [Authentication and Session Workflow](../02-workflows/AUTHENTICATION_AND_SESSION_WORKFLOW.md), [Security Architecture](SECURITY_ARCHITECTURE.md), [Telegram Integration](TELEGRAM_INTEGRATION_ARCHITECTURE.md), [ADR-011 to ADR-014](ARCHITECTURE_DECISION_RECORDS.md) |
| Source references | PROMPT-005 §24; RD-B01, RD-B03, RD-B10, RD-B11, RD-F05, RD-G08, RD-G10 |

---

## 1. Options evaluated

| Option | Revocation | Idle lock enforcement | XSS exposure | CSRF | Cross-origin | Fit |
|---|---|---|---|---|---|---|
| JWT access + refresh tokens in browser storage | Hard (needs deny-list) | Client-side unless server state | High (readable by scripts) | None | Easy | Rejected |
| JWT in HttpOnly cookies | Deny-list needed | Needs server state anyway | Low | Needed | Cookie rules | No benefit over sessions |
| **Opaque server-side sessions in HttpOnly cookies** (sellers, admins) | Immediate (row) | Server-enforced (`last_activity_at`) | Low | Synchronizer token | Same-site deployment | **Proposed** |
| **Opaque bearer token in memory** (Mini App) | Immediate (row) | n/a (24 h cap) | Token exists only in JS memory for the page lifetime | Not CSRF-prone (no ambient credential) | Works in Telegram WebView regardless of cookie policies | **Proposed** |

JWT is not required by any requirement and is not used. Long-lived credentials are never stored in `localStorage`/`sessionStorage`.

## 2. Seller authentication (username and password only, RD-B01)

| Step | Design |
|---|---|
| Registration | `registerSeller`: username (normalized, unique), password policy, recovery email, terms version; creates `seller_account` (restriction ACTIVE) and `seller_verification` (NOT_SUBMITTED); sends email-verification token via outbox; generic error on conflicts |
| Password storage | Argon2id, parameters proposed in TD-018 §3 (OI-036); pepper not used (adds key management without strong benefit for this threat model) |
| Login | `loginSeller`: constant-time comparison; generic failure; throttling per account and per IP prefix (5 failures / 15 min, RD-D08); lockdown accounts refused (`ACCOUNT_LOCKED_DOWN` only after a correct password, otherwise generic) |
| Session creation | New random 256-bit session secret → cookie `__Host-tc_sid` (HttpOnly, Secure, SameSite=Strict, Path=/, no Domain); DB stores SHA-256 hash only; session id rotated at login (fixation prevention); CSRF token bound to the session |
| Idle lock (30 min, RD-B03) | Every authenticated request checks `now() - last_activity_at < 30 min`; otherwise the session moves to `LOCKED` and the request fails `401 SESSION_LOCKED`. `last_activity_at` is updated at most once per 60 s (write throttling) |
| Remembered login (≤ 30 days) | At login with `rememberDevice=true` a second random secret is issued in cookie `__Host-tc_rd` (Max-Age ≤ 30 days); its hash is stored on the session; `absolute_expires_at = login + 30 days`. Without remember: `__Host-tc_sid` is a browser-session cookie and `absolute_expires_at = login + 12 h` (proposed) |
| What the remembered device can do | Only: let the browser find its **locked** session after a restart (state shown on SCR-SHR-001 with the username pre-filled) and submit the password to `unlockSellerSession`. It never authorizes any other API call (RD-G08, INV-046) |
| Unlock | `unlockSellerSession` (password) → verifies password → rotates `session_secret` (new `__Host-tc_sid`), rotates remembered-device secret, sets `last_password_at` and `last_activity_at`; failures count toward login throttling |
| Absolute expiry | Past `absolute_expires_at` → `EXPIRED`; full login required |
| Recent re-authentication | `reauthenticateSeller` (password) sets `last_password_at`; sensitive operations require `now() - last_password_at ≤ 10 min` (proposed, OI-036): password change, recovery email change, payment configuration change, ownership transfer, store closure request and final closure (RD-F05, RD-G10), account deletion request |
| Logout | `logoutSeller` revokes the current session (both secrets) and clears cookies |
| Logout from all devices | `logoutAllSellerSessions` revokes every session of the seller, including remembered devices (FR-AUTH-016) |
| Session list and revocation | `listSellerSessions` (device label, last activity, remembered flag); `revokeSellerSession` |
| Automatic revocation | Password change/reset → all other sessions revoked (FR-AUTH-008); payment configuration change → other sessions revoked (RD-B03); restriction → ordinary sessions revoked; lockdown → all sessions revoked (SM-01b) |
| Password recovery | `requestPasswordReset` always returns 204 (no enumeration); single-use token (256-bit, hash stored, 30 min proposed) emailed to the **verified** recovery email; `completePasswordReset` sets the password, revokes all sessions, sends a security email (FR-AUTH-019) |
| Password change | Current password + recent re-authentication; other sessions revoked |
| Telegram linking | Separate capability (bot notification destination, TD-020 §4); never a login method; Telegram verification (FR-ONB-002) records a verified Telegram id but creates no login path (INV-036) |

### 2.1 Session state machine (technical)

```mermaid
stateDiagram-v2
    [*] --> ACTIVE: login (password)
    ACTIVE --> ACTIVE: request within 30 min idle (activity refreshed)
    ACTIVE --> LOCKED: 30 min without activity
    LOCKED --> ACTIVE: unlock with password (secrets rotated)
    ACTIVE --> REVOKED: logout / logout-all / password change / restriction / lockdown
    LOCKED --> REVOKED: logout-all / revoke
    ACTIVE --> EXPIRED: absolute expiry
    LOCKED --> EXPIRED: absolute expiry
    REVOKED --> [*]
    EXPIRED --> [*]
```

### 2.2 Security properties of idle lock and remembered login (RD-G08)

| Property | How it holds |
|---|---|
| Remembered credential never bypasses the idle lock | The remembered-device cookie is not accepted by the authentication filter for any endpoint except `getSellerSession` (state only) and `unlockSellerSession` (requires password) |
| Inactivity enforced on the server | `last_activity_at` in the DB; client timers are UX only |
| Absolute expiry | ≤ 30 days remembered; ≤ 12 h otherwise (proposed) |
| Fixation | New secrets at login and unlock; session id in URL never accepted |
| Replay | Secrets are random, transmitted only over TLS in `__Host-` cookies; hashes stored; revoked/expired rows refuse |
| Theft of a locked device | Attacker needs the password; unlock failures are throttled and audited |
| Revocation | Single row update; checked on every request |

## 3. Customer authentication (validated Telegram identity, RD-B02, RD-B11)

```mermaid
sequenceDiagram
    autonumber
    participant TG as Telegram client
    participant MA as Mini App
    participant API as Application
    participant DB as PostgreSQL
    TG->>MA: launch with initData (start_param = store slug)
    MA->>API: GET /public/stores/{slug} (guest browsing, no identity)
    MA->>API: POST /customer/auth/telegram-sessions {initData}
    API->>API: parse; recompute HMAC with key derived from bot token ("WebAppData"); constant-time compare
    API->>API: check auth_date freshness (≤ 5 min, provisional RD-B11) and clock skew
    API->>DB: INSERT telegram_init_data_receipt(hash) ON CONFLICT DO NOTHING (0 rows → replay)
    API->>DB: upsert customer_identity(telegram_user_id); insert customer_session (≤ 24 h)
    API-->>MA: {accessToken, expiresAt, customer}
    MA->>API: subsequent calls with Authorization: Bearer (memory only)
```

| Topic | Design |
|---|---|
| Validation | Raw `initData` only (never `initDataUnsafe`); HMAC-SHA-256 method per official documentation (TD-020 §2); missing/invalid hash → 401 `TELEGRAM_INIT_DATA_INVALID` |
| Freshness | `auth_date` within 5 minutes of server time for session creation (RD-B11 login-handshake value; applying it to Mini App session creation is a proposed interpretation, OI-036); older → 401 `TELEGRAM_INIT_DATA_EXPIRED`, client asks Telegram to relaunch/refresh |
| Replay | Hash of each accepted payload stored until `auth_date + 5 min`; second use → 401 `TELEGRAM_INIT_DATA_REPLAYED` |
| Session | Opaque 256-bit token, hash stored, expiry ≤ 24 h (CHECK), revocable |
| Identity mapping | One `customer_identity` per Telegram user id; store-specific `store_customer` created at first live order |
| Store-scoped authorization | Store comes from the path slug; customer sees only own carts, orders and requests in that store |
| Guest browsing | Public endpoints only; cart and checkout require a session (`SCR-CUS-007`) |

## 4. Administrator authentication (RD-B10)

| Topic | Design |
|---|---|
| Provisioning | No public registration. First administrator created by a one-off CLI command run by the operator in the production environment, producing a one-time setup token (`ADMIN_SETUP`, 24 h); further administrators provisioned by an existing administrator with MFA step-up |
| Sign-in | Password (Argon2id) → `MFA_REQUIRED` state → TOTP code (RFC 6238, 30 s step, ±1 step window; last used step stored to block reuse) → session `__Host-tc_asid` on the admin origin |
| MFA enrolment | Mandatory before any other admin action; secret shown once as `otpauth://` URI; stored envelope-encrypted |
| Session restrictions (proposed) | Idle 15 min, absolute 8 h, no remembered device, admin origin only, optional IP allow-list (configuration) |
| Step-up | Sensitive actions (`M` flag in catalog) require TOTP within 5 min (proposed) → otherwise 403 `MFA_STEP_UP_REQUIRED` |
| Recovery | Lost authenticator: another active administrator resets MFA after out-of-band identity confirmation, with reason and audit; the account must re-enrol. A minimum of two active administrators before pilot is proposed to avoid lockout |
| Audit | Every administrator action audited with the individual administrator id (INV-029) |

## 5. CSRF and CORS

- Cookie-authenticated apps (seller, admin): SameSite=Strict cookies **and** a synchronizer CSRF token (`X-CSRF-Token`) on unsafe methods; Origin header checked against the allow-list.
- Preferred deployment: each SPA calls the API on the **same origin** through the reverse proxy (`/api/...`), so CORS is not needed; if a separate API origin is used, CORS allows only the three app origins, credentials only for seller/admin origins, and no wildcard.
- Mini App uses bearer tokens; CORS allows its origin without credentials.

## 6. Parameters (proposed unless marked approved)

| Parameter | Value | Status |
|---|---|---|
| Seller idle lock | 30 min | Approved (RD-B03, RD-G08) |
| Remembered login maximum | 30 days | Approved (RD-B03) |
| Non-remembered absolute session | 12 h | Proposed |
| Recent re-authentication window | 10 min | Proposed (OI-036) |
| Telegram init data freshness | 5 min (session creation) | Approved value (RD-B11); application to Mini App sessions proposed |
| Customer session lifetime | ≤ 24 h | Approved (RD-B11) |
| Failed logins | 5 per 15 min | Provisional approved (RD-D08) |
| Password resets | 3 per hour per account | Provisional approved (RD-D08) |
| Reset token lifetime | 30 min | Proposed |
| Email verification token | 24 h | Proposed |
| Admin idle / absolute / step-up | 15 min / 8 h / 5 min | Proposed |
| No account lockout | Throttling only; no permanent lockout policy is introduced (PROMPT-005 §26) | — |

## 7. IM1 implementation record (TASK-007, 2026-12-18)

Checkpoint I adopted this design (ADR-011 to ADR-014). The implementation refines it as follows; each refinement is deliberate and recorded, not silent.

| Topic | Design above | Implemented |
|---|---|---|
| Seller absolute session | 12 h without remember; 30 days with remember | 24 h for every session (I5); remembering a device does not lengthen the session |
| Remembered device | Second secret stored on the session | Own table `remembered_device` (30 days from creation, never extended). Without a live session the device cookie lets the lock screen show the username; the password then creates a new session. The device cookie authorizes nothing else |
| Reset token lifetime | 30 min (proposed) | 15 min (I5) |
| CSRF | Synchronizer token bound to the session | Signed double-submit token (HMAC with a key derived from the key ring) in an HttpOnly SameSite=Strict cookie; the SPA receives it in the session-state response and keeps it in memory; Spring Security's CSRF filter compares it (BREACH-masked). Plus an Origin check |
| Cookies (local) | `__Host-tc_sid`, `__Host-tc_asid`, `__Host-tc_rd`, Path=/ | Local apps share the host `localhost`, so local cookies are `tc_sid` (Path `/api/v1/seller`), `tc_asid` (`/api/v1/admin`), `tc_rd` (`/api/v1/seller/auth`) without `Secure`. Outside local/test/ci the application refuses to start unless `__Host-` names, `Path=/` and `Secure` are configured |
| Idle lock activity | Written at most once per 60 s | At most once per 60 s and at least ten times per idle window; the session-state endpoint never refreshes activity |
| Session-state endpoints | Session required | `getSellerSession` and `getAdministratorSession` answer anonymous callers (`ANONYMOUS`) and always issue a CSRF token |
| Administrator provisioning | CLI producing a 24 h setup token | Operator command `scripts/dev.sh provision-admin <username>` reading the password from the terminal (never from arguments or files); the account is `PROVISIONED` and must enrol TOTP in a 10-minute enrolment-only session at first sign-in |
| Recovery | Another administrator resets MFA | Ten single-use recovery codes (I3), regeneration with MFA step-up; MFA reset by another administrator deferred (OI-054) |
| Administrator idle | 15 min | 15 min; an idle administrator session reports `LOCKED` and requires a new sign-in (no administrator unlock) |
| Telegram | HMAC validation, 5 min, replay | As designed; `signature` is included in the HMAC data-check-string because the documentation says "all received fields" (live-client confirmation pending, OI-052); duplicate fields refused; replay key independent of encoding and field order |
| Password policy | — | 15–128 characters, local blocklist, no composition rules (TD-018 §3) |
| Seller verification state | `seller_verification` created at registration | Not created in IM1 (IM2 scope); `getSellerAccount` reports `NOT_SUBMITTED` |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-005 | Initial draft. |
| 1.1.0 | 2026-12-18 | TASK-007 | §7 IM1 implementation record (adopted design and recorded refinements). |
