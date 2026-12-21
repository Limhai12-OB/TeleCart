# TeleCart — Real Telegram Seller Verification Record (PROMPT-014A.2)

| Attribute | Value |
|---|---|
| Document ID | IMP-017 |
| Version | 1.0.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-21 |
| Task | TASK-014A.2 (PROMPT-014A.2) — real Telegram verification closure and milestone handover |
| Related documents | [IMP-016 PROMPT-014A record](PROMPT_014A_IMPLEMENTATION_RECORD.md), [PDV2-021 Seller Mini App readiness](../07-product-design-v2/SELLER_MINI_APP_READINESS.md) §6.4a–§6.4b, [Acceptance reconciliation](../handover/ACCEPTANCE_RECONCILIATION.md) §10, [Risks](../00-discovery/RISKS_AND_ASSUMPTIONS.md) (OI-060, OI-076, OI-080, OI-082, OI-083), [PROMPT-014B scope](PROMPT_014B_SCOPE.md) |

This record keeps three kinds of evidence apart. None of it is an independent review.

| Label | Meaning |
|---|---|
| **Owner-observed** | Reported by the product owner from their own Telegram session (PROMPT-014A.2 §1). The agent did not see the screens. |
| **Agent-verified** | Checked by the agent on 2026-12-21 with read-only database queries or read-only API calls against the isolated environment. |
| **Automated** | Covered by automated tests from PROMPT-014A (IMP-016 §7, §9). Not re-run in this task. |
| **Independent** | Nothing in this record. The independent security review (OI-080) has not taken place. |

No Telegram identifier, credential, token, session secret, tunnel address or email address is recorded here. Accounts are named by role.

## 1. Session

| Item | Value |
|---|---|
| Date | 2026-12-21, approx. 02:35–03:00 UTC |
| Environment | Isolated seller test environment (`scripts/seller-test.sh`, Compose project `telecart-sellertest`, own database volume) behind a temporary tunnel opened for the session |
| Bot | Dedicated test bot `@TeleCartSellerTestBot` (not the development bot) |
| Telegram clients | Telegram Desktop and Telegram iOS (owner-reported; versions not recorded) |
| Telegram accounts | Two separate accounts, called **Account 1** and **Account 2** below |
| Android | **Not tested** |

## 2. Owner-observed results

| # | Observation (owner) | Supporting evidence found by the agent |
|---|---|---|
| O-1 | A new seller can register directly in Telegram (Account 1) | One `seller.register` with `via` and a `REGISTRATION` sign-in link for the new seller; seller created as `TELEGRAM` without username, password or email |
| O-2 | A returning seller is signed in automatically | Four further `seller.telegram_sign_in` events for that seller, no new account |
| O-3 | Closing and reopening keeps the account association | Each reopening signed in to the same seller; still one account per Telegram account |
| O-4 | Khmer and English switching works | Not visible in the database (language is chosen in the app). Owner-observed only |
| O-5 | Sign-out and signing in again work | `seller.logout` revoked the then-current Mini App session (reason `LOGOUT`); later `seller.telegram_sign_in` events for the same seller |
| O-6 | An existing synthetic website seller can be connected through Telegram (Account 2) | One `seller.telegram_link` and a `PASSWORD_PROOF` link to the synthetic website seller; link alert email delivered to its synthetic address two seconds later (isolated Mailpit) |
| O-7 | The draft store, password state and confirmed recovery email are kept | Store still owned by the website seller, `DRAFT`, row version 0 (never modified); password unchanged since seeding, credential version 1; recovery email still verified |
| O-8 | Reopening the linked account does not ask for username or password | `seller.telegram_sign_in` for the website seller one minute after linking, without any password event |
| O-9 | Switching back to Account 1 shows its own empty store list, not Account 2's store | Last sign-in event is for Account 1's seller, which owns no store; the only store belongs to the website seller |

What the owner did **not** report, and therefore stays open: invalid or expired launch data, "Reload page" (OI-060), the 30-minute idle end, light and dark switching, back navigation, safe areas and viewport, the bottom button, start values, a wrong password while linking, and any per-device breakdown between Desktop and iOS. The real-device checklist (PDV2-021 §6.4b) records this row by row.

## 3. Database verification (agent-verified, read-only)

Method: `psql` inside the isolated PostgreSQL container, connected with `default_transaction_read_only=on` and inside `BEGIN READ ONLY … ROLLBACK`. Telegram user IDs were never selected. They were only counted, compared with each other, or tested against the synthetic range used by automated tests (600,000,000–799,999,999). One attempt to create a temporary view was refused by the read-only transaction, which confirms the guard. The queries were run once against the live database before the environment was stopped.

### 3.1 Accounts in the isolated database

| Role | Created via | Origin | Sign-in link | Stores |
|---|---|---|---|---|
| Synthetic website seller | Website (`seed`, 01:55) | `scripts/seller-test.sh seed` | `PASSWORD_PROOF`, 02:56, Telegram ID outside the synthetic range → **Account 2** | 1 draft store |
| Gateway test seller 1 | Telegram, 01:55 | `e2e/seller-gateway.spec.ts` during `verify` (synthetic ID, registered and signed out within 30 ms) | `REGISTRATION`, synthetic range | 0 |
| Gateway test seller 2 | Telegram, 02:36 | Same test, run again just after the backend restarted with the test bot token at 02:35 (synthetic ID, signed out within 30 ms) | `REGISTRATION`, synthetic range | 0 |
| Account 1 seller | Telegram, 02:44 | Owner session | `REGISTRATION`, Telegram ID outside the synthetic range → **Account 1** | 0 |

### 3.2 Checks

| Check | Result |
|---|---|
| Both owner Telegram identities resolve to their intended seller | **Pass.** Account 1 → the seller it registered; Account 2 → the synthetic website seller |
| Repeated authentication created no duplicate seller | **Pass.** 4 sellers in total, explained in §3.1; 6 Telegram sign-ins created no account; no Telegram account linked to more than one seller, ever; no seller with more than one active link |
| Existing synthetic store keeps its ownership | **Pass.** One store, owner = synthetic website seller, `DRAFT`, version 0 |
| The two owner sellers stay isolated | **Pass.** Account 1's seller owns no store; every Mini App session (10) is bound to a sign-in link of the same seller; audit events carry only the acting seller's own ID |
| Website credentials and email kept after linking | **Pass.** Password changed only at seeding; credential version 1; email verified; the website session created at seeding is still active |
| Enrolment tickets | **0 live.** 3 rows remain (2 consumed, 1 expired unused). Not a full history: expired tickets are deleted whenever a new ticket is issued (`TelegramSellerAuthService`) |
| Audit records | 16 events: `seller.register` ×4, `seller.recovery_email_verified` ×1, `store.created` ×1, `seller.logout` ×3, `seller.telegram_sign_in` ×6, `seller.telegram_link` ×1; all `SUCCESS`; no refused or failed event |
| Audit chain linkage | **Pass.** Sequence 1–16 without gaps; each `prev_hash` equals the previous `hash`; one chain root. The hashes were **not recomputed** (that needs the application's `AuditChainVerifier`) |
| Link alert (E2E-094 "alert sent") | **Pass.** Isolated Mailpit: one message "TeleCart: Telegram sign-in was turned on" to the synthetic address. Mailpit keeps mail in memory; the message is gone after the restart in §5 |

### 3.3 Observation for the security review (not a defect)

Each Telegram launch creates a new Mini App session, and sign-out ends only the session in use. After the session, Account 1's seller had 5 Mini App sessions still `ACTIVE` and 1 `REVOKED`. This matches ADR-035 and the automated test `sessionsExpireWhenIdleOrOldAndSignOutEndsOnlyTheAppSession`. The credentials of the earlier sessions existed only in the memory of closed Mini App windows, and each session ends after 30 minutes idle (24 hours at most, enforced by the database). The question of whether sign-out should end every Mini App session of that seller has been added to the scope of OI-080.

## 4. Normal development environment (agent-verified)

| Check | Result |
|---|---|
| Development database (read-only) | 34 sellers (newest 2026-12-18), **0** Telegram sign-in links, **0** Mini App sessions, **0** audit events since 2026-12-21 01:50 UTC (newest event 2026-12-20 12:14 UTC). Same seller count as recorded in IMP-016 §10 |
| Development `.env` | Last modified 2026-12-18; not changed |
| Bot tokens | The test bot's token differs from the development bot's token (compared in the shell, never printed) |
| Development services | Database and Mailpit healthy, seller gateway 3200 HTTP 200, development backend readiness `UP`, before and after the cleanup |

## 5. Environment cleanup (2026-12-21, about 03:02 UTC)

| Step | Result |
|---|---|
| `scripts/seller-test.sh tunnel-stop` | Tunnel container stopped and removed. The BotFather address of the test bot no longer works until the next session |
| `scripts/seller-test.sh down` | Backend received SIGTERM; log shows "Graceful shutdown complete" and a clean connection pool shutdown. PostgreSQL, Mailpit and seller gateway containers stopped (exit 0) |
| Kept | Volume `telecart-sellertest_telecart-pgdata`; `.seller-test/` with `seller-test.env`, `bot.env` (mode 600), `synthetic-sellers.txt`, `storage/`, the backend jar and its log |
| Not touched | Development containers (`telecart` project), development database, `.env`, development bot, BotFather settings of either bot |
| Not run | `reset` (no data deleted) |

Resume with `scripts/seller-test.sh up`, then `tunnel-start --confirmed` for an owner-confirmed session (PDV2-021 §6.4a).

## 6. What remains open

| Item | State |
|---|---|
| Android (all rows of PDV2-021 §6.4b) | Not tested |
| PDV2-021 §6.4b rows 4, 5, 9–13 and the idle part of row 7 | Not reported on any client |
| Per-device attribution (iOS vs Desktop) | Not recorded; owner observations cover both clients together |
| OI-076 photo checks (PDV2-021 §6.3, steps 5–9 on Android, iOS and Desktop) | Not executed; still blocks photo screens |
| OI-060 reload on the seller app | Not observed |
| OI-080 independent security review | Not arranged |
| OI-081 notice for sellers without email | Open |
| Khmer copy review (OI-055, RD-K07) | Open; owner observed switching only |
| Release gates, legal gate (OI-019), approved terms (OI-057) | Unchanged, closed |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-21 | TASK-014A.2 | Initial record: owner-observed results, read-only database verification, development isolation, cleanup. |
