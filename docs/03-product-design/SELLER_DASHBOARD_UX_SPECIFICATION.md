# TeleCart — Seller Dashboard UX Specification

| Attribute | Value |
|---|---|
| Document ID | PDS-009 |
| Version | 1.4.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-23 |
| Purpose | Specify the screens of the Seller dashboard using the PROMPT-004 §20 screen standard. |
| Related documents | [Product Design Index](PRODUCT_DESIGN_INDEX.md), [SRS](../01-requirements/SOFTWARE_REQUIREMENTS_SPECIFICATION.md), [Workflow Index](../02-workflows/WORKFLOW_INDEX.md), [State Machines](../02-workflows/STATE_MACHINES.md) |
| Source references | Screen Inventory; requirements per screen |

---

> **Design status.** Everything in this document is a proposal pending product owner design review. Visual values, Khmer text and layouts are not approved and have not been usability-tested.

## 1. Scope

Responsive web dashboard for store owners. No employee or staff roles (P2). Real and test activity are always distinguished.

States use shared patterns: loading PAT-04, empty PAT-06, error PAT-02/PAT-03, success PAT-07, disabled PAT-15, unauthorized PAT-22, offline PAT-23, duplicate submission PAT-19, session expiry PAT-21, sensitive actions PAT-26 ([Interaction and State Patterns](INTERACTION_AND_STATE_PATTERNS.md)). Localization follows [Localization and Content Guidelines](LOCALIZATION_AND_CONTENT_GUIDELINES.md).

## 2. Screens

### SCR-SEL-001 — Seller login

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Sign in with username and password |
| 2 | User and permissions | Seller; public entry |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-PWD → actions |
| 5 | Primary action | Sign in |
| 6 | Secondary actions | Forgot password; register |
| 7–8 | Form fields and validation | Username and password required |
| 9 | Required data | — |
| 10 | Business constraints | No Telegram, email code or magic-link login |
| 11 | Navigation | Entry: Dashboard URL; session expiry. Related: SCR-SEL-002, SCR-SEL-003 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | Generic error for wrong credentials; throttled after 5 failures in 15 minutes; lockdown message with support contact |
| 15 | Success | PAT-07; result of 'Sign in' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-ICONBTN…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-AUTH-003, FR-AUTH-018, FR-AUTH-010 |
| 23 | Workflows | WF-13 |
| 24 | Acceptance criteria | PAC-ADMIN-003, PAC-ADMIN-004, PAC-AUTH-002, PAC-AUTH-008, PAC-ORD-003 |
| 25 | Unresolved dependencies | OI-036 |

### SCR-SEL-002 — Seller registration

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Create a seller account |
| 2 | User and permissions | Public |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-BREAD, CMP-BTN, CMP-CHECK, CMP-ICONBTN, CMP-INPUT, CMP-PWD → actions |
| 5 | Primary action | Create account |
| 6 | Secondary actions | Sign in instead |
| 7–8 | Form fields and validation | Username (normalized, unique), password (policy OI-036), recovery email (valid format), terms acknowledgement (OI-032) |
| 9 | Required data | — |
| 10 | Business constraints | Recovery email is for recovery only, not login |
| 11 | Navigation | Entry: Login screen. Related: SCR-SEL-005, SCR-SEL-006 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | Username unavailable (generic); weak password |
| 15 | Success | PAT-07; result of 'Create account' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-BREAD, CMP-BTN, CMP-CHECK, CMP-ICONBTN…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-AUTH-001, FR-AUTH-002, FR-AUTH-013, FR-AUTH-014 |
| 23 | Workflows | WF-01, WF-13 |
| 24 | Acceptance criteria | PAC-AUTH-001, PAC-AUTH-003, PAC-AUTH-007, PAC-SEC-007 |
| 25 | Unresolved dependencies | OI-036, OI-032 |

### SCR-SEL-003 — Forgot password

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Request a reset link |
| 2 | User and permissions | Public |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-SIDENAV → actions |
| 5 | Primary action | Send reset link |
| 6 | Secondary actions | Back to login |
| 7–8 | Form fields and validation | Username required |
| 9 | Required data | — |
| 10 | Business constraints | Same response for unknown usernames; 3 requests per hour per account |
| 11 | Navigation | Entry: Login. Related: SCR-SEL-004 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Send reset link' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-ICONBTN…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-AUTH-009, FR-AUTH-018 |
| 23 | Workflows | WF-13 |
| 24 | Acceptance criteria | PAC-AUTH-007, PAC-AUTH-008 |
| 25 | Unresolved dependencies | — |

### SCR-SEL-004 — Set new password

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Complete password reset from the link |
| 2 | User and permissions | Holder of a valid reset link |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-PWD, CMP-SIDENAV → actions |
| 5 | Primary action | Save password |
| 6 | Secondary actions | — |
| 7–8 | Form fields and validation | Password policy (OI-036); confirmation must match |
| 9 | Required data | Token state |
| 10 | Business constraints | All sessions revoked; security email sent |
| 11 | Navigation | Entry: Reset email. Related: SCR-SEL-001 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | Used or expired link |
| 15 | Success | PAT-07; result of 'Save password' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-ICONBTN…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-AUTH-009, NFR-SEC-018 |
| 23 | Workflows | WF-13 |
| 24 | Acceptance criteria | PAC-AUTH-007 |
| 25 | Unresolved dependencies | OI-036 |

### SCR-SEL-005 — Recovery email verification result

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Confirm the recovery email |
| 2 | User and permissions | Link holder |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-SIDENAV, CMP-TIP → actions |
| 5 | Primary action | Continue |
| 6 | Secondary actions | Resend |
| 7–8 | Form fields and validation | — |
| 9 | Required data | Token state |
| 10 | Business constraints | — |
| 11 | Navigation | Entry: Verification email. Related: SCR-SEL-006 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | Expired link → resend |
| 15 | Success | PAT-07; result of 'Continue' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-ICONBTN…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-AUTH-002 |
| 23 | Workflows | WF-01, WF-13 |
| 24 | Acceptance criteria | PAC-AUTH-007 |
| 25 | Unresolved dependencies | — |

### SCR-SEL-006 — Onboarding and verification hub

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Guide the seller through Telegram and phone verification, submission and status |
| 2 | User and permissions | Signed-in seller |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-ALERT, CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-CHECKLIST, CMP-ICONBTN → actions |
| 5 | Primary action | Submit for review |
| 6 | Secondary actions | Verify Telegram; verify phone |
| 7–8 | Form fields and validation | — |
| 9 | Required data | Verification status and reasons |
| 10 | Business constraints | Verification does not establish legal business identity; Draft stores can be prepared while pending |
| 11 | Navigation | Entry: After registration; dashboard banner. Related: SCR-SEL-007, SCR-SEL-008, SCR-SEL-011 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | Rejected: show reason and resubmit |
| 15 | Success | PAT-07; result of 'Submit for review' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-ALERT, CMP-BADGE, CMP-BREAD, CMP-BTN…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-ONB-001 to FR-ONB-010 |
| 23 | Workflows | WF-01 |
| 24 | Acceptance criteria | PAC-ONB-001, PAC-ONB-002, PAC-ONB-003, PAC-ONB-004 |
| 25 | Unresolved dependencies | OI-004 |

### SCR-SEL-007 — Phone verification

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Verify control of a phone number |
| 2 | User and permissions | Signed-in seller |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-OTP, CMP-SIDENAV → actions |
| 5 | Primary action | Verify |
| 6 | Secondary actions | Resend code |
| 7–8 | Form fields and validation | Cambodian phone format; code format per provider |
| 9 | Required data | — |
| 10 | Business constraints | 3 code requests per 15 minutes |
| 11 | Navigation | Entry: Onboarding hub. Related: SCR-SEL-006 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | Wrong or expired code; limit reached |
| 15 | Success | PAT-07; result of 'Verify' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-ONB-001 |
| 23 | Workflows | WF-01 |
| 24 | Acceptance criteria | PAC-ONB-001 |
| 25 | Unresolved dependencies | OI-004 |

### SCR-SEL-008 — Telegram verification

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Hand off to the TeleCart Bot to verify Telegram identity |
| 2 | User and permissions | Signed-in seller |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-SIDENAV, CMP-TIP → actions |
| 5 | Primary action | Open TeleCart Bot |
| 6 | Secondary actions | Check status |
| 7–8 | Form fields and validation | — |
| 9 | Required data | Verification state |
| 10 | Business constraints | Verification only; not a login method |
| 11 | Navigation | Entry: Onboarding hub. Related: SCR-SEL-006 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | Telegram account already linked to another seller |
| 15 | Success | PAT-07; result of 'Open TeleCart Bot' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-ICONBTN…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-ONB-002 |
| 23 | Workflows | WF-01 |
| 24 | Acceptance criteria | PAC-ONB-001 |
| 25 | Unresolved dependencies | OI-029 |

### SCR-SEL-009 — Store overview

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Show today's work for the active store: new orders, payments to check, deliveries, alerts |
| 2 | User and permissions | Owner of active store |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-ALERT, CMP-BREAD, CMP-ICONBTN, CMP-LISTITEM, CMP-METRIC, CMP-SIDENAV → actions |
| 5 | Primary action | Open pending work |
| 6 | Secondary actions | Switch store |
| 7–8 | Form fields and validation | — |
| 9 | Required data | Counts by state for the active store |
| 10 | Business constraints | Shows Test mode banner when a test order is involved; restricted account banner when restricted |
| 11 | Navigation | Entry: Login; store selector. Related: SCR-SEL-027, SCR-SEL-030, SCR-SEL-040 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | New store: setup checklist |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Open pending work' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-ALERT, CMP-BREAD, CMP-ICONBTN, CMP-LISTITEM…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-ORDER-012, FR-PAY-016, FR-NOTIF-018, FR-ADMIN-008 |
| 23 | Workflows | WF-06, WF-07 |
| 24 | Acceptance criteria | PAC-ADMIN-008, PAC-CAT-002, PAC-PAY-009, PAC-PAY-012, PAC-PLAN-002 |
| 25 | Unresolved dependencies | — |

### SCR-SEL-010 — Store selector and list

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Show owned stores and switch the active store context |
| 2 | User and permissions | Signed-in seller |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-BADGE, CMP-BREAD, CMP-ICONBTN, CMP-LISTITEM, CMP-SIDENAV, CMP-STORESEL → actions |
| 5 | Primary action | Switch store |
| 6 | Secondary actions | Create store |
| 7–8 | Form fields and validation | — |
| 9 | Required data | Owned stores and states |
| 10 | Business constraints | Only owned stores; store limit with audited exceptions |
| 11 | Navigation | Entry: Header; login. Related: SCR-SEL-009, SCR-SEL-011 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | No stores: create first store |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Switch store' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-BADGE, CMP-BREAD, CMP-ICONBTN, CMP-LISTITEM…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-STORE-001, FR-STORE-002, FR-ANLY-007 |
| 23 | Workflows | WF-02 |
| 24 | Acceptance criteria | PAC-ANLY-004, PAC-STORE-001 |
| 25 | Unresolved dependencies | — (VF-12 resolved by RD-G07) |

### SCR-SEL-011 — Create store

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Create a Draft store |
| 2 | User and permissions | Signed-in seller |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-SELECT, CMP-SIDENAV → actions |
| 5 | Primary action | Create store |
| 6 | Secondary actions | Cancel |
| 7–8 | Form fields and validation | Store name required; currency USD or KHR |
| 9 | Required data | — |
| 10 | Business constraints | Within store limit |
| 11 | Navigation | Entry: Store list. Related: SCR-SEL-012 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | Limit reached |
| 15 | Success | PAT-07; result of 'Create store' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-STORE-001 to FR-STORE-003 |
| 23 | Workflows | WF-02 |
| 24 | Acceptance criteria | PAC-STORE-001 |
| 25 | Unresolved dependencies | — (VF-12 resolved by RD-G07) |

### SCR-SEL-012 — Store profile and branding

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Edit name, slug, description, logo, banner, colors, contact |
| 2 | User and permissions | Owner |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-BREAD, CMP-BTN, CMP-COLOR, CMP-ICONBTN, CMP-INPUT, CMP-SIDENAV → actions |
| 5 | Primary action | Save |
| 6 | Secondary actions | Preview storefront |
| 7–8 | Form fields and validation | Slug 3–32 lowercase letters, digits, hyphens (proposed); contact required for publication |
| 9 | Required data | Store profile |
| 10 | Business constraints | Slug change: old slug redirects 90 days and is never reused; logo, banner and colors optional |
| 11 | Navigation | Entry: Settings. Related: SCR-SEL-013 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | Slug unavailable |
| 15 | Success | PAT-07; result of 'Save' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-BREAD, CMP-BTN, CMP-COLOR, CMP-ICONBTN…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-STORE-003 to FR-STORE-008, FR-STORE-020 |
| 23 | Workflows | WF-02 |
| 24 | Acceptance criteria | PAC-STORE-007 |
| 25 | Unresolved dependencies | — |

### SCR-SEL-013 — Publication checklist

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Show publication requirements and publish |
| 2 | User and permissions | Owner; seller Approved and Active |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-CHECKLIST, CMP-ICONBTN, CMP-SIDENAV → actions |
| 5 | Primary action | Publish store |
| 6 | Secondary actions | Copy store link |
| 7–8 | Form fields and validation | — |
| 9 | Required data | Requirement status |
| 10 | Business constraints | All RD-B08 items required |
| 11 | Navigation | Entry: Overview; settings. Related: SCR-SEL-014 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | Missing items listed; seller not approved; restricted |
| 15 | Success | PAT-07; result of 'Publish store' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-CHECKLIST…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-STORE-009, FR-STORE-010, FR-STORE-011 |
| 23 | Workflows | WF-01, WF-02 |
| 24 | Acceptance criteria | PAC-STORE-002 |
| 25 | Unresolved dependencies | OI-019 |

### SCR-SEL-014 — Store status and lifecycle

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Pause, resume, close, cancel closure, close a Draft store |
| 2 | User and permissions | Owner |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-CHECKLIST, CMP-DIALOG, CMP-ICONBTN → actions |
| 5 | Primary action | State-dependent action |
| 6 | Secondary actions | — |
| 7–8 | Form fields and validation | Closure reason optional |
| 9 | Required data | Store state, outstanding obligations |
| 10 | Business constraints | Final closure only with no obligations; closure cancellation subject to eligibility (OI-047); suspended stores only show status; closure requires recent re-authentication (SCR-SEL-044) and explicit confirmation; audited; no data deletion (RD-G10) |
| 11 | Navigation | Entry: Settings. Related: SCR-SEL-044 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | Obligations listed when closure blocked |
| 15 | Success | PAT-07; result of 'State-dependent action' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-CHECKLIST…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-STORE-012 to FR-STORE-014, FR-STORE-019, FR-STORE-021, FR-STORE-022 |
| 23 | Workflows | WF-02 |
| 24 | Acceptance criteria | PAC-STORE-003, PAC-STORE-004, PAC-STORE-005, PAC-STORE-006, PAC-STORE-009 |
| 25 | Unresolved dependencies | OI-047 (closure-cancellation eligibility); VF-18 resolved by RD-G10 |

### SCR-SEL-015 — Payment settings

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Configure KHQR and bank transfer details and cash methods |
| 2 | User and permissions | Owner; seller Active; recent re-authentication for changes |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-SIDENAV → actions |
| 5 | Primary action | Save changes |
| 6 | Secondary actions | Enable or disable method |
| 7–8 | Form fields and validation | Account name and number formats; KHQR image file |
| 9 | Required data | Current configuration and verification status |
| 10 | Business constraints | Changes need re-authentication and are audited; suspicious changes disable the affected online methods until verified; existing orders keep snapshots |
| 11 | Navigation | Entry: Settings. Related: SCR-SEL-044 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | No online method: cash only or not publishable |
| 14 | Error | Restricted seller cannot change |
| 15 | Success | PAT-07; result of 'Save changes' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-ICONBTN…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-PAY-001 to FR-PAY-005, FR-PAY-029, FR-PAY-031, FR-AUTH-017 |
| 23 | Workflows | WF-07 |
| 24 | Acceptance criteria | PAC-ADMIN-009, PAC-AUTH-006, PAC-AUTH-012, PAC-ORD-001, PAC-PAY-001, PAC-PAY-017, PAC-PAY-018, PAC-PAY-021 |
| 25 | Unresolved dependencies | OI-028, OI-036 |
| Sensitive-action controls | Permission: Owner; seller Active; recent re-authentication for changes. Data visibility: minimized; personal data only with a case reference where applicable. Audit: every action with administrator and reason. Confirmation: CMP-DIALOG for state changes; destructive actions use destructive confirmation. Reason capture: CMP-REASON where the action is audited. |

### SCR-SEL-016 — Fulfillment settings

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Configure delivery zones, fees, estimates and the pickup location |
| 2 | User and permissions | Owner |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-MAPPIN, CMP-SIDENAV → actions |
| 5 | Primary action | Save |
| 6 | Secondary actions | Add zone |
| 7–8 | Form fields and validation | Fee ≥ 0 in store currency; one pickup location; optional pickup collection period, disclosed to customers; changes apply only to orders that become ready afterwards (RD-G01) |
| 9 | Required data | Zones, pickup |
| 10 | Business constraints | Orders keep zone snapshot |
| 11 | Navigation | Entry: Settings. Related: SCR-SEL-013 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | No zones: add a zone or enable pickup |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Save' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-FUL-001 to FR-FUL-005 |
| 23 | Workflows | WF-02, WF-08 |
| 24 | Acceptance criteria | PAC-FUL-001 |
| 25 | Unresolved dependencies | OI-040 |

### SCR-SEL-017 — Store policies

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Edit return policy and required disclosures |
| 2 | User and permissions | Owner |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-SIDENAV, CMP-TEXTAREA, CMP-TIP → actions |
| 5 | Primary action | Save |
| 6 | Secondary actions | Preview |
| 7–8 | Form fields and validation | Required for publication; delivery-fee refund treatment stated in the return policy; each saved change creates a new policy version (RD-G03) |
| 9 | Required data | Policy text |
| 10 | Business constraints | Must meet minimum standards (OI-021) |
| 11 | Navigation | Entry: Settings. Related: SCR-SEL-013 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Save' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-SIDENAV…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-RET-009, FR-CHK-014 |
| 23 | Workflows | WF-02, WF-09 |
| 24 | Acceptance criteria | PAC-RET-005, PAC-SHOP-006 |
| 25 | Unresolved dependencies | OI-021, OI-019 |

### SCR-SEL-018 — Product list

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | List, filter and act on products |
| 2 | User and permissions | Owner of active store |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-FILTER, CMP-ICONBTN, CMP-PAGE → actions |
| 5 | Primary action | Add product |
| 6 | Secondary actions | Hide; archive; delete unused draft; bulk update (P1) |
| 7–8 | Form fields and validation | — |
| 9 | Required data | Products with lifecycle state and availability |
| 10 | Business constraints | Lifecycle per SM-03; archived products keep orders |
| 11 | Navigation | Entry: Navigation. Related: SCR-SEL-019 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | No products: add first product or import (P1) |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Add product' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-FILTER…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-CAT-014 to FR-CAT-016, FR-CAT-019, FR-DATA-014 |
| 23 | Workflows | WF-03 |
| 24 | Acceptance criteria | PAC-CAT-005, PAC-CAT-006 |
| 25 | Unresolved dependencies | — |

### SCR-SEL-019 — Product editor

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Create or edit a simple or variable product with attributes, SKUs and prices |
| 2 | User and permissions | Owner |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-NUM, CMP-SELECT → actions |
| 5 | Primary action | Save and activate |
| 6 | Secondary actions | Save draft; apply template |
| 7–8 | Form fields and validation | Bilingual name (one language required); price ≥ 0; SKU codes unique in store; ≤ 100 variants |
| 9 | Required data | Product, templates, SKUs |
| 10 | Business constraints | Templates never restrict custom attributes; discount never below zero (P1) |
| 11 | Navigation | Entry: Product list. Related: SCR-SEL-020, SCR-SEL-021 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | Duplicate SKU; limit reached |
| 15 | Success | PAT-07; result of 'Save and activate' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-CAT-002 to FR-CAT-009, FR-CAT-013, FR-PRICE-001, FR-PRICE-002, FR-PRICE-008, FR-PRICE-009 |
| 23 | Workflows | WF-03 |
| 24 | Acceptance criteria | PAC-CAT-001, PAC-CAT-002, PAC-CAT-003, PAC-LOC-003, PAC-PRICE-001, PAC-PRICE-004 |
| 25 | Unresolved dependencies | — |

### SCR-SEL-020 — Product media

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Upload and order product and variant images |
| 2 | User and permissions | Owner |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-BREAD, CMP-GALLERY, CMP-ICONBTN, CMP-SIDENAV, CMP-TIP, CMP-TOAST → actions |
| 5 | Primary action | Upload |
| 6 | Secondary actions | Reorder; delete; set variant image |
| 7–8 | Form fields and validation | JPEG, PNG, WebP; ≤ 10 MB; ≤ 10 images |
| 9 | Required data | Images |
| 10 | Business constraints | Images resized, EXIF removed |
| 11 | Navigation | Entry: Product editor. Related: SCR-SEL-019 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | No images: placeholder shown in storefront |
| 14 | Error | Upload failed; type or size invalid |
| 15 | Success | PAT-07; result of 'Upload' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-BREAD, CMP-GALLERY, CMP-ICONBTN, CMP-SIDENAV…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-CAT-010 to FR-CAT-012 |
| 23 | Workflows | WF-03 |
| 24 | Acceptance criteria | PAC-CAT-004 |
| 25 | Unresolved dependencies | OI-033 |

### SCR-SEL-021 — Categories

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Manage categories and subcategories |
| 2 | User and permissions | Owner |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-SIDENAV, CMP-TIP → actions |
| 5 | Primary action | Add category |
| 6 | Secondary actions | Rename; reorder; delete |
| 7–8 | Form fields and validation | Bilingual names; unique among siblings |
| 9 | Required data | Category tree |
| 10 | Business constraints | — |
| 11 | Navigation | Entry: Navigation. Related: SCR-SEL-018 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | No categories |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Add category' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-CAT-001 |
| 23 | Workflows | WF-03 |
| 24 | Acceptance criteria | Requirement acceptance conditions |
| 25 | Unresolved dependencies | — |

### SCR-SEL-022 — Inventory overview

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Show on-hand, reserved and available per SKU |
| 2 | User and permissions | Owner |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-BREAD, CMP-FILTER, CMP-ICONBTN, CMP-PAGE, CMP-SIDENAV, CMP-STOCK → actions |
| 5 | Primary action | Adjust stock |
| 6 | Secondary actions | View history; filter low stock (P1) |
| 7–8 | Form fields and validation | — |
| 9 | Required data | Balances |
| 10 | Business constraints | Available = on-hand − reserved, never negative |
| 11 | Navigation | Entry: Navigation. Related: SCR-SEL-023, SCR-SEL-024 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | No SKUs |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Adjust stock' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-BREAD, CMP-FILTER, CMP-ICONBTN, CMP-PAGE…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-INV-001, FR-INV-002, FR-INV-016 to FR-INV-018, FR-INV-020 |
| 23 | Workflows | WF-04 |
| 24 | Acceptance criteria | PAC-INV-004 |
| 25 | Unresolved dependencies | — |

### SCR-SEL-023 — Stock adjustment dialog

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Restock, correct, record external sale (P1) or missing stock |
| 2 | User and permissions | Owner |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-ICONBTN, CMP-NUM, CMP-SELECT → actions |
| 5 | Primary action | Save adjustment |
| 6 | Secondary actions | Cancel |
| 7–8 | Form fields and validation | Quantity integer; reason required |
| 9 | Required data | Balance and reserved quantity |
| 10 | Business constraints | Refused if on-hand would fall below reserved; affected orders listed |
| 11 | Navigation | Entry: Inventory overview. Related: SCR-SEL-028 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | Below reserved → list affected orders |
| 15 | Success | PAT-07; result of 'Save adjustment' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-ICONBTN…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-INV-010 to FR-INV-013, FR-INV-023 |
| 23 | Workflows | WF-04 |
| 24 | Acceptance criteria | PAC-INV-004, PAC-INV-005, PAC-INV-006, PAC-INV-008 |
| 25 | Unresolved dependencies | — |

### SCR-SEL-024 — Inventory history

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Show the movement ledger |
| 2 | User and permissions | Owner |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-BREAD, CMP-FILTER, CMP-ICONBTN, CMP-PAGE, CMP-SIDENAV, CMP-TABLE → actions |
| 5 | Primary action | Filter |
| 6 | Secondary actions | Export (P1) |
| 7–8 | Form fields and validation | Date range start ≤ end |
| 9 | Required data | Movements |
| 10 | Business constraints | Read-only |
| 11 | Navigation | Entry: Inventory overview. Related: SCR-SEL-022 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | No movements |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Filter' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-BREAD, CMP-FILTER, CMP-ICONBTN, CMP-PAGE…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-INV-009, FR-INV-018 |
| 23 | Workflows | WF-04 |
| 24 | Acceptance criteria | Requirement acceptance conditions |
| 25 | Unresolved dependencies | — |

### SCR-SEL-025 — Low-stock settings

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Set store default and SKU thresholds |
| 2 | User and permissions | Owner |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-NUM, CMP-SIDENAV, CMP-TABLE → actions |
| 5 | Primary action | Save |
| 6 | Secondary actions | — |
| 7–8 | Form fields and validation | Integer ≥ 0; default 5 |
| 9 | Required data | Thresholds |
| 10 | Business constraints | One alert per crossing |
| 11 | Navigation | Entry: Inventory overview. Related: SCR-SEL-022 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Save' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-NUM…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-INV-014, FR-INV-015 |
| 23 | Workflows | WF-04 |
| 24 | Acceptance criteria | PAC-INV-009 |
| 25 | Unresolved dependencies | — |

### SCR-SEL-026 — Catalog import

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Upload, preview, review errors, confirm and apply an import |
| 2 | User and permissions | Owner |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-PROGRESS, CMP-SIDENAV → actions |
| 5 | Primary action | Confirm import |
| 6 | Secondary actions | Download error report; cancel |
| 7–8 | Form fields and validation | CSV or Excel; all rows valid |
| 9 | Required data | Validation preview |
| 10 | Business constraints | All-or-nothing; explicit confirmation; reserved stock protected |
| 11 | Navigation | Entry: Product list. Related: SCR-SEL-018 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | Any invalid row: nothing applied |
| 15 | Success | PAT-07; result of 'Confirm import' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-ICONBTN…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-DATA-001 to FR-DATA-006, FR-DATA-015 |
| 23 | Workflows | WF-03 |
| 24 | Acceptance criteria | PAC-DATA-001, PAC-DATA-002, PAC-DATA-003, PAC-DATA-004 |
| 25 | Unresolved dependencies | — |

### SCR-SEL-027 — Order list

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | List and filter orders of the active store |
| 2 | User and permissions | Owner |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-BADGE, CMP-BREAD, CMP-FILTER, CMP-ICONBTN, CMP-PAGE, CMP-SIDENAV → actions |
| 5 | Primary action | Open order |
| 6 | Secondary actions | Filter by state; search reference; show test orders |
| 7–8 | Form fields and validation | — |
| 9 | Required data | Orders with states |
| 10 | Business constraints | Test orders separated and labelled |
| 11 | Navigation | Entry: Navigation; overview; bot. Related: SCR-SEL-028 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | No orders yet |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Open order' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-BADGE, CMP-BREAD, CMP-FILTER, CMP-ICONBTN…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-ORDER-012 |
| 23 | Workflows | WF-06 |
| 24 | Acceptance criteria | Requirement acceptance conditions |
| 25 | Unresolved dependencies | — |

### SCR-SEL-028 — Order details

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Show the order snapshot and all state dimensions with allowed actions |
| 2 | User and permissions | Owner |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-AUDIT, CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-ICONBTN → actions |
| 5 | Primary action | Accept / reject (pending), or next fulfillment step |
| 6 | Secondary actions | Cancel for missing stock; contact customer |
| 7–8 | Form fields and validation | Reject reason required |
| 9 | Required data | Order, payment, fulfillment, reservation, requests |
| 10 | Business constraints | Actions follow SM-04 to SM-08; restricted seller may reject but not accept (RD-G06); dispatch refused while a cancellation request is Submitted (RD-G02) |
| 11 | Navigation | Entry: Order list; bot; notification. Related: SCR-SEL-029, SCR-SEL-031, SCR-SEL-032, SCR-SEL-033 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | Concurrent change → refresh notice |
| 15 | Success | PAT-07; result of 'Accept / reject (pending), or next fulfillment step' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-AUDIT, CMP-BADGE, CMP-BREAD, CMP-BTN…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-ORDER-003 to FR-ORDER-012, FR-ORDER-015, FR-ORDER-017, FR-ORDER-019 |
| 23 | Workflows | WF-06, WF-07, WF-08 |
| 24 | Acceptance criteria | PAC-GOV-006, PAC-INV-006, PAC-ORD-001, PAC-ORD-002, PAC-ORD-003, PAC-ORD-004, PAC-ORD-006, PAC-PAY-014, PAC-PRICE-004 |
| 25 | Unresolved dependencies | — (VF-11 resolved by RD-G06; OD-023 resolved by RD-G02) |

### SCR-SEL-029 — Payment verification drawer

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Compare evidence with the seller's own account records and record the decision |
| 2 | User and permissions | Owner |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-BREAD, CMP-BTN, CMP-CHECKLIST, CMP-DRAWER, CMP-EVIDENCE, CMP-ICONBTN → actions |
| 5 | Primary action | Confirm received |
| 6 | Secondary actions | Not received; record amount or currency mismatch; wrong recipient |
| 7–8 | Form fields and validation | Mismatch amount and currency required when recording a mismatch |
| 9 | Required data | Evidence, snapshot, amount, duplicate-reference flag |
| 10 | Business constraints | Evidence is not proof; checklist confirms actual receipt; full payment only; mismatches held, never auto-accepted |
| 11 | Navigation | Entry: Order details; reconciliation queue. Related: SCR-SEL-030 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | Duplicate reference warning |
| 15 | Success | PAT-07; result of 'Confirm received' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-BREAD, CMP-BTN, CMP-CHECKLIST, CMP-DRAWER…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-PAY-010 to FR-PAY-014, FR-PAY-017, FR-PAY-030 |
| 23 | Workflows | WF-07 |
| 24 | Acceptance criteria | PAC-PAY-003, PAC-PAY-004, PAC-PAY-005, PAC-PAY-006, PAC-PAY-007, PAC-PAY-015, PAC-PAY-020 |
| 25 | Unresolved dependencies | OI-051 (escalated mismatch authority); VF-17 resolved by RD-G09 |

### SCR-SEL-030 — Payment reconciliation queue

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Work on payments in Reconciliation required, Reconciliation escalated and Mismatch reconciliation |
| 2 | User and permissions | Owner |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-COUNTDOWN, CMP-ICONBTN, CMP-SIDENAV → actions |
| 5 | Primary action | Open case |
| 6 | Secondary actions | Record late payment |
| 7–8 | Form fields and validation | — |
| 9 | Required data | Cases with window end |
| 10 | Business constraints | 24-hour window; escalated cases keep stock held; late payments never reactivate orders |
| 11 | Navigation | Entry: Overview; navigation. Related: SCR-SEL-029 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | No cases |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Open case' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-COUNTDOWN…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-PAY-015, FR-PAY-016, FR-PAY-027, FR-PAY-028, FR-PAY-030 |
| 23 | Workflows | WF-07 |
| 24 | Acceptance criteria | PAC-PAY-007, PAC-PAY-008, PAC-PAY-009, PAC-PAY-010, PAC-PAY-011, PAC-PAY-012, PAC-PAY-020 |
| 25 | Unresolved dependencies | OI-051 (escalated mismatch authority); VF-17 resolved by RD-G09 |

### SCR-SEL-031 — Delivery management

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Dispatch, mark out for delivery, delivered, failed, redelivery, returned |
| 2 | User and permissions | Owner |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-BREAD, CMP-BTN, CMP-CHECK, CMP-DIALOG, CMP-ICONBTN, CMP-SIDENAV → actions |
| 5 | Primary action | Next delivery step |
| 6 | Secondary actions | Record failure; record redelivery agreement; record returned goods |
| 7–8 | Form fields and validation | Failure reason required; redelivery requires customer agreement |
| 9 | Required data | Fulfillment state and attempts |
| 10 | Business constraints | Dispatch only when payment Verified or cash on delivery; no second deduction or cash collection on redelivery; dispatch refused while a cancellation request is Submitted, with a link to the request (RD-G02) |
| 11 | Navigation | Entry: Order details; bot. Related: SCR-SEL-034 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | Dispatch refused while payment unresolved |
| 15 | Success | PAT-07; result of 'Next delivery step' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-BREAD, CMP-BTN, CMP-CHECK, CMP-DIALOG…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-FUL-006, FR-FUL-007, FR-FUL-010, FR-FUL-012, FR-FUL-016 to FR-FUL-018, FR-PAY-018 |
| 23 | Workflows | WF-08 |
| 24 | Acceptance criteria | PAC-FUL-002, PAC-FUL-003, PAC-FUL-005, PAC-FUL-006, PAC-FUL-007, PAC-PAY-014 |
| 25 | Unresolved dependencies | — (OD-023 resolved by RD-G02) |

### SCR-SEL-032 — Pickup management

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Mark ready for pickup and record collection and cash |
| 2 | User and permissions | Owner |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-ICONBTN, CMP-NUM, CMP-SIDENAV → actions |
| 5 | Primary action | Record collection |
| 6 | Secondary actions | Mark ready; Cancel uncollected order (enabled only after the order's collection deadline, RD-G01; reason and confirmation required) |
| 7–8 | Form fields and validation | Cash amount and currency required for cash orders |
| 9 | Required data | Fulfillment and payment state; ready time and recorded collection deadline |
| 10 | Business constraints | Collection only with Verified payment or cash recorded at handover; uncollected cancellation only after the deadline and never after collection; no automatic cancellation (RD-G01) |
| 11 | Navigation | Entry: Order details. Related: — |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | Collection refused while payment unresolved |
| 15 | Success | PAT-07; result of 'Record collection' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-ICONBTN…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-FUL-008, FR-FUL-009, FR-FUL-011, FR-PAY-018, FR-FUL-019 |
| 23 | Workflows | WF-08 |
| 24 | Acceptance criteria | PAC-FUL-002, PAC-FUL-004, PAC-PAY-014, PAC-FUL-008, PAC-FUL-009 |
| 25 | Unresolved dependencies | OI-050 (collection-period bounds, only if required); OD-022 resolved by RD-G01 |

### SCR-SEL-033 — Cancellation requests

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Review and decide customer cancellation requests |
| 2 | User and permissions | Owner |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-ICONBTN, CMP-SIDENAV, CMP-TABLE → actions |
| 5 | Primary action | Approve |
| 6 | Secondary actions | Decline with reason |
| 7–8 | Form fields and validation | Decline reason required |
| 9 | Required data | Requests |
| 10 | Business constraints | Approval releases reservations and creates refund obligation if paid; system withdrawal shown with reason |
| 11 | Navigation | Entry: Order details; bot; navigation. Related: SCR-SEL-028 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | No requests |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Approve' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-ICONBTN…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-RET-002 to FR-RET-006, FR-RET-015, FR-RET-021 |
| 23 | Workflows | WF-09 |
| 24 | Acceptance criteria | PAC-RET-002, PAC-RET-003, PAC-RET-004, PAC-RET-011 |
| 25 | Unresolved dependencies | OD-025 (conditional; system withdrawal disabled until approved, RD-G04); OD-023 resolved by RD-G02 |

### SCR-SEL-034 — Returns and inspection

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Review return requests, receive goods and record inspection |
| 2 | User and permissions | Owner |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-RADIO, CMP-SIDENAV, CMP-TABLE → actions |
| 5 | Primary action | Record inspection |
| 6 | Secondary actions | Approve; decline; mark received |
| 7–8 | Form fields and validation | Outcome per item; reason for not sellable |
| 9 | Required data | Return requests and items |
| 10 | Business constraints | Restock only for items inspected sellable |
| 11 | Navigation | Entry: Order details; navigation. Related: SCR-SEL-035 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | No returns |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Record inspection' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-RADIO…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-RET-007 to FR-RET-011, FR-RET-015, FR-INV-021, FR-INV-024 |
| 23 | Workflows | WF-09, WF-04 |
| 24 | Acceptance criteria | PAC-FUL-006, PAC-INV-007, PAC-RET-005, PAC-RET-006 |
| 25 | Unresolved dependencies | OI-021 (legal minimums); OD-024 resolved by RD-G03 |

### SCR-SEL-035 — Refunds

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Track and record refund obligations |
| 2 | User and permissions | Owner |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-NUM → actions |
| 5 | Primary action | Record refund |
| 6 | Secondary actions | Acknowledge; initiate; record failure |
| 7–8 | Form fields and validation | Amount ≤ remaining refundable; method, date and reference required; optional breakdown into merchandise and delivery fee within the order's policy snapshot and the received amount (RD-G03) |
| 9 | Required data | Obligations with targets |
| 10 | Business constraints | Seller transfers funds directly; overdue targets shown; completion separate from dispute closure |
| 11 | Navigation | Entry: Order details; navigation. Related: SCR-SEL-028 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | No refunds due |
| 14 | Error | Over limit; duplicate |
| 15 | Success | PAT-07; result of 'Record refund' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-BADGE, CMP-BREAD, CMP-BTN, CMP-ICONBTN…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-RET-005, FR-RET-012 to FR-RET-014, FR-RET-016, FR-RET-019, FR-RET-020, FR-RET-022 |
| 23 | Workflows | WF-09 |
| 24 | Acceptance criteria | PAC-RET-007, PAC-RET-008, PAC-RET-009, PAC-RET-010, PAC-RET-012 |
| 25 | Unresolved dependencies | OI-017, OI-046 |

### SCR-SEL-036 — Test orders

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Create and review isolated test orders |
| 2 | User and permissions | Owner of active store |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-BANNER, CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-SIDENAV, CMP-TABLE → actions |
| 5 | Primary action | Create test order |
| 6 | Secondary actions | Delete test data (mechanism OI-048) |
| 7–8 | Form fields and validation | — |
| 9 | Required data | Test orders |
| 10 | Business constraints | Own store only; labelled Test; excluded from sales, KPIs and real inventory; no customer notifications |
| 11 | Navigation | Entry: Order list; settings. Related: SCR-SEL-028 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | No test orders |
| 14 | Error | Other store: refused |
| 15 | Success | PAT-07; result of 'Create test order' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-BANNER, CMP-BREAD, CMP-BTN, CMP-ICONBTN…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-GOV-005, FR-ORDER-019 |
| 23 | Workflows | WF-06 |
| 24 | Acceptance criteria | PAC-GOV-005, PAC-GOV-006 |
| 25 | Unresolved dependencies | — (mechanism proposed in TEST_ORDER_ARCHITECTURE, OI-048; pending review) |

### SCR-SEL-037 — Customers

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Show the store-specific customer directory |
| 2 | User and permissions | Owner |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-BREAD, CMP-ICONBTN, CMP-PAGE, CMP-SIDENAV, CMP-SRCH, CMP-TABLE → actions |
| 5 | Primary action | Open customer |
| 6 | Secondary actions | Export (conditional) |
| 7–8 | Form fields and validation | — |
| 9 | Required data | Minimized customer records |
| 10 | Business constraints | Store-isolated; minimized fields; export only after privacy review (OI-042) |
| 11 | Navigation | Entry: Navigation. Related: — |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | No customers yet |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Open customer' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-BREAD, CMP-ICONBTN, CMP-PAGE, CMP-SIDENAV…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-CUST-001 to FR-CUST-004 |
| 23 | Workflows | WF-14 |
| 24 | Acceptance criteria | PAC-SEC-002, PAC-SEC-005 |
| 25 | Unresolved dependencies | OI-042 |

### SCR-SEL-038 — Analytics

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Show sales, orders, products, inventory and estimated profit |
| 2 | User and permissions | Owner |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-BREAD, CMP-CHART, CMP-DATE, CMP-ICONBTN, CMP-METRIC, CMP-SIDENAV → actions |
| 5 | Primary action | Change period |
| 6 | Secondary actions | Switch store; export |
| 7–8 | Form fields and validation | Date range start ≤ end |
| 9 | Required data | Per-store aggregates |
| 10 | Business constraints | Completed real orders only; refunds in the period recorded; uncosted sales shown separately; no cross-currency totals |
| 11 | Navigation | Entry: Navigation. Related: SCR-SEL-039 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | No completed orders in period |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Change period' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-BREAD, CMP-CHART, CMP-DATE, CMP-ICONBTN…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-ANLY-001 to FR-ANLY-007 |
| 23 | Workflows | WF-14 |
| 24 | Acceptance criteria | PAC-ANLY-001, PAC-ANLY-002, PAC-ANLY-003, PAC-ANLY-004 |
| 25 | Unresolved dependencies | — |

### SCR-SEL-039 — Reports and exports

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Generate CSV or Excel exports |
| 2 | User and permissions | Owner |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-DATE, CMP-ICONBTN, CMP-SELECT → actions |
| 5 | Primary action | Generate export |
| 6 | Secondary actions | Download previous export |
| 7–8 | Form fields and validation | Data set and period required |
| 9 | Required data | Available data sets |
| 10 | Business constraints | Own store only; formula neutralization; audited; customer export conditional |
| 11 | Navigation | Entry: Analytics; inventory; orders. Related: — |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | Generation failed: no partial file |
| 15 | Success | PAT-07; result of 'Generate export' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-DATE…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-DATA-007 to FR-DATA-013, FR-DATA-016, FR-DATA-017, FR-ANLY-008 |
| 23 | Workflows | WF-15 |
| 24 | Acceptance criteria | PAC-DATA-005, PAC-DATA-006, PAC-SEC-004 |
| 25 | Unresolved dependencies | OI-042 |

### SCR-SEL-040 — Notifications

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Dashboard fallback list of business notifications |
| 2 | User and permissions | Owner |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-BADGE, CMP-BREAD, CMP-ICONBTN, CMP-LISTITEM, CMP-PAGE, CMP-SIDENAV → actions |
| 5 | Primary action | Open related item |
| 6 | Secondary actions | Mark read |
| 7–8 | Form fields and validation | — |
| 9 | Required data | Notifications for owned stores |
| 10 | Business constraints | Store-labelled; shows Telegram delivery state as provider accepted or failed, never as read |
| 11 | Navigation | Entry: Header bell; overview. Related: SCR-SEL-028 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | No notifications |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Open related item' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-BADGE, CMP-BREAD, CMP-ICONBTN, CMP-LISTITEM…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-NOTIF-004 to FR-NOTIF-009, FR-NOTIF-017, FR-NOTIF-018 |
| 23 | Workflows | WF-10 |
| 24 | Acceptance criteria | Requirement acceptance conditions |
| 25 | Unresolved dependencies | — |

### SCR-SEL-041 — Account and security

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Change password and recovery email; view security events |
| 2 | User and permissions | Signed-in seller |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-AUDIT, CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-INPUT, CMP-PWD → actions |
| 5 | Primary action | Save change |
| 6 | Secondary actions | — |
| 7–8 | Form fields and validation | Current password required; new password policy (OI-036); email format |
| 9 | Required data | Account, security events |
| 10 | Business constraints | Changes require recent re-authentication and send security notices |
| 11 | Navigation | Entry: Account menu. Related: SCR-SEL-042, SCR-SEL-044 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Save change' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-AUDIT, CMP-BREAD, CMP-BTN, CMP-ICONBTN…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-AUTH-002, FR-AUTH-015, FR-AUTH-017, FR-AUTH-019 |
| 23 | Workflows | WF-13 |
| 24 | Acceptance criteria | PAC-AUTH-005, PAC-AUTH-006, PAC-AUTH-007, PAC-AUTH-012, PAC-PAY-018 |
| 25 | Unresolved dependencies | OI-036 |

### SCR-SEL-042 — Sessions

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | List active sessions and sign out of all devices |
| 2 | User and permissions | Signed-in seller |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-ICONBTN, CMP-SIDENAV, CMP-TABLE → actions |
| 5 | Primary action | Sign out all devices |
| 6 | Secondary actions | Sign out this session |
| 7–8 | Form fields and validation | — |
| 9 | Required data | Sessions |
| 10 | Business constraints | —; a remembered device never unlocks an idle-locked session without the password (RD-G08) |
| 11 | Navigation | Entry: Account and security. Related: SCR-SEL-001 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Sign out all devices' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-ICONBTN…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-AUTH-007, FR-AUTH-008, FR-AUTH-016 |
| 23 | Workflows | WF-13 |
| 24 | Acceptance criteria | PAC-AUTH-004, PAC-AUTH-005 |
| 25 | Unresolved dependencies | — |

### SCR-SEL-043 — Telegram bot linking

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Link, unlink or relink the notification chat |
| 2 | User and permissions | Signed-in seller |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-CODE, CMP-ICONBTN, CMP-SIDENAV → actions |
| 5 | Primary action | Generate linking code |
| 6 | Secondary actions | Unlink; relink |
| 7–8 | Form fields and validation | — |
| 9 | Required data | Link state |
| 10 | Business constraints | Linking is not login; unlinking never removes orders, storefront or dashboard access |
| 11 | Navigation | Entry: Settings; onboarding. Related: SCR-SEL-040 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not linked: dashboard notifications only |
| 14 | Error | Code expired or used |
| 15 | Success | PAT-07; result of 'Generate linking code' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-ALERT, CMP-BREAD, CMP-BTN, CMP-CODE…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-NOTIF-001 to FR-NOTIF-003 |
| 23 | Workflows | WF-10, WF-13 |
| 24 | Acceptance criteria | PAC-NOTIF-001, PAC-NOTIF-002 |
| 25 | Unresolved dependencies | — |

### SCR-SEL-044 — Re-authentication dialog

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Confirm the password before a sensitive operation |
| 2 | User and permissions | Signed-in seller |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-ICONBTN, CMP-PWD, CMP-SIDENAV → actions |
| 5 | Primary action | Confirm |
| 6 | Secondary actions | Cancel |
| 7–8 | Form fields and validation | Password required |
| 9 | Required data | — |
| 10 | Business constraints | Window per OI-036; failures count toward throttling |
| 11 | Navigation | Entry: Any sensitive operation. Related: — |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | Wrong password |
| 15 | Success | PAT-07; result of 'Confirm' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-BREAD, CMP-BTN, CMP-DIALOG, CMP-ICONBTN…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-AUTH-017, FR-AUTH-018 |
| 23 | Workflows | WF-13 |
| 24 | Acceptance criteria | PAC-AUTH-006, PAC-AUTH-008, PAC-AUTH-012 |
| 25 | Unresolved dependencies | OI-036 |

### SCR-SEL-045 — Ownership transfer

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Request transfer of a store to another verified seller |
| 2 | User and permissions | Owner; recent re-authentication |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-BREAD, CMP-BTN, CMP-CHECKLIST, CMP-DIALOG, CMP-ICONBTN, CMP-INPUT → actions |
| 5 | Primary action | Request transfer |
| 6 | Secondary actions | Cancel request |
| 7–8 | Form fields and validation | Recipient username required |
| 9 | Required data | Obligations, recipient |
| 10 | Business constraints | Both parties verified; obligations resolved; administrator approval |
| 11 | Navigation | Entry: Store lifecycle. Related: SCR-SEL-044 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | Recipient not eligible |
| 15 | Success | PAT-07; result of 'Request transfer' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-BREAD, CMP-BTN, CMP-CHECKLIST, CMP-DIALOG…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-STORE-015, FR-STORE-016 |
| 23 | Workflows | WF-02 |
| 24 | Acceptance criteria | PAC-STORE-008 |
| 25 | Unresolved dependencies | OI-005 |
| Sensitive-action controls | Permission: Owner; recent re-authentication. Data visibility: minimized; personal data only with a case reference where applicable. Audit: every action with administrator and reason. Confirmation: CMP-DIALOG for state changes; destructive actions use destructive confirmation. Reason capture: CMP-REASON where the action is audited. |

### SCR-SEL-046 — Support and complaints

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Contact TeleCart support and see complaint cases |
| 2 | User and permissions | Signed-in seller |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-LISTITEM, CMP-SIDENAV, CMP-TEXTAREA → actions |
| 5 | Primary action | Contact support |
| 6 | Secondary actions | View cases |
| 7–8 | Form fields and validation | — |
| 9 | Required data | Cases |
| 10 | Business constraints | Acknowledgment targets are not resolution guarantees |
| 11 | Navigation | Entry: Help menu. Related: — |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | No cases |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Contact support' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-LISTITEM…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-RET-017, FR-RET-018, FR-ADMIN-007 |
| 23 | Workflows | WF-09, WF-11 |
| 24 | Acceptance criteria | PAC-ADMIN-006, PAC-RET-010 |
| 25 | Unresolved dependencies | OI-041 |

### SCR-SEL-047 — Account restricted or locked

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Explain restriction or lockdown and what remains possible |
| 2 | User and permissions | Restricted seller; locked-down user sees only the explanation at login |
| 3 | Layout regions | Header (store selector, notifications, account) → side navigation → content; detail drawer for verification tasks |
| 4 | Content hierarchy | Title and state → CMP-ALERT, CMP-BANNER, CMP-BREAD, CMP-BTN, CMP-ICONBTN, CMP-SIDENAV → actions |
| 5 | Primary action | Resolve existing orders |
| 6 | Secondary actions | Contact support |
| 7–8 | Form fields and validation | — |
| 9 | Required data | Restriction state and reason category |
| 10 | Business constraints | Restricted: existing orders, cancellations, returns and refunds only; lockdown: sign-in refused |
| 11 | Navigation | Entry: Login; any blocked action. Related: SCR-SEL-028, SCR-SEL-046 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Resolve existing orders' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Side navigation becomes a drawer below bp.lg; tables become stacked cards below bp.md; drawers become full-screen on mobile |
| 20 | Accessibility | Components' accessibility rules (CMP-ALERT, CMP-BANNER, CMP-BREAD, CMP-BTN…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-AUTH-010, FR-ONB-007 |
| 23 | Workflows | WF-11, WF-13 |
| 24 | Acceptance criteria | PAC-ADMIN-003, PAC-ADMIN-004, PAC-ONB-003, PAC-ORD-003 |
| 25 | Unresolved dependencies | — (VF-11 resolved by RD-G06) |

## 3. Shared surfaces

### SCR-SHR-001 — Session expired

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Explain expiry and return to sign-in or identity validation |
| 2 | User and permissions | Any user |
| 3 | Layout regions | Centered message with action |
| 4 | Content hierarchy | Title and state → CMP-BTN, CMP-ERR → actions |
| 5 | Primary action | Sign in again |
| 6 | Secondary actions | — |
| 7–8 | Form fields and validation | — |
| 9 | Required data | — |
| 10 | Business constraints | Unsaved changes warning where possible |
| 11 | Navigation | Entry: Any request with expired session. Related: SCR-SEL-001, SCR-CUS-007 |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Sign in again' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Single column at all sizes |
| 20 | Accessibility | Components' accessibility rules (CMP-BTN, CMP-ERR…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-AUTH-007, NFR-SEC-005 |
| 23 | Workflows | WF-13 |
| 24 | Acceptance criteria | PAC-AUTH-004 |
| 25 | Unresolved dependencies | — |

### SCR-SHR-002 — Not found

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Unknown page, order or link |
| 2 | User and permissions | Any user |
| 3 | Layout regions | Centered message with action |
| 4 | Content hierarchy | Title and state → CMP-ERR → actions |
| 5 | Primary action | Go to home |
| 6 | Secondary actions | — |
| 7–8 | Form fields and validation | — |
| 9 | Required data | — |
| 10 | Business constraints | Never reveals whether another tenant's resource exists |
| 11 | Navigation | Entry: Any. Related: — |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Go to home' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Single column at all sizes |
| 20 | Accessibility | Components' accessibility rules (CMP-ERR…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-AUTH-012 |
| 23 | Workflows | — |
| 24 | Acceptance criteria | PAC-SEC-001, PAC-SEC-003 |
| 25 | Unresolved dependencies | — |

### SCR-SHR-003 — Access denied

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Explain that the action or page is not permitted |
| 2 | User and permissions | Any user |
| 3 | Layout regions | Centered message with action |
| 4 | Content hierarchy | Title and state → CMP-ERR → actions |
| 5 | Primary action | Go back |
| 6 | Secondary actions | — |
| 7–8 | Form fields and validation | — |
| 9 | Required data | — |
| 10 | Business constraints | Same appearance as not found for cross-tenant resources |
| 11 | Navigation | Entry: Any. Related: — |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Go back' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Single column at all sizes |
| 20 | Accessibility | Components' accessibility rules (CMP-ERR…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | FR-AUTH-012, NFR-SEC-002 |
| 23 | Workflows | WF-13 |
| 24 | Acceptance criteria | PAC-SEC-001, PAC-SEC-003 |
| 25 | Unresolved dependencies | — |

### SCR-SHR-004 — Connection problem

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Explain offline or failed requests and offer retry |
| 2 | User and permissions | Any user |
| 3 | Layout regions | Centered message with action |
| 4 | Content hierarchy | Title and state → CMP-BTN, CMP-ERR → actions |
| 5 | Primary action | Retry |
| 6 | Secondary actions | — |
| 7–8 | Form fields and validation | — |
| 9 | Required data | — |
| 10 | Business constraints | Submissions retried with the same idempotency key |
| 11 | Navigation | Entry: Any. Related: — |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of 'Retry' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Single column at all sizes |
| 20 | Accessibility | Components' accessibility rules (CMP-BTN, CMP-ERR…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | NFR-AVAIL-004 |
| 23 | Workflows | WF-12 |
| 24 | Acceptance criteria | Requirement acceptance conditions |
| 25 | Unresolved dependencies | — |

### SCR-SHR-005 — Planned maintenance

| # | Item | Specification |
|---|---|---|
| 1 | Purpose | Announce or show planned maintenance |
| 2 | User and permissions | Any user |
| 3 | Layout regions | Centered message with action |
| 4 | Content hierarchy | Title and state → CMP-BANNER, CMP-ERR → actions |
| 5 | Primary action | — |
| 6 | Secondary actions | — |
| 7–8 | Form fields and validation | — |
| 9 | Required data | Maintenance window |
| 10 | Business constraints | Announced at least 48 hours ahead |
| 11 | Navigation | Entry: Any. Related: — |
| 12 | Loading | PAT-04 skeleton matching layout |
| 13 | Empty | Not applicable |
| 14 | Error | PAT-02 / PAT-03 |
| 15 | Success | PAT-07; result of '—' shown in place |
| 16 | Disabled | PAT-15: disabled actions state the reason |
| 17 | Unauthorized | PAT-22 → SCR-SHR-003 |
| 18 | Offline or connection failure | PAT-23 → retry with the same idempotency key for submissions |
| 19 | Responsive | Single column at all sizes |
| 20 | Accessibility | Components' accessibility rules (CMP-BANNER, CMP-ERR…); status by text and icon; focus order follows content |
| 21 | Localization | Khmer and English; status labels from the state presentation map |
| 22 | Requirements | NFR-AVAIL-002 |
| 23 | Workflows | WF-12 |
| 24 | Acceptance criteria | PAC-OPS-001 |
| 25 | Unresolved dependencies | — |

## IM3 implementation notes (TASK-009)

Implemented as store tabs: Products (SCR-SEL-018), product editor and media (SCR-SEL-019/020), Categories (SCR-SEL-021), Inventory with the adjustment dialog and low-stock settings (SCR-SEL-022/023/025), Stock history (SCR-SEL-024), Disclosures; the business profile is a card on the Verification page (SCR-SEL-006). "Products" in the main navigation opens the active store's products. Not yet implemented: catalog import (SCR-SEL-026), bulk adjustment, per-SKU thresholds and image-to-variant linking screens (OI-074). Archived products cannot be restored (SM-03, OI-069).

## PROMPT-014B.1 revision: simplified delivery and policies (website and Seller Mini App)

Implemented in both seller clients with the same rules (Checkpoint O). Before and after: [implementation record §6](../05-implementation-planning/PROMPT_014B1_IMPLEMENTATION_RECORD.md#6-seller-experience-before-and-after).

- **Delivery** ("How customers get orders"): three checkboxes with one-line explanations: Store pickup, Delivery by app, Delivery by store. Pickup reveals the location (required) and optional instructions; the collection period stays under "More pickup options" in the Mini App. A note says fees are confirmed per order and TeleCart does not book delivery. Earlier delivery areas are counted as "kept but no longer used". No zone editor, fees or delivery-time text.
- **Policies**: (1) Returns: three radio options with a sentence each and a "Save return choice" button, plus "applies to new orders"; an earlier written policy is labelled as still in force until a choice is saved. (2) TeleCart policies: status badge (Not published yet, Test text, Waiting for legal approval, Approved), each policy read-only in a disclosure, one "I have read these policies" checkbox and "Accept policies"; a test-text warning while content is synthetic; "TeleCart updated its policies" when a new version needs acceptance. (3) Seller details: seller name shown to customers and, when it applies, the registration checkbox. No privacy notice or terms text boxes.
- **Go-live checklist**: adds "TeleCart policies accepted"; "Return preference" and "Pickup or delivery" labels; count shown as "x of y" from the server, never a fixed number.

## PROMPT-014B.3 revision (Checkpoint P, Seller Mini App and website)

- Order screens (ordering milestone): quote form shows the version (1 of 3) and refuses a fourth; revise is offered only before the customer accepts (RD-P02).
- The bot notification has one button, View order, which opens the order in the Seller Mini App; all order actions are there (RD-P03).
- Policies screen: the return choice text should say the 7 days count from order completion (RD-P04); today it says "of receiving" (OI-090, correction proposed).

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-004 | Initial draft. |
| 1.1.0 | 2026-12-17 | TASK-005 | Checkpoint G reconciliation: SCR-SEL-010, 011, 014, 016, 017, 028 to 036, 042, 047. |
| 1.2.0 | 2026-12-18 | TASK-009 | IM3 screens implemented (notes). |
| 1.3.0 | 2026-12-22 | TASK-014B.1 | Simplified delivery and policies screens (Checkpoint O), implemented in the website and the Seller Mini App. |
| 1.4.0 | 2026-12-23 | TASK-014B.3 | Checkpoint P: quote versions, View order only, return wording. |
