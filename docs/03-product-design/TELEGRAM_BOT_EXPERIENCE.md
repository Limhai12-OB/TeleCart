# TeleCart — Telegram Bot Experience

| Attribute | Value |
|---|---|
| Document ID | PDS-011 |
| Version | 1.2.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-23 |
| Purpose | Specify the TeleCart Bot experience for customers and sellers. |
| Related documents | [Product Design Index](PRODUCT_DESIGN_INDEX.md), [SRS](../01-requirements/SOFTWARE_REQUIREMENTS_SPECIFICATION.md), [Workflow Index](../02-workflows/WORKFLOW_INDEX.md), [State Machines](../02-workflows/STATE_MACHINES.md) |
| Source references | B10, B11, D5.1 to D5.5, RD-B11, RD-B12, RD-D07, RD-D13 |

---

> **Design status.** Everything in this document is a proposal pending product owner design review. Visual values, Khmer text and layouts are not approved and have not been usability-tested.

## 1. Principles

- One central TeleCart Bot; no per-seller bots (B10; branded bots are P2).
- Messages are store-labelled and contain the minimum data; no customer address or phone, no account numbers, no evidence images, no passwords or tokens.
- Delivery status is recorded as *provider accepted* or *failed*; TeleCart never shows that a message was read.
- Every message has a dashboard or Mini App fallback (RD-D07).

## 2. Entry points

| Entry | Audience | Behavior |
|---|---|---|
| Store link opening the Mini App | Customer | SCR-CUS-001 |
| Order link in a message | Customer | SCR-CUS-014 after identity validation |
| Linking code from SCR-SEL-043 | Seller | Links the chat as notification destination (not a login) |
| Telegram verification from SCR-SEL-008 | Seller | Verifies Telegram identity for onboarding |

## 3. Callback actions

| Action | Allowed for | Guards | Invalid or expired callback |
|---|---|---|---|
| Accept / Reject | Linked owner of the order's store | Order Pending confirmation; Accept: seller Active; Reject: seller Active or Restricted, never in security lockdown (RD-G06) | Reply: 'This action is no longer available' + dashboard link; no state change |
| Mark preparing / dispatched / ready / collected | Linked owner | Payment gate (online Verified or cash) | Same |
| Open in dashboard | Linked owner | — | — |

All callbacks are authenticated, authorized for seller and store, and idempotent (FR-NOTIF-013, FR-NOTIF-014). Repeated callbacks reply with the current state.

## 4. Message templates

Khmer text is proposed and requires native-language review. Placeholders in braces.

| ID | Audience | Event | English | Khmer (proposed) | Buttons | Data restrictions |
|---|---|---|---|---|---|---|
| BOT-01 | Seller | New order | New order {ref} in {store}: {items} items, total {amount}. | ការបញ្ជាទិញថ្មី {ref} នៅ {store}៖ {items} មុខ សរុប {amount}។ | Accept; Reject; Open dashboard | No customer phone or address |
| BOT-02 | Seller | Payment evidence submitted | Payment evidence received for {ref}. Check your own account before confirming. | បានទទួលភស្តុតាងបង់ប្រាក់សម្រាប់ {ref}។ សូមពិនិត្យគណនីរបស់អ្នកមុនពេលបញ្ជាក់។ | Open verification | No evidence image in the message |
| BOT-03 | Seller | Payment deadline passed | Payment for {ref} needs reconciliation (24-hour window). | ការបង់ប្រាក់សម្រាប់ {ref} ត្រូវការផ្ទៀងផ្ទាត់ (រយៈពេល ២៤ ម៉ោង)។ | Open reconciliation | — |
| BOT-04 | Seller | Reconciliation escalated | Payment for {ref} is still unresolved and has been escalated. | ការបង់ប្រាក់សម្រាប់ {ref} នៅមិនទាន់ដោះស្រាយ ហើយត្រូវបានបញ្ជូនបន្ត។ | Open reconciliation | — |
| BOT-05 | Seller | Cancellation request | Customer requested cancellation of {ref}. | អតិថិជនស្នើសុំលុបចោល {ref}។ | Open request | — |
| BOT-06 | Seller | Return request | Return requested for {ref}. | មានសំណើប្តូរ/ត្រឡប់ទំនិញសម្រាប់ {ref}។ | Open request | — |
| BOT-07 | Seller | Refund overdue | Refund for {ref} is overdue. | ការសងប្រាក់វិញសម្រាប់ {ref} ហួសកំណត់។ | Open refunds | — |
| BOT-08 | Seller | Low stock (P1) | {sku} is low: {available} available. | {sku} ជិតអស់ស្តុក៖ នៅសល់ {available}។ | Open inventory | — |
| BOT-09 | Seller | Security notice | A security setting changed on your account: {change}. If this was not you, contact support. | ការកំណត់សុវត្ថិភាពបានផ្លាស់ប្តូរ៖ {change}។ បើមិនមែនជាអ្នក សូមទាក់ទងជំនួយ។ | Contact support | No account numbers, passwords or tokens |
| BOT-10 | Seller | Payment method disabled | {method} is temporarily disabled for {store} until your change is verified. | {method} ត្រូវបានបិទជាបណ្តោះអាសន្នសម្រាប់ {store} រហូតដល់ការផ្លាស់ប្តូររបស់អ្នកត្រូវបានផ្ទៀងផ្ទាត់។ | Open payment settings | No account numbers |
| BOT-11 | Seller | Verification decision | Your seller verification was {decision}. {reason} | ការផ្ទៀងផ្ទាត់អ្នកលក់របស់អ្នកត្រូវបាន {decision}។ {reason} | Open onboarding | — |
| BOT-12 | Customer | Order accepted | {store} accepted order {ref}. Please pay within {deadline}. | {store} បានទទួលការបញ្ជាទិញ {ref}។ សូមបង់ប្រាក់ក្នុងរយៈពេល {deadline}។ | Open payment instructions | Only where messaging is permitted |
| BOT-13 | Customer | Payment confirmed | {store} confirmed your payment for {ref}. | {store} បានបញ្ជាក់ការបង់ប្រាក់របស់អ្នកសម្រាប់ {ref}។ | Open order | Sent only after seller verification |
| BOT-14 | Customer | Order on the way / ready | Order {ref} is {status}. | ការបញ្ជាទិញ {ref} {status}។ | Open order | — |
| BOT-15 | Customer | Order not accepted / expired / cancelled | Order {ref} was {status}. {reason} | ការបញ្ជាទិញ {ref} ត្រូវបាន {status}។ {reason} | Open order | — |
| BOT-16 | Customer | Refund update | Refund for {ref}: {status}. | ការសងប្រាក់វិញសម្រាប់ {ref}៖ {status}។ | Open refund | — |

## 5. Preferences and permissions

- Customer messages are sent only where Telegram permits the bot to message the customer (OI-007); otherwise the Mini App shows the status.
- Notification preferences beyond link/unlink are not approved and are not designed.
- Email copies: P0 security emails only; P1 verification decision copies (RD-D13).

## 6. Failure behavior

Failed or suppressed messages appear in SCR-SEL-040 for sellers; business changes are never rolled back (FR-NOTIF-019).

## PROMPT-014B.3 revision: View order only (RD-P03, D5.3-A1)

For the MVP the seller bot offers **no order-changing actions**. Superseded (kept above for history): the "Accept / Reject" and "Mark preparing / dispatched / ready / collected" callback actions in §3 and the Accept and Reject buttons of BOT-01. Replacement template for the ordering milestone:

| ID | Audience | Event | English | Buttons | Data restrictions |
|---|---|---|---|---|---|
| BOT-01b | Seller | Order request | New order request {ref} in {store}: {items} (subtotal {amount}). {method}. Delivery fee: {fee status}. Status: {status}. | View order (opens the Seller Mini App) | Customer first name only; no phone, address or payment data |

Opening the order requires the store owner's Seller Mini App session (identity, store ownership, order authorization). Khmer text to be written with the ordering milestone and reviewed (OI-055). Customer messages for revised quotes and the acceptance reminder follow RD-P02 and RD-P05.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-004 | Initial draft. |
| 1.1.0 | 2026-12-17 | TASK-005 | Accept/Reject guard per RD-G06. |
| 1.2.0 | 2026-12-23 | TASK-014B.3 | View order only (RD-P03): direct actions and BOT-01 buttons superseded for the MVP; BOT-01b. |
