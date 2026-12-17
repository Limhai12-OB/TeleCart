# TeleCart — API Design Standard

| Attribute | Value |
|---|---|
| Document ID | TD-014 |
| Version | 1.0.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Conventions for the TeleCart REST API. |
| Related documents | [API Endpoint Catalog](API_ENDPOINT_CATALOG.md), [OpenAPI contract](contracts/telecart-api-v1.openapi.yaml), [Authentication Architecture](AUTHENTICATION_ARCHITECTURE.md), [Authorization and Tenant Isolation](AUTHORIZATION_AND_TENANT_ISOLATION.md) |
| Source references | PROMPT-005 §22; ADR-015, ADR-018 |

---

## 1. Base path, versioning and compatibility

- Base path **`/api/v1`** (evaluated against header versioning; URI versioning chosen for clarity in logs, proxies and the Telegram webhook URL, ADR-015).
- Within v1 only **additive** changes: new endpoints, optional request fields, new response fields, new enum values **only** where clients are documented to tolerate unknown values (state enums are closed; adding a state requires a coordinated release).
- Breaking changes create `/api/v2` endpoints; v1 is deprecated with `Deprecation` and `Sunset` response headers and a changelog entry, minimum 90 days overlap for web clients (proposed). The bot webhook path is versioned separately by configuration.
- The OpenAPI file is the authoritative detailed contract; CI diffs it against the runtime-generated document (TD-028).

## 2. Resource naming and methods

| Rule | Example |
|---|---|
| Interfaces separated by top-level segment | `/public/…`, `/customer/…`, `/seller/…`, `/admin/…`, `/integrations/…` |
| Plural nouns, kebab-case | `/seller/stores/{storeId}/cancellation-requests` |
| Tenant in path for seller resources | `/seller/stores/{storeId}/orders/{orderId}` — ownership verified server-side |
| Store resolved by slug for customers | `/customer/stores/{storeSlug}/orders/{orderRef}` |
| State transitions as sub-resource nouns with POST | `POST …/orders/{orderId}/acceptance`, `…/fulfillment/dispatch`, `…/closure/finalization` |
| GET safe and cacheable; PUT full replace (idempotent); PATCH partial update with `If-Match`; DELETE idempotent | — |
| No verbs in paths except established action nouns | `…/publication`, `…/pause`, `…/resumption` |

## 3. Status codes

| Code | Use |
|---|---|
| 200 | Successful read or command returning the updated resource |
| 201 | Resource created (order, store, product, request) |
| 204 | Success without body |
| 308 | Retired store slug within its 90-day redirect window |
| 400 | Malformed request (unparseable JSON, missing required header such as `Idempotency-Key`), invalid token |
| 401 | Not authenticated, session locked/expired, invalid Telegram init data |
| 403 | Authenticated but not allowed (capability, restriction, re-authentication or MFA step-up required, CSRF failure) |
| 404 | Resource does not exist **or belongs to another tenant** (see TD-017 §5) |
| 409 | Business conflict: invalid state transition, stock, quota, pending cancellation, outstanding obligations |
| 412 | `If-Match` version mismatch (stale update) |
| 413 / 415 | Upload too large / unsupported content type (by content inspection) |
| 422 | Semantically invalid input (field validation, idempotency key reused with different payload, missing confirmation) |
| 428 | `If-Match` required but missing |
| 429 | Rate limited (`Retry-After` header) |
| 500 | Unexpected error (no details) |
| 503 | Provider or service unavailable (`Retry-After` where known) |

## 4. Representations

| Topic | Convention |
|---|---|
| Media type | `application/json; charset=utf-8`; errors `application/problem+json`; uploads `multipart/form-data` |
| Field names | camelCase; enums UPPER_SNAKE (canonical states, TD-012 §1) |
| Identifiers | UUID strings; order reference `TC-XXXXXXXX`; never numeric database ids |
| Money | `{"amount": "12.50", "currency": "USD"}`; amount is a decimal string; KHR without decimals; no floats |
| Time | RFC 3339 UTC with `Z` (for example `2026-12-17T03:15:00Z`); dates `YYYY-MM-DD` in Asia/Phnom_Penh for reporting periods |
| Localized content | `{"km": "...", "en": "..."}` objects; UI chooses language |
| Nulls | Omit absent optional fields; `null` only where explicitly meaningful |
| Unknown request fields | Rejected (`422`), preventing mass assignment |
| Allowed actions | Seller order responses include `allowedActions` computed by the state machine so UIs never infer permissions |

## 5. Pagination, filtering, sorting, search

- Cursor pagination: `?limit=25&cursor=<opaque>`; `limit` 1–100 (NFR-PERF-005); response `{ "items": [...], "nextCursor": "..." }`. Cursors encode the sort key and id and are signed (HMAC) to prevent tampering.
- Filters as query parameters with explicit names (`status`, `mode`, `from`, `to`, `categoryId`, `inStock`, `minPrice`, `maxPrice`).
- Sorting: whitelisted `sort` values only (for example `NEWEST`, `PRICE_ASC`).
- Search: `q` (≤ 100 chars) scoped to one store; trigram matching; no cross-store search.

## 6. Errors — RFC 9457 Problem Details (adopted)

```json
{
  "type": "https://docs.example.test/problems/cancellation-request-pending",
  "title": "A cancellation request is pending",
  "status": 409,
  "code": "CANCELLATION_REQUEST_PENDING",
  "detail": "Decide the customer's cancellation request before dispatching.",
  "instance": "/api/v1/seller/stores/0193.../orders/0193.../fulfillment/dispatch",
  "correlationId": "c1f8a2d0-6c55-4f3c-9a9e-5d3e0f8b2a11",
  "currentState": { "order": "CONFIRMED", "payment": "VERIFIED", "fulfillment": "PREPARING", "cancellationRequest": "SUBMITTED" }
}
```

- `code` is stable and machine-readable; `title`/`detail` are localized by `Accept-Language`; `errors[]` lists field errors for 422.
- Never included: stack traces, SQL, class names, internal hostnames, other tenants' data, whether an account exists (authentication errors are generic, FR-AUTH-domain default).
- Code catalog: `x-telecart.errorCodes` per operation in the contract; shared responses `Problem400` … `Problem503`.

| Situation | Response |
|---|---|
| Unauthorized | 401 `AUTHENTICATION_REQUIRED` / `SESSION_LOCKED` / `SESSION_EXPIRED` |
| Forbidden operation | 403 `FORBIDDEN`, `SELLER_RESTRICTED`, `ACCOUNT_LOCKED_DOWN` |
| Missing resource or cross-tenant access | 404 `NOT_FOUND` (identical body) |
| Validation failure | 422 `VALIDATION_FAILED` + `errors[]` |
| Business conflict | 409 with specific code + `currentState` |
| Stale version | 412 `VERSION_CONFLICT` |
| Duplicate request | Same response as the original (idempotent replay) with header `Idempotent-Replayed: true` |
| Rate limiting | 429 `RATE_LIMITED` + `Retry-After` |
| Provider failure | 503 `PROVIDER_UNAVAILABLE`; for asynchronous side effects the command still succeeds and delivery is retried |

## 7. Authentication, authorization and tenant context

Realm by path prefix (TD-016). Tenant context is derived from the authenticated actor and verified resource ownership, never from a client-supplied store id alone: the `{storeId}` path parameter is a **selector** that the server checks against `store.owner_seller_id`. Customer requests derive the store from the slug and the customer from the session.

## 8. Idempotency and concurrency

- `Idempotency-Key: <uuid>` is **required** on commands marked `I` in the catalog (checkout, payment decisions, fulfillment transitions, refunds, test orders, store creation, closure). Missing → 400 `IDEMPOTENCY_KEY_REQUIRED`. Stored 24 h (proposed) per `(scope, actor, key)`.
- Optimistic concurrency for editable resources: responses carry `ETag: "<version>"`; updates require `If-Match` (428 when missing, 412 when stale).
- State transitions are additionally state-conditional on the server.

## 9. Request correlation

Clients send `X-Correlation-Id` (UUID); the server generates one if absent, returns it in the response header and every problem body, logs it, and propagates it to outbox events (`correlation_id`) and provider calls.

## 10. Rate limits

Categories (values provisional, RD-D08; validated per TD-018 §5): `public-catalog` 120/min/IP; `authenticated` 120/min/user; `auth` failed logins 5/15 min per account + per IP prefix; `password-reset` 3/h/account; `checkout` 5/min/customer; `verification-code` 3/15 min; `upload` 10/min/user; `export` 5/h/store (proposed); `admin` 120/min/admin (proposed); `webhook` not limited by the app beyond body size (Telegram is the only caller, authenticated by secret). Responses include `RateLimit-*` headers (draft IETF fields) where available.

## 11. File uploads

`multipart/form-data` with one `file` part; size limits enforced at the proxy and the application (10 MB images per RD-C09; evidence 10 MB proposed; imports 5 MB proposed); content type detected from file signature, not name or header; images re-encoded; response returns a media id, never a storage path. Downloads of private files use short-lived links from dedicated `…-link` endpoints.

## 12. Localization

`Accept-Language: km` or `en` selects problem titles and server-rendered labels; data fields carry both languages where they are content.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-005 | Initial draft. |
