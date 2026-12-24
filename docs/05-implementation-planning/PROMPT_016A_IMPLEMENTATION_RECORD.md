# TeleCart — PROMPT-016A Implementation Record (Checkout, order requests and stock reservation)

| Attribute | Value |
|---|---|
| Document ID | IMP-025 |
| Version | 1.1.0 |
| Status | Draft — implemented; integration verification complete (PROMPT-016A.1); Firefox/WebKit reruns deferred; not accepted |
| Last updated | 2026-12-24 |
| Baseline | `180f92a` (CI run 51492253214 passed) |
| Branch | `feat/prompt-016a-checkout-orders` |
| Related documents | [Order management workflow](../02-workflows/ORDER_MANAGEMENT_WORKFLOW.md), [Shopping workflow](../02-workflows/CUSTOMER_SHOPPING_WORKFLOW.md), [State machines](../02-workflows/STATE_MACHINES.md), [FR §3.25](../01-requirements/FUNCTIONAL_REQUIREMENTS.md), [RTM §9.9](../01-requirements/REQUIREMENTS_TRACEABILITY_MATRIX.md), [Decision register Checkpoint R](../01-requirements/REQUIREMENTS_DECISION_REGISTER.md), [PDV2-021 §6.4h](../07-product-design-v2/SELLER_MINI_APP_READINESS.md), [IMP-024](PROMPT_015_IMPLEMENTATION_RECORD.md) |

## 1. Scope and outcome

Customers can go from their cart to checkout, choose one of the store's ways to receive the order, give contact details, state how they plan to pay, review and send an order request. The request and its stock reservation are created in one transaction; the seller has 24 hours to confirm; the customer can see and cancel the request while it waits; unconfirmed requests expire and release their stock. The seller gets one Telegram notice (View order only) and a read-only list and detail in the Seller Mini App.

Not built, as instructed (PROMPT-016B and 016C): seller confirmation and rejection, delivery quotes, revisions, acceptance, quote expiry and reminders, payments, verification, cash handling, dispatch, pickup, completion, returns, refunds, uploads, deployment. Nothing here is accepted by the owner, and nothing was tested on a real Telegram client. The ordering system is **not production-ready**.

## 2. Decisions

| Decision | Recorded in | Implemented now |
|---|---|---|
| RD-R01 (OI-092, option A): a revision with 30 minutes or less left gets no separate reminder; the revision message states the expiry time | RDR Checkpoint R (with boundary, scheduler behaviour and examples), FR-ORDER-024 (refined 2), OI-092 resolved | No (PROMPT-016B) |

New open issue **OI-093**: order requests can hold stock without a purchase; caps on open requests or cool-downs need an owner decision (proposals in the risk register). No hard limit was added.

Interpretation recorded for review (not a new rule): exactly 30 minutes left counts as "no separate reminder", because the reminder would coincide with the revision message (RDR Checkpoint R).

## 3. Existing implementation audit

| Capability | Before | Now |
|---|---|---|
| Cart, catalog snapshots, public store | Implemented (PROMPT-015) | Reused; cart gains a submission lock and line removal |
| Inventory balances, ledger, row locks | Implemented (IM3, 014C) | Reused; reservation and release added (`OrderReservations`) |
| Idempotency records | Implemented (D-16) | Reused; new atomic variant stores the answer inside the order transaction |
| Outbox, Telegram message queue, bot links | Implemented | Reused for the seller notice |
| Audit, tenant transactions, row-level security | Implemented | Reused |
| Ordering module | Declared, empty | Implemented (checkout, orders, expiry, seller view) |
| Customer orders, checkout screens | Missing | Implemented |
| Backend rate limits | Missing (IMP-024 §7) | Implemented (provisional values) |
| Cross-browser published-store fixture | Missing (no database client in the container) | Fixed (§8) |

Module rules (Spring Modulith): ordering may use audit, cart, catalog, identity, inventory, platform, seller and store; telegram may use ordering (for the notice). `ModularityTest` passes.

## 4. What was built

**Backend.** Migration `V202612240001__order_requests.sql` (forward only): `store_customer`, `customer_order`, `order_line`, `order_status_history`, `inventory_reservation`, the reservation ledger guard and the 24-hour setting. Services: `CheckoutService` (review and submission), `CustomerOrderService` (list, detail, cancel), `OrderTransitions`, `OrderExpiry` (scheduled job), `OrderNotices` and `OrderNoticeRelay` (seller notice), `OrderReservations` (inventory), `StoreCheckoutTerms` (one rule for "taking orders"), `RequestRateLimits` with a public-read interceptor.

**API** (contract updated, generated client regenerated): `quoteCheckout`, `submitCheckout`, `listCustomerOrders`, `getCustomerOrder`, `cancelPendingOrder`, `listOrders`, `getOrder` (read only). Gateways: exact customer routes and methods added; the seller gateway opens only GET on the order list and detail.

**Customer Mini App.** Checkout, Order request and My orders screens; third tab "My orders"; "Continue to checkout" in the cart.

**Seller Mini App.** Home card "n requests waiting for you"; read-only order list and detail (no actions); stock history labels for reservations and releases.

## 5. Transaction, reservation, idempotency and expiry semantics

- **Submission.** The body is validated first (no transaction). Then one transaction: lock the customer's cart for the store, re-read the store's terms (published, seller in good standing, an enabled method with an eligible payment method, current policy), recalculate every line from the catalog, compare with the reviewed lines and subtotal (CART_CHANGED, PRICE_CHANGED), lock the stock rows in SKU id order, check availability, write order, lines, reservations, ledger, history, audit and the outbox event, remove the submitted cart lines, store the idempotent answer, commit. Any refusal rolls back everything; no notice exists for a rolled-back order; nothing external is called inside the transaction.
- **Reservation.** `reserved` rises, `on_hand` does not; available = on hand − reserved. Release lowers `reserved` once (unique ledger movement per reservation and type).
- **Idempotency.** The key is bound to customer, store, operation and the request fingerprint; the same key with the same body returns the first answer (also after a lost response); with a different body it is refused; the order's `submission_key` is a second unique guard. The customer app keeps one key per reviewed request in session storage and reuses it on retry.
- **Expiry.** The deadline is stored at creation (24 hours, platform setting). A job every 30 seconds selects due requests and expires each in its own tenant transaction with a row lock and a recheck, so concurrent workers produce one transition and one release; restarts lose nothing.
- **Cancellation.** The customer may cancel only while the request waits; optional reason code; state-conditional (a repeat returns the cancelled order); release once; seller notice event.
- **Rate limits.** Public reads 120 a minute per network prefix; customer calls 120 a minute per customer (every submission attempt counts); new order requests 5 a minute per customer and 60 a minute per network prefix; 429 with `Retry-After`; nothing persisted, no lockout. Values provisional (OI-036). Forwarded addresses are trusted only from configured proxies.

## 6. Seller notice

Sent after commit through the outbox to the seller's verified bot link only, in the seller's language, with minimal data (no phone, address or note) and no action buttons except an optional View order button. The button is added only when `TELECART_TELEGRAM_SELLER_APP_URL` is an HTTPS address; otherwise the message is text only and points to the bot menu, so no broken link is ever sent. Without a bot link nothing is sent and the refusal is audited. Customer expiry and cancellation notices are recorded events, delivered in PROMPT-016B. Automated tests use synthetic bot links; no real bot messaging was enabled.

## 7. Verification

Results are filled in at the end of the milestone (§7.1). First-run failures are recorded even when a rerun passed.

### 7.1 Results

| Check | Command | Result |
|---|---|---|
| Backend, new tests | `./mvnw test -Dtest=OrderRequestIntegrationTest` | Run 1: 11 failed (fixture: policy answer 200 not 201); run 2: 3 failed (test defects); run 3: 2 failed (notice language, shared database count); run 4: 11 passed. Later additions: rate limits (found D1), store without payment method (found D2): **13 passed** |
| Backend, full suite | `./mvnw test` | Run 1 (before D1, D2): **249 passed, 0 failed, 0 skipped**; final run (after D1–D3): **251 passed, 0 failed, 0 errors, 0 skipped** (58 classes) |
| Frontend unit | `pnpm test` | First run: 3 failed (two test defects, one outdated home text); final (after D3, D4): **35 files, 419 passed** |
| Typecheck, lint, format | `pnpm typecheck`, `pnpm lint`, `pnpm format:check` | First lint: 8 errors (effects, memo, non-null assertions, radio labels), fixed; final: clean |
| Builds and separation | `pnpm build`, `pnpm check:bundles` | Pass |
| Contract | `pnpm contract:validate`, `pnpm contract:check-types` | Valid; 226 operations, 108 implemented; types up to date |
| Real backend, Chromium (customer suite) | `scripts/qa.sh customer` | Run 1: 52 passed, **6 failed** (test URL defect; D2), 22 skipped; run 2: 50 passed, **8 failed** (D3; two test defects: a text matched twice, a stock change without a reason), 22 skipped; run 3: 54 passed, **4 failed** (test defects: the reopen reused signed launch data, which the server refuses as a replay; two texts matched twice), 22 skipped; run 4: **58 passed, 0 failed, 22 skipped** |
| Visual and layout (stubbed, nine viewports) | `scripts/qa.sh visual` | **390 passed, 0 failed, 364 skipped** (screenshot comparisons run only on Linux); ran before D4 and the fixture's cancel flag |
| Accessibility (axe, stubbed) | `scripts/qa.sh a11y` | Run 1 (before D4): **156 passed, 0 failed, 156 skipped**; rerun after D4: see the row below |
| Linux screenshots (Playwright container, CI method) | `visual.spec.ts --grep "screenshot: "` | Run 1: 59 passed, **6 changed** (expected: cart, customer home, seller Home ×3), 7 new; inspection found D4 and a fixture gap (the sample pending order lacked the cancel flag, so the cancel button was missing from its screenshot); run 2 after the fixture fix, run 3 after D4: same 6 changed, 7 new; every changed and new image inspected and adopted (6 updated, 7 added); run 4: **65 passed, 0 failed** |
| Accessibility rerun after D4 | `scripts/qa.sh a11y` | **156 passed, 0 failed, 156 skipped** |
| Firefox and WebKit, stubbed | `frontend/e2e/cross-browser/run.sh stub` | **702 passed, 0 failed, 0 flaky, 334 skipped** on the first run (22.7 min) |
| Firefox and WebKit, real backend | `frontend/e2e/cross-browser/run.sh real` | Run 1: Chromium setup suite 58 passed, 22 skipped. **real-desktop phase did not run**: `pnpm install` crashed with a segmentation fault inside the container (infrastructure). real-phone: 31 passed, **1 failed**, 2 skipped; the storefront and checkout journeys passed in Firefox and WebKit (first real-backend run there). The failure: Firefox phone, website password reset (`identity.spec.ts`): after "Sign out" the button stayed disabled and no sign-out request reached the preview proxy (`proxy.log`): the known intermittent Firefox request stall; code untouched by this milestone. sensitive: 14 passed, **1 failed**: WebKit desktop, website recovery-email change: the server accepted the change (200, proxy log), but "Recovery email changed." was not shown within 5 s; code untouched by this milestone; cause not established. Reruns: deferred (§7.3) |
| Firefox and WebKit, real backend: desktop phase rerun | `run.sh real -- <real-desktop selection>` | Chromium setup 58 passed, 22 skipped; desktop: 79 passed, **3 failed**, 4 skipped; the storefront and checkout journeys ran in Firefox and WebKit desktop (one Firefox storefront journey among the failures). All three are 30 s timeouts: Firefox draft-store privacy check (acceptance), Firefox storefront journeys 10–14 and 16 (the `seller` fixture's `GET /seller/auth/session` got no answer), WebKit publication readiness (acceptance: `POST /seller/stores/{id}/products` got no answer). The two API requests were sent by Playwright's Node client (no browser) and **never reached the preview proxy** (`proxy.log`): the known intermittent stall, located in the test proxy path, cause not established. Targeted reruns: deferred (§7.3) |
| Dependency audit | `pnpm audit` | No known vulnerabilities (dependencies unchanged in this milestone: `pnpm-lock.yaml` and `pom.xml` untouched) |
| Known-vulnerability scan | CycloneDX SBOM regenerated (the offline attempt is refused by the plugin, so it ran online), then OSV-Scanner v2.8.0 on the SBOM and the lockfile (CI method) | **No issues found** (exit 0); `tomcat-embed-core` 11.0.30, Spring Boot 4.2.1 unchanged; no suppression or exclusion |

### 7.2 Defects found and fixed

| # | Found by | Kind | Description | Fix | Regression evidence |
|---|---|---|---|---|---|
| D1 | New rate-limit integration test | Product | An order request with no body returned 500 (a null method was checked against an immutable list) | Null method refused with 422 | `OrderRequestIntegrationTest` (rate limits) |
| D2 | Real-backend Chromium run 1 | Product | The cart reported "taking orders" for a published store with no payment method for any of its ways to receive, so "Continue to checkout" led to a refusal | Cart, storefront and checkout use one rule (`StoreCheckoutTerms.refusal`), which now requires an enabled method with an eligible payment method | `OrderRequestIntegrationTest` (store without payment method), `StorefrontAndCartIntegrationTest` |
| D3 | Real-backend Chromium run 2 (after D2) | Product (regression from D2) | The product page used the cart's "taking orders" flag to allow adding, so after D2 a published store without a usable payment method blocked adding to the cart, although customers may keep items while a store takes no orders | Adding depends on the published status only; the flag only gates checkout | New unit test `shop.test.tsx` (fails on the old code, passes on the fix) |
| D4 | Linux screenshot inspection | Product | Customer order times in Khmer showed English month names ("Dec 25, 10:00 AM"): a separate formatter relied on the browser's Khmer locale data, which the engine lacks | The customer order screens use the shared Cambodia-time formatter (`formatDateTime`, Khmer month names, 24-hour time) | New unit test `orders.test.tsx` (Khmer month, no "Dec"); Linux screenshots |

Test and fixture defects (no product change): policy POST answers 200; the store must be published before reading the cart; the customer must sign in again after the clock moves 24 hours; the seller notice needs a bot link; other tests share the database (no global count); unit test mocks without the problem content type; the double-tap test now taps while the request is on its way; the checkout journey used `/products/{id}` instead of `/p/{id}`; "No delivery fee" also matched the pickup note; a stock change needed a reason; a reopen must use fresh signed launch data.

### 7.3 Execution mode change and deferred verification (PROMPT-016A.1)

On 2026-12-24 the owner changed the strategy: this milestone finishes in INTEGRATION_VERIFICATION mode (AGENTS.md §14c). The mandatory checks are complete and still valid (no source file changed after them):

| Mandatory area | Evidence |
|---|---|
| Atomic order creation, rollback, reservation and release, concurrent submissions, idempotency (scenarios A–G) | `OrderRequestIntegrationTest`, 13 passed on real PostgreSQL, inside the final full backend run |
| Customer and store isolation, authorization, expiry and cancellation | Same class, plus the gateway boundary tests in the real-backend Chromium customer suite (58 passed, run 4) |
| Compilation, type checking, architecture | Full backend suite 251 passed (includes `ModularityTest` and `ArchitectureRulesTest`); `pnpm typecheck`, `pnpm lint`, `pnpm format:check` clean; frontend unit 419 passed |

**Deferred, not passed:**

- The targeted Firefox/WebKit reruns of the five failed real-backend tests (Firefox phone password reset; WebKit desktop recovery-email change; Firefox draft-store privacy; Firefox storefront journeys 10–14 and 16; WebKit publication readiness). The rerun was stopped during its setup stage, before any of these tests ran. Their first failures stand as recorded in §7.1: three are attributed to the known intermittent stall (requests that never reached the preview proxy), and the recovery-email one has no established cause. None of their code changed in this milestone.
- Any further investigation of the intermittent request stall (cause not established; not claimed resolved).
- The stubbed visual layout suite ran before D4 and the fixture's cancel flag; the Linux screenshots and the accessibility suite were rerun after them, the stubbed layout suite was not.

## 8. Cross-browser fixture remediation

`frontend/e2e/cross-browser/run.sh real` now installs the PostgreSQL client inside the Playwright container (real mode only) and points the published-store fixture at the throwaway `telecart-qa` database through its host port with that database's own superuser; the development database is never reachable this way. The storefront and checkout journeys are added to the Firefox and WebKit real-backend phases. Result: the journeys ran in Firefox and WebKit, phone and desktop; all passed except Firefox desktop storefront journeys 10–14 and 16, which hit the intermittent stall (§7.1, §7.3).

## 9. Limitations

- No real-device result: PDV2-021 §6.4h C1–C13 pending on iOS, Android and Desktop.
- Publication stays gated (OI-019); automated journeys use the test-only database fixture on throwaway databases.
- Rate-limit values are provisional (OI-036); limits are per instance (in memory), so several backend instances would each allow the full limit.
- OI-093: no cap on open requests per customer.
- Customer bot notices for expiry and cancellation are not delivered yet.
- Low-stock evaluation on reservation is not done (alerts deferred).
- Khmer strings are provisional (OI-055).
- Firefox/WebKit: five real-backend failures are not rerun (§7.3).

## 10. Background process and environment status

Checked 2026-12-24 before the final commit:

- Before the work: no TeleCart process running; development stack and seller test environment stopped.
- Started and finished during the work: backend suites, the real-backend Chromium runs, visual, accessibility, Linux screenshot, Firefox/WebKit stubbed and real-backend runs, the OSV container. The last targeted Firefox/WebKit rerun was stopped by its task id during setup (owner direction PROMPT-016A.1); its cleanup removed the `telecart-qa` containers and their throwaway volumes.
- Still running from this work: nothing; no TeleCart port in use; no QA or cross-browser container left.
- Seller test environment: containers stopped, volumes kept; no tunnel; bot messaging off. Development database volume kept. Nothing pruned or deleted.
- Not TeleCart, untouched: `laravel-postgres`, `sprintflow-mysql-1` and a Laravel development server.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-24 | PROMPT-016A | Initial record. |
| 1.1.0 | 2026-12-24 | PROMPT-016A.1 | Results D1–D4, visual, accessibility, scans, cross-browser runs; §7.3 execution mode change and deferred verification. |
