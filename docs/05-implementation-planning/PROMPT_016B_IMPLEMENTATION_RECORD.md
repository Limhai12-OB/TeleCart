# TeleCart — PROMPT-016B Implementation Record (Seller orders and delivery quotes)

| Attribute | Value |
|---|---|
| Document ID | IMP-026 |
| Version | 1.0.0 |
| Status | Draft — implemented; INTEGRATION_VERIFICATION targeted checks done; not accepted |
| Last updated | 2026-12-24 |
| Baseline | `7a9f60e` (CI run 51585568813 passed; responsive sweep skipped) |
| Branch | `feat/prompt-016b-seller-orders-quotes` |
| Related documents | [Order management workflow](../02-workflows/ORDER_MANAGEMENT_WORKFLOW.md), [State machines](../02-workflows/STATE_MACHINES.md), [Decision register Checkpoints P, Q, R, S](../01-requirements/REQUIREMENTS_DECISION_REGISTER.md), [Risks](../00-discovery/RISKS_AND_ASSUMPTIONS.md), [Database schema](../04-technical-design/DATABASE_SCHEMA_SPECIFICATION.md), [API catalog](../04-technical-design/API_ENDPOINT_CATALOG.md), [IMP-025](PROMPT_016A_IMPLEMENTATION_RECORD.md) |

## 1. Scope and outcome

Sellers manage order requests in the Seller Mini App's new **Orders** tab: they confirm a pickup request, send a delivery fee for a delivery request, change it at most twice before the customer answers, or reject a request with a reason. Customers see the latest fee, the total and the exact expiry under My orders and accept or decline it; unanswered fees expire and release the reserved stock. A customer can have at most 5 open requests per store (RD-S01).

Not built, as instructed (PROMPT-016C and later): payment instructions, payment deadlines and verification, cash handling, preparation, dispatch, pickup, completion, returns, refunds, uploads, delivery integrations, deployment. A **Confirmed** order keeps its reservation and has no payment deadline yet; publication stays gated by OI-019, so no live order can reach that state. Nothing here is accepted by the owner, and nothing was tested on a real Telegram client. The ordering system is **not production-ready**.

## 2. Execution and agents

Execution mode INTEGRATION_VERIFICATION (AGENTS.md §14c). Agents actually used, with exclusive file ownership:

| Agent | Responsibility | Files |
|---|---|---|
| Lead (this session) | Plan, contract (OpenAPI, catalog, generated types, API client), migration, gateway and e2e tests, visual fixtures and baselines, integration, review fixes, documentation | `docs/**`, `frontend/packages/**`, `frontend/e2e/**`, `frontend/scripts/**`, `scripts/qa.sh`, migration |
| Agent 1, backend | Seller order service, quotes, customer decisions, expiry and reminders, OI-093 limit, outbox changes, seller notices, gateways, backend tests | `backend/**`, `infrastructure/telegram/*Caddyfile` |
| Agent 2, frontend | Seller Orders tab, list, detail, actions; customer quote screen and states; English and Khmer; unit tests | `frontend/apps/seller-miniapp/**`, `frontend/apps/customer-miniapp/**` |
| Agent 3, reviewer | Independent read-only review after integration (10 findings, §6) | none |

Agents 1 and 2 ran in parallel after the contract was fixed; the reviewer ran after both finished. Only the Lead committed.

## 3. Decisions

| Decision | Recorded in | Implemented now |
|---|---|---|
| RD-S01 (OI-093): at most 5 open requests per customer per store, platform setting, atomic with creation | RDR Checkpoint S; OI-093 resolved | Yes |
| RD-P02 (OI-085): versions 2 and 3 only; only the latest open version can be accepted | Checkpoint P | Yes |
| RD-P03 (OI-086): seller notices with View order only | Checkpoint P | Yes (accepted, declined and expired notices added) |
| RD-Q01 (OI-087): expiry `min(issued + 2 h, v1 issued + 4 h)` | Checkpoint Q | Yes |
| RD-Q02 (OI-088): one reminder 30 minutes before expiry, cancelled when obsolete | Checkpoint Q | Scheduled, cancelled and checked; **not sent** (no customer destination, §5) |
| RD-R01 (OI-092): 30 minutes or less left at issue → no separate reminder | Checkpoint R | Yes (exactly 30 minutes → none) |
| RD-Q05 (OI-091): tabs Home, Products, Orders, Stock; store settings under Home | Checkpoint Q | Yes |

## 4. What was built

**Database** (`V202612250001__order_confirmation_quotes.sql`, forward only): order states AWAITING_ACCEPTANCE, CONFIRMED and REJECTED; `confirmed_at`, `quote_expires_at`, `rejection_reason`; table `order_quote` (versions 1–3, immutable amounts, one open version per order, window and reminder checks, row-level security, no delete grant); open-request index; setting `orders.max_pending_per_customer` = 5. Existing rows stay valid. Details: [database schema](../04-technical-design/DATABASE_SCHEMA_SPECIFICATION.md), PROMPT-016B note.

**API** (contract and catalog updated, `check-contract` 229 operations, 113 implemented): `acceptOrder` (pickup confirm), `rejectOrder` (reason, note), `createOrderQuote`; customer `acceptOrderQuote`, `declineOrderQuote`; quotes, deadlines, `allowedActions`, `version` and `endReason` in the views; `PENDING_ORDER_LIMIT` on submission. Seller actions require an `Idempotency-Key` and `expectedVersion`; the stored response commits in the same transaction as the change. Customer decisions are idempotent by state (repeating the same decision on the same version returns the order).

**Transitions** (all on the locked order row; history, audit and outbox event in the same transaction; no external call inside it): see [State machines](../02-workflows/STATE_MACHINES.md), PROMPT-016B note. Reservations are released exactly once and only on Rejected, Expired and Cancelled; on-hand stock never changes. Lock order in every transition: order → quote → reservations → balances → outbox; checkout takes cart → `store_customer` → balances.

**Open-request limit**: inside the submission transaction, after the cart lock, the customer's `store_customer` row is created if missing and locked, then open requests are counted. A retry of a created request returns it before the check. Refusal: 409 `PENDING_ORDER_LIMIT` with the limit; the customer is pointed to My orders and keeps the cart.

**Reminders**: an outbox row `ordering.quote.reminder_due` due at `remind_at`, written only when more than 30 minutes remain; cancelled (`CANCELLED_OBSOLETE`) by every exit from the version; claimed by the application clock, never before it is due; acted on only if the version is still the latest open one and unexpired.

**Gateways**: seller `POST …/orders/{uuid}/(acceptance|rejection|quotes)` with JSON and the 64 KB limit; customer `POST …/orders/TC-XXXXXXXX/(quote-acceptance|quote-decline)`. Nothing broader, no upload route.

**Seller Mini App**: tabs Home, Products, Orders, Stock (the Store tab's destinations are on Home); list with filters (All, Waiting for you, Waiting for customer, Confirmed), count and deadlines in Cambodia time; detail with actions shown only from `allowedActions`, a fee form with exact decimal preview and the 2-hour and revision rules, rejection with reasons, quote history and order history. **Customer Mini App**: fee card with products, fee, total, estimate and expiry; accept, decline with confirmation; replaced versions shown without actions; labels and explanations for every state and end reason; the limit message at checkout.

## 5. Notifications

Seller Telegram notices (existing relay, View order only): new request, cancelled, expired (PROMPT-016A), and now quote accepted (with the confirmed total), quote declined and quote expired. No phone number or address in the message; the new Khmer text is provisional (OI-055).

Customer events (confirmed, rejected, fee sent or changed, reminder) are written to the outbox and completed by a worker that records `NO_CUSTOMER_DESTINATION`: TeleCart has no customer Telegram messaging permission or destination yet, so **nothing is sent to customers** and no delivery is claimed. The Customer Mini App shows the status and deadline (FR-NOTIF-015 fallback). Sending customer messages needs a separately approved customer-messaging capability (customer bot permission and destination); recorded as a limitation, not invented here.

## 6. Independent review (Agent 3) and fixes

No critical or high findings. Fixed by the Lead:

| # | Severity | Finding | Fix |
|---|---|---|---|
| 1 | Medium | Seller told the rejection note goes to the customer; it is seller-only | Field relabelled "Note for your records (not shown to the customer)" in English and Khmer; backend message aligned |
| 2 | Medium | Seller action response stored outside the action's transaction (a crash after commit would break the replay) | Seller actions use `executeAtomically`; the response commits with the change |
| 3 | Low–medium | Another consumer's failing event could delay a reminder | Per-order ordering in the outbox claim now applies within the consumer's own event types |
| 4 | Low | Reminder could be claimed early if the database clock runs ahead | Reminders claimed by the application clock only; ordinary notices by the database clock |
| 5 | Low | Rejection accepted after a passed deadline (end reason would be SELLER_REJECTED instead of an expiry); REJECT shown to locked-down sellers | `reject` refuses with `CONFIRMATION_DEADLINE_PASSED` or `QUOTE_EXPIRED`; `allowedActions` mirrors the lockdown rule; regression test added |
| 6 | Low | Seller error text said the request had ended before the expiry job ran | Text: "closes automatically in a moment" |
| 7 | Low | Ended delivery orders showed "fee to be confirmed" | Shows "—" |
| 9 | Low | Action component keyed by version only | Keyed by order and version |
| 10 | Low | Inaccurate comment in `OutboxWriter.cancelPending` | Corrected |

Not changed: **8** (the seller's fee preview ignores discounts): no discount exists in the product; to be revisited when discounts are built.

## 7. Verification (targeted, INTEGRATION_VERIFICATION)

| Check | Result |
|---|---|
| OpenAPI validation and contract consistency | Passed (229 operations, 229 catalog rows, 113 implemented; generated types up to date) |
| `OrderConfirmationQuoteIntegrationTest` (real PostgreSQL) | 17 passed, 0 failed (after the review fixes; the new deadline test failed twice first, both test defects: an idle seller session lock and the session's maximum lifetime) |
| `OrderRequestIntegrationTest` | 13 passed |
| `StorefrontAndCartIntegrationTest` | 9 passed |
| `OutboxIntegrationTest` | 4 passed |
| `ContractRouteConformanceTest` | 1 passed |
| `ModularityTest`, `ArchitectureRulesTest` | 2 and 3 passed |
| Seller Mini App unit tests | 48 passed (5 files) |
| Customer Mini App unit tests | 55 passed (5 files) |
| Typecheck, lint, format | Passed |
| Linux screenshots (CI container) | First run 61 passed, 8 failed (4 new screens without baseline, 4 intentionally changed order screens); 8 regenerated and each inspected (§7.2); then 69 passed |
| Chromium real-backend customer suite (`scripts/qa.sh customer`) | First run: 59 passed, 3 failed, 22 skipped. Failures were test expectations of PROMPT-016A (old status label; order-action routes expected closed), corrected, and new gateway checks added. Rerun after the review fixes: **62 passed, 0 failed, 22 skipped** (the skips are the desktop-only gateway and layout specs in the mobile project, as before) |

Mandatory scenarios (PROMPT-016B §12) covered by the integration test: 1 pickup confirm; 2 reject releases once; 3 delivery quote; 4 accept latest; 5 replaced quote refused; 6 two revisions, third refused; 7 four-hour cap; 8 short revision without reminder; 9 exactly 30 minutes none, 31 minutes one; 10 obsolete reminders cancelled; 11 expiry releases once; 12 acceptance against expiry, one outcome; 13 confirmation against cancellation, one outcome; 14 five allowed, sixth refused; 15 concurrent submissions within the limit; 16 retry at the limit without a slot; 17 terminal orders free capacity; 18 limits per customer and per store; 19 cross-customer and cross-store access denied. Scenario 20 (screens reflect the server's states): unit tests of both apps and the two new Chromium real-backend journeys (`e2e/seller-orders.spec.ts`).

Scenario 15 note: two submissions by the same customer to the same store already queue on the cart lock, so the losers see an empty cart; the test then refills the cart and checks the limit refuses.

### 7.1 Chromium rerun

62 passed, 0 failed, 22 skipped, including both new `seller-orders.spec.ts` journeys in the mobile and desktop projects (pickup confirm and reject with reservation checks; fee, revision, refused old version, refused other customer, acceptance in the Customer Mini App) and the extended customer and seller gateway checks.

### 7.2 Screenshots inspected

`seller-app-orders` (filters, count, deadlines, new tabs), `seller-app-order` (Khmer, fee and reject actions), `seller-app-order-quoted` (light English and dark Khmer: actions, quote history with Open and Replaced), `customer-order` (label "Waiting for the store", both themes), `customer-order-quote` (fee card, accept and decline, replaced version, both themes). The fixed customer tab bar appears mid-image in full-page captures, exactly as in the earlier approved baselines; it is a capture effect, not a layout defect.

### 7.3 Deferred (not run, not claimed)

Full backend suite; full frontend suite; Firefox and WebKit suites (the 5 real-backend failures of IMP-025 §7.3 remain open); accessibility suite and nine-viewport sweep beyond what CI runs; real Telegram devices; independent security review (OI-080). CI runs the mandatory jobs on push.

## 8. Limitations

- Customers receive no Telegram messages (§5); they must open My orders.
- Confirmed orders hold their reservation with no payment deadline until PROMPT-016C.
- The seller's fee preview ignores discounts (none exist).
- Open-request limit residual risk: 5 open requests per customer per store, each holding stock up to 24 h plus the 4-hour quote window; several Telegram accounts multiply this (OI-093 note).
- Khmer is provisional (OI-055); the seller notice Khmer text is new.
- Caddyfiles were not validated with a local Caddy binary; the gateway behaviour is covered by the real-backend gateway tests.

## 9. Device checks to add to the owner checklist (not run)

On Telegram iOS, Android and Desktop: open Orders from the tab bar; filter; confirm a pickup request; send, change and change again a delivery fee (third change refused); reject with "Other" and a note; as the customer, accept the latest fee and see an older one refused; decline; let a fee expire; reach the open-request limit; Khmer and dark theme on each screen; Telegram back button from an order.

## 10. Background process and environment status

Recorded in the completion report from an actual check.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-24 | PROMPT-016B | Initial record. |
