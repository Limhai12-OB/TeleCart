# TeleCart — System Architecture

| Attribute | Value |
|---|---|
| Document ID | TD-002 |
| Version | 1.0.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | Describe the system context, containers, boundaries, data flows and capacity approach of TeleCart. |
| Related documents | [Technical Design Index](TECHNICAL_DESIGN_INDEX.md), [Architecture Decision Records](ARCHITECTURE_DECISION_RECORDS.md), [Module Architecture](MODULE_ARCHITECTURE.md), [Infrastructure and Deployment](INFRASTRUCTURE_AND_DEPLOYMENT_ARCHITECTURE.md), [Threat Model](THREAT_MODEL.md) |
| Source references | PROMPT-005 §7, §12, §40; RD-D02 to RD-D05, RD-D11 |

---

> **Status.** Proposed architecture. Nothing here is implemented, deployed or measured. Approved constraints (Java 21, Spring Boot, modular monolith, PostgreSQL shared schema, Docker, GitHub Actions, separate environments, Kubernetes deferred — RD-D03, RD-D04, RD-D11) are preserved; every other choice is a proposal recorded as an ADR.

## 1. Architecture summary

TeleCart is one **modular monolith** (Spring Boot, Java 21) backed by one **PostgreSQL** database with a shared schema and store-level tenant isolation, **S3-compatible object storage** for files, and three **React/TypeScript single-page applications** (customer Mini App, seller dashboard, administration dashboard) served as static assets behind a reverse proxy. The central **Telegram bot** is integrated through webhooks; outbound notifications, email and other side effects are driven by a **transactional outbox** processed by worker threads of the same application. No message broker, cache cluster or Kubernetes is introduced (ADR-001, ADR-019, ADR-023, ADR-025).

| Principle (PROMPT-005 §7) | How it is applied |
|---|---|
| Modular monolith first | One deployable; 16 modules with enforced dependency direction ([Module Architecture](MODULE_ARCHITECTURE.md)) |
| Strong consistency for commerce | Checkout, reservation, payment decisions, dispatch, cancellation and refunds are single local PostgreSQL transactions ([Data Integrity and Concurrency](DATA_INTEGRITY_AND_CONCURRENCY.md)) |
| Explicit tenant isolation | `store_id` on every tenant row, composite tenant foreign keys, service-layer authorization, PostgreSQL RLS as defense in depth ([Authorization and Tenant Isolation](AUTHORIZATION_AND_TENANT_ISOLATION.md)) |
| Defense in depth, secure defaults | Server-side sessions, CSRF, strict CSP, private object storage, least-privilege DB roles ([Security Architecture](SECURITY_ARCHITECTURE.md)) |
| Reliable asynchronous processing | Outbox in the business transaction; idempotent consumers; retries with backoff ([Event and Notification Architecture](EVENT_AND_NOTIFICATION_ARCHITECTURE.md)) |
| Database-enforced invariants | CHECK, UNIQUE and composite FK constraints for stock, money, modes and one-open-request rules ([Database Schema Specification](DATABASE_SCHEMA_SPECIFICATION.md)) |
| Auditability | Hash-chained append-only audit log written in the same transaction |
| Minimal infrastructure, affordability | Reverse proxy + application + PostgreSQL + object storage; optional services behind profiles |
| Incremental scalability | Stateless web tier (sessions in PostgreSQL); worker role can be split out; read replica and partitioning are later options |
| Privacy, accessibility, localization | Data minimization per table; Khmer/English message bundles; WCAG-oriented component library |

## 2. System context

```mermaid
flowchart LR
    CU([Customer\nTelegram user])
    SO([Store owner\nseller])
    AD([Platform administrator])
    TG[[Telegram platform\nBot API + Mini App host]]
    EM[[Transactional email provider]]
    OS[[S3-compatible object storage]]
    MAP[[Map tiles provider\noptional, OI-040]]
    MON[[Monitoring / error tracking\nprovider]]
    PV[[Phone verification method\nOI-004]]
    TC((TeleCart platform))
    CU -- opens store link, browses, orders --> TG
    TG -- loads Mini App web app --> TC
    CU -- HTTPS API with validated init data --> TC
    SO -- HTTPS dashboard --> TC
    SO -- bot notifications and quick actions --> TG
    AD -- HTTPS admin dashboard + MFA --> TC
    TC -- sendMessage / answerCallbackQuery --> TG
    TG -- webhook updates --> TC
    TC -- recovery and security emails --> EM
    TC -- files --> OS
    TC -. optional .-> MAP
    TC -- metrics, logs, errors --> MON
    TC -. pending method .-> PV
```

Funds never pass through TeleCart: customers pay sellers directly by KHQR, bank transfer or cash (INV-018). No bank or Bakong API is integrated (RD-E15; automated verification is P2 and conditional).

## 3. Containers

```mermaid
flowchart TB
    subgraph Clients
        MA[Customer Mini App SPA\nReact + TS, inside Telegram WebView]
        SD[Seller dashboard SPA\nReact + TS, browsers]
        AA[Admin dashboard SPA\nReact + TS, separate origin]
    end
    subgraph Edge
        RP[Reverse proxy\nTLS, HSTS, static assets,\nrequest limits, security headers]
    end
    subgraph App["TeleCart application (Spring Boot, Java 21)"]
        WEB[Web role\nREST /api/v1, webhook,\nsession and authorization]
        WRK[Worker role\noutbox, notifications,\ndeadline jobs, imports, exports]
    end
    DB[(PostgreSQL\nshared schema, RLS)]
    OBJ[(Object storage\npublic-media / private buckets)]
    BK[(Encrypted backup storage\nseparate account/region)]
    MA --> RP
    SD --> RP
    AA --> RP
    RP --> WEB
    WEB --> DB
    WRK --> DB
    WEB --> OBJ
    WRK --> OBJ
    WRK --> TGX[[Telegram Bot API]]
    WRK --> EMX[[Email provider]]
    TGW[[Telegram webhook]] --> RP
    DB -. WAL archive + base backups .-> BK
    OBJ -. replication / versioned copy .-> BK
```

| Container | Technology (proposed) | Responsibility | State |
|---|---|---|---|
| Customer Mini App | React, TypeScript, Vite | Storefront, cart, checkout, orders, payment evidence, cancellation/return/refund status | Server state only; bearer token in memory |
| Seller dashboard | React, TypeScript, Vite | Store, catalog, inventory, orders, payments, fulfillment, aftersales, settings | HttpOnly session cookie |
| Administration dashboard | React, TypeScript, Vite, separate origin and build | Verification, oversight, cases, settings, audit, operations | HttpOnly session cookie, MFA |
| Reverse proxy | Caddy or Nginx (ADR-025) | TLS termination, static files, compression, header policy, body-size limits, coarse rate limits | Stateless |
| Application — web role | Spring Boot MVC, Spring Security | REST API, Telegram webhook, authentication, authorization, transactions | Stateless (sessions in DB) |
| Application — worker role | Same artifact, `worker` profile | Outbox relay, notification delivery, deadline jobs, image processing, imports, exports, retention, integrity checks | Stateless; coordination through DB |
| PostgreSQL | Supported major version (TD-003) | System of record, outbox, sessions, idempotency, audit | Durable, PITR |
| Object storage | S3-compatible provider (OI-033) | Product media (public derivatives), payment evidence, verification files, imports, exports | Durable; private by default |

For the pilot the web and worker roles may run in **one process** (both profiles active) to minimize cost; they are separable without code changes (ADR-020).

## 4. Boundaries

### 4.1 Trust boundaries

```mermaid
flowchart LR
    subgraph Z0["Zone 0 — Untrusted"]
        B1[Browsers / Telegram WebView]
        TGI[Telegram servers]
    end
    subgraph Z1["Zone 1 — Edge (DMZ)"]
        P[Reverse proxy]
    end
    subgraph Z2["Zone 2 — Application (private network)"]
        A[TeleCart application]
    end
    subgraph Z3["Zone 3 — Data (private, no public ingress)"]
        D[(PostgreSQL)]
        O[(Object storage — private buckets)]
    end
    subgraph Z4["Zone 4 — Recovery (separate account)"]
        R[(Encrypted backups)]
    end
    B1 -- "TB1: HTTPS; identity proven per request" --> P
    TGI -- "TB2: webhook secret header" --> P
    P -- "TB3: internal HTTP, forwarded headers trusted only from proxy" --> A
    A -- "TB4: TLS, least-privilege DB role, RLS context" --> D
    A -- "TB5: scoped access keys, presigned URLs" --> O
    D -- "TB6: write-only backup credentials" --> R
```

| Boundary | Control |
|---|---|
| TB1 client → edge | TLS 1.2+ (NFR-SEC-013), HSTS, CSP, body limits; nothing from the client is trusted for identity or tenant |
| TB2 Telegram → webhook | `X-Telegram-Bot-Api-Secret-Token` constant-time comparison; update de-duplication |
| TB3 edge → app | App listens only on the private network; `X-Forwarded-*` accepted only from the proxy |
| TB4 app → DB | Non-owner role `telecart_app` without `BYPASSRLS`; migrations under a separate owner role |
| TB5 app → storage | Per-bucket credentials; private buckets never public; short-lived presigned GET after authorization |
| TB6 DB → backups | Separate account/credentials; encryption; restore tested (NFR-BDR-002) |

### 4.2 Authentication boundaries

Three independent identity realms ([Authentication Architecture](AUTHENTICATION_ARCHITECTURE.md)): customers (validated Telegram init data → opaque bearer session ≤ 24 h), sellers (username + password → server-side session, 30-minute idle lock, remembered device ≤ 30 days), administrators (password + TOTP on a separate origin). Telegram bot callbacks are authorized through the seller's verified bot link and single-use action tokens, not through a session.

### 4.3 Tenant boundaries and data ownership

The **store** is the tenant. Every tenant-scoped table carries `store_id`; parent–child relationships use composite keys `(store_id, id)` so a row can never reference another store's row. Platform-level data (seller accounts, customer identities, audit, settings) is owned by TeleCart. Customer identity is global but customer records are store-scoped (`store_customer`, RD-E06). Data ownership per table is in the [Database Schema Specification](DATABASE_SCHEMA_SPECIFICATION.md).

### 4.4 Network boundaries

Public ingress: ports 80/443 on the reverse proxy only. Application and database are on a private network; database has no public address (or, for a managed database, an allow-list restricted to the application host). Administrative SSH is key-only and restricted by firewall. See [Infrastructure and Deployment](INFRASTRUCTURE_AND_DEPLOYMENT_ARCHITECTURE.md).

## 5. Interaction styles

| Interaction | Style | Examples |
|---|---|---|
| Commercial commands | Synchronous, one local transaction | Checkout + reservation; accept; verify payment; dispatch + deduction; cancellation + release; refund recording |
| Side effects | Asynchronous via outbox | Telegram messages, emails, KPI events, image derivatives, low-stock alerts |
| Deadlines | Scheduled scanners with `FOR UPDATE SKIP LOCKED` | Confirmation expiry, payment deadline, reconciliation window and escalation, cart expiry, retention |
| Inbound integration | Webhook, acknowledged fast | Telegram updates de-duplicated, processed synchronously when they are seller commands |
| Long-running work | Job table + worker | Imports (P1), exports (P1), integrity check |

## 6. Failure domains

| Failure | Effect | Containment |
|---|---|---|
| Telegram Bot API unavailable | Notifications delayed; bot actions unavailable | Outbox retries; dashboard fallback; checkout unaffected for open Mini Apps (NFR-AVAIL-003) |
| Telegram client cannot open Mini App | Customer cannot reach storefront | Outside TeleCart control; public storefront link fallback is a future option (not approved) |
| Email provider unavailable | Reset and security emails delayed | Outbox retries; reset tokens remain valid for their window |
| Object storage unavailable | Uploads and images fail | Browsing/checkout continue with placeholders (NFR-AVAIL-004); evidence upload returns `PROVIDER_UNAVAILABLE` |
| Application process down | Full outage | Restart policy; health checks; single-host SPOF documented |
| PostgreSQL down | Full outage | PITR backups; managed HA optional (TD-025) |
| Worker backlog | Late notifications and deadlines | Backlog alerts; jobs idempotent; deadline jobs never act early |

## 7. Data flows for sensitive workflows

### 7.1 Checkout (customer)

```mermaid
sequenceDiagram
    autonumber
    participant MA as Mini App
    participant API as Web role
    participant DB as PostgreSQL
    MA->>API: POST /customer/stores/{slug}/orders (Bearer, Idempotency-Key)
    API->>API: authenticate session; resolve store; validate body
    API->>DB: BEGIN; INSERT idempotency_record (conflict → return stored result)
    API->>DB: SELECT store FOR SHARE (must be PUBLISHED)
    API->>DB: revalidate prices, policy version, zone fee
    API->>DB: UPDATE inventory_balance SET reserved = reserved + q WHERE available ≥ q (variant_id ascending)
    API->>DB: INSERT customer_order, order_line, inventory_reservation, inventory_movement, order_status_history, outbox_event, audit_event
    API->>DB: COMMIT
    API-->>MA: 201 order (reference, state, deadlines)
```

### 7.2 Payment evidence (customer → seller)

Evidence bytes flow from the Mini App to the API (multipart), are type-checked by content and size, stored under a random key in the **private evidence bucket** with a SHA-256 hash, and linked to `payment_submission` in the same transaction that moves the payment to *Pending verification*. Sellers view evidence only through short-lived presigned URLs issued after store-ownership authorization; each view is audited. Evidence is never published, never shown to other stores and never sets the payment to *Verified* (INV-020).

### 7.3 Payment configuration change (seller)

Recent re-authentication check → account details validated → encrypted storage of the account number → history row → suspicious-change rules (OI-036) may set `TEMPORARILY_DISABLED` and open a `payment_config_review` → all other sessions revoked → audit and security notification via outbox — one transaction (FR-PAY-005, FR-PAY-031). Existing orders keep their snapshots.

### 7.4 Administrator access to customer data

Administrator opens a case-bound `support_access_grant` (purpose, case, store, ≤ 8 h, MFA step-up) → reads are filtered by the grant → every read is audited (FR-ADMIN-016).

## 8. Capacity approach (targets, not results)

Approved targets: pilot 10 stores, 5,000 SKUs, 200 concurrent users, 20 checkouts/min; beta 200 stores, 100,000 SKUs, 1,000 concurrent users, history evaluated with up to one million synthetic orders (RD-D02); latency targets per RD-D01; availability 99.5% monthly (RD-D05).

| Load | Design response |
|---|---|
| 20 checkouts/min (pilot) | ≈ 0.33 transactions/s, each touching a handful of rows; well within one PostgreSQL instance. Contention arises only on hot SKUs and is bounded by conditional row updates |
| 200–1,000 concurrent users | Mostly catalog reads: indexed, paginated queries; HTTP caching of public catalog responses (short `max-age`, ETag); images from object storage/CDN |
| 100,000 SKUs | B-tree indexes by `(store_id, …)`; trigram search scoped to one store (≤ 500 products by default) |
| 1,000,000 orders | Indexes on `(store_id, created_at)`, partial indexes for open states; partitioning by month is an option if measurements require it (ADR-005) |
| Connection pressure | HikariCP pool sized from measurements (initial proposal: 20 per web instance, 10 per worker) |

**No capacity has been demonstrated.** Load tests are defined in [Testing Strategy](TESTING_STRATEGY.md) and gate the pilot (OI-038). A single-host deployment does not by itself satisfy the 99.5% availability target; see TD-025 §5.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-005 | Initial draft. |
