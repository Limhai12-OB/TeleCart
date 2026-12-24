# TeleCart — PROMPT-016C Implementation Record (Payments, fulfillment and customer messages)

| Attribute | Value |
|---|---|
| Document ID | IMP-027 |
| Version | 1.0.0 |
| Status | Draft — implemented; INTEGRATION_VERIFICATION targeted checks done; not accepted |
| Last updated | 2026-12-25 |
| Baseline | `6cd4718` (CI run 51625412749: API contract job failed on out-of-date generated types, fixed by `de18307`; backend, frontend, end-to-end and security jobs passed; responsive sweep skipped) |
| Branch | `feat/prompt-016c-payments-fulfillment` |
| Related documents | [State machines](../02-workflows/STATE_MACHINES.md) (PROMPT-016C note), [Decision register Checkpoint T](../01-requirements/REQUIREMENTS_DECISION_REGISTER.md), [Functional requirements §3.26](../01-requirements/FUNCTIONAL_REQUIREMENTS.md), [Risks](../00-discovery/RISKS_AND_ASSUMPTIONS.md) (OI-094 to OI-098), [API catalog](../04-technical-design/API_ENDPOINT_CATALOG.md), [IMP-026](PROMPT_016B_IMPLEMENTATION_RECORD.md) |

## 1. Scope and outcome

A confirmed order can now be paid, prepared, handed over and completed. After the seller confirms a pickup order, or the customer accepts a delivery fee, the order becomes payable. For a manual KHQR or bank-transfer order this happens in the same transaction: the payment instructions are snapshotted and a 30-minute payment deadline starts. A cash order instead goes to Cash due.

The customer pays the seller directly, then taps "I have paid", optionally with a transaction reference. The seller verifies the payment manually against a checklist, with the exact amount and currency, or records that it was not received, or records a mismatch. A payment still unresolved at the deadline goes to controlled reconciliation for 24 hours. Cash orders record cash collection separately from fulfillment.

Stock is settled exactly once: at dispatch for delivery orders, and at a verified collection for pickup orders. Collection needs a single-use pickup code, or a written override. An order is completed only when both its payment and its fulfillment conditions hold.

Customers can allow Telegram messages: optional, transactional only, with a View order button. Real delivery stays off.

Not built, as instructed: automatic Bakong or bank checks, payment custody, the returns and refunds module (refund obligations are recorded, not settled), evidence images (OI-076), delivery-provider integration, administrator escalation tooling.

## 2. Execution and agents

Execution mode INTEGRATION_VERIFICATION (AGENTS.md §14c). Agents actually used:

| Agent | Responsibility | Files |
|---|---|---|
| Lead (this session) | Checkpoint T decisions with the owner, contract (OpenAPI, catalog, generated types, API client), migration, gateways, e2e journeys and fixtures, integration, Lead-side review fixes, documentation, commits | `docs/**`, `frontend/packages/api-client/**`, `frontend/e2e/**`, `frontend/scripts/check-contract.mjs`, `infrastructure/telegram/*.Caddyfile`, `backend/src/main/resources/db/migration/V202612250002*`, `scripts/qa.sh`, `.env.example` |
| Agent 1, backend | Payment lifecycle, instructions, verification, deadlines and reconciliation, cash, fulfillment, settlement, pickup codes, customer messaging permission and notices, backend tests; then the review fixes (§6) | `backend/**` (except the migration) |
| Agent 2, frontend | Seller payment and fulfillment actions; customer payment card, progress, pickup code, optional Telegram messages; English and Khmer; unit tests | `frontend/apps/seller-miniapp/**`, `frontend/apps/customer-miniapp/**` |
| Agent 3, reviewer | Independent read-only review after integration (1 high, 4 medium, 11 low findings, §6) | none |

Agents 1 and 2 ran in parallel once the contract was fixed. The reviewer ran after both had finished, and Agent 1 then fixed its findings. Only the Lead committed. `@telecart/telegram` has no `requestWriteAccess` type, so the customer app reads it locally (Agent 2 note).

## 3. Decisions (Checkpoint T, owner-approved 2026-12-25)

| Decision | Content | Implemented now |
|---|---|---|
| RD-T01 (PROMPT-016C §4) | Customer Telegram messages are optional and transactional only, with a View order button only; shopping does not depend on them; My orders is the fallback; sending stops when permission is revoked or the destination is invalid | Yes; real delivery off (§5) |
| RD-T02 | Until uploads are allowed (OI-076): the customer reports a payment without an image, with an optional reference. The seller may verify before any report | Yes |
| RD-T03 | Pickup code: 6 digits, single use, shown only to the customer; 5 wrong entries lock entry for 15 minutes; a written override is audited | Yes |
| RD-T04 | Quote reminder: exactly 30 minutes left queues one reminder (corrects PROMPT-016B, modifies RD-R01) | Yes |

## 4. What was built

**Database** (`V202612250002__payments_fulfillment_messaging.sql`, forward only):
- `customer_order` gains:
  - payment status (SM-05 names) and fulfillment status (SM-06 names)
  - the COMPLETED state
  - payable time, payment deadline and reconciliation deadline
  - fulfillment timestamps and failure fields
  - the encrypted pickup code with its attempt counter and lock
  - cash received
- Checks: a completion guard (Delivered/Collected and Verified/Cash collected, no cash difference), payable and deadline consistency, and the end-reason list.
- New tables, each with RLS and tenant keys:
  - `order_payment_instruction`: the snapshot; account number sealed with its own associated data
  - `order_payment_event`: reports, decisions, expiry, late payments
  - `refund_obligation`: unique per order and reason
  - `customer_messaging_permission`
- Platform settings `payments.online_window_minutes` (30) and `payments.reconciliation_window_hours` (24).
- Ended orders get payment status VOID.

**API**:
- `check-contract`: 235 operations, 235 catalog rows, 134 implemented.
- 16 seller command paths under `payment/*` and `fulfillment/*`. Each takes `expectedVersion` and an Idempotency-Key, and returns the seller order.
- Customer operations:
  - `getPaymentInstructions` and `getPaymentKhqrImage` (no-store)
  - `submitPaymentEvidence`, now a JSON report without an image
  - `get/updateCustomerNotificationPermission`
- `allowedActions` is ordered (payment actions, then fulfillment actions), with up to 12 entries.
- Gateways open exactly these paths. The seller gateway uses a JSON POST regex with a 16 KB limit; the customer gateway limits the payment report to 2 KB and the reads to 1 KB. No upload or evidence route was opened.

**Transitions**: see State machines, PROMPT-016C note. Every command:
- locks the order row, then its reservations, then the stock balances by variant id
- checks the state, version and ownership
- writes the history, audit and outbox events in the same transaction
- stores the idempotent response in that same transaction
- calls no external service inside it

**Payment deadlines job** (every 30 seconds, platform scope for ids only, then each order in its own tenant):
- Payment deadline passed: Reconciliation required, reservations put on hold.
- Reconciliation window ended:
  - Expired: order Expired, reservations Released once.
  - Escalated, if a customer report is undecided.
  - Mismatch cases are only flagged.
- Legacy confirmed-unpaid orders from PROMPT-016B: started in a bounded separate step, at most 20 per run, after the deadline steps.
- After the deadline, verification can wait up to about 30 seconds for this job.

**Inventory settlement**:
- Dispatch, and a verified collection, consume ACTIVE reservations once: on-hand and reserved fall together, with an inventory movement whose unique index blocks a second deduction.
- Confirmation, payment verification and preparation do not touch stock.
- A failed delivery or a return does not restock (inspection is pending; returns come later).
- A mismatch puts reservations on hold (INV-043); expiry releases ACTIVE and held reservations.

**Pickup code**:
- Generated when the order is marked Ready for pickup.
- Encrypted per order, and shown in the customer's order only while it is Ready and unused.
- Never in seller views or Telegram text.
- A wrong entry commits the failure count before the refusal.

**Customer messages**:
- The permission is set from the Mini App after Telegram's write-access prompt (Bot API 6.9 `requestWriteAccess`, checked against official documentation). The destination is taken only from the customer's validated Telegram identity, never from the client.
- At send time the permission is checked again. Messages to a customer who turned messages off, whose destination changed, or whose message is older than 6 hours are dropped and audited.
- A 403 response, or a `my_chat_member` block, marks the customer BLOCKED.
- Notices whose state is already over (for example, payment instructions after verification) are skipped as stale.
- Content: order reference, store, status and amount only; no bank details, addresses or pickup codes.

## 5. Notifications

Customer notices are queued for:
- order submitted
- confirmation or rejection
- quote issued, revised, reminder and expiry
- payment instructions
- payment verified, rejected, reconciliation and expiry
- dispatched and ready for pickup
- completed
- cancellations

Seller notices are queued for a customer payment report, sent only once per undecided report.

Delivery to Telegram stays disabled (`TELECART_TELEGRAM_DELIVERY_ENABLED=false`, the default). Automated tests use synthetic chat ids and a mocked provider. Real permission and delivery behaviour on devices is untested, and exactly-once external delivery is not claimed.

## 6. Independent review (Agent 3) and fixes

| Finding | Severity | Fix |
|---|---|---|
| H1 Unverified or kept-disabled payment details could reach a new instruction snapshot (an older PaymentSettingsService path, now exposed to customers) | High | The destination is built only from the verified history row and refused if the current details differ or a review is open. Re-enabling unchanged details is ACTIVE only when the latest decision was Verified or Reverted; KEEP_DISABLED stays disabled. Tested through the real seller and administrator flow |
| M1 Ready for pickup before verification, including during mismatch and reconciliation | Medium | Preparation and Ready are allowed only while payment is Awaiting payment, Pending verification, Verification failed, Verified or Cash due (FR-FUL-008). The matrix conflict is raised as **OI-094** |
| M2 Queued Telegram messages not re-checked at send time; backlog on enabling delivery | Medium | The permission and destination are checked again at send time; customer messages older than 6 hours are dropped; both are audited |
| M3 Repeated reports could block seller actions (version bumps) and spam notices | Medium | At most one undecided report; no version bump without a status change; the seller notice goes out once |
| M4 Legacy unpaid orders could starve the deadline job | Medium | Separate bounded step after the deadline steps; failed orders are skipped for an hour |
| L1 The actor of a seller's "not received" expiry was recorded as SYSTEM | Low | The actor is passed through |
| L2 Rejection allowed without a report | Low | Rejection only after a report, or Not received during reconciliation |
| L3 `allowedActions` truncated to 4 | Low | Contract limit 12, fixed order |
| L4 A cash difference leaves the order stuck | Low | Shown to the seller (`cashDifference`); workflow open as **OI-095** |
| L5 Mismatch not recordable after a rejection | Low | Allowed from Verification failed (RD-F01) |
| L6 Reservation history showed Active → Released for held reservations | Low | Actual prior state recorded |
| L7 Index filters did not match the job's queries | Low | Migration indexes corrected |
| L8 No body limit on the payment report route | Low | 2 KB |
| L9 Seller and store standing not checked on payment and fulfillment commands | Low | Not changed; existing obligations can be completed. Confirmation needed: **OI-098** |
| L10 Stale customer notices | Low | Skipped as stale and audited |
| L11 Contract status filter lacked COMPLETED | Low | Added to the contract |

## 7. Verification (targeted, INTEGRATION_VERIFICATION)

| Check | Result |
|---|---|
| OpenAPI validation and contract consistency | Passed (235 operations, 235 catalog rows, 134 implemented; generated types up to date) |
| Caddy validate (customer and seller gateways) | Valid |
| Targeted backend set on real PostgreSQL (16 classes), final Lead run after all fixes | **112 passed, 0 failed, 0 errors, 0 skipped**: PaymentFulfillmentIntegrationTest 22, CustomerTelegramNoticesIntegrationTest 8, OrderQuotesReminderTest 4, OrderConfirmationQuoteIntegrationTest 17, OrderRequestIntegrationTest 13, OutboxIntegrationTest 4, ContractRouteConformanceTest 1, ModularityTest 2, ArchitectureRulesTest 3, TelegramInitDataValidatorTest 4, CustomerAuthenticationIntegrationTest 5, TelegramTestBotModeIntegrationTest 2, SellerVerificationIntegrationTest 7, StorefrontAndCartIntegrationTest 9, PaymentReviewAndAdminIntegrationTest 4, SimplifiedFulfillmentAndPoliciesIntegrationTest 7 (Agent 1 reported 116 for the same classes. My count of the surefire reports is 112, and 112 is the recorded figure) |
| Earlier runs | Migration check: a duplicate constraint name failed the first run, renamed. Before the review fixes the same set passed 107/107. The Lead made one review-test timing assumption deterministic: the stale-notice test now re-queues the notice instead of relying on the 15-second background job |
| Seller Mini App unit tests | 67 passed |
| Customer Mini App unit tests | 76 passed |
| Workspace typecheck, lint, Prettier | Passed |
| Chromium real-backend customer suite (`scripts/qa.sh customer`, isolated QA stack) | See §7.1 |
| Linux screenshots (Playwright container, CI method) | First run 66 passed, 3 failed (seller order screens): an empty live-region element added a 16 px gap to orders without payment or fulfillment. This was a product defect, fixed in `OrderProgress.tsx`. Rerun 69 passed against the **unchanged** baselines; no baseline updated |
| Gitleaks | Run on each commit's staged diff |
| Dependencies | No dependency changes (no `pom.xml`, `package.json` or lockfile change); OSV and pnpm audit not rerun locally, CI security job runs them |

Mandatory scenarios (PROMPT-016C §17), covered by `PaymentFulfillmentIntegrationTest`, `CustomerTelegramNoticesIntegrationTest` and `OrderQuotesReminderTest`, on real PostgreSQL where transactional:
- Payment and fulfillment:
  1. Pickup confirmation creates instructions.
  2. Quote acceptance creates instructions.
  3. The deadline starts when the order becomes payable.
  4. A correct verification progresses the order.
  5. A wrong amount, currency or recipient cannot be verified.
  6. Unresolved payments go to reconciliation.
  7. Unpaid expiry releases reservations once.
  8. A late payment does not complete an expired order (refund obligation).
  9. Cash orders need no advance payment.
  10. Cash completion needs both collection and fulfillment.
  11. Dispatch deducts once, atomically.
  12. Pickup needs a valid code before settlement.
  13. Duplicate fulfillment requests do not deduct twice.
  14. Concurrent fulfillment and cancellation stay consistent.
  15. Unauthorized seller and customer access is refused.
  16. Instructions are unchanged by later store-setting changes.
  17. A failed delivery does not restock.
  18. The completion timestamp comes from the server.
- Messaging:
  19. A declined permission does not block checkout.
  20. An authorized destination receives the mocked notice.
  21. A revoked or invalid permission stops delivery.
  22. Another customer's destination cannot be substituted.
  23. A provider failure rolls nothing back.
  24. Exactly 30 minutes left gives the RD-T04 reminder.
  25. Obsolete reminders are suppressed.

### 7.1 Chromium real-backend runs (first failures recorded)

| Run | Result | Cause and action |
|---|---|---|
| 1 | 59 passed, 7 failed, 22 skipped | Test defects: (a) `seller-orders.spec.ts` still expected no actions after a pickup confirmation (016C adds them); (b) an encoded-separator probe sat in the strict-404 list although the gateway correctly answers 400 (moved to the traversal test, which accepts 400/404); (c) the new journey looked for the account number as text, but it is in a read-only copy field (now asserts the field value); (d) a page reload replayed the signed launch data, which is refused by design (the test now reopens the Mini App) |
| 2 (after the review fixes) | 62 passed, 4 failed, 22 skipped | (e) The action order changed by design (M1/L3), expectation updated. (f) The e2e fixture that activates an online method did not close its open payment review, so H1 now correctly refused confirmation (409). The test-only fixture now marks the review verified |
| 3 | 64 passed, 2 failed, 22 skipped | (g) The journey filled the first field labelled "reference", the read-only payment reference, and timed out. It now targets the report form's own field |
| 4 | 64 passed, 2 failed, 22 skipped | (h) The wait after "Send to the seller" matched text already on the page, so the check ran before the report was saved. It now waits for the form to close and the "Waiting for the seller" status |
| 5 | **66 passed, 0 failed, 22 skipped** | Both new journeys (bank transfer with delivery; cash at pickup with code) pass in the mobile and desktop projects. The 22 skips are the same Firefox/WebKit-only and suite-gated tests skipped in earlier milestones |

No product assertion was weakened. The `OrderProgress.tsx` gap fix (§7) came after run 5 and only changes orders that show neither card; the Linux screenshot run covers it.

### 7.2 Deferred (not run, not claimed)

- Full backend suite; full frontend suite.
- Firefox and WebKit suites (the 5 real-backend failures of IMP-025 §7.3 remain open).
- Accessibility suite and nine-viewport sweep beyond what CI runs.
- New screenshots for the payment and fulfillment screens: no baselines added, per PROMPT-016C §18.
- Visual review of 320–430 px, dark mode and the Khmer layout of the new cards (Agent 2 did not check these).
- Real Telegram devices; real bot delivery; independent security review (OI-080).

## 8. Limitations

- Evidence images are not accepted (OI-076); verification relies on the seller checking their own account.
- KHQR image instructions appear only when the verified configuration has an image object.
- No administrator tooling for escalated reconciliations (OI-097); escalated orders keep their stock on hold until the seller decides.
- No cash-difference resolution (OI-095).
- Refund obligations are recorded but not settled. Returned undelivered goods use the full amount paid until the refunds milestone applies the delivery-fee rule (OI-096).
- Seller restriction or store suspension does not block payment and fulfillment of existing orders (OI-098, needs confirmation).
- Ready for pickup is allowed before payment verification, following FR-FUL-008; the matrix conflict is OI-094.
- PICKUP_CODE_INVALID does not tell the seller how many attempts remain, and the lock response carries no unlock time.
- Seller-side "order cancelled" and "order completed" domain events are not emitted (no consumer exists yet).
- Khmer is provisional (OI-055).

## 9. Device checks to add to the owner checklist (not run)

On Telegram iOS, Android and Desktop:
- **Customer:**
  - Allow or decline updates once (no second prompt after a decline); turn updates on later in the order.
  - See the bank or KHQR instructions, copy the account number and reference, report "I have paid", and see the waiting state.
  - See the pickup code only while the order is Ready.
- **Seller:**
  - Verify a payment with the checklist; record a wrong amount (mismatch); record "not received" after the deadline.
  - Prepare, dispatch and mark delivered, or mark Ready and enter the pickup code, including a wrong code and the lock.
  - Record cash.
  - See the order completed on both sides.
- **With real bot delivery separately authorized:** the View order button opens the right order, and a blocked bot stops further messages.

## 10. Background process and environment status

Recorded in the completion report from an actual check.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-25 | PROMPT-016C | Initial record. |
