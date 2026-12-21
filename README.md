# TeleCart

> **TeleCart — Your store. Inside Telegram.**
> *(Proposed tagline. Not a finalized brand identity or registered trademark.)*

| Attribute | Value |
|---|---|
| Document ID | TC-ROOT-001 |
| Version | 1.11.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-21 |
| Development status | **Local implementation in progress.** IM0 to IM3 (foundation, identity, seller onboarding and stores, catalog and inventory) are implemented locally; storefront shopping, orders and payments are not built. No cloud deployment. See [Project Status](docs/PROJECT_STATUS.md) |
| Current phase | Product Design V2 (TASK-012 / PROMPT-012), stopped at Checkpoint A — see [docs/07-product-design-v2](docs/07-product-design-v2/README.md) |
| Related documents | [Documentation Index](docs/DOCUMENTATION_INDEX.md), [Project Status](docs/PROJECT_STATUS.md), [AGENTS.md](AGENTS.md) |

---

## 1. Product overview

TeleCart is a planned **Telegram-first commerce management platform**, delivered as a multi-tenant SaaS product. It is intended to help individual online sellers and small-to-medium retail businesses run digital storefronts inside Telegram, starting with the Cambodian market.

TeleCart is being built as a production-grade commercial product, following a documentation-first, phased development approach.

## 2. Problem statement

Many online sellers in Cambodia promote products through Facebook, TikTok, Telegram and other social platforms, then run the rest of the business by hand. Typical repetitive work includes:

- Answering the same questions about availability, price, size, color and variation.
- Collecting customer names, phone numbers and addresses in chat.
- Writing orders down manually and checking stock by memory or spreadsheet.
- Confirming payments by looking at screenshots.
- Arranging delivery and updating customers about order progress one by one.
- Keeping sales records separately from the conversation where the sale happened.

This work is slow, error-prone and hard to scale. These pain points are a **working hypothesis** that will be validated with real sellers (see [Market Validation Plan](docs/00-discovery/MARKET_VALIDATION_PLAN.md)).

## 3. Proposed solution

TeleCart gives each seller a structured storefront that customers open inside Telegram, without installing a separate app. Customers browse products, choose variants, check out, receive payment instructions and track their orders. Sellers manage the catalog, inventory, orders, payments and fulfillment from a responsive web dashboard and receive actionable notifications through a central Telegram bot.

Customer payments go **directly to the seller**. TeleCart does not hold, pool or escrow customer funds.

## 4. Target market

- **Initial market:** Cambodia. International expansion is a later consideration.
- **Initial ideal customer:** owner-operated businesses with dozens to hundreds of products that currently handle customer messages and orders manually.
- **Segments:** individual online sellers; Facebook, Telegram and TikTok sellers; owner-operated fashion, cosmetics and electronics retailers; small physical retail stores.

See [Target Market](docs/00-discovery/TARGET_MARKET.md).

## 5. Product ecosystem

```mermaid
flowchart LR
    C([Customer]) -->|browses and orders| MA[Customer Telegram Mini App]
    S([Store owner]) -->|manages the business| WD[Seller Web Dashboard]
    S <-->|notifications and quick actions| BOT[Centralized TeleCart Bot]
    A([Platform administrator]) --> AD[Platform Administration Dashboard]
    MA --> CORE[(TeleCart platform)]
    WD --> CORE
    BOT --> CORE
    AD --> CORE
    C -. pays directly .-> S
```

| Interface | Primary users | Purpose |
|---|---|---|
| Customer Telegram Mini App | Customers | Storefront, cart, checkout, payment instructions, order tracking, cancellations, returns, reorders |
| Seller Web Dashboard | Store owners | Stores, catalog, inventory, orders, payment verification, fulfillment, returns, analytics, data import/export |
| Centralized Telegram Bot | Store owners, customers | Account linking, order and stock notifications, authorized quick actions |
| Platform Administration Dashboard | Platform administrators | Seller verification, store suspension, complaints, prohibited products, platform configuration, audit |

## 6. Core capabilities (planned)

| Area | Planned capabilities |
|---|---|
| Stores | Seller registration, verification, multiple stores per seller, branding, publishing, unique storefront links |
| Catalog | Seller-defined categories, simple and variable physical products, custom attributes, images, Khmer and English content |
| Inventory | SKU-level stock, reservations at order submission, deduction at dispatch or collection, stock movement history, low-stock alerts |
| Orders | Per-store carts, checkout, manual seller acceptance, order tracking, cancellations, returns, reorders |
| Payments | KHQR, bank transfer and cash on delivery/pickup, all paid directly to the seller and verified manually by the seller |
| Fulfillment | Seller-managed delivery zones and fees, one pickup location per store, manual status updates |
| Insight | Sales, order, product and inventory analytics; estimated gross profit; store-specific customer directory |
| Platform | Tenant isolation, audit logs, configurable resource limits, Khmer and English localization |

None of these capabilities is implemented yet.

## 7. Primary user roles (MVP)

1. **Platform administrator**
2. **Store owner**
3. **Customer**

The MVP targets **owner-operated businesses only**. Employee accounts, staff roles and staff permissions are deferred to P2 future releases.

## 8. Current development status

| Area | Status |
|---|---|
| Business decision planning (Checkpoints A–E) | Confirmed — 111 decisions |
| Phase 0 documentation | Revision 1.0.1 (audit findings remediated) — Draft, Pending Product Owner Review |
| Review decisions (requirements review) | Approved — 78 decisions (RD-A01 to RD-G10; RD-G04 conditional) |
| Product design and UI/UX | Draft 1.0.0 — 20 documents, pending product owner design review |
| Business and system requirements (Phase 1) | Baseline 1.3.0 (508 requirements) with SRS, workflows, state machines, use cases and acceptance criteria — Draft, Pending Product Owner Review |
| Technical architecture and implementation planning | Draft — 30 technical design documents, OpenAPI 3.1 contract (validated) and 6 implementation planning documents; ADR-001 to ADR-010 adopted for implementation |
| Application implementation | **IM0 foundation, IM1 identity and security, IM2 seller onboarding and stores implemented locally** (verification and Telegram linking, stores, payment settings with manual ownership review, delivery, policies). No catalog, order or payment processing yet; cloud deployment postponed |

## 9. High-level roadmap

| Phase / release | Focus |
|---|---|
| Phase 0 | Product discovery and business documentation *(drafted; pending approval)* |
| Phase 1 | Business and system requirements, SRS and workflows *(drafted; pending approval)* |
| Product design | UX, information architecture, design system *(drafted; pending approval)* |
| Technical design | Architecture, database, API contracts, security, infrastructure and roadmap *(drafted in PROMPT-005; pending review)* |
| IM0 | Local application foundation *(implemented 2026-12-18; pending review)* |
| IM1, IM2 | Identity and security; seller onboarding and stores *(implemented 2026-12-18; pending review)* |
| Next | IM3 — catalog, after owner review of IM2 |
| Later phases | Architecture, implementation, testing, deployment |
| P0 — Core pilot | Core commerce flow for a private pilot of 10 sellers, plus the commercial safety gate |
| P1 — Complete MVP | Remaining confirmed MVP capabilities for the commercial release |
| P2 — Future | Employees, subscriptions, automated payments, marketplace and other deferred capabilities |

No delivery dates are committed. See [MVP Roadmap](docs/00-discovery/MVP_ROADMAP.md).

## 10. Local development quick start

Prerequisites: Docker Desktop (or Docker Engine with Compose v2), JDK 21, Node.js 24 LTS with Corepack. Tested on macOS (Apple silicon).

```bash
scripts/dev.sh setup        # creates .env from .env.example (edit the change-me values), generates local-only keys, installs frontend deps
scripts/dev.sh up           # PostgreSQL 18 on 127.0.0.1:5432 and Mailpit (local email inbox: http://localhost:8025)
scripts/dev.sh backend      # Spring Boot on http://localhost:8080 (health: http://127.0.0.1:8081/actuator/health)
scripts/dev.sh frontend     # customer http://localhost:3000, seller :3001, admin :3002, Seller Mini App :3003 (or: frontend customer|seller|admin|seller-app)
scripts/dev.sh test         # backend tests (Docker required) + frontend unit tests
scripts/dev.sh provision-admin ops.admin   # create a platform administrator (password typed in the terminal; MFA set up at first sign-in)
scripts/dev.sh e2e          # browser tests against the running backend (see scripts/dev.sh for the e2e profile)
scripts/dev.sh deps-scan    # backend SBOM + OSV-Scanner for backend and frontend dependencies
scripts/dev.sh telegram-up  # customer-only gateway for Telegram (127.0.0.1:3100); then telegram-tunnel / telegram-menu / telegram-webhook / telegram-status / telegram-down
scripts/dev.sh seller-gateway-up  # seller-only gateway (127.0.0.1:3200, no tunnel); seller-gateway-down to stop
scripts/seller-test.sh help     # isolated Seller Mini App test environment for a dedicated test bot, incl. owner-confirmed messaging mode (PDV2-021 §6.4a)
scripts/dev.sh contract     # OpenAPI validation and catalog consistency
scripts/dev.sh full-up      # alternative: everything in Docker (profile "full"); full-down to stop
scripts/dev.sh down         # stop containers (data is kept)
```

To open the Mini App inside Telegram with a development bot, follow [Telegram Integration Architecture §10](docs/04-technical-design/TELEGRAM_INTEGRATION_ARCHITECTURE.md#10-development-bot-customer-gateway-and-temporary-tunnel-task-0071) (the temporary tunnel exposes only the customer gateway). Sign in at http://localhost:3001 (seller: register a new account) and http://localhost:3002 (administrator: use the account created with `provision-admin` and an authenticator app). The customer Mini App signs in only with Telegram data validated by the server; outside Telegram it stays in guest mode. All ports bind to `127.0.0.1`. Change ports in `.env` if one is occupied. For a second checkout on the same machine also set `COMPOSE_PROJECT_NAME` in its `.env`; otherwise it reuses the first checkout's containers and database volume. `scripts/dev.sh reset-db` deletes local data and asks for confirmation. Nothing here deploys TeleCart anywhere.

Common problems: *Docker not running* → start Docker Desktop; *port in use* → set `TELECART_*_PORT` in `.env`; *password authentication failed* after changing `.env` passwords → the database was initialized with the old values (run `reset-db` to re-initialize local data).

## 11. Documentation

Start with the [Documentation Index](docs/DOCUMENTATION_INDEX.md).

| Document | Purpose |
|---|---|
| [AGENTS.md](AGENTS.md) | Mandatory rules for AI coding agents |
| [Product Vision](docs/00-discovery/PRODUCT_VISION.md) | Vision, mission, principles, objectives |
| [Business Overview](docs/00-discovery/BUSINESS_OVERVIEW.md) | Actors, journeys, lifecycles, responsibilities |
| [Business Model](docs/00-discovery/BUSINESS_MODEL.md) | B2B2C SaaS model, free launch, future subscriptions |
| [Target Market](docs/00-discovery/TARGET_MARKET.md) | Market, segments, ideal customer profile |
| [Market Validation Plan](docs/00-discovery/MARKET_VALIDATION_PLAN.md) | How demand assumptions will be tested |
| [Product Scope](docs/00-discovery/PRODUCT_SCOPE.md) | P0 / P1 / P2 scope and boundaries |
| [Business Policies](docs/00-discovery/BUSINESS_POLICIES.md) | Policies and the business rule catalog |
| [Business Decisions](docs/00-discovery/BUSINESS_DECISIONS.md) | Register of confirmed decisions (Checkpoints A–E) |
| [MVP Roadmap](docs/00-discovery/MVP_ROADMAP.md) | Phases, milestones, readiness gates |
| [Success Metrics](docs/00-discovery/SUCCESS_METRICS.md) | KPI definitions and targets |
| [Risks and Assumptions](docs/00-discovery/RISKS_AND_ASSUMPTIONS.md) | Risks, assumptions, open issues, dependencies |
| [Project Status](docs/PROJECT_STATUS.md) | Current phase and progress |
| [Changelog](docs/CHANGELOG.md) | Documentation change history |
| [Business Requirements](docs/01-requirements/BUSINESS_REQUIREMENTS.md) | Business requirements, objectives, acceptance conditions |
| [Functional Requirements](docs/01-requirements/FUNCTIONAL_REQUIREMENTS.md) | Functional requirements by domain and cross-domain invariants |
| [Requirements Traceability Matrix](docs/01-requirements/REQUIREMENTS_TRACEABILITY_MATRIX.md) | Decision-to-requirement traceability and coverage |
| [Requirements Validation](docs/01-requirements/REQUIREMENTS_VALIDATION.md) | Validation results and open decision register |
| [Software Requirements Specification](docs/01-requirements/SOFTWARE_REQUIREMENTS_SPECIFICATION.md) | Consolidated SRS referencing canonical requirement IDs |
| [Requirements Decision Register](docs/01-requirements/REQUIREMENTS_DECISION_REGISTER.md) | The 78 review decisions (Checkpoints A–G) |
| [Release Readiness Criteria](docs/01-requirements/RELEASE_READINESS_CRITERIA.md) | Gates 1 to 4 |
| [Workflow Index](docs/02-workflows/WORKFLOW_INDEX.md) | Business workflows, state machines, use cases, acceptance criteria, scenarios |
| [Product Design Index](docs/03-product-design/PRODUCT_DESIGN_INDEX.md) | Personas, journeys, information architecture, screens, design system, components, wireframes |
| [Technical Design Index](docs/04-technical-design/TECHNICAL_DESIGN_INDEX.md) | Architecture, ADRs, database, API contracts, security, infrastructure, testing, implementation roadmap |

## 12. Proprietary notice

Copyright © 2026 TeleCart project owner. All rights reserved.

TeleCart is proprietary software. The repository is **temporarily public** during development under an approved amendment to decision E5.2 (E5.2-A1); public visibility **does not grant any license**. Repository visibility will be reassessed before commercial deployment. No license is granted to use, copy, modify or distribute any part of it without written permission from the project owner. Selected open-source components may be used in later phases under their own licenses, subject to license compliance review.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-16 | TASK-001 | Initial README. |
| 1.0.1 | 2026-12-17 | TASK-002 | Repository visibility notice corrected (E5.2-A1); status updated. |
| 1.1.0 | 2026-12-17 | TASK-002 | Phase 1 requirements baseline added to status and document list. |
| 1.2.0 | 2026-12-17 | TASK-003 | Status, roadmap and document list updated for the requirements finalization package. |
| 1.3.0 | 2026-12-17 | TASK-004 | Status and document list updated for audit remediation and product design. |
| 1.4.0 | 2026-12-17 | TASK-005 | Status, roadmap and document list updated for Checkpoint G and the technical design package. |
| 1.5.0 | 2026-12-18 | TASK-006 | IM0 local foundation: status, quick start and roadmap. |
| 1.6.0 | 2026-12-18 | TASK-007 | IM1 identity and security: status and quick start (Mailpit, administrator provisioning, dependency scan). |
| 1.7.0 | 2026-12-18 | TASK-007.1 | Telegram development commands and link to the live-test procedure. |
| 1.8.0 | 2026-12-18 | TASK-008 | IM2 status, roadmap row and telegram-webhook command. Owner steps: IMP-007 §6. |
| 1.9.0 | 2026-12-20 | TASK-012 | Development status and current phase corrected (stale since IM0); link to Product Design V2. |
| 1.10.0 | 2026-12-21 | TASK-014A | Seller Mini App port 3003 and seller-only gateway commands. |
| 1.11.0 | 2026-12-21 | TASK-014A.1 | Isolated seller test environment command. |
