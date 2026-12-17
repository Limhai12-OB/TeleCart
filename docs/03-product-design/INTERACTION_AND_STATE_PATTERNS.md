# TeleCart — Interaction and State Patterns

| Attribute | Value |
|---|---|
| Document ID | PDS-012 |
| Version | 1.1.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Define reusable interaction patterns and the presentation of canonical business states. |
| Related documents | [Product Design Index](PRODUCT_DESIGN_INDEX.md), [SRS](../01-requirements/SOFTWARE_REQUIREMENTS_SPECIFICATION.md), [Workflow Index](../02-workflows/WORKFLOW_INDEX.md), [State Machines](../02-workflows/STATE_MACHINES.md) |
| Source references | State Machines SM-01 to SM-11 |

---

> **Design status.** Everything in this document is a proposal pending product owner design review. Visual values, Khmer text and layouts are not approved and have not been usability-tested.

## 1. Interaction patterns

| ID | Pattern | Rule |
|---|---|---|
| PAT-01 | Form validation | Validate on blur and on submit; never block typing; server validation is authoritative |
| PAT-02 | Inline errors | Below the field, linked with aria-describedby; icon + text |
| PAT-03 | Error summary | At the top of long forms on submit, linking to each field; focus moves to the summary |
| PAT-04 | Loading and skeletons | Skeleton matching layout for initial loads; spinner in buttons for actions; aria-busy |
| PAT-05 | Progress | Determinate bars for uploads and imports |
| PAT-06 | Empty states | Title, explanation, one next action (CMP-EMPTY) |
| PAT-07 | Success feedback | Toast for routine saves; persistent alert for outcomes that change state |
| PAT-08 | Persistent alerts | CMP-ALERT for conditions that remain true (restriction, paused store, mismatch) |
| PAT-09 | Confirmation dialogs | For state changes with consequences; state the consequence in the title |
| PAT-10 | Destructive actions | Destructive style; consequence text; explicit confirmation plus recent re-authentication for store closure (RD-G10); typed confirmation remains a proposed presentation |
| PAT-11 | Unsaved changes | Warn on navigation away; never on read-only pages |
| PAT-12 | Pagination | Numbered in dashboards (≤ 100 per page); load more in the Mini App |
| PAT-13 | Search, filters, sorting | Active filters shown as removable chips; result count announced |
| PAT-14 | Data tables | Sortable headers; row actions in a menu; stacked cards on small screens |
| PAT-15 | Disabled actions | Visible with an explanation; never silently missing when the user expects them |
| PAT-16 | Bulk actions | Only where approved (P1 bulk product updates); selection count and confirmation |
| PAT-17 | File uploads | Type and size stated before upload; progress; retry; private files never previewed outside authorized screens |
| PAT-18 | Import preview | Valid/invalid counts; row errors; downloadable report; explicit confirmation; all-or-nothing |
| PAT-19 | Duplicate submission prevention | Button enters loading state; idempotency key reused on retry; second tap has no effect |
| PAT-20 | Re-authentication | SCR-SEL-044 before approved sensitive operations; returns to the task after success |
| PAT-21 | Session expiry | SCR-SHR-001; keep unsaved form data locally where safe (no secrets) |
| PAT-22 | Permission denial | SCR-SHR-003; same response for missing and other-tenant resources |
| PAT-23 | Network failure and retry | Connection alert; automatic retry for reads; explicit retry for writes with the same idempotency key |
| PAT-24 | Stale data | 'Updated' notice with refresh when the server state changed; never overwrite newer state |
| PAT-25 | Concurrent updates | Server rejects conflicting state transitions; UI shows the current state and allowed actions |
| PAT-26 | Security-sensitive actions | Re-authentication (sellers) or MFA re-authentication (admins); reason capture; audit notice |
| PAT-27 | Audit reason capture | CMP-REASON required for administrative actions; stored with the audit event |
| PAT-28 | Test mode | CMP-BANNER on every test-order surface; test data never in real lists without a Test label |

## 2. State presentation map

Canonical state names are unchanged from [State Machines](../02-workflows/STATE_MACHINES.md). Display labels are presentation only. Khmer labels are proposals requiring native-language review. Every status uses icon + text (never color alone).

| Family | Canonical state | English label | Khmer label (proposed) | Available actions | Disabled actions | Visibility | Visual treatment | Non-color indicator (icon) |
|---|---|---|---|---|---|---|---|---|
| Order | Pending confirmation | Waiting for the seller | កំពុងរង់ចាំអ្នកលក់បញ្ជាក់ | Seller: accept, reject. Customer: cancel | Payment and fulfillment actions | All | Neutral | clock |
| Order | Confirmed | Accepted | បានទទួលការបញ្ជាទិញ | Payment and fulfillment per their states | Reject | All | Info | check |
| Order | Completed | Completed | បានបញ្ចប់ | Return request (customer, within policy) | Cancellation | All | Success | check-circle |
| Order | Rejected | Not accepted | មិនត្រូវបានទទួល | None | All | All, with reason | Neutral | x-circle |
| Order | Expired | Expired | ផុតកំណត់ | Seller: record late payment | Accept, verify, fulfill | All, with reason | Neutral | hourglass |
| Order | Cancelled | Cancelled | បានលុបចោល | Refund actions if applicable | Fulfillment | All, with reason | Neutral | ban |
| Payment | Unpaid | Not due yet | មិនទាន់ដល់ពេលបង់ប្រាក់ | None | Pay | Customer: hidden until confirmation | Neutral | minus |
| Payment | Awaiting payment | Please pay | សូមបង់ប្រាក់ | Customer: pay, submit evidence | Seller: dispatch, collect | All | Warning | wallet |
| Payment | Pending verification | Payment being checked | កំពុងពិនិត្យការបង់ប្រាក់ | Seller: confirm received, not received, record mismatch | Dispatch, collection | All | Info | search |
| Payment | Verification failed | Payment not found | រកមិនឃើញការបង់ប្រាក់ | Customer: submit new evidence | Dispatch, collection | All, with reason | Danger | alert-triangle |
| Payment | Mismatch reconciliation | Payment needs attention | ការបង់ប្រាក់ត្រូវការពិនិត្យ | Customer: pay verified balance. Seller: verify balance, cancel with refund | Dispatch, collection, automatic acceptance | All, with amounts | Warning | scale |
| Payment | Reconciliation required | Payment being checked | កំពុងពិនិត្យការបង់ប្រាក់ | Seller: verify, record not received, record mismatch | Dispatch, collection | Customer sees 'Payment being checked'; seller sees 'Reconciliation required' with window | Warning | search |
| Payment | Reconciliation escalated | Payment being checked | កំពុងពិនិត្យការបង់ប្រាក់ | Seller: verify, record not received. Admin: monitor | Dispatch, collection | Customer sees 'Payment being checked'; seller and admin see 'Escalated' | Warning | flag |
| Payment | Verified | Paid (confirmed by seller) | បានបង់ (អ្នកលក់បានបញ្ជាក់) | Fulfillment | — | All | Success | check-circle |
| Payment | Cash due | Pay cash on receipt | បង់ប្រាក់សុទ្ធពេលទទួលទំនិញ | Seller: record cash at handover | — | All | Neutral | banknote |
| Payment | Cash collected | Cash paid | បានបង់ប្រាក់សុទ្ធ | — | Record cash again | All | Success | check-circle |
| Payment | Refund pending | Refund in progress | កំពុងដំណើរការសងប្រាក់វិញ | See refund | — | All | Info | rotate-ccw |
| Payment | Partially refunded | Partly refunded | បានសងប្រាក់វិញមួយផ្នែក | See refund | — | All | Info | rotate-ccw |
| Payment | Refunded | Refunded | បានសងប្រាក់វិញ | — | — | All | Neutral | check |
| Payment | Expired | Not paid | មិនបានបង់ប្រាក់ | Seller: record late payment | Verify | All | Neutral | hourglass |
| Payment | Void | No payment needed | មិនត្រូវបង់ប្រាក់ | — | — | All | Neutral | minus |
| Fulfillment | Not started | Not started | មិនទាន់ចាប់ផ្តើម | Seller: start preparing | — | All | Neutral | minus |
| Fulfillment | Preparing | Preparing your order | កំពុងរៀបចំការបញ្ជាទិញ | Seller: dispatch or ready for pickup (payment gate) | — | All | Info | package |
| Fulfillment | Dispatched | On the way | កំពុងដឹកជញ្ជូន | Seller: out for delivery, delivered, failed | — | All | Info | truck |
| Fulfillment | Out for delivery | On the way | កំពុងដឹកជញ្ជូន | Seller: delivered, failed | — | All | Info | truck |
| Fulfillment | Delivered | Delivered | បានដឹកដល់ | Customer: return request | — | All | Success | check-circle |
| Fulfillment | Delivery failed | Delivery problem | មានបញ្ហាក្នុងការដឹកជញ្ជូន | Seller: redelivery with agreement, returned to seller | — | All, with reason | Warning | alert-triangle |
| Fulfillment | Returned to seller | Returned to the seller | បានប្រគល់ត្រឡប់ទៅអ្នកលក់វិញ | Seller: inspection | — | All | Neutral | undo |
| Fulfillment | Ready for pickup | Ready for pickup | រួចរាល់សម្រាប់មកយក | Seller: record collection | — | All | Info | store |
| Fulfillment | Collected | Collected | បានមកយករួច | Customer: return request | — | All | Success | check-circle |
| Fulfillment | Cancelled | Cancelled | បានលុបចោល | — | — | All | Neutral | ban |
| Store | Draft | Draft | សេចក្តីព្រាង | Publish, close | — | Owner | Neutral | edit |
| Store | Published | Open | កំពុងបើក | Pause, close | — | All | Success | store |
| Store | Paused | Temporarily not taking orders | ផ្អាកការទទួលការបញ្ជាទិញជាបណ្តោះអាសន្ន | Resume, close | Checkout | All | Warning | pause |
| Store | Suspended | Unavailable | មិនអាចប្រើបាន | Owner: resolve existing orders | Resume, checkout | Customer: 'Unavailable' without reason; owner and admin: suspended with reason | Danger | lock |
| Store | Closing | Closing | កំពុងបិទ | Resolve obligations, cancel closure (eligibility), final closure | Checkout | All | Warning | door |
| Store | Closed | Closed | បានបិទ | — | All | All | Neutral | ban |
| Product | Draft | Draft | សេចក្តីព្រាង | Activate, delete if unused | — | Owner | Neutral | edit |
| Product | Active | Active | កំពុងលក់ | Hide, archive | — | All | Success | check |
| Product | Hidden | Hidden | បានលាក់ | Unhide (moderation: admin only), archive | Purchase | Owner, admin | Neutral | eye-off |
| Product | Archived | Archived | បានរក្សាទុកក្នុងបណ្ណសារ | — | Purchase, unarchive | Owner, admin | Neutral | archive |
| Refund | Required | Refund due | ត្រូវសងប្រាក់វិញ | Seller: acknowledge, initiate | — | All | Warning | rotate-ccw |
| Refund | Acknowledged | Refund acknowledged | អ្នកលក់បានទទួលស្គាល់ការសងប្រាក់វិញ | Seller: initiate | — | All | Info | rotate-ccw |
| Refund | Initiated | Refund being sent | កំពុងផ្ញើប្រាក់សងវិញ | Seller: record completion or failure | — | All | Info | send |
| Refund | Failed | Refund failed — seller will retry | ការសងប្រាក់វិញមិនបានសម្រេច | Seller: retry. Customer: contact support | — | All | Danger | alert-triangle |
| Refund | Escalated | Refund under review by TeleCart support | ករណីសងប្រាក់វិញកំពុងត្រូវបានពិនិត្យដោយក្រុមជំនួយ | Administrator: resolve | — | All | Warning | flag |
| Refund | Completed | Refund sent by seller | អ្នកលក់បានសងប្រាក់វិញ | Customer: confirm or dispute | — | All | Info | check |
| Refund | Disputed | Refund disputed | មានការជំទាស់លើការសងប្រាក់ | Seller respond; admin resolve | — | All | Danger | alert-octagon |
| Refund | Closed | Refund closed | បានបិទករណីសងប្រាក់ | — | — | All | Neutral | check |

Seller-account states (Not submitted, Pending review, Approved, Rejected, Revoked; Active, Restricted, Security lockdown, Deactivated), reservation states and notification states are shown to sellers and administrators with their canonical names.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-004 | Initial draft. |
| 1.1.0 | 2026-12-17 | TASK-005 | PAT-10 aligned with RD-G10. |
