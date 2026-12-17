# TeleCart — Authorization and Tenant Isolation

| Attribute | Value |
|---|---|
| Document ID | TD-017 |
| Version | 1.0.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Define actors, the authorization matrix, tenant isolation controls and authorization tests. |
| Related documents | [Authentication Architecture](AUTHENTICATION_ARCHITECTURE.md), [Database Architecture §6](DATABASE_ARCHITECTURE.md#6-postgresql-row-level-security-nfr-sec-017), [API Endpoint Catalog](API_ENDPOINT_CATALOG.md), [Threat Model](THREAT_MODEL.md) |
| Source references | PROMPT-005 §25; RD-B06, RD-D04, RD-E06, RD-G06, RD-G10; NFR-SEC-002, NFR-SEC-003, NFR-SEC-016 |

---

## 1. Actors

| Actor | Identity | Notes |
|---|---|---|
| Anonymous visitor | none | Public read-only catalog of readable stores (RD-B02) |
| Customer | Validated Telegram identity + bearer session | Own carts, orders, requests, data |
| Seller — Active | Seller session | Full owner capabilities for owned stores, subject to verification and store state |
| Seller — Restricted | Seller session | Resolve existing obligations; may **reject** but not **accept** pending orders; no publication, no payment configuration change, no new store (RD-B06, RD-G06) |
| Seller — Security lockdown | none (sign-in refused) | No capability; sessions revoked |
| Seller — not yet Approved | Seller session | Prepare stores (FR-ONB-006); cannot publish or sell |
| Platform administrator | Admin session + MFA | Platform functions; customer data only through case-bound grants |
| Support / operational role | **Not in MVP** | Owner-only MVP: there is no separate support role; support is performed by administrators (AGENTS.md §4) |
| Background job (system) | Service context | Acts per item with that item's tenant; no user privileges |
| Telegram webhook | Secret header | Authenticated as Telegram; each callback then authorized for the linked seller |

## 2. Authorization model

1. **Realm check** (Spring Security, by path prefix).
2. **Actor state check**: seller restriction status; administrator MFA freshness; customer session validity.
3. **Resource ownership check**: `requireOwnedStore(actor, storeId)` compares `store.owner_seller_id`; customer resources compare `customer_id`; administrator access to customer data requires an active `support_access_grant` for the store and case.
4. **Capability check** against the matrix (§4) including store lifecycle and object state.
5. **Freshness check**: recent re-authentication (seller) or MFA step-up (admin) for flagged operations.
6. **Database guard**: tenant context + RLS (fail-closed).
7. **Audit** for sensitive actions and refusals.

Tenant context always comes from the authenticated actor and verified ownership. **A client-supplied `storeId` is only a selector**; it is never trusted without the ownership check.

## 3. Store lifecycle restrictions

| Store state | New orders | Catalog edits | Order processing | Payment config | Customer view |
|---|---|---|---|---|---|
| Draft | No | Yes | — | Yes | Not visible |
| Published | Yes | Yes | Yes | Yes (re-auth) | Full |
| Paused | No | Yes | Yes | Yes (re-auth) | Read-only with notice |
| Suspended | No | No (except resolving obligations) | Existing only | No | Unavailable notice |
| Closing | No | No | Existing only | No | Unavailable notice |
| Closed | No | No | None (no obligations remain) | No | Unavailable notice |

## 4. Authorization matrix

Legend: ✔ allowed; ✖ refused; R = recent re-authentication; M = MFA step-up; A = audited; "own" = owner of the store / the customer's own record.

| Capability (resource → action) | Anonymous | Customer | Seller Active | Seller Restricted | Seller lockdown | Administrator | Job | Telegram callback | State restrictions |
|---|---|---|---|---|---|---|---|---|---|
| Store (public) → read | ✔ readable stores | ✔ | ✔ | ✔ | ✖ | ✔ | — | — | Published/Paused readable |
| Cart → manage | ✖ | ✔ own, per store | ✖ | ✖ | ✖ | ✖ | Expiry | ✖ | Store readable |
| Checkout → submit | ✖ | ✔ own | ✖ | ✖ | ✖ | ✖ | — | ✖ | Store Published; seller not Restricted |
| Order (customer view) → read | ✖ | ✔ own | — | — | — | grant only (A) | — | — | — |
| Order → cancel before confirmation | ✖ | ✔ own | — | — | — | ✖ | — | ✖ | Pending confirmation |
| Payment evidence → submit | ✖ | ✔ own (A) | ✖ | ✖ | ✖ | ✖ | — | ✖ | SM-05 |
| Cancellation / return request → submit | ✖ | ✔ own (A) | ✖ | ✖ | ✖ | ✖ | — | ✖ | SM-08 / SM-09 |
| Refund → acknowledge / dispute | ✖ | ✔ own (A) | ✖ | ✖ | ✖ | ✖ | — | ✖ | SM-10 |
| Seller account → register | ✔ | — | — | — | — | — | — | — | — |
| Seller account → password / recovery email | ✖ | ✖ | ✔ R A | ✔ R A | ✖ | ✖ (reset by admin not in MVP) | — | ✖ | — |
| Sessions → list / revoke / logout all | ✖ | own session | ✔ A | ✔ A | ✖ | — | Cleanup | ✖ | — |
| Verification → submit | ✖ | ✖ | ✔ | ✔ (resubmit after revocation only if admin permits) | ✖ | — | — | ✖ | SM-01 |
| Verification → decide | ✖ | ✖ | ✖ | ✖ | ✖ | ✔ M A | — | ✖ | Pending review |
| Store → create | ✖ | ✖ | ✔ A (quota) | ✖ | ✖ | ✖ | — | ✖ | Quota RD-G07 |
| Store → profile, slug, policies, fulfillment settings | ✖ | ✖ | ✔ own A | ✔ own (non-publishing edits only) A | ✖ | ✖ | — | ✖ | Not Closed |
| Store → publish / resume | ✖ | ✖ | ✔ own A | ✖ | ✖ | ✖ | — | ✖ | Seller Approved and Active |
| Store → pause | ✖ | ✖ | ✔ own A | ✔ own A | ✖ | ✖ | — | ✖ | Published |
| Store → request closure / finalize | ✖ | ✖ | ✔ own R A + confirmation | ✔ own R A + confirmation | ✖ | ✖ | — | ✖ | RD-G10; obligations |
| Store → cancel closure | ✖ | ✖ | ✔ own A (OI-047) | ✖ | ✖ | ✖ | — | ✖ | Closing |
| Store → suspend / reinstate / restore to Paused | ✖ | ✖ | ✖ | ✖ | ✖ | ✔ M A | — | ✖ | SM-02 |
| Payment configuration → change | ✖ | ✖ | ✔ own R A | ✖ | ✖ | ✖ | — | ✖ | — |
| Payment configuration review → decide | ✖ | ✖ | ✖ | ✖ | ✖ | ✔ M A | — | ✖ | Flagged |
| Catalog, media, categories → manage | ✖ | ✖ | ✔ own | ✔ own (no activation of new products — proposed to avoid new obligations) | ✖ | Moderation hide/unhide ✔ M A | Image processing | ✖ | Product quota |
| Inventory → adjust | ✖ | ✖ | ✔ own A | ✔ own A | ✖ | ✖ | Integrity check | ✖ | ≥ reserved |
| Order → accept | ✖ | ✖ | ✔ own A | **✖ (RD-G06)** | ✖ | ✖ | — | ✔ linked owner, Active only | Pending confirmation; store not Suspended |
| Order → reject | ✖ | ✖ | ✔ own A | **✔ own A (RD-G06)** | ✖ | ✖ | — | ✔ linked owner (Active or Restricted) | Pending confirmation |
| Order → expire (deadline) | — | — | — | — | — | — | ✔ | — | Deadline passed |
| Payment → verify / reject evidence / mismatch / reconciliation outcome / cash | ✖ | ✖ | ✔ own A | ✔ own A (existing obligations) | ✖ | View escalations; resolution per OI-051 | Deadlines | ✖ | SM-05 |
| Fulfillment → prepare / dispatch / deliver / fail / redeliver / ready / collect | ✖ | ✖ | ✔ own A | ✔ own A (existing obligations) | ✖ | ✖ | — | ✔ linked owner (prepare, dispatch, ready) | SM-06; RD-G02 |
| Fulfillment → cancel uncollected pickup | ✖ | ✖ | ✔ own A | ✔ own A | ✖ | ✖ | ✖ (never automatic) | ✖ | After collection deadline |
| Cancellation request → decide | ✖ | ✖ | ✔ own A | ✔ own A | ✖ | ✖ | Withdrawal disabled (RD-G04) | ✖ | Submitted |
| Returns → decide / receive / inspect / resolve | ✖ | ✖ | ✔ own A | ✔ own A | ✖ | ✖ | — | ✖ | SM-09 |
| Refunds → progress / complete / resolve dispute | ✖ | ✖ | ✔ own A | ✔ own A | ✖ | Case actions ✔ A | Overdue escalation | ✖ | SM-10 |
| Test orders → create / simulate / discard | ✖ | ✖ | ✔ own A | ✖ (no new obligations, even simulated — proposed) | ✖ | Read-only audit ✔ A | — | ✖ | Own store only |
| Customers directory / analytics / exports (P1) | ✖ | ✖ | ✔ own (exports A) | ✔ own read; exports A | ✖ | ✖ | Export generation | ✖ | Live mode only |
| Bot link → create / unlink | ✖ | ✖ | ✔ A | ✔ A | ✖ | ✖ | — | /start with token | — |
| Support case → open | ✖ | ✔ | ✔ | ✔ | ✖ | ✔ | — | ✖ | — |
| Support case → act; support access grant | ✖ | ✖ | ✖ | ✖ | ✖ | ✔ M A (grants) | — | ✖ | Case open |
| Seller restriction / lockdown / revoke verification | ✖ | ✖ | ✖ | ✖ | ✖ | ✔ M A | — | ✖ | SM-01b |
| Platform settings / limit overrides / release gates / legal holds / data requests / administrators | ✖ | ✖ | ✖ | ✖ | ✖ | ✔ M A | Retention (holds respected) | ✖ | — |
| Audit log → read | ✖ | ✖ | own store events (proposed, read-only) | own store events | ✖ | ✔ A | — | ✖ | — |
| Outbox → retry | ✖ | ✖ | ✖ | ✖ | ✖ | ✔ M A | Relay | ✖ | Failed events |

Two cells marked "proposed" (restricted sellers activating new products and creating test orders) interpret RD-B06/RD-G06 "no new obligations" conservatively; they need technical-owner confirmation and do not alter any approved rule.

## 5. Preventing IDOR, BOLA and enumeration

- Every repository method for tenant data requires `storeId` and is called only after `requireOwnedStore`; customer queries also require `customerId`.
- **Cross-tenant and non-existent resources return the same `404 NOT_FOUND`** (same body, similar timing) so ids of other stores cannot be confirmed.
- Order references are random and still filtered by the authenticated customer or store.
- Object storage keys are random and private; downloads require authorization and a presigned URL (TD-023).
- Exports run with the requesting store's tenant context and write to a private object under that store's prefix; the download endpoint re-checks ownership.
- Background jobs carry the tenant of each item; cache keys (if any) include `storeId` (INV-030).
- Admin access to customer data is case-bound, time-limited and audited.

## 6. Tenant context propagation

```mermaid
sequenceDiagram
    participant F as Security filter
    participant S as Application service
    participant DB as PostgreSQL
    F->>F: authenticate actor (seller/customer/admin)
    F->>S: call with Actor
    S->>DB: BEGIN
    S->>DB: SELECT set_config('app.scope','tenant',true), set_config('app.seller_id',:seller,true)
    S->>DB: SELECT owner_seller_id FROM store WHERE id=:storeId  (store policy allows owner lookup)
    S->>S: requireOwnedStore → else 404
    S->>DB: SELECT set_config('app.store_id',:storeId,true)
    S->>DB: tenant queries (RLS filters by app.store_id)
    S->>DB: COMMIT (settings vanish with the transaction)
```

## 7. Authorization test scenarios

| # | Scenario | Expected |
|---|---|---|
| P1 | Owner of store A reads and updates an order of store A | 200 |
| N1 | Owner of store A requests an order of store B by id | 404 (identical to missing) |
| N2 | Owner of A uses store A path with an order id of B | 404; RLS also returns zero rows |
| N3 | Customer X reads customer Y's order in the same store by reference | 404 |
| N4 | Customer requests seller endpoints with a bearer token | 401 |
| N5 | Seller cookie on admin endpoints | 401 (different cookie, origin and realm) |
| N6 | Restricted seller accepts via dashboard and via bot | 403 `SELLER_RESTRICTED`; reject succeeds (RD-G06) |
| N7 | Locked-down seller with an old cookie | 401 (session revoked) |
| N8 | Seller changes payment details without recent re-authentication | 403 `REAUTHENTICATION_REQUIRED` |
| N9 | Administrator changes settings without MFA step-up | 403 `MFA_STEP_UP_REQUIRED` |
| N10 | Administrator reads customer data without a grant | 403 `SUPPORT_GRANT_REQUIRED` |
| N11 | Forged bot callback (token of another seller/order) | No state change; callback answered "no longer available" |
| N12 | Export of store A downloaded by owner of B | 404 |
| N13 | Presigned evidence URL after expiry or for another store | 403 from storage / 404 from API |
| N14 | Background job processes an item while another store's context is set | Item skipped (RLS) and alert |
| N15 | Request with `storeId` of a store the seller does not own, on create endpoints (catalog, test order) | 404 |
| N16 | Mass assignment: client sends `mode=TEST`, `status`, `received_total` in bodies | 422 unknown field |
| N17 | Seller A creates a test order in store B | 404 (RD-F04) |
| P2 | Restricted seller records collection and cash for an existing order | 200 |
| P3 | Administrator with MFA and grant reads an order for a case | 200 + audit |

Every tenant-scoped resource type has at least N1/N2 tests (NFR-SEC-003); results are reported as Not Executed until implemented.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-005 | Initial draft. |
