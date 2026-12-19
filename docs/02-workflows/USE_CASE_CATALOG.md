# TeleCart — Use Case Catalog

| Attribute | Value |
|---|---|
| Document ID | WF-UC |
| Version | 1.3.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-19 |
| Purpose | Specify use cases for all approved P0 and P1 capabilities. |
| Scope | 80 use cases; P2 capabilities only as a deferred placeholder. |
| Related documents | [Workflow Index](WORKFLOW_INDEX.md), [Acceptance Criteria](ACCEPTANCE_CRITERIA.md) |
| Source references | Requirements listed per use case |

---

## 1. Index

| ID | Title | Primary actor | Release |
|---|---|---|---|
| UC-AUTH-001 | Register seller account | Store owner | P0 |
| UC-AUTH-002 | Verify recovery email | Store owner | P0 |
| UC-AUTH-003 | Sign in to dashboard | Store owner | P0 |
| UC-AUTH-004 | Reset forgotten password | Store owner | P0 |
| UC-AUTH-005 | Change password | Store owner | P0 |
| UC-AUTH-006 | Manage sessions | Store owner | P0 |
| UC-AUTH-007 | Identify customer through Mini App | Customer | P0 |
| UC-ONB-001 | Verify Telegram identity | Store owner | P0 |
| UC-ONB-002 | Verify phone | Store owner | P0 |
| UC-ONB-003 | Submit verification | Store owner | P0 |
| UC-ONB-004 | Review seller verification | Platform administrator | P0 |
| UC-ONB-005 | Resubmit after rejection | Store owner | P0 |
| UC-STORE-001 | Create store | Store owner | P0 |
| UC-STORE-002 | Configure store | Store owner | P0 |
| UC-STORE-003 | Publish store | Store owner | P0 |
| UC-STORE-004 | Pause and resume store | Store owner | P0 |
| UC-STORE-005 | Close store | Store owner | P0 |
| UC-STORE-006 | Change store slug | Store owner | P0 |
| UC-STORE-007 | Transfer store ownership | Store owner | P1 |
| UC-STORE-008 | Configure payment methods | Store owner | P0 |
| UC-STORE-009 | Configure fulfillment | Store owner | P0 |
| UC-CAT-001 | Manage categories | Store owner | P0 |
| UC-CAT-002 | Create simple product | Store owner | P0 |
| UC-CAT-003 | Create variable product | Store owner | P0 |
| UC-CAT-004 | Manage product images | Store owner | P0 |
| UC-CAT-005 | Change product lifecycle | Store owner | P0 |
| UC-CAT-006 | Manage prices and discounts | Store owner | P0 / P1 |
| UC-INV-001 | Set and restock inventory | Store owner | P0 |
| UC-INV-002 | Correct inventory | Store owner | P0 |
| UC-INV-003 | Record missing physical stock | Store owner | P0 |
| UC-INV-004 | Record external sale | Store owner | P1 |
| UC-INV-005 | Configure low-stock alerts | Store owner | P1 |
| UC-INV-006 | Inspect returned goods | Store owner | P0 |
| UC-SHOP-001 | Browse storefront | Customer | P0 |
| UC-SHOP-002 | Search and filter products | Customer | P0 / P1 |
| UC-SHOP-003 | Manage cart | Customer | P0 |
| UC-SHOP-004 | Checkout and submit order | Customer | P0 |
| UC-SHOP-005 | View order history and track orders | Customer | P0 |
| UC-SHOP-006 | Reorder | Customer | P1 |
| UC-ORD-001 | Accept order | Store owner | P0 |
| UC-ORD-002 | Reject order | Store owner | P0 |
| UC-ORD-003 | Expire unconfirmed order | System | P0 |
| UC-ORD-004 | Cancel order for missing stock | Store owner | P0 |
| UC-PAY-001 | Pay seller and submit evidence | Customer | P0 |
| UC-PAY-002 | Verify payment | Store owner | P0 |
| UC-PAY-003 | Handle payment mismatch | Store owner | P0 |
| UC-PAY-004 | Reconcile expired payment | Store owner | P0 |
| UC-PAY-005 | Record late payment | Store owner | P0 |
| UC-PAY-006 | Record cash collection | Store owner | P0 |
| UC-PAY-007 | View order summary and receipt | Customer | P0 / P1 |
| UC-FUL-001 | Prepare and dispatch delivery | Store owner | P0 |
| UC-FUL-002 | Complete delivery | Store owner | P0 |
| UC-FUL-003 | Handle failed delivery | Store owner | P0 |
| UC-FUL-004 | Hand over pickup order | Store owner | P0 |
| UC-RET-001 | Cancel before confirmation | Customer | P0 |
| UC-RET-002 | Request and decide cancellation | Customer | P0 / P1 interface |
| UC-RET-003 | Request and process return | Customer | P0 / P1 interface |
| UC-RET-004 | Manage refund obligation | Store owner | P0 / P1 interface |
| UC-RET-005 | Submit complaint | Customer | P0 / P1 interface |
| UC-NOTIF-001 | Link, unlink and relink bot | Store owner | P0 |
| UC-NOTIF-002 | Act on an order from the bot | Store owner | P0 |
| UC-NOTIF-003 | Deliver notification | System | P0 |
| UC-ADMIN-001 | Provision administrator | Platform administrator | P0 |
| UC-ADMIN-002 | Restrict, lock down or reinstate seller | Platform administrator | P0 |
| UC-ADMIN-003 | Suspend or reinstate store | Platform administrator | P0 |
| UC-ADMIN-004 | Moderate product | Platform administrator | P0 |
| UC-ADMIN-005 | Review payment configuration change | Platform administrator | P0 |
| UC-ADMIN-006 | Handle complaint | Platform administrator | P0 |
| UC-ADMIN-007 | Manage platform limits and exceptions | Platform administrator | P0 |
| UC-ADMIN-008 | Access customer data for support | Platform administrator | P0 |
| UC-ADMIN-009 | Manage retention, deletion and legal holds | Platform administrator | P0 |
| UC-ADMIN-010 | Operate platform and release gates | Platform administrator | P0 |
| UC-DATA-001 | Import catalog and stock | Store owner | P1 |
| UC-DATA-002 | Export business data | Store owner | P1 |
| UC-ANLY-001 | View seller analytics | Store owner | P1 |
| UC-CUST-001 | View store customer directory | Store owner | P1 |
| UC-LOC-001 | Choose language | Customer | P0 |
| UC-ORD-005 | Create and review a test order | Store owner | P0 |
| UC-RET-006 | Dispute a completed refund | Customer | P0 |
| UC-P2-001 | Deferred capabilities (placeholder) | — | P2 (Deferred) |

## 2. Specifications

### UC-AUTH-001 — Register seller account

| Field | Value |
|---|---|
| Objective | Register seller account |
| Primary actor | Store owner |
| Supporting actors | Email provider |
| Trigger | Person opens registration |
| Preconditions | No account |
| Main success scenario | 1. Enter username, password, recovery email<br>2. system normalizes and checks username<br>3. system stores password hash<br>4. account created<br>5. verification email sent |
| Alternative scenarios | — |
| Exception scenarios | Username taken: generic refusal; rate limit: throttled |
| Success postconditions | Account exists, verification Not submitted |
| Failure postconditions | No account |
| Business rules | BR-B002 |
| Authorization | Public, rate-limited |
| Data | DR-002, DR-034 |
| State transitions | SM-01 → Not submitted |
| Audit | Registration |
| Notifications | Recovery email verification |
| Release priority | P0 |
| Related requirements | FR-AUTH-001, FR-AUTH-002, FR-AUTH-013, FR-AUTH-014 |
| Related acceptance criteria | PAC-AUTH-001, PAC-AUTH-003 |

### UC-AUTH-002 — Verify recovery email

| Field | Value |
|---|---|
| Objective | Verify recovery email |
| Primary actor | Store owner |
| Supporting actors | Email provider |
| Trigger | Seller opens verification link |
| Preconditions | Account exists |
| Main success scenario | 1. Open single-use link<br>2. system marks email verified |
| Alternative scenarios | Request new message |
| Exception scenarios | Expired link: refused |
| Success postconditions | Recovery email verified |
| Failure postconditions | Unverified |
| Business rules | — |
| Authorization | Account owner |
| Data | DR-002 |
| State transitions | — |
| Audit | Email verified |
| Notifications | — |
| Release priority | P0 |
| Related requirements | FR-AUTH-002 |
| Related acceptance criteria | PAC-AUTH-007 |

### UC-AUTH-003 — Sign in to dashboard

| Field | Value |
|---|---|
| Objective | Sign in to dashboard |
| Primary actor | Store owner |
| Supporting actors | — |
| Trigger | Seller opens dashboard |
| Preconditions | Account not in lockdown |
| Main success scenario | 1. Enter username and password<br>2. system verifies hash<br>3. session created |
| Alternative scenarios | Restricted seller: restricted session |
| Exception scenarios | Wrong credentials: generic error; throttled after 5 failures in 15 min |
| Success postconditions | Session active |
| Failure postconditions | No session |
| Business rules | — |
| Authorization | Public, rate-limited |
| Data | DR-034 |
| State transitions | — |
| Audit | Login success and failure |
| Notifications | — |
| Release priority | P0 |
| Related requirements | FR-AUTH-003, FR-AUTH-018 |
| Related acceptance criteria | PAC-AUTH-002, PAC-AUTH-008, PAC-SEC-006, PAC-SEC-007 |

### UC-AUTH-004 — Reset forgotten password

| Field | Value |
|---|---|
| Objective | Reset forgotten password |
| Primary actor | Store owner |
| Supporting actors | Email provider |
| Trigger | Seller selects forgot password |
| Preconditions | Verified recovery email |
| Main success scenario | 1. Request reset<br>2. receive single-use link<br>3. set new password<br>4. all sessions revoked<br>5. security email |
| Alternative scenarios | No verified email: support-assisted recovery |
| Exception scenarios | Used or expired token: refused |
| Success postconditions | Password changed |
| Failure postconditions | Unchanged |
| Business rules | — |
| Authorization | Public, rate-limited (3/hour) |
| Data | DR-034 |
| State transitions | — |
| Audit | Reset requested and completed |
| Notifications | Security email |
| Release priority | P0 |
| Related requirements | FR-AUTH-009, FR-AUTH-019, NFR-SEC-018 |
| Related acceptance criteria | PAC-AUTH-007 |

### UC-AUTH-005 — Change password

| Field | Value |
|---|---|
| Objective | Change password |
| Primary actor | Store owner |
| Supporting actors | — |
| Trigger | Seller opens security settings |
| Preconditions | Signed in |
| Main success scenario | 1. Enter current and new password<br>2. re-authentication check<br>3. other sessions revoked<br>4. security email |
| Alternative scenarios | — |
| Exception scenarios | Wrong current password: refused |
| Success postconditions | Password changed |
| Failure postconditions | Unchanged |
| Business rules | — |
| Authorization | Account owner |
| Data | DR-034 |
| State transitions | — |
| Audit | Password changed |
| Notifications | Security email |
| Release priority | P0 |
| Related requirements | FR-AUTH-015, FR-AUTH-008 |
| Related acceptance criteria | PAC-AUTH-005, PAC-AUTH-012 |

### UC-AUTH-006 — Manage sessions

| Field | Value |
|---|---|
| Objective | Manage sessions |
| Primary actor | Store owner |
| Supporting actors | — |
| Trigger | Seller logs out or chooses logout everywhere |
| Preconditions | Signed in |
| Main success scenario | 1. Log out current session or all sessions |
| Alternative scenarios | Idle 30 min: session locks |
| Exception scenarios | — |
| Success postconditions | Sessions revoked |
| Failure postconditions | — |
| Business rules | — |
| Authorization | Account owner |
| Data | DR-034 |
| State transitions | — |
| Audit | Logout-all |
| Notifications | — |
| Release priority | P0 |
| Related requirements | FR-AUTH-007, FR-AUTH-016 |
| Related acceptance criteria | PAC-AUTH-004, PAC-AUTH-005 |

### UC-AUTH-007 — Identify customer through Mini App

| Field | Value |
|---|---|
| Objective | Identify customer through Mini App |
| Primary actor | Customer |
| Supporting actors | Telegram |
| Trigger | Customer starts a customer-specific action |
| Preconditions | Mini App open |
| Main success scenario | 1. System validates signature, freshness and replay<br>2. creates or finds platform customer identity |
| Alternative scenarios | Browsing without identity |
| Exception scenarios | Invalid, expired or replayed data: refused |
| Success postconditions | Validated customer session (≤ 24 h) |
| Failure postconditions | Read-only browsing only |
| Business rules | — |
| Authorization | Telegram-validated |
| Data | DR-001, DR-003 |
| State transitions | — |
| Audit | Validation failures (security events) |
| Notifications | — |
| Release priority | P0 |
| Related requirements | FR-AUTH-005, FR-AUTH-006 |
| Related acceptance criteria | PAC-AUTH-009, PAC-AUTH-010, PAC-AUTH-011 |

### UC-ONB-001 — Verify Telegram identity

| Field | Value |
|---|---|
| Objective | Verify Telegram identity |
| Primary actor | Store owner |
| Supporting actors | TeleCart Bot, Telegram |
| Trigger | Seller starts Telegram verification |
| Preconditions | Signed in |
| Main success scenario | 1. Open bot from dashboard<br>2. bot confirms Telegram identity<br>3. system stores verified Telegram ID |
| Alternative scenarios | — |
| Exception scenarios | Telegram ID linked to another seller: refused |
| Success postconditions | Telegram verified |
| Failure postconditions | Not verified |
| Business rules | BR-B001 |
| Authorization | Account owner |
| Data | DR-002, DR-004 |
| State transitions | — |
| Audit | Verification step |
| Notifications | — |
| Release priority | P0 |
| Related requirements | FR-ONB-002 |
| Related acceptance criteria | PAC-ONB-001 |

### UC-ONB-002 — Verify phone

| Field | Value |
|---|---|
| Objective | Verify phone |
| Primary actor | Store owner |
| Supporting actors | Phone verification provider |
| Trigger | Seller enters phone |
| Preconditions | Signed in |
| Main success scenario | 1. Request code<br>2. enter code<br>3. phone verified |
| Alternative scenarios | — |
| Exception scenarios | Code limit 3 per 15 min; wrong code |
| Success postconditions | Phone verified |
| Failure postconditions | Not verified |
| Business rules | BR-B001 |
| Authorization | Account owner |
| Data | DR-004 |
| State transitions | — |
| Audit | Verification step |
| Notifications | — |
| Release priority | P0 |
| Related requirements | FR-ONB-001 |
| Related acceptance criteria | PAC-ONB-001 |

### UC-ONB-003 — Submit verification

| Field | Value |
|---|---|
| Objective | Submit verification |
| Primary actor | Store owner |
| Supporting actors | — |
| Trigger | Seller submits |
| Preconditions | Telegram and phone verified |
| Main success scenario | 1. Submit<br>2. status Pending review |
| Alternative scenarios | — |
| Exception scenarios | Missing step: refused |
| Success postconditions | Pending review |
| Failure postconditions | Not submitted |
| Business rules | BR-B001 |
| Authorization | Account owner |
| Data | DR-004 |
| State transitions | SM-01 Not submitted → Pending review |
| Audit | Submission |
| Notifications | Administrator queue |
| Release priority | P0 |
| Related requirements | FR-ONB-003 |
| Related acceptance criteria | PAC-ONB-001 |

### UC-ONB-004 — Review seller verification

| Field | Value |
|---|---|
| Objective | Review seller verification |
| Primary actor | Platform administrator |
| Supporting actors | — |
| Trigger | Submission in queue |
| Preconditions | MFA session |
| Main success scenario | 1. Review evidence<br>2. approve or reject with reason |
| Alternative scenarios | — |
| Exception scenarios | No recent MFA: refused |
| Success postconditions | Approved or Rejected |
| Failure postconditions | Unchanged |
| Business rules | BR-B011, BR-B014 |
| Authorization | Administrator |
| Data | DR-004 |
| State transitions | SM-01 Pending review → Approved / Rejected |
| Audit | Decision |
| Notifications | Seller (bot, dashboard; P1 email copy) |
| Release priority | P0 |
| Related requirements | FR-ONB-004, FR-ADMIN-001, FR-ONB-010 |
| Related acceptance criteria | PAC-ONB-002, PAC-ONB-004 |

### UC-ONB-005 — Resubmit after rejection

| Field | Value |
|---|---|
| Objective | Resubmit after rejection |
| Primary actor | Store owner |
| Supporting actors | — |
| Trigger | Seller corrects data |
| Preconditions | Rejected |
| Main success scenario | 1. Correct and resubmit |
| Alternative scenarios | — |
| Exception scenarios | — |
| Success postconditions | Pending review |
| Failure postconditions | Rejected |
| Business rules | — |
| Authorization | Account owner |
| Data | DR-004 |
| State transitions | SM-01 Rejected → Pending review |
| Audit | Resubmission |
| Notifications | Administrator queue |
| Release priority | P0 |
| Related requirements | FR-ONB-005 |
| Related acceptance criteria | PAC-ONB-002 |

### UC-STORE-001 — Create store

| Field | Value |
|---|---|
| Objective | Create store |
| Primary actor | Store owner |
| Supporting actors | — |
| Trigger | Seller selects new store |
| Preconditions | Signed in; within limit |
| Main success scenario | 1. Enter name<br>2. system assigns immutable ID<br>3. Draft created |
| Alternative scenarios | — |
| Exception scenarios | Limit reached: refused unless exception |
| Success postconditions | Draft store |
| Failure postconditions | No store |
| Business rules | BR-B004 |
| Authorization | Account owner |
| Data | DR-005 |
| State transitions | SM-02 → Draft |
| Audit | Creation |
| Notifications | — |
| Release priority | P0 |
| Related requirements | FR-STORE-001 to FR-STORE-003 |
| Related acceptance criteria | PAC-STORE-001 |

### UC-STORE-002 — Configure store

| Field | Value |
|---|---|
| Objective | Configure store |
| Primary actor | Store owner |
| Supporting actors | — |
| Trigger | Seller edits settings |
| Preconditions | Owns store |
| Main success scenario | 1. Set slug, branding, contact, currency, deadlines within bounds, policies |
| Alternative scenarios | Currency change: guarded |
| Exception scenarios | Invalid values refused |
| Success postconditions | Settings saved |
| Failure postconditions | Unchanged |
| Business rules | BR-E011 |
| Authorization | Owner |
| Data | DR-006 |
| State transitions | — |
| Audit | Sensitive setting changes |
| Notifications | — |
| Release priority | P0 |
| Related requirements | FR-STORE-004 to FR-STORE-008, FR-STORE-018, FR-PRICE-004 |
| Related acceptance criteria | PAC-PRICE-002 |

### UC-STORE-003 — Publish store

| Field | Value |
|---|---|
| Objective | Publish store |
| Primary actor | Store owner |
| Supporting actors | — |
| Trigger | Seller selects publish |
| Preconditions | Draft store |
| Main success scenario | 1. System checks publication requirements<br>2. store Published<br>3. link active |
| Alternative scenarios | — |
| Exception scenarios | Missing requirement or seller not Approved/Active: refused with list |
| Success postconditions | Published |
| Failure postconditions | Draft |
| Business rules | BR-B003 |
| Authorization | Owner |
| Data | DR-005 |
| State transitions | SM-02 Draft → Published |
| Audit | Publication |
| Notifications | — |
| Release priority | P0 |
| Related requirements | FR-STORE-009 to FR-STORE-011 |
| Related acceptance criteria | PAC-ONB-003, PAC-STORE-002 |

### UC-STORE-004 — Pause and resume store

| Field | Value |
|---|---|
| Objective | Pause and resume store |
| Primary actor | Store owner |
| Supporting actors | — |
| Trigger | Seller pauses or resumes |
| Preconditions | Published or Paused |
| Main success scenario | 1. Pause: notice, no new orders<br>2. resume: Published |
| Alternative scenarios | — |
| Exception scenarios | Resume refused if suspended |
| Success postconditions | Paused or Published |
| Failure postconditions | Unchanged |
| Business rules | BR-B013 |
| Authorization | Owner |
| Data | DR-005 |
| State transitions | SM-02 Published ↔ Paused |
| Audit | Change |
| Notifications | Storefront notice |
| Release priority | P0 |
| Related requirements | FR-STORE-012 |
| Related acceptance criteria | PAC-STORE-003 |

### UC-STORE-005 — Close store

| Field | Value |
|---|---|
| Objective | Close store |
| Primary actor | Store owner |
| Supporting actors | — |
| Trigger | Seller requests closure |
| Preconditions | Not Closed; recent re-authentication; recent re-authentication and explicit confirmation (RD-G10) |
| Main success scenario | 1. Request: Closing<br>2. obligations listed<br>3. when none remain, confirm: Closed |
| Alternative scenarios | Cancel closure subject to eligibility (OI-047); close a Draft store directly (RD-F06) |
| Exception scenarios | Obligations open: final closure refused |
| Success postconditions | Closed |
| Failure postconditions | Closing |
| Business rules | BR-B009 |
| Authorization | Owner |
| Data | DR-005 |
| State transitions | SM-02 → Closing → Closed |
| Audit | Closure |
| Notifications | — |
| Release priority | P0 |
| Related requirements | FR-STORE-014, FR-STORE-019 |
| Related acceptance criteria | PAC-STORE-005, PAC-STORE-009 |

### UC-STORE-006 — Change store slug

| Field | Value |
|---|---|
| Objective | Change store slug |
| Primary actor | Store owner |
| Supporting actors | — |
| Trigger | Seller edits slug |
| Preconditions | Owns store |
| Main success scenario | 1. Enter new unique slug<br>2. old slug recorded for 90-day redirect |
| Alternative scenarios | — |
| Exception scenarios | Slug used or previously published: refused |
| Success postconditions | New slug active |
| Failure postconditions | Unchanged |
| Business rules | BR-B003 |
| Authorization | Owner |
| Data | DR-035 |
| State transitions | — |
| Audit | Slug change |
| Notifications | — |
| Release priority | P0 |
| Related requirements | FR-STORE-004, FR-STORE-020 |
| Related acceptance criteria | PAC-STORE-007 |

### UC-STORE-007 — Transfer store ownership

| Field | Value |
|---|---|
| Objective | Transfer store ownership |
| Primary actor | Store owner |
| Supporting actors | Recipient seller; administrator |
| Trigger | Owner requests transfer |
| Preconditions | Both verified; recent re-authentication |
| Main success scenario | 1. Request<br>2. obligations resolved<br>3. administrator approves<br>4. atomic owner change<br>5. old access, payment configuration and bot linkage removed |
| Alternative scenarios | — |
| Exception scenarios | Open obligations or unverified party: refused |
| Success postconditions | New owner; no new orders until payment configuration verified |
| Failure postconditions | Unchanged |
| Business rules | BR-B012 |
| Authorization | Owner and administrator |
| Data | DR-005, DR-018 |
| State transitions | — |
| Audit | Request and approval |
| Notifications | Both parties |
| Release priority | P1 |
| Related requirements | FR-STORE-015, FR-STORE-016, FR-ADMIN-014 |
| Related acceptance criteria | PAC-STORE-008, PAC-AUTH-012 |

### UC-STORE-008 — Configure payment methods

| Field | Value |
|---|---|
| Objective | Configure payment methods |
| Primary actor | Store owner |
| Supporting actors | Administrator (review) |
| Trigger | Seller edits KHQR or bank details |
| Preconditions | Seller Active; recent re-authentication |
| Main success scenario | 1. Enter details<br>2. ownership verification where available<br>3. save<br>4. audit<br>5. security notification<br>6. other sessions revoked<br>7. suspicious changes flagged |
| Alternative scenarios | — |
| Exception scenarios | Restricted seller or no re-authentication: refused |
| Success postconditions | New configuration for new confirmations |
| Failure postconditions | Unchanged |
| Business rules | BR-B010 |
| Authorization | Owner |
| Data | DR-018 |
| State transitions | — |
| Audit | Change |
| Notifications | Security email and bot |
| Release priority | P0 |
| Related requirements | FR-PAY-001 to FR-PAY-005, FR-PAY-029 |
| Related acceptance criteria | PAC-AUTH-006, PAC-PAY-017, PAC-PAY-018 |

### UC-STORE-009 — Configure fulfillment

| Field | Value |
|---|---|
| Objective | Configure fulfillment |
| Primary actor | Store owner |
| Supporting actors | — |
| Trigger | Seller edits fulfillment |
| Preconditions | Owns store |
| Main success scenario | 1. Set delivery zones, fees, estimates, one pickup location |
| Alternative scenarios | — |
| Exception scenarios | Second pickup location refused |
| Success postconditions | Saved |
| Failure postconditions | Unchanged |
| Business rules | — |
| Authorization | Owner |
| Data | DR-021 |
| State transitions | — |
| Audit | — |
| Notifications | — |
| Release priority | P0 |
| Related requirements | FR-FUL-001 to FR-FUL-005 |
| Related acceptance criteria | PAC-FUL-001 |

### UC-CAT-001 — Manage categories

| Field | Value |
|---|---|
| Objective | Manage categories |
| Primary actor | Store owner |
| Supporting actors | — |
| Trigger | Seller edits categories |
| Preconditions | Owns store |
| Main success scenario | 1. Create, rename, nest, order categories |
| Alternative scenarios | — |
| Exception scenarios | Duplicate sibling name refused |
| Success postconditions | Saved |
| Failure postconditions | Unchanged |
| Business rules | — |
| Authorization | Owner |
| Data | DR-007 |
| State transitions | — |
| Audit | — |
| Notifications | — |
| Release priority | P0 |
| Related requirements | FR-CAT-001 |
| Related acceptance criteria | — (see requirement acceptance conditions) |

### UC-CAT-002 — Create simple product

| Field | Value |
|---|---|
| Objective | Create simple product |
| Primary actor | Store owner |
| Supporting actors | — |
| Trigger | Seller adds product |
| Preconditions | Within limit |
| Main success scenario | 1. Enter bilingual content, price, SKU<br>2. Draft created |
| Alternative scenarios | — |
| Exception scenarios | Limit or SKU conflict refused |
| Success postconditions | Draft product with one SKU |
| Failure postconditions | No product |
| Business rules | BR-C001, BR-C002 |
| Authorization | Owner |
| Data | DR-008, DR-010 |
| State transitions | SM-03 → Draft |
| Audit | — |
| Notifications | — |
| Release priority | P0 |
| Related requirements | FR-CAT-002, FR-CAT-008, FR-CAT-009, FR-CAT-013 |
| Related acceptance criteria | PAC-CAT-001 |

### UC-CAT-003 — Create variable product

| Field | Value |
|---|---|
| Objective | Create variable product |
| Primary actor | Store owner |
| Supporting actors | — |
| Trigger | Seller adds variable product |
| Preconditions | Within limits |
| Main success scenario | 1. Choose template or custom attributes<br>2. system generates SKUs<br>3. set prices |
| Alternative scenarios | — |
| Exception scenarios | Variant limit 100 refused |
| Success postconditions | Draft product with SKUs |
| Failure postconditions | No product |
| Business rules | BR-C001 |
| Authorization | Owner |
| Data | DR-008 to DR-010 |
| State transitions | SM-03 → Draft |
| Audit | — |
| Notifications | — |
| Release priority | P0 |
| Related requirements | FR-CAT-003 to FR-CAT-006, FR-CAT-008 |
| Related acceptance criteria | PAC-CAT-001, PAC-CAT-002, PAC-CAT-003 |

### UC-CAT-004 — Manage product images

| Field | Value |
|---|---|
| Objective | Manage product images |
| Primary actor | Store owner |
| Supporting actors | Object storage |
| Trigger | Seller uploads images |
| Preconditions | Within 10 images |
| Main success scenario | 1. Upload<br>2. validate<br>3. compress<br>4. remove EXIF<br>5. thumbnail |
| Alternative scenarios | Reorder; delete |
| Exception scenarios | Wrong type or > 10 MB refused |
| Success postconditions | Images stored |
| Failure postconditions | Unchanged |
| Business rules | — |
| Authorization | Owner |
| Data | DR-011 |
| State transitions | — |
| Audit | — |
| Notifications | — |
| Release priority | P0 |
| Related requirements | FR-CAT-010 to FR-CAT-012 |
| Related acceptance criteria | PAC-CAT-004 |

### UC-CAT-005 — Change product lifecycle

| Field | Value |
|---|---|
| Objective | Change product lifecycle |
| Primary actor | Store owner |
| Supporting actors | Administrator (moderation) |
| Trigger | Seller activates, hides, archives or deletes |
| Preconditions | Owns product |
| Main success scenario | 1. Transition per SM-03 |
| Alternative scenarios | Delete unused draft |
| Exception scenarios | Activation invalid; delete of ordered product refused |
| Success postconditions | New state |
| Failure postconditions | Unchanged |
| Business rules | BR-C009, BR-C018 |
| Authorization | Owner |
| Data | DR-008 |
| State transitions | SM-03 |
| Audit | Moderation actions |
| Notifications | — |
| Release priority | P0 |
| Related requirements | FR-CAT-014 to FR-CAT-016, FR-CAT-019 |
| Related acceptance criteria | PAC-CAT-005, PAC-CAT-006 |

### UC-CAT-006 — Manage prices and discounts

| Field | Value |
|---|---|
| Objective | Manage prices and discounts |
| Primary actor | Store owner |
| Supporting actors | — |
| Trigger | Seller edits prices |
| Preconditions | Owns product |
| Main success scenario | 1. Set base and variant prices<br>2. P1: activate percentage or fixed discount |
| Alternative scenarios | Private cost price (P1) |
| Exception scenarios | Negative result refused |
| Success postconditions | Prices updated for new orders |
| Failure postconditions | Unchanged |
| Business rules | BR-C008 |
| Authorization | Owner |
| Data | DR-010 |
| State transitions | — |
| Audit | Price changes |
| Notifications | — |
| Release priority | P0 / P1 |
| Related requirements | FR-PRICE-001 to FR-PRICE-003, FR-PRICE-008 to FR-PRICE-010 |
| Related acceptance criteria | PAC-PRICE-001, PAC-PRICE-004 |

### UC-INV-001 — Set and restock inventory

| Field | Value |
|---|---|
| Objective | Set and restock inventory |
| Primary actor | Store owner |
| Supporting actors | — |
| Trigger | Seller enters stock |
| Preconditions | Owns SKU |
| Main success scenario | 1. Record initial stock or restock<br>2. movement recorded |
| Alternative scenarios | P1 bulk stock update |
| Exception scenarios | Negative refused |
| Success postconditions | On-hand increased |
| Failure postconditions | Unchanged |
| Business rules | BR-C005 |
| Authorization | Owner |
| Data | DR-012, DR-014 |
| State transitions | — |
| Audit | Movement |
| Notifications | — |
| Release priority | P0 |
| Related requirements | FR-INV-009, FR-INV-012, FR-INV-019 |
| Related acceptance criteria | — (see requirement acceptance conditions) |

### UC-INV-002 — Correct inventory

| Field | Value |
|---|---|
| Objective | Correct inventory |
| Primary actor | Store owner |
| Supporting actors | — |
| Trigger | Seller records a correction |
| Preconditions | Owns SKU |
| Main success scenario | 1. Enter correction with reason<br>2. system checks on-hand ≥ reserved<br>3. movement recorded |
| Alternative scenarios | — |
| Exception scenarios | Below reserved: refused with affected orders |
| Success postconditions | Corrected |
| Failure postconditions | Unchanged |
| Business rules | BR-C017 |
| Authorization | Owner |
| Data | DR-012, DR-014 |
| State transitions | — |
| Audit | Movement |
| Notifications | — |
| Release priority | P0 |
| Related requirements | FR-INV-010, FR-INV-011 |
| Related acceptance criteria | PAC-INV-004, PAC-INV-005 |

### UC-INV-003 — Record missing physical stock

| Field | Value |
|---|---|
| Objective | Record missing physical stock |
| Primary actor | Store owner |
| Supporting actors | — |
| Trigger | Seller finds stock missing |
| Preconditions | Accepted orders affected |
| Main success scenario | 1. Cancel affected orders (UC-ORD-004)<br>2. record correction with reason |
| Alternative scenarios | — |
| Exception scenarios | — |
| Success postconditions | Balances consistent |
| Failure postconditions | — |
| Business rules | BR-C005 |
| Authorization | Owner |
| Data | DR-014 |
| State transitions | SM-07 → Released |
| Audit | Movement and cancellation |
| Notifications | Customer |
| Release priority | P0 |
| Related requirements | FR-INV-023, FR-ORDER-017 |
| Related acceptance criteria | PAC-INV-006 |

### UC-INV-004 — Record external sale

| Field | Value |
|---|---|
| Objective | Record external sale |
| Primary actor | Store owner |
| Supporting actors | — |
| Trigger | Sale outside TeleCart |
| Preconditions | Owns SKU |
| Main success scenario | 1. Record quantity<br>2. on-hand reduced<br>3. movement |
| Alternative scenarios | — |
| Exception scenarios | Below reserved: refused |
| Success postconditions | Recorded |
| Failure postconditions | Unchanged |
| Business rules | BR-C005 |
| Authorization | Owner |
| Data | DR-014 |
| State transitions | — |
| Audit | Movement |
| Notifications | — |
| Release priority | P1 |
| Related requirements | FR-INV-013 |
| Related acceptance criteria | PAC-INV-008 |

### UC-INV-005 — Configure low-stock alerts

| Field | Value |
|---|---|
| Objective | Configure low-stock alerts |
| Primary actor | Store owner |
| Supporting actors | TeleCart Bot |
| Trigger | Seller sets thresholds |
| Preconditions | Owns store |
| Main success scenario | 1. Set store default (default 5) and SKU overrides<br>2. alert on crossing |
| Alternative scenarios | — |
| Exception scenarios | — |
| Success postconditions | Thresholds saved |
| Failure postconditions | — |
| Business rules | — |
| Authorization | Owner |
| Data | DR-010 |
| State transitions | — |
| Audit | — |
| Notifications | Low-stock alert |
| Release priority | P1 |
| Related requirements | FR-INV-014, FR-INV-015, FR-NOTIF-009 |
| Related acceptance criteria | PAC-INV-009 |

### UC-INV-006 — Inspect returned goods

| Field | Value |
|---|---|
| Objective | Inspect returned goods |
| Primary actor | Store owner |
| Supporting actors | — |
| Trigger | Goods back with seller |
| Preconditions | Return Goods received, or fulfillment Returned to seller |
| Main success scenario | 1. Record each item sellable or not sellable |
| Alternative scenarios | — |
| Exception scenarios | — |
| Success postconditions | Restock movement or non-sellable record |
| Failure postconditions | — |
| Business rules | BR-C012 |
| Authorization | Owner |
| Data | DR-014, DR-024 |
| State transitions | SM-09 → Inspected |
| Audit | Inspection |
| Notifications | — |
| Release priority | P0 |
| Related requirements | FR-INV-021, FR-INV-024, FR-RET-011 |
| Related acceptance criteria | PAC-INV-007 |

### UC-SHOP-001 — Browse storefront

| Field | Value |
|---|---|
| Objective | Browse storefront |
| Primary actor | Customer |
| Supporting actors | — |
| Trigger | Customer opens store link |
| Preconditions | Store Published or Paused |
| Main success scenario | 1. View branding, categories, products, availability, prices |
| Alternative scenarios | Converted prices (conditional P1) |
| Exception scenarios | Unavailable store notice |
| Success postconditions | Catalog viewed |
| Failure postconditions | — |
| Business rules | — |
| Authorization | Public |
| Data | DR-005 to DR-011 |
| State transitions | — |
| Audit | — |
| Notifications | — |
| Release priority | P0 |
| Related requirements | FR-SHOP-001 to FR-SHOP-004, FR-SHOP-007 to FR-SHOP-017 |
| Related acceptance criteria | PAC-PRICE-003, PAC-SHOP-001, PAC-LOC-003, PAC-LOC-005, PAC-PERF-001 |

### UC-SHOP-002 — Search and filter products

| Field | Value |
|---|---|
| Objective | Search and filter products |
| Primary actor | Customer |
| Supporting actors | — |
| Trigger | Customer searches |
| Preconditions | Storefront open |
| Main success scenario | 1. Search<br>2. filter by category and availability<br>3. P1 price and attribute filters and sorting |
| Alternative scenarios | — |
| Exception scenarios | No results message |
| Success postconditions | Results |
| Failure postconditions | — |
| Business rules | — |
| Authorization | Public |
| Data | DR-008 |
| State transitions | — |
| Audit | — |
| Notifications | — |
| Release priority | P0 / P1 |
| Related requirements | FR-SHOP-005, FR-SHOP-006, FR-SHOP-018 |
| Related acceptance criteria | PAC-SHOP-003, PAC-PERF-002, PAC-PERF-003 |

### UC-SHOP-003 — Manage cart

| Field | Value |
|---|---|
| Objective | Manage cart |
| Primary actor | Customer |
| Supporting actors | — |
| Trigger | Customer adds items |
| Preconditions | Validated identity |
| Main success scenario | 1. Add, remove, change quantity<br>2. prices and availability revalidated |
| Alternative scenarios | — |
| Exception scenarios | Archived/hidden item flagged; cross-store item refused |
| Success postconditions | Cart saved (no reservation) |
| Failure postconditions | Unchanged |
| Business rules | BR-D001 |
| Authorization | Customer (own cart) |
| Data | DR-015 |
| State transitions | — |
| Audit | — |
| Notifications | — |
| Release priority | P0 |
| Related requirements | FR-CART-001 to FR-CART-011 |
| Related acceptance criteria | PAC-SHOP-002 |

### UC-SHOP-004 — Checkout and submit order

| Field | Value |
|---|---|
| Objective | Checkout and submit order |
| Primary actor | Customer |
| Supporting actors | — |
| Trigger | Customer checks out |
| Preconditions | Validated identity; store Published |
| Main success scenario | 1. Enter phone<br>2. choose delivery or pickup and payment<br>3. see all charges<br>4. submit with idempotency key<br>5. system revalidates and creates order and reservations atomically |
| Alternative scenarios | — |
| Exception scenarios | Price changed; stock gone; store not Published; retry returns original order; rate limit |
| Success postconditions | One order Pending confirmation |
| Failure postconditions | No order |
| Business rules | BR-D002, BR-D003, BR-D004, BR-D020 |
| Authorization | Customer |
| Data | DR-016, DR-017 |
| State transitions | SM-04 → Pending confirmation; SM-07 → Active |
| Audit | Order created |
| Notifications | Seller |
| Release priority | P0 |
| Related requirements | FR-CHK-001 to FR-CHK-014 |
| Related acceptance criteria | PAC-STORE-004, PAC-INV-001, PAC-SHOP-002, PAC-SHOP-004, PAC-SHOP-005, PAC-SHOP-006, PAC-LOC-004, PAC-PERF-004, PAC-PERF-006, PAC-PAY-021 |

### UC-SHOP-005 — View order history and track orders

| Field | Value |
|---|---|
| Objective | View order history and track orders |
| Primary actor | Customer |
| Supporting actors | — |
| Trigger | Customer opens orders |
| Preconditions | Validated identity |
| Main success scenario | 1. List own orders<br>2. view customer-facing progress |
| Alternative scenarios | — |
| Exception scenarios | Other customer's order: refused |
| Success postconditions | — |
| Failure postconditions | — |
| Business rules | BR-D018 |
| Authorization | Customer (own orders) |
| Data | DR-016 |
| State transitions | — |
| Audit | — |
| Notifications | — |
| Release priority | P0 |
| Related requirements | FR-ORDER-013, FR-FUL-013 |
| Related acceptance criteria | PAC-SEC-003 |

### UC-SHOP-006 — Reorder

| Field | Value |
|---|---|
| Objective | Reorder |
| Primary actor | Customer |
| Supporting actors | — |
| Trigger | Customer selects reorder |
| Preconditions | Completed order |
| Main success scenario | 1. Available items added to cart at current prices |
| Alternative scenarios | — |
| Exception scenarios | Unavailable items reported |
| Success postconditions | Cart updated |
| Failure postconditions | — |
| Business rules | — |
| Authorization | Customer |
| Data | DR-015 |
| State transitions | — |
| Audit | — |
| Notifications | — |
| Release priority | P1 |
| Related requirements | FR-ORDER-014 |
| Related acceptance criteria | PAC-SHOP-007 |

### UC-ORD-001 — Accept order

| Field | Value |
|---|---|
| Objective | Accept order |
| Primary actor | Store owner |
| Supporting actors | TeleCart Bot |
| Trigger | New order |
| Preconditions | Pending confirmation; seller Active |
| Main success scenario | 1. Accept in dashboard or bot<br>2. system sets payment requirement and snapshot |
| Alternative scenarios | — |
| Exception scenarios | Restricted seller: accept refused, reject allowed (RD-G06); security lockdown: both refused; after deadline: refused |
| Success postconditions | Confirmed |
| Failure postconditions | Unchanged |
| Business rules | BR-D015 |
| Authorization | Owner |
| Data | DR-016 |
| State transitions | SM-04 → Confirmed; SM-05 → Awaiting payment / Cash due |
| Audit | Acceptance |
| Notifications | Customer |
| Release priority | P0 |
| Related requirements | FR-ORDER-004, FR-ORDER-005, FR-ORDER-007, FR-NOTIF-010 |
| Related acceptance criteria | PAC-ORD-001, PAC-ORD-003, PAC-ORD-006, PAC-SEC-001 |

### UC-ORD-002 — Reject order

| Field | Value |
|---|---|
| Objective | Reject order |
| Primary actor | Store owner |
| Supporting actors | TeleCart Bot |
| Trigger | New order |
| Preconditions | Pending confirmation |
| Main success scenario | 1. Reject with reason |
| Alternative scenarios | — |
| Exception scenarios | Reason missing: refused |
| Success postconditions | Rejected; reservations released |
| Failure postconditions | Unchanged |
| Business rules | — |
| Authorization | Owner |
| Data | DR-016 |
| State transitions | SM-04 → Rejected |
| Audit | Rejection |
| Notifications | Customer |
| Release priority | P0 |
| Related requirements | FR-ORDER-006, FR-NOTIF-011 |
| Related acceptance criteria | PAC-ORD-002 |

### UC-ORD-003 — Expire unconfirmed order

| Field | Value |
|---|---|
| Objective | Expire unconfirmed order |
| Primary actor | System |
| Supporting actors | — |
| Trigger | Deadline passes |
| Preconditions | Pending confirmation |
| Main success scenario | 1. Expire<br>2. release reservations atomically<br>3. notify |
| Alternative scenarios | — |
| Exception scenarios | — |
| Success postconditions | Expired |
| Failure postconditions | — |
| Business rules | BR-D025 |
| Authorization | System |
| Data | DR-016 |
| State transitions | SM-04 → Expired; SM-07 → Released |
| Audit | Expiry |
| Notifications | Both parties where permitted |
| Release priority | P0 |
| Related requirements | FR-ORDER-008 |
| Related acceptance criteria | PAC-ORD-004 |

### UC-ORD-004 — Cancel order for missing stock

| Field | Value |
|---|---|
| Objective | Cancel order for missing stock |
| Primary actor | Store owner |
| Supporting actors | — |
| Trigger | Stock missing |
| Preconditions | Confirmed; not dispatched or collected |
| Main success scenario | 1. Cancel with reason<br>2. release<br>3. refund obligation if paid<br>4. correction recorded |
| Alternative scenarios | — |
| Exception scenarios | After handover: refused |
| Success postconditions | Cancelled |
| Failure postconditions | Unchanged |
| Business rules | — |
| Authorization | Owner |
| Data | DR-016, DR-014 |
| State transitions | SM-04 → Cancelled |
| Audit | Cancellation |
| Notifications | Customer |
| Release priority | P0 |
| Related requirements | FR-ORDER-017, FR-INV-023 |
| Related acceptance criteria | PAC-INV-006 |

### UC-PAY-001 — Pay seller and submit evidence

| Field | Value |
|---|---|
| Objective | Pay seller and submit evidence |
| Primary actor | Customer |
| Supporting actors | Seller's bank or KHQR account (outside TeleCart) |
| Trigger | Order confirmed |
| Preconditions | Awaiting payment |
| Main success scenario | 1. View snapshot instructions<br>2. pay seller directly<br>3. upload evidence and reference |
| Alternative scenarios | — |
| Exception scenarios | Upload type/size refused |
| Success postconditions | Pending verification |
| Failure postconditions | Unchanged |
| Business rules | BR-D008, BR-D024 |
| Authorization | Customer (own order) |
| Data | DR-019 |
| State transitions | SM-05 → Pending verification |
| Audit | Evidence submitted |
| Notifications | Seller |
| Release priority | P0 |
| Related requirements | FR-PAY-006, FR-PAY-008, FR-PAY-009, FR-PAY-024 |
| Related acceptance criteria | PAC-PAY-001, PAC-PAY-002, PAC-PAY-019 |

### UC-PAY-002 — Verify payment

| Field | Value |
|---|---|
| Objective | Verify payment |
| Primary actor | Store owner |
| Supporting actors | — |
| Trigger | Evidence submitted or seller checks account |
| Preconditions | Pending verification or reconciliation |
| Main success scenario | 1. Check actual receipt: amount, currency, recipient, reference<br>2. record Verified |
| Alternative scenarios | Record failure with reason |
| Exception scenarios | Duplicate reference flagged |
| Success postconditions | Verified |
| Failure postconditions | Verification failed |
| Business rules | BR-D009, BR-D019 |
| Authorization | Owner |
| Data | DR-020 |
| State transitions | SM-05 → Verified |
| Audit | Verification |
| Notifications | Customer |
| Release priority | P0 |
| Related requirements | FR-PAY-010 to FR-PAY-014 |
| Related acceptance criteria | PAC-PAY-003, PAC-PAY-004, PAC-PAY-005, PAC-PAY-006 |

### UC-PAY-003 — Handle payment mismatch

| Field | Value |
|---|---|
| Objective | Handle payment mismatch |
| Primary actor | Store owner |
| Supporting actors | Customer |
| Trigger | Wrong amount, currency or recipient |
| Preconditions | Pending verification |
| Main success scenario | 1. Record mismatch<br>2. fulfillment blocked<br>3. customer pays difference or order cancelled with refund |
| Alternative scenarios | — |
| Exception scenarios | Partial payment acceptance refused |
| Success postconditions | Resolved |
| Failure postconditions | Blocked |
| Business rules | BR-D009 |
| Authorization | Owner |
| Data | DR-020 |
| State transitions | SM-05 → Verification failed |
| Audit | Mismatch |
| Notifications | Customer |
| Release priority | P0 |
| Related requirements | FR-PAY-030, FR-PAY-017 |
| Related acceptance criteria | PAC-PAY-007, PAC-PAY-015, PAC-PAY-020 |

### UC-PAY-004 — Reconcile expired payment

| Field | Value |
|---|---|
| Objective | Reconcile expired payment |
| Primary actor | Store owner |
| Supporting actors | System; administrator |
| Trigger | Payment deadline passed |
| Preconditions | Reconciliation required |
| Main success scenario | 1. Within 24 h record verified, not received or mismatch<br>2. at window end system expires (no evidence) or escalates (unresolved evidence) |
| Alternative scenarios | — |
| Exception scenarios | — |
| Success postconditions | Verified, Expired or Escalated |
| Failure postconditions | — |
| Business rules | BR-D010 |
| Authorization | Owner; administrator for escalations |
| Data | DR-020 |
| State transitions | SM-05, SM-07 hold |
| Audit | Outcome |
| Notifications | Both parties; administrator alert on escalation |
| Release priority | P0 |
| Related requirements | FR-PAY-015, FR-PAY-016, FR-PAY-027, FR-INV-007 |
| Related acceptance criteria | PAC-PAY-008, PAC-PAY-009, PAC-PAY-010, PAC-PAY-011, PAC-PAY-012 |

### UC-PAY-005 — Record late payment

| Field | Value |
|---|---|
| Objective | Record late payment |
| Primary actor | Store owner |
| Supporting actors | — |
| Trigger | Money received for ended order |
| Preconditions | Order Expired or Cancelled |
| Main success scenario | 1. Record late payment<br>2. refund obligation created |
| Alternative scenarios | — |
| Exception scenarios | — |
| Success postconditions | Refund pending; order stays ended |
| Failure postconditions | — |
| Business rules | — |
| Authorization | Owner |
| Data | DR-020, DR-025 |
| State transitions | SM-05 Expired → Refund pending |
| Audit | Late payment |
| Notifications | Customer |
| Release priority | P0 |
| Related requirements | FR-PAY-028, FR-ORDER-018 |
| Related acceptance criteria | PAC-ORD-005, PAC-PAY-011 |

### UC-PAY-006 — Record cash collection

| Field | Value |
|---|---|
| Objective | Record cash collection |
| Primary actor | Store owner |
| Supporting actors | — |
| Trigger | Cash handed over |
| Preconditions | Cash due |
| Main success scenario | 1. Record actor, amount, currency, time |
| Alternative scenarios | — |
| Exception scenarios | Amount differs: difference recorded, completion blocked |
| Success postconditions | Cash collected |
| Failure postconditions | Unchanged |
| Business rules | BR-D012 |
| Authorization | Owner |
| Data | DR-020 |
| State transitions | SM-05 → Cash collected |
| Audit | Collection |
| Notifications | — |
| Release priority | P0 |
| Related requirements | FR-PAY-018 |
| Related acceptance criteria | PAC-PAY-014 |

### UC-PAY-007 — View order summary and receipt

| Field | Value |
|---|---|
| Objective | View order summary and receipt |
| Primary actor | Customer |
| Supporting actors | — |
| Trigger | Customer opens order |
| Preconditions | Own order |
| Main success scenario | 1. View summary (P0)<br>2. download verified receipt (P1) |
| Alternative scenarios | — |
| Exception scenarios | — |
| Success postconditions | — |
| Failure postconditions | — |
| Business rules | — |
| Authorization | Customer |
| Data | DR-016 |
| State transitions | — |
| Audit | — |
| Notifications | — |
| Release priority | P0 / P1 |
| Related requirements | FR-PAY-019 to FR-PAY-021 |
| Related acceptance criteria | PAC-PAY-013, PAC-PAY-016 |

### UC-FUL-001 — Prepare and dispatch delivery

| Field | Value |
|---|---|
| Objective | Prepare and dispatch delivery |
| Primary actor | Store owner |
| Supporting actors | TeleCart Bot |
| Trigger | Seller prepares goods |
| Preconditions | Confirmed; payment Verified or cash on delivery |
| Main success scenario | 1. Mark Preparing<br>2. mark Dispatched<br>3. reservations consumed<br>4. stock deducted |
| Alternative scenarios | Out for delivery |
| Exception scenarios | Online unpaid: refused; repeat dispatch: no effect; cancellation request Submitted: refused with CANCELLATION_REQUEST_PENDING (RD-G02) |
| Success postconditions | Dispatched |
| Failure postconditions | Unchanged |
| Business rules | BR-C016, BR-D007 |
| Authorization | Owner |
| Data | DR-022 |
| State transitions | SM-06, SM-07 → Consumed |
| Audit | Dispatch |
| Notifications | Customer |
| Release priority | P0 |
| Related requirements | FR-FUL-006, FR-FUL-007, FR-FUL-016, FR-INV-008, FR-NOTIF-012 |
| Related acceptance criteria | PAC-INV-003, PAC-FUL-002, PAC-FUL-003 |

### UC-FUL-002 — Complete delivery

| Field | Value |
|---|---|
| Objective | Complete delivery |
| Primary actor | Store owner |
| Supporting actors | — |
| Trigger | Goods delivered |
| Preconditions | Dispatched |
| Main success scenario | 1. Mark Delivered<br>2. cash recorded if applicable<br>3. order completes |
| Alternative scenarios | — |
| Exception scenarios | — |
| Success postconditions | Delivered; Completed when paid |
| Failure postconditions | — |
| Business rules | — |
| Authorization | Owner |
| Data | DR-022 |
| State transitions | SM-06 → Delivered; SM-04 → Completed |
| Audit | Delivery |
| Notifications | Customer |
| Release priority | P0 |
| Related requirements | FR-FUL-010, FR-ORDER-015 |
| Related acceptance criteria | PAC-FUL-003 |

### UC-FUL-003 — Handle failed delivery

| Field | Value |
|---|---|
| Objective | Handle failed delivery |
| Primary actor | Store owner |
| Supporting actors | — |
| Trigger | Delivery fails or customer refuses |
| Preconditions | Dispatched |
| Main success scenario | 1. Record reason<br>2. with recorded customer agreement record a redelivery attempt (no new stock deduction or cash collection), or record returned to seller<br>3. inspection |
| Alternative scenarios | — |
| Exception scenarios | — |
| Success postconditions | Delivered after retry, or order Cancelled with refund if paid |
| Failure postconditions | — |
| Business rules | BR-C012 |
| Authorization | Owner |
| Data | DR-022 |
| State transitions | SM-06 → Delivery failed → Returned to seller |
| Audit | Failure and return |
| Notifications | Customer |
| Release priority | P0 |
| Related requirements | FR-FUL-012, FR-FUL-017, FR-FUL-018 |
| Related acceptance criteria | PAC-FUL-005, PAC-FUL-006, PAC-FUL-007 |

### UC-FUL-004 — Hand over pickup order

| Field | Value |
|---|---|
| Objective | Hand over pickup order |
| Primary actor | Store owner |
| Supporting actors | Customer |
| Trigger | Customer arrives |
| Preconditions | Ready for pickup |
| Main success scenario | 1. Check payment Verified or collect cash<br>2. mark Collected<br>3. stock deducted |
| Alternative scenarios | Collection deadline passed and not collected: seller cancels with reason; reservations released; refund obligation if paid; customer notified (FR-FUL-019, RD-G01) |
| Exception scenarios | Online unpaid: refused |
| Success postconditions | Collected |
| Failure postconditions | Unchanged |
| Business rules | BR-D007 |
| Authorization | Owner |
| Data | DR-022 |
| State transitions | SM-06 → Collected |
| Audit | Collection |
| Notifications | Customer |
| Release priority | P0 |
| Related requirements | FR-FUL-008, FR-FUL-009, FR-FUL-011 |
| Related acceptance criteria | PAC-FUL-002, PAC-FUL-004 |

### UC-RET-001 — Cancel before confirmation

| Field | Value |
|---|---|
| Objective | Cancel before confirmation |
| Primary actor | Customer |
| Supporting actors | — |
| Trigger | Customer cancels |
| Preconditions | Pending confirmation |
| Main success scenario | 1. Cancel<br>2. reservations released |
| Alternative scenarios | — |
| Exception scenarios | — |
| Success postconditions | Cancelled |
| Failure postconditions | — |
| Business rules | — |
| Authorization | Customer |
| Data | DR-016 |
| State transitions | SM-04 → Cancelled |
| Audit | Cancellation |
| Notifications | Seller |
| Release priority | P0 |
| Related requirements | FR-RET-001 |
| Related acceptance criteria | PAC-RET-001 |

### UC-RET-002 — Request and decide cancellation

| Field | Value |
|---|---|
| Objective | Request and decide cancellation |
| Primary actor | Customer |
| Supporting actors | Store owner |
| Trigger | Customer requests cancellation |
| Preconditions | Confirmed; before handover |
| Main success scenario | 1. Submit reason<br>2. seller approves (cancel, release, refund obligation) or declines with reason |
| Alternative scenarios | — |
| Exception scenarios | After handover: refused |
| Success postconditions | Executed or Declined |
| Failure postconditions | — |
| Business rules | BR-D021, BR-D022 |
| Authorization | Customer; owner |
| Data | DR-023 |
| State transitions | SM-08 |
| Audit | Decision |
| Notifications | Both parties |
| Release priority | P0 / P1 interface |
| Related requirements | FR-RET-002 to FR-RET-006, FR-RET-015 |
| Related acceptance criteria | PAC-INV-002, PAC-RET-002, PAC-RET-003, PAC-RET-004, PAC-RET-011 |

### UC-RET-003 — Request and process return

| Field | Value |
|---|---|
| Objective | Request and process return |
| Primary actor | Customer |
| Supporting actors | Store owner |
| Trigger | Customer requests return |
| Preconditions | Delivered or Collected; within policy |
| Main success scenario | 1. Request<br>2. seller approves<br>3. receives<br>4. inspects<br>5. resolves with refund obligation |
| Alternative scenarios | Decline with reason |
| Exception scenarios | Quantity above delivered refused |
| Success postconditions | Resolved |
| Failure postconditions | Declined |
| Business rules | BR-D014 |
| Authorization | Customer; owner |
| Data | DR-024 |
| State transitions | SM-09 |
| Audit | Decisions and inspection |
| Notifications | Both parties |
| Release priority | P0 / P1 interface |
| Related requirements | FR-RET-007 to FR-RET-011, FR-RET-015 |
| Related acceptance criteria | PAC-RET-005, PAC-RET-006 |

### UC-RET-004 — Manage refund obligation

| Field | Value |
|---|---|
| Objective | Manage refund obligation |
| Primary actor | Store owner |
| Supporting actors | Customer |
| Trigger | Obligation created |
| Preconditions | Received amount exists |
| Main success scenario | 1. Acknowledge<br>2. initiate<br>3. record completion<br>4. customer acknowledges or disputes |
| Alternative scenarios | Failure and retry |
| Exception scenarios | Over limit or duplicate refused; overdue shown |
| Success postconditions | Closed |
| Failure postconditions | Escalated |
| Business rules | BR-D013 |
| Authorization | Owner; customer |
| Data | DR-025 |
| State transitions | SM-10 |
| Audit | Each step |
| Notifications | Both parties |
| Release priority | P0 / P1 interface |
| Related requirements | FR-RET-005, FR-RET-012 to FR-RET-014, FR-RET-016, FR-RET-019, FR-RET-020 |
| Related acceptance criteria | PAC-RET-007, PAC-RET-008, PAC-RET-009, PAC-RET-010 |

### UC-RET-005 — Submit complaint

| Field | Value |
|---|---|
| Objective | Submit complaint |
| Primary actor | Customer |
| Supporting actors | Administrator |
| Trigger | Problem not resolved |
| Preconditions | — |
| Main success scenario | 1. Contact Telegram support channel<br>2. case recorded |
| Alternative scenarios | P1 complaint interface |
| Exception scenarios | — |
| Success postconditions | Case open |
| Failure postconditions | — |
| Business rules | — |
| Authorization | Any user |
| Data | DR-030 |
| State transitions | — |
| Audit | Case |
| Notifications | Administrator |
| Release priority | P0 / P1 interface |
| Related requirements | FR-RET-017, FR-RET-018 |
| Related acceptance criteria | PAC-RET-010 |

### UC-NOTIF-001 — Link, unlink and relink bot

| Field | Value |
|---|---|
| Objective | Link, unlink and relink bot |
| Primary actor | Store owner |
| Supporting actors | TeleCart Bot |
| Trigger | Seller manages notifications |
| Preconditions | Signed in |
| Main success scenario | 1. Generate single-use code<br>2. send to bot<br>3. linked<br>4. unlink or relink later |
| Alternative scenarios | — |
| Exception scenarios | Expired or used code refused |
| Success postconditions | Destination linked or unlinked |
| Failure postconditions | Unchanged |
| Business rules | — |
| Authorization | Account owner |
| Data | DR-026 |
| State transitions | — |
| Audit | Linking changes |
| Notifications | — |
| Release priority | P0 |
| Related requirements | FR-NOTIF-001 to FR-NOTIF-003 |
| Related acceptance criteria | PAC-NOTIF-001, PAC-NOTIF-002 |

### UC-NOTIF-002 — Act on an order from the bot

| Field | Value |
|---|---|
| Objective | Act on an order from the bot |
| Primary actor | Store owner |
| Supporting actors | TeleCart Bot |
| Trigger | Seller presses a button |
| Preconditions | Linked chat |
| Main success scenario | 1. Callback authenticated, authorized for seller and store, processed idempotently |
| Alternative scenarios | — |
| Exception scenarios | Unauthorized or repeated callback: refused or no effect |
| Success postconditions | Action applied once |
| Failure postconditions | Unchanged |
| Business rules | BR-D016 |
| Authorization | Owner |
| Data | DR-016 |
| State transitions | As the action |
| Audit | Bot action |
| Notifications | — |
| Release priority | P0 |
| Related requirements | FR-NOTIF-010 to FR-NOTIF-014 |
| Related acceptance criteria | PAC-NOTIF-004, PAC-NOTIF-005 |

### UC-NOTIF-003 — Deliver notification

| Field | Value |
|---|---|
| Objective | Deliver notification |
| Primary actor | System |
| Supporting actors | Telegram; email provider |
| Trigger | Business event committed |
| Preconditions | — |
| Main success scenario | 1. Outbox event<br>2. worker sends<br>3. provider acceptance logged<br>4. retries with backoff |
| Alternative scenarios | Suppressed when not permitted |
| Exception scenarios | Permanent failure: dashboard fallback |
| Success postconditions | Provider accepted |
| Failure postconditions | Failed or Suppressed |
| Business rules | BR-D017 |
| Authorization | System |
| Data | DR-026 |
| State transitions | SM-11 |
| Audit | Delivery log |
| Notifications | — |
| Release priority | P0 |
| Related requirements | FR-NOTIF-004 to FR-NOTIF-009, FR-NOTIF-015 to FR-NOTIF-020, FR-NOTIF-023 |
| Related acceptance criteria | PAC-NOTIF-003, PAC-NOTIF-006, PAC-NOTIF-007 |

### UC-ADMIN-001 — Provision administrator

| Field | Value |
|---|---|
| Objective | Provision administrator |
| Primary actor | Platform administrator |
| Supporting actors | — |
| Trigger | New administrator needed |
| Preconditions | Existing administrator with recent MFA, or controlled first-administrator procedure |
| Main success scenario | 1. Create individual account<br>2. enforce MFA enrolment |
| Alternative scenarios | — |
| Exception scenarios | Public registration impossible |
| Success postconditions | Administrator active with MFA |
| Failure postconditions | — |
| Business rules | — |
| Authorization | Administrator |
| Data | DR-034 |
| State transitions | — |
| Audit | Provisioning |
| Notifications | — |
| Release priority | P0 |
| Related requirements | FR-ADMIN-013, FR-ADMIN-015 |
| Related acceptance criteria | PAC-ADMIN-001 |

### UC-ADMIN-002 — Restrict, lock down or reinstate seller

| Field | Value |
|---|---|
| Objective | Restrict, lock down or reinstate seller |
| Primary actor | Platform administrator |
| Supporting actors | — |
| Trigger | Policy breach, verification loss or security incident |
| Preconditions | Recent MFA |
| Main success scenario | 1. Choose restriction or lockdown with reason<br>2. reinstate via procedure |
| Alternative scenarios | — |
| Exception scenarios | No reason or MFA: refused |
| Success postconditions | New restriction state |
| Failure postconditions | Unchanged |
| Business rules | BR-B008 |
| Authorization | Administrator |
| Data | DR-002 |
| State transitions | SM-01b |
| Audit | Action |
| Notifications | Seller |
| Release priority | P0 |
| Related requirements | FR-AUTH-010, FR-ADMIN-002, FR-ADMIN-019 |
| Related acceptance criteria | PAC-ADMIN-002, PAC-ADMIN-003, PAC-ADMIN-004 |

### UC-ADMIN-003 — Suspend or reinstate store

| Field | Value |
|---|---|
| Objective | Suspend or reinstate store |
| Primary actor | Platform administrator |
| Supporting actors | — |
| Trigger | Store breach |
| Preconditions | Recent MFA |
| Main success scenario | 1. Suspend, reinstate to Published, or restore to Paused, with reason (RD-F06) |
| Alternative scenarios | — |
| Exception scenarios | — |
| Success postconditions | Suspended or reinstated |
| Failure postconditions | Unchanged |
| Business rules | BR-B008 |
| Authorization | Administrator |
| Data | DR-005 |
| State transitions | SM-02 |
| Audit | Action |
| Notifications | Owner |
| Release priority | P0 |
| Related requirements | FR-ADMIN-003, FR-ADMIN-005 |
| Related acceptance criteria | PAC-STORE-006, PAC-STORE-009 |

### UC-ADMIN-004 — Moderate product

| Field | Value |
|---|---|
| Objective | Moderate product |
| Primary actor | Platform administrator |
| Supporting actors | Customer (reporter) |
| Trigger | Report or detection |
| Preconditions | — |
| Main success scenario | 1. Investigate<br>2. hide listing with reason<br>3. restrict seller if needed |
| Alternative scenarios | — |
| Exception scenarios | — |
| Success postconditions | Listing hidden |
| Failure postconditions | Unchanged |
| Business rules | — |
| Authorization | Administrator |
| Data | DR-008, DR-030 |
| State transitions | SM-03 → Hidden |
| Audit | Moderation |
| Notifications | Owner |
| Release priority | P0 |
| Related requirements | FR-ADMIN-006, FR-ADMIN-018, FR-CAT-017 |
| Related acceptance criteria | PAC-ADMIN-005 |

### UC-ADMIN-005 — Review payment configuration change

| Field | Value |
|---|---|
| Objective | Review payment configuration change |
| Primary actor | Platform administrator |
| Supporting actors | Store owner |
| Trigger | Change flagged suspicious |
| Preconditions | — |
| Main success scenario | 1. Verify the change, keep the affected online methods disabled, or revert it, with reason<br>2. cash methods stay available if eligible (RD-F02) |
| Alternative scenarios | — |
| Exception scenarios | — |
| Success postconditions | Resolved |
| Failure postconditions | — |
| Business rules | BR-B010 |
| Authorization | Administrator |
| Data | DR-018 |
| State transitions | — |
| Audit | Decision |
| Notifications | Owner |
| Release priority | P0 |
| Related requirements | FR-PAY-031 |
| Related acceptance criteria | PAC-ADMIN-009, PAC-PAY-021 |

### UC-ADMIN-006 — Handle complaint

| Field | Value |
|---|---|
| Objective | Handle complaint |
| Primary actor | Platform administrator |
| Supporting actors | Customer; store owner |
| Trigger | Case opened |
| Preconditions | — |
| Main success scenario | 1. Acknowledge per severity target<br>2. investigate<br>3. record actions and outcome |
| Alternative scenarios | Escalate |
| Exception scenarios | — |
| Success postconditions | Case resolved |
| Failure postconditions | Open |
| Business rules | — |
| Authorization | Administrator |
| Data | DR-030 |
| State transitions | — |
| Audit | Case actions |
| Notifications | Parties |
| Release priority | P0 |
| Related requirements | FR-ADMIN-007 |
| Related acceptance criteria | PAC-ADMIN-006 |

### UC-ADMIN-007 — Manage platform limits and exceptions

| Field | Value |
|---|---|
| Objective | Manage platform limits and exceptions |
| Primary actor | Platform administrator |
| Supporting actors | — |
| Trigger | Configuration change |
| Preconditions | Recent MFA |
| Main success scenario | 1. Set defaults and deadline bounds<br>2. grant per-seller exceptions with reason |
| Alternative scenarios | — |
| Exception scenarios | Invalid bounds refused |
| Success postconditions | Saved; non-destructive enforcement |
| Failure postconditions | Unchanged |
| Business rules | BR-E003, BR-E004, BR-E005 |
| Authorization | Administrator |
| Data | DR-028, DR-029 |
| State transitions | — |
| Audit | Change |
| Notifications | — |
| Release priority | P0 |
| Related requirements | FR-ADMIN-008, FR-ADMIN-009, FR-ADMIN-017, FR-PLAN-001 to FR-PLAN-006 |
| Related acceptance criteria | PAC-ADMIN-008, PAC-PLAN-001, PAC-PLAN-002 |

### UC-ADMIN-008 — Access customer data for support

| Field | Value |
|---|---|
| Objective | Access customer data for support |
| Primary actor | Platform administrator |
| Supporting actors | — |
| Trigger | Support case |
| Preconditions | Case reference |
| Main success scenario | 1. Open customer data with case reference and purpose |
| Alternative scenarios | — |
| Exception scenarios | No case: refused |
| Success postconditions | Access audited |
| Failure postconditions | Refused |
| Business rules | BR-E007 |
| Authorization | Administrator |
| Data | DR-003, DR-030 |
| State transitions | — |
| Audit | Access |
| Notifications | — |
| Release priority | P0 |
| Related requirements | FR-ADMIN-004, FR-ADMIN-011, FR-ADMIN-016 |
| Related acceptance criteria | PAC-ADMIN-007 |

### UC-ADMIN-009 — Manage retention, deletion and legal holds

| Field | Value |
|---|---|
| Objective | Manage retention, deletion and legal holds |
| Primary actor | Platform administrator |
| Supporting actors | — |
| Trigger | Deletion request or legal need |
| Preconditions | — |
| Main success scenario | 1. Place or lift hold<br>2. process deletion respecting obligations and holds |
| Alternative scenarios | — |
| Exception scenarios | Obligations open: deletion waits |
| Success postconditions | Data deleted or anonymized; required records retained |
| Failure postconditions | — |
| Business rules | BR-E009 |
| Authorization | Administrator |
| Data | DR-036 |
| State transitions | SM-01b → Deactivated |
| Audit | Actions |
| Notifications | Requester |
| Release priority | P0 |
| Related requirements | FR-GOV-003, FR-GOV-004, FR-GOV-008, FR-CUST-005 |
| Related acceptance criteria | PAC-GOV-002, PAC-GOV-003 |

### UC-ADMIN-010 — Operate platform and release gates

| Field | Value |
|---|---|
| Objective | Operate platform and release gates |
| Primary actor | Platform administrator |
| Supporting actors | Product owner; operations role |
| Trigger | Operational task or gate review |
| Preconditions | — |
| Main success scenario | 1. Review audit, monitoring, backups, KPIs and gate checklist<br>2. record evidence and product owner approval |
| Alternative scenarios | — |
| Exception scenarios | Missing evidence: gate not passed |
| Success postconditions | Gate decision recorded |
| Failure postconditions | — |
| Business rules | — |
| Authorization | Administrator; product owner |
| Data | DR-027, DR-028 |
| State transitions | — |
| Audit | Gate decisions |
| Notifications | — |
| Release priority | P0 |
| Related requirements | FR-ADMIN-010, FR-ADMIN-012, FR-GOV-001, FR-GOV-002, FR-GOV-005 to FR-GOV-007, FR-GOV-009 |
| Related acceptance criteria | PAC-OPS-001, PAC-OPS-002, PAC-OPS-003, PAC-OPS-004, PAC-GOV-001, PAC-GOV-004, PAC-GOV-005 |

### UC-DATA-001 — Import catalog and stock

| Field | Value |
|---|---|
| Objective | Import catalog and stock |
| Primary actor | Store owner |
| Supporting actors | — |
| Trigger | Seller uploads CSV or Excel |
| Preconditions | Owns store |
| Main success scenario | 1. Upload<br>2. validation preview with row errors<br>3. download error report<br>4. confirm<br>5. atomic apply |
| Alternative scenarios | — |
| Exception scenarios | Any invalid row or failure: nothing applied |
| Success postconditions | All rows applied |
| Failure postconditions | No change |
| Business rules | BR-C013, BR-C019 |
| Authorization | Owner |
| Data | DR-008 to DR-014 |
| State transitions | — |
| Audit | Import |
| Notifications | — |
| Release priority | P1 |
| Related requirements | FR-DATA-001 to FR-DATA-006, FR-DATA-014, FR-DATA-015 |
| Related acceptance criteria | PAC-PERF-005, PAC-DATA-001, PAC-DATA-002, PAC-DATA-003, PAC-DATA-004 |

### UC-DATA-002 — Export business data

| Field | Value |
|---|---|
| Objective | Export business data |
| Primary actor | Store owner |
| Supporting actors | — |
| Trigger | Seller requests export |
| Preconditions | Owns store |
| Main success scenario | 1. Choose catalog, inventory, movements, orders, sales, payments or refunds<br>2. file generated with formula neutralization |
| Alternative scenarios | Customer export only after privacy review |
| Exception scenarios | Other store: refused |
| Success postconditions | File for own store |
| Failure postconditions | — |
| Business rules | BR-E008 |
| Authorization | Owner; audited |
| Data | All store data |
| State transitions | — |
| Audit | Export |
| Notifications | — |
| Release priority | P1 |
| Related requirements | FR-DATA-007 to FR-DATA-013, FR-DATA-016, FR-DATA-017, FR-ANLY-008 |
| Related acceptance criteria | PAC-SEC-004, PAC-DATA-005, PAC-DATA-006 |

### UC-ANLY-001 — View seller analytics

| Field | Value |
|---|---|
| Objective | View seller analytics |
| Primary actor | Store owner |
| Supporting actors | — |
| Trigger | Seller opens analytics |
| Preconditions | Owns store |
| Main success scenario | 1. Select store and period<br>2. view gross/net sales, orders, AOV, products, inventory, estimated profit |
| Alternative scenarios | Switch store |
| Exception scenarios | — |
| Success postconditions | Report shown |
| Failure postconditions | — |
| Business rules | BR-E010 |
| Authorization | Owner |
| Data | DR-016, DR-025 |
| State transitions | — |
| Audit | — |
| Notifications | — |
| Release priority | P1 |
| Related requirements | FR-ANLY-001 to FR-ANLY-007 |
| Related acceptance criteria | PAC-ANLY-001, PAC-ANLY-002, PAC-ANLY-003, PAC-ANLY-004 |

### UC-CUST-001 — View store customer directory

| Field | Value |
|---|---|
| Objective | View store customer directory |
| Primary actor | Store owner |
| Supporting actors | — |
| Trigger | Seller opens customers |
| Preconditions | Owns store |
| Main success scenario | 1. View minimized store-specific customer records and purchase history |
| Alternative scenarios | — |
| Exception scenarios | Other stores' data never shown |
| Success postconditions | — |
| Failure postconditions | — |
| Business rules | BR-E007 |
| Authorization | Owner |
| Data | DR-003 |
| State transitions | — |
| Audit | — |
| Notifications | — |
| Release priority | P1 |
| Related requirements | FR-CUST-001 to FR-CUST-004 |
| Related acceptance criteria | PAC-SEC-002, PAC-SEC-005 |

### UC-LOC-001 — Choose language

| Field | Value |
|---|---|
| Objective | Choose language |
| Primary actor | Customer |
| Supporting actors | — |
| Trigger | User opens the app or switches language |
| Preconditions | — |
| Main success scenario | 1. Initial language from preference, Telegram/browser language, then Khmer<br>2. manual switch saved |
| Alternative scenarios | — |
| Exception scenarios | — |
| Success postconditions | Language set |
| Failure postconditions | — |
| Business rules | — |
| Authorization | Any user |
| Data | DR-001 |
| State transitions | — |
| Audit | — |
| Notifications | — |
| Release priority | P0 |
| Related requirements | FR-LOC-001 to FR-LOC-009 |
| Related acceptance criteria | PAC-LOC-001, PAC-LOC-002 |

### UC-ORD-005 — Create and review a test order

| Field | Value |
|---|---|
| Objective | Create and review a test order |
| Primary actor | Store owner |
| Supporting actors | Administrator (audit) |
| Trigger | Owner wants to check the store flow |
| Preconditions | Owns the store |
| Main success scenario | 1. Create test order in own store<br>2. order labelled Test<br>3. walk through acceptance and simulated steps<br>4. review result |
| Alternative scenarios | — |
| Exception scenarios | Other store: refused |
| Success postconditions | Test order recorded and excluded from sales and KPIs |
| Failure postconditions | No order |
| Business rules | — |
| Authorization | Owner for own store; administrators audit |
| Data | DR-016 |
| State transitions | SM-04 (test) |
| Audit | Test order created |
| Notifications | None to customers |
| Release priority | P0 |
| Related requirements | FR-GOV-005, FR-ORDER-019 |
| Related acceptance criteria | PAC-GOV-006 |

### UC-RET-006 — Dispute a completed refund

| Field | Value |
|---|---|
| Objective | Dispute a completed refund |
| Primary actor | Customer |
| Supporting actors | Store owner; administrator |
| Trigger | Customer disagrees with a refund |
| Preconditions | Refund Completed |
| Main success scenario | 1. Open dispute within the configurable window (OI-046)<br>2. seller responds<br>3. escalated cases resolved by an administrator<br>4. dispute closure recorded |
| Alternative scenarios | — |
| Exception scenarios | Window not configured: dispute handled as complaint |
| Success postconditions | Dispute closed with resolution |
| Failure postconditions | Escalated |
| Business rules | BR-D013 |
| Authorization | Customer; owner; administrator |
| Data | DR-025, DR-030 |
| State transitions | SM-10 Completed → Disputed → Closed |
| Audit | Dispute events |
| Notifications | Both parties |
| Release priority | P0 |
| Related requirements | FR-RET-020, FR-RET-022, FR-ADMIN-007 |
| Related acceptance criteria | PAC-RET-012 |

### UC-P2-001 — Deferred capabilities (placeholder)

| Field | Value |
|---|---|
| Objective | Deferred capabilities (placeholder) |
| Primary actor | — |
| Supporting actors | — |
| Trigger | — |
| Preconditions | — |
| Main success scenario | 1. Employees and staff permissions, staff groups, branded bots, automated KHQR verification, automated seller approval, subscription billing, courier integrations, delivery OTP, advanced promotions, loyalty, reviews, combined analytics, marketplace |
| Alternative scenarios | — |
| Exception scenarios | — |
| Success postconditions | — |
| Failure postconditions | — |
| Business rules | — |
| Authorization | — |
| Data | — |
| State transitions | — |
| Audit | — |
| Notifications | — |
| Release priority | P2 (Deferred) |
| Related requirements | FR-PAY-025, FR-PAY-026, FR-FUL-014, FR-FUL-015, FR-NOTIF-021, FR-NOTIF-022, FR-PLAN-007, FR-PLAN-008 |
| Related acceptance criteria | — (see requirement acceptance conditions) |

### UC-AUTH-008 — Start selling inside Telegram

| Field | Value |
|---|---|
| Objective | Create a seller account from the Seller Mini App |
| Primary actor | Prospective store owner |
| Supporting actors | Telegram |
| Trigger | Person opens the Seller Mini App from the central bot |
| Preconditions | Telegram user not linked to a seller account |
| Main success scenario | 1. System validates initData<br>2. person accepts the seller terms<br>3. system creates the seller account and the link<br>4. Telegram verification recorded<br>5. person continues to store setup |
| Alternative scenarios | Telegram user already linked: signed in (UC-AUTH-009) |
| Exception scenarios | Invalid, stale or replayed initData: refused |
| Success postconditions | Seller account linked one-to-one; verification partly complete |
| Failure postconditions | No account |
| Business rules | BR-L01, BR-L02 |
| Authorization | Seller Mini App, rate-limited |
| Data | DR-002 |
| State transitions | SM-01 → Not submitted |
| Audit | Account creation, link |
| Notifications | Welcome message from the bot when permitted |
| Release priority | P0 (R1.0) |
| Related requirements | FR-AUTH-020, FR-AUTH-022, FR-ONB-011 |
| Related acceptance criteria | PAC-AUTH-014, PAC-AUTH-015 |

### UC-AUTH-009 — Sign in to the Seller Mini App

| Field | Value |
|---|---|
| Objective | Reach the seller workspace inside Telegram |
| Primary actor | Store owner |
| Supporting actors | Telegram |
| Trigger | Seller opens the Seller Mini App |
| Preconditions | Active seller–Telegram link |
| Main success scenario | 1. System validates initData<br>2. link found<br>3. Seller Mini App session created |
| Alternative scenarios | No link: UC-AUTH-008 or UC-AUTH-010 |
| Exception scenarios | Restricted account: restricted mode per FR-AUTH-010 |
| Success postconditions | Seller session scoped to the Seller Mini App |
| Failure postconditions | No session |
| Business rules | BR-L01 |
| Authorization | Seller Mini App |
| Data | — |
| State transitions | — |
| Audit | Sign-in |
| Notifications | — |
| Release priority | P0 (R1.0) |
| Related requirements | FR-AUTH-021, FR-AUTH-026, NFR-SEC-021 |
| Related acceptance criteria | PAC-AUTH-014, PAC-AUTH-016 |

### UC-AUTH-010 — Link an existing seller account to Telegram

| Field | Value |
|---|---|
| Objective | Use an existing website account in Telegram |
| Primary actor | Store owner |
| Supporting actors | Telegram |
| Trigger | Seller chooses "Link my existing account" in the Seller Mini App |
| Preconditions | Existing seller account; Telegram user not linked |
| Main success scenario | 1. Seller signs in with username and password (or confirms a deep link from the website)<br>2. system creates the link<br>3. alert sent to the seller |
| Alternative scenarios | — |
| Exception scenarios | Telegram user linked to another account: refused |
| Success postconditions | One-to-one link |
| Failure postconditions | No link |
| Business rules | BR-L01, BR-L02 |
| Authorization | Owner of the seller account |
| Data | — |
| State transitions | — |
| Audit | Link created |
| Notifications | New link alert |
| Release priority | P0 (R1.0) |
| Related requirements | FR-AUTH-022 |
| Related acceptance criteria | PAC-AUTH-015 |

### UC-STORE-010 — Set up a store with guidance

| Field | Value |
|---|---|
| Objective | Prepare a store for publication in one guided flow |
| Primary actor | Store owner |
| Supporting actors | — |
| Trigger | Seller creates a store or opens "Get your store ready" |
| Preconditions | Store in setup |
| Main success scenario | 1. Name and link<br>2. logo<br>3. payment methods<br>4. delivery or pickup<br>5. return policy<br>6. disclosures<br>7. recovery email if missing<br>8. publish when eligible |
| Alternative scenarios | Any step skipped and resumed later |
| Exception scenarios | Item waiting for TeleCart (verification review, legal approval): shown as waiting, no seller action |
| Success postconditions | Checklist complete or remaining items listed |
| Failure postconditions | Entered data kept |
| Business rules | BR-B001, BR-L03 |
| Authorization | Owner |
| Data | — |
| State transitions | SM-02 Draft → Published (when eligible) |
| Audit | Per setting |
| Notifications | — |
| Release priority | P0 (R1.0) |
| Related requirements | FR-STORE-023, FR-STORE-009, FR-AUTH-023 |
| Related acceptance criteria | PAC-STORE-012 |

### UC-STORE-011 — Share a store

| Field | Value |
|---|---|
| Objective | Bring customers to the store |
| Primary actor | Store owner |
| Supporting actors | Telegram |
| Trigger | Seller chooses Share store |
| Preconditions | Store published |
| Main success scenario | 1. Seller picks Share to Telegram, Copy link or QR code<br>2. public link shared |
| Alternative scenarios | Store not yet published: warning that customers see an unavailable notice |
| Exception scenarios | Share unavailable in the client: copy and QR |
| Success postconditions | — |
| Failure postconditions | — |
| Business rules | — |
| Authorization | Owner |
| Data | — |
| State transitions | — |
| Audit | — |
| Notifications | — |
| Release priority | P0 (R1.0) |
| Related requirements | FR-STORE-024, FR-STORE-011 |
| Related acceptance criteria | PAC-STORE-013 |

### UC-CAT-007 — Add a product quickly

| Field | Value |
|---|---|
| Objective | Add a product with minimal effort and explicit intent |
| Primary actor | Store owner |
| Supporting actors | — |
| Trigger | Seller chooses Add product |
| Preconditions | Store mutable |
| Main success scenario | 1. Photo<br>2. name<br>3. price<br>4. stock<br>5. Add to store (or Save as draft) |
| Alternative scenarios | More details: description, category, images, cost, SKU, variants, second language |
| Exception scenarios | Ineligible with Add to store: saved as draft with missing items listed |
| Success postconditions | Product active or draft as chosen |
| Failure postconditions | Entered data kept |
| Business rules | BR-L05, BR-C (catalog rules) |
| Authorization | Owner |
| Data | — |
| State transitions | SM-03 → Draft or Active |
| Audit | Product created |
| Notifications | — |
| Release priority | P0 (R1.0) |
| Related requirements | FR-CAT-020, FR-CAT-021 |
| Related acceptance criteria | PAC-CAT-008, PAC-CAT-009 |

### UC-ADMIN-011 — Record legal approval of disclosures

| Field | Value |
|---|---|
| Objective | Open the legal gate on the basis of an actual legal review |
| Primary actor | Platform administrator |
| Supporting actors | Second administrator, legal advisor |
| Trigger | Legal review completed |
| Preconditions | Legal review reference exists |
| Main success scenario | 1. Administrator A records approval with MFA and the legal reference<br>2. administrator B confirms with MFA<br>3. gate opens; audit records both |
| Alternative scenarios | Withdrawal by the same control |
| Exception scenarios | Same administrator twice: refused |
| Success postconditions | Legal gate open with a traceable record |
| Failure postconditions | Gate closed |
| Business rules | BR-L07 |
| Authorization | Two administrators with MFA step-up |
| Data | — |
| State transitions | — |
| Audit | Both actions |
| Notifications | — |
| Release priority | P0 (R1.0) |
| Related requirements | FR-ADMIN-022, FR-CHK-014 |
| Related acceptance criteria | PAC-ADMIN-010 |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-003 | Initial use case catalog. |
| 1.1.0 | 2026-12-17 | TASK-004 | Checkpoint F decisions (RD-F01 to RD-F08) and PROMPT-003.1 audit remediation. |
| 1.2.0 | 2026-12-17 | TASK-005 | Checkpoint G: UC-ORD-001, UC-FUL-001, UC-FUL-004, UC-STORE-005. |
| 1.3.0 | 2026-12-19 | TASK-011 | UC-AUTH-008 to UC-AUTH-010, UC-STORE-010, UC-STORE-011, UC-CAT-007, UC-ADMIN-011 (Checkpoint L). |
