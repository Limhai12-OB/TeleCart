# TeleCart — PROMPT-014B.1 Implementation Record: Seller Experience Simplification and Fulfillment Redesign

| Attribute | Value |
|---|---|
| Document ID | IMP-020 |
| Version | 1.0.2 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-23 |
| Task | PROMPT-014B.1 (owner direction §1; owner answers of 2026-12-22 recorded as RD-O05 to RD-O08) |
| Branch | `feat/prompt-014b1-seller-experience-simplification` from `e35ce57` |
| Related documents | [Decision register Checkpoint O](../01-requirements/REQUIREMENTS_DECISION_REGISTER.md#checkpoint-o--seller-experience-simplification-and-fulfillment-redesign-prompt-014b1-2026-12-22), [Functional requirements §3.22](../01-requirements/FUNCTIONAL_REQUIREMENTS.md#322-prompt-014b1-revision-simplified-policies-fulfillment-and-order-requests), [State machines §5a](../02-workflows/STATE_MACHINES.md#5a-sm-04-revision-for-order-requests-prompt-014b1-design-for-the-ordering-milestone), [PDV2-021 §6.4c-1 and §6.4d](../07-product-design-v2/SELLER_MINI_APP_READINESS.md), [IMP-019](PROMPT_014B_IMPLEMENTATION_RECORD.md), [Risks](../00-discovery/RISKS_AND_ASSUMPTIONS.md) |

Nothing here is declared accepted; acceptance is the product owner's decision. **Implemented** means built and tested in this milestone. **Design** means approved for the ordering milestone and not built: customer checkout, order processing and order notifications are not implemented. No tunnel was opened, no webhook registered and no bot message sent.

## 1. Starting point

| Item | Value |
|---|---|
| Starting commit | `e35ce57` (PROMPT-014B, on `main`; CI run 50845218281 passed) |
| Branch | `feat/prompt-014b1-seller-experience-simplification` |
| Environments at start | Development stack running (not touched). The owner's isolated seller test environment running with its tunnel (not touched, not stopped). |

## 2. PROMPT-014B owner results and change requests

Recorded in [PDV2-021 §6.4c-1](../07-product-design-v2/SELLER_MINI_APP_READINESS.md). The owner reported as successful: store creation; store switching and persistence; store details and settings isolation; recovery email verification; password and account security; Telegram phone verification (a verified phone number was seen); business details; seller review submission; delivery and pickup configuration; cash payment configuration; bank transfer and payment security. These are **owner-reported**, with no Telegram client named per check, and were not reproduced by the agent. The checklist is not accepted. Android, published-store sharing, uploads (OI-076), the independent review (OI-080) and the unreported items stay Pending.

| Change request | Owner feedback | Disposition |
|---|---|---|
| CR-014B-01 | Policies screen too heavy (bilingual policy texts, privacy notice and terms to write) | Product change, not a defect: RD-O01, RD-O07, RD-O08; implemented (§4) |
| CR-014B-02 | Delivery set-up too complicated (zones, fees, bilingual delivery times) | Product change, not a defect: RD-O02, RD-O04; implemented for store settings (§5); order handling designed (§7, §8) |

## 3. Decisions and requirements

Checkpoint O, RD-O01 to RD-O11 (decision register). Before building anything with a new deadline or financial rule, four questions were put to the owner (RD-L06) and answered on 2026-12-22:

| Question | Owner answer | Recorded as |
|---|---|---|
| Time for the customer to accept a confirmed final amount | 2 hours; stock stays reserved; expiry releases it and tells both | RD-O05 |
| Second acceptance for pickup orders | No, when the amount is unchanged | RD-O06 |
| Return preferences | Three choices, fixed 7-day window | RD-O07 |
| Delivery fee refunds | One standard rule: refunded when the seller is at fault | RD-O08 |

Requirements: 12 added in FR §3.22 (FR-FUL-020, FR-FUL-021, FR-POL-001 to 004, FR-CHK-020, FR-CHK-021, FR-ORDER-020 to 022, FR-NOTIF-020). Superseded and kept for history: FR-FUL-002 (zones and fees), FR-FUL-005 (zone estimate), FR-CHK-006 (zone fee at checkout). Revised: FR-FUL-001, FR-CHK-003, FR-CHK-008, FR-RET-009, FR-NOTIF-005, FR-STORE-009. Modified decisions: RD-K04 (seller-written privacy notice and terms), RD-G03 (delivery fee refunds), D3.2 (zone fees), the start point of D2.5 / RD-A02.

### 3.1 Conflicts reviewed

| Area | Existing rule | Outcome |
|---|---|---|
| Inventory reservation | Reserve atomically at submission (C2.3) | Kept. Hold now lasts through the acceptance window; bounded (INV-052) |
| Seller confirmation deadline | D1.5, default 24 h | Kept |
| Customer confirmation deadline | None existed | New: 2 h (RD-O05, owner) |
| Payment deadline | D2.5 / RD-A02, 30 min from confirmation | Duration kept; starts at acceptance (RD-O11) |
| Order totals | Fixed at submission | Final amount fixed at acceptance; never changed silently (INV-051) |
| Order editing | D1.6, no editing | Kept: the seller confirms everything or declines |
| Cancellation | Before confirmation: customer cancels | Extended: the customer may also decline the final amount |
| Refunds and delivery fee | Store-disclosed treatment (RD-G03) | Platform rule (RD-O08, owner) |
| Failed delivery | SM-06 returned-to-seller flow | Unchanged; fee refund follows RD-O08 |
| Payment method eligibility | Cash on delivery with delivery, cash at pickup with pickup | Kept; cash on delivery applies to both delivery methods |
| State transitions | SM-04 | One state added (Awaiting customer acceptance), §8 |

## 4. Policy implementation (implemented)

| Part | Behaviour | Location |
|---|---|---|
| Platform policies | Versioned PLATFORM_TERMS, PRIVACY_NOTICE and COMMERCE_STANDARDS, Khmer and English, read-only for sellers (the database grants SELECT only). The current version per code is the newest with `effective_from` in the past. | `store/PlatformPolicies`, table `platform_policy_version` |
| Status | UNAVAILABLE (none published), TEST_CONTENT (any synthetic version in force), PENDING_LEGAL_APPROVAL, APPROVED (legal gate open and no synthetic content) | `PlatformPolicies.status` |
| Acceptance | Per store; the client sends the ids it showed; anything but exactly the required current set is refused with 409 POLICY_VERSION_CHANGED; repeated acceptance changes nothing; audited `store.platform_policies_acknowledged` once | `POST /seller/stores/{id}/platform-policies/acknowledgment` |
| Return preference | Returns within 7 days, Exchanges within 7 days, Standard platform rules only; stored as a STANDARD policy version with the RD-O08 delivery fee rule; written-policy request bodies refused (422) | `StoreSettingsService.publishPolicy` |
| Seller details | Public seller name and the registration choice only; earlier privacy and terms texts kept (not sent, not cleared) | `StoreDisclosures.save`, Seller Mini App `Policies.tsx`, website `DisclosuresTab` |
| Publication | New checklist item PLATFORM_POLICIES (blocked by OI-019 when none exist); LEGAL_APPROVAL needs the legal gate **and** no synthetic content in force | `StoreLifecycleService`, `StoreDisclosures.legallyApproved` |
| Synthetic content | Only in tests and the isolated seller test environment (`seller-test.sh seed-policies`), labelled "This is test text, not legal wording" | `scripts/seller-test-policies.sql` |

## 5. Fulfillment implementation (implemented)

- Three independent methods on `fulfillment_config`: pickup (existing), `delivery_by_app_enabled`, `delivery_by_store_enabled`; `delivery_enabled` stays as a derived column kept equal by a check constraint, so older clients keep working.
- A request with only `deliveryEnabled` keeps working: false turns both delivery methods off; true keeps the current methods or turns on delivery by store, never delivery by app.
- Zones: no longer required or edited; a request without `zones` keeps them; the "active zone required" rule was removed.
- Publication: FULFILLMENT is satisfied by any delivery method or by pickup with a location.
- Storefront: public policies return the methods (`fulfillment`), the return preference and no zone fees.

## 6. Seller experience before and after

| Screen | Before (PROMPT-014B) | After (PROMPT-014B.1) |
|---|---|---|
| Delivery | Delivery on or off; zone editor (name in two languages, fee, delivery time in two languages, active, remove, add); pickup card with location, hours and instructions in two languages | "How customers get orders": three checkboxes with one line each; pickup reveals the location and optional instructions (one language field unless both were written earlier); a note that fees are confirmed per order; earlier areas counted as kept |
| Policies | Return window in days, delivery fee refund choice, three bilingual text pairs (conditions, delivery fee treatment, extra disclosures) | Three radio options and "Save return choice" |
| Disclosures | Seller name, privacy notice in two languages, store terms in two languages, registration | Seller name and, when it applies, registration; TeleCart's policies to read and accept |
| Checklist | Return policy; Business details; no platform item | Return preference; TeleCart policies accepted; Business details |
| Storefront card | Return window and conditions; every zone with its fee | Return choice sentence; delivery methods with "the store confirms the delivery fee"; pickup location |

Field count for ordinary set-up, before: 5 text fields per delivery zone (name and delivery time in two languages, fee), 4 pickup fields (location, hours, instructions in two languages), a return window, a refund choice and 6 policy text boxes, and 4 disclosure text boxes. After: 3 checkboxes, 2 pickup fields (collection hours under "More pickup options"), 1 radio choice, 1 acceptance checkbox and the seller name. No Figma or other design artifact was changed in this milestone.

## 7. Customer checkout design

Design only (RD-O02 to RD-O06). Flow in [CUSTOMER_SHOPPING_WORKFLOW](../02-workflows/CUSTOMER_SHOPPING_WORKFLOW.md#prompt-014b1-revision-order-request-checkout-design-ordering-milestone).

| Step | Screen content |
|---|---|
| Cart | Items, quantities, product subtotal |
| How to get it | Only enabled methods, each with one line: Store pickup (location), Delivery by app ("the store books Grab, PassApp or similar"), Delivery by the store |
| Details | Pickup: name and phone, location shown, note (optional). Delivery by app: name and phone, address, preferred delivery service (optional free text), instructions (optional). Delivery by store: name and phone, address, instructions (optional) |
| Review | Product subtotal; "Delivery fee: to be confirmed by the store" (no amount, never 0); "This is not the amount to pay yet"; return choice; TeleCart policies link |
| Submit | **Confirm order request**; disabled while sending; one idempotency key per attempt, reused on retry |
| Waiting | "Waiting for the store to confirm", with the seller deadline; cancel available |
| Final amount | Subtotal + delivery fee + optional estimate = total; **Accept final amount** or Decline; 2-hour countdown; pickup with no change skips this |
| Payment | Eligible methods; online payment deadline starts now |

API design (ordering milestone, not in the contract yet): `POST /stores/{slug}/order-requests` (idempotent), `GET /orders/{id}`, `POST /orders/{id}/quote-acceptance` with the quote version (idempotent; a stale version gets 409), `POST /orders/{id}/decline`; seller side `POST /seller/stores/{id}/orders/{id}/confirmation` with `{deliveryFee, estimate?, expectedOrderVersion}` and `POST …/rejection`. Data: an order fulfillment snapshot (method, contact, address, preferred service, instructions) and an insert-only `order_quote` table (version, fee, estimate, total, created by, accepted at). Added with the ordering milestone, not now.

## 8. Revised order lifecycle

Design only; [SM-04 §5a](../02-workflows/STATE_MACHINES.md#5a-sm-04-revision-for-order-requests-prompt-014b1-design-for-the-ordering-milestone).

```mermaid
stateDiagram-v2
    [*] --> Pending: Confirm order request (stock reserved)
    Pending --> Confirmed: Seller confirms, amount unchanged (pickup)
    Pending --> Awaiting: Seller confirms with delivery fee
    Pending --> Rejected: Seller declines
    Pending --> Expired: 24 h seller deadline
    Pending --> Cancelled: Customer cancels
    Awaiting --> Confirmed: Customer accepts (payment deadline starts)
    Awaiting --> Cancelled: Customer declines
    Awaiting --> Expired: 2 h acceptance deadline
    Awaiting --> Rejected: Seller withdraws
    Confirmed --> Completed: Delivered or collected and paid
    Confirmed --> Cancelled: Approved cancellation, missing stock, returned goods
    state "Pending confirmation" as Pending
    state "Awaiting customer acceptance" as Awaiting
```

Preparing, ready for pickup, out for delivery, delivered and collected stay on SM-06; returns and refunds stay on SM-09 and SM-10 with the RD-O07 and RD-O08 rules. No state was added for preparing or delivery because the existing fulfillment states already cover them.

## 9. Telegram order notification design

Design only (RD-O09); built with the ordering milestone.

```
🛒 New order request · Sokha Crafts
Order TC-7F3K2
• T-shirt, M, Black × 2
• Tote bag × 1
Products: ៛48,000
How: Delivery by app (preferred: Grab)
Delivery fee: you set it when you confirm
Customer: Dara
[ View order ]
```

- Created in the same transaction as the order request (outbox); retries and repeated submissions never send twice; delivery outcome recorded; failures retried with back-off; the order is always in the Seller Mini App list.
- Destination: the seller's verified notification chat only (RD-N06); none → audited, no message.
- Minimum data: first name only; phone, address and notes only in the authenticated Seller Mini App.
- **View order** opens the Seller Mini App on the order (a `startapp` parameter with the order reference; the app authorizes with the seller session, never with the parameter).
- **Accept** is not offered as a bot button: confirming needs a delivery fee, and a one-tap accept would confirm the wrong amount. **Decline** needs a reason; offering it in the bot is open (OD-014B1-02, OI-086). Any bot action would check the callback's Telegram user against the store owner's verified identity, the order state and a single-use callback token, and be idempotent.
- Customer notices (sent where Telegram allows, otherwise shown in the Mini App): request sent, final amount to accept, accepted, expired, declined.

## 10. Database, API and gateway changes

| Change | Detail |
|---|---|
| Migration | `V202612220001__simplified_fulfillment_and_policies.sql`, forward-only (schema notes in DATABASE_SCHEMA_SPECIFICATION) |
| New operations | `getStorePlatformPolicies`, `acknowledgeStorePlatformPolicies`, `listPlatformPolicies` (225 operations, 94 implemented) |
| Changed schemas | `FulfillmentSettings` (three methods; zones optional), `PolicyVersion` (`policyModel`, `returnPreference`), `PolicyVersionCreate` (`returnPreference` only), `PublicStorePolicies` (`fulfillment`, `returnPreference`; no zones), checklist and disclosure codes `PLATFORM_POLICIES` |
| Seller gateway | Allows `GET …/platform-policies` and `POST …/platform-policies/acknowledgment`; refuses other methods and the public platform-policies route (gateway spec lists both) |
| Clients | `@telecart/api-client` types regenerated; Seller Mini App, seller website and customer storefront updated together |

### 10.1 Data preservation

| Data | Result | Evidence |
|---|---|---|
| Delivery settings | `delivery_by_store_enabled` = old `delivery_enabled`; no store set to delivery by app | SimplifiedFulfillmentUpgradeIntegrationTest |
| Delivery zones | All rows unchanged; kept when a save omits zones | Upgrade test; SimplifiedFulfillmentAndPoliciesIntegrationTest |
| Written return policies | Unchanged, CUSTOM, still the current version until a choice is saved; history kept | Same tests |
| Seller privacy notice and terms | Unchanged; kept on save | `disclosuresKeepEarlierTexts` test |
| Owner databases | Development and isolated seller test databases not migrated, reset or read by this work | — |

## 11. Open owner decisions

| ID | Question | Recommendation |
|---|---|---|
| OD-014B1-01 (OI-085) | May the seller revise a delivery quote before the customer accepts, and does that restart the 2-hour window? | Allow one revision, which restarts the window and needs a new acceptance; until decided, no revision (the seller withdraws instead) |
| OD-014B1-02 (OI-086) | Offer Decline as a bot button? | No: keep View order only for the MVP |
| OI-084 | Who writes, approves and publishes platform policies, and in which screen? | An administration screen with two-person approval, in the administration milestone |

## 12. Tests and verification

All on this branch, 2026-12-22, in the isolated QA stacks (the owner's development and seller test databases were not used).

| Check | Command | Result |
|---|---|---|
| Backend (JUnit, Testcontainers, PostgreSQL) | `./mvnw -B clean verify` | **225 passed, 0 failed, 0 errors, 0 skipped** (new: SimplifiedFulfillmentAndPoliciesIntegrationTest 7, SimplifiedFulfillmentUpgradeIntegrationTest 1; updated: DisclosureAndPublicationIntegrationTest, StoreManagementIntegrationTest) |
| Frontend unit tests | `pnpm test` | **385 passed**, 32 files (Seller Mini App 26 incl. 4 new; website 126; customer 19) |
| Lint, formatting, types | `pnpm lint`, `format:check`, `typecheck` | Pass, 0 problems |
| Builds and bundle separation | `pnpm build`, `check:bundles` | Pass |
| API contract | `contract:validate`, `contract:check-types` | 225 operations, 225 catalog rows, 94 implemented; types current |
| Chromium, real backend, all suites | `scripts/qa.sh all` | First run **336 passed, 2 failed**, 492 skipped. Both failures: `stores.spec.ts` (phone and desktop) expected one "Waiting for TeleCart" row; there are now two by design (TeleCart policies and legal check). Test updated to name both rows |
| Chromium seller suites rerun | `scripts/qa.sh seller` | **49 passed, 0 failed**, 1 skipped |
| Linux screenshots (Playwright 1.66.0 container) | scratch runner, CI method | First comparison 33 of 43; the 10 differences were the changed screens. Inspection found two layout defects (option rows put the description in a third column in the Seller Mini App; a default fieldset border around return choices in both seller clients), fixed. 10 baselines regenerated, inspected (English, Khmer, light, dark), adopted; final comparison **43 of 43** |
| Firefox and WebKit, stubbed | `run.sh stub` | **574 passed, 0 failed**, 270 skipped |
| Firefox and WebKit, real backend | `run.sh real` | First run: desktop **70 passed, 2 failed** (WebKit), 4 skipped; phone 22 passed, 2 skipped; short confirmation windows 15 passed; set-up Chromium 43 passed. §12.1 |
| Targeted rerun | `run.sh real -- catalog.acceptance … --repeat-each=2` (WebKit and Firefox desktop) | WebKit passed both repetitions; **Firefox 2 failed** (same stall), 22 passed |
| Proxy-log check | `run.sh real -- smoke catalog --project=firefox-desktop`; local stub check | 18 passed; log written without query, headers or bodies; a stalled request shows "sent" without "answered" (local stub) |
| Dependencies | `pnpm audit` | No known vulnerabilities |
| Secrets | gitleaks 8.30.1 on every staged diff | No leaks |
| CI on the final `main` commit `2d2dc8a` | push run 50984416761; nightly run 51205797161 (2026-12-23) | **Failed: Security job, OSV-Scanner.** Backend, frontend, API contract and end-to-end passed; nightly responsive sweep passed. Cause, reproduced locally with the same command: critical advisory GHSA-hjgg-fgrg-v37h (CVE-2026-118028, CVSS 9.1) in `tomcat-embed-core` 11.0.27 from Spring Boot 4.2.0, fixed in 11.0.29; advisory updated 2026-12-21 19:55 UTC, after `e35ce57` passed. TeleCart does not configure Tomcat's RewriteValve (source search); exposure believed low, not proven. Remediated in PROMPT-014B.2 by Spring Boot 4.2.1 (Tomcat 11.0.30), see [IMP-021](PROMPT_014B2_SECURITY_REMEDIATION_RECORD.md) |
| QA clean-up | `docker ps -a` after each run | No `telecart-qa` container left (PROMPT-014B leftover fixed) |

### 12.1 Real-backend stalls (PROMPT-013.2 and PROMPT-014B findings revisited)

| Run | Failure | Request diagnostics | Classification |
|---|---|---|---|
| First run, WebKit desktop | Catalog: variant price override removed | The page's only request, `GET /api/v1/seller/auth/session`, unanswered after 5.1 s | Stalled request through the preview `/api` proxy |
| First run, WebKit desktop (next test) | Catalog: category and cost price removed | The test's own API call (outside the browser) `POST …/categories` unanswered for 30 s | Same; not a browser-engine issue |
| Rerun, Firefox desktop | Catalog: category and cost price removed | One `PATCH …/products/{id}` unanswered while the other requests answered in about 10 ms | Same |
| Rerun, Firefox desktop (next test) | Catalog: publication readiness | Fixture `GET /api/v1/seller/auth/session` (outside the browser) unanswered for 30 s | Same |

Findings: the stalls affect WebKit and Firefox and requests made by the test runner itself, last about 30–35 seconds, and then the stack recovers. They do not involve code changed in PROMPT-014B.1. The backend log has no warning or error at those times, but it does not log requests, so whether the requests reached the backend is **not proven**. The cause stays open (infrastructure suspected: the preview proxy's connection to the backend through Docker's host gateway). Remediation in this milestone is diagnostic only: browser request diagnostics, an opt-in proxy request log and an appended backend log; the next stall will show whether the proxy forwarded the request. No retry, timeout or assertion was changed. **The passing reruns do not erase these failures.**

## 13. Acceptance against PROMPT-014B.1

| Criterion | Status | Evidence |
|---|---|---|
| Owner PROMPT-014B results recorded, separated, checklist not accepted | PASS | PDV2-021 §6.4c-1; §2 |
| Business revision with superseded requirements named, conflicts reviewed, owner decisions asked first | PASS | Checkpoint O; FR §3.22; §3.1 |
| Platform-managed, versioned, bilingual policies; no seller legal writing; no false legal approval | PASS (automated) | §4; backend tests; device check Pending (PDV2-021 §6.4d 1–3) |
| Return preferences without a "no returns" option | PASS (automated) | §4 |
| Three fulfillment methods, publication needs one usable, drafts may be incomplete, zones kept | PASS (automated) | §5, §10.1; device check Pending (§6.4d 5–10) |
| Existing sellers not classified as delivery by app | PASS | Upgrade test |
| Publication checklist from the backend, no fixed count | PASS | `StoreLifecycleService`; checklist screens show "x of y" from the server |
| Seller website consistent with Telegram | PASS (automated) | Same endpoints and rules; website and Mini App unit tests; manual check Not run (§6.4d 13: no shared database in the isolated environment) |
| Customer checkout, order lifecycle and notification redesigned | PASS (design only) | §7–§9; not implemented, by instruction |
| Database and API: forward-only migration, tenant isolation, OpenAPI, clients | PASS | §10; isolation and grant tests |
| Testing infrastructure: clean-up, diagnostics, first failures recorded, JAR freshness | PASS | §12, §12.1; `seller-test.sh up` |
| Stalls diagnosed to a cause | PARTIAL | §12.1: located to the proxy path, cause not proven |
| English, Khmer, light, dark, responsive, accessibility | PASS (automated) | Visual, layout, focus and axe suites; Khmer provisional (OI-055) |
| Real-device verification | NOT RUN | PDV2-021 §6.4d, owner session |
| Independent security review | NOT RUN | OI-080 |
| CI green on the final integrated commit | FAIL on `2d2dc8a` | §12: OSV critical in Tomcat 11.0.27; remediation and the CI result on the remediated commit are in IMP-021 |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-22 | TASK-014B.1 | Initial record. |
| 1.0.1 | 2026-12-23 | PROMPT-014B.1 resume | CI result on the final commit (OSV failure) and acceptance row. |
| 1.0.2 | 2026-12-23 | PROMPT-014B.2 | CI row points to the remediation (IMP-021). |
