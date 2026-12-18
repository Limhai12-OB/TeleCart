# TeleCart — Technology Stack

| Attribute | Value |
|---|---|
| Document ID | TD-003 |
| Version | 1.2.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-18 |
| Purpose | Evaluate and propose the technologies, versions and providers for TeleCart. |
| Related documents | [Architecture Decision Records](ARCHITECTURE_DECISION_RECORDS.md), [Infrastructure and Deployment](INFRASTRUCTURE_AND_DEPLOYMENT_ARCHITECTURE.md), [Development Standards](../05-implementation-planning/DEVELOPMENT_STANDARDS.md) |
| Source references | PROMPT-005 §9.3, §10; RD-D03, RD-E15 |

---

## 1. Decision status vocabulary

| Status | Meaning |
|---|---|
| **Approved constraint** | Approved by the product owner (RD-D03, RD-D04, RD-D11). |
| **Proposed** | Recommended here; requires technical owner approval (and product owner where cost or provider commitments are involved). |
| **Candidate** | Evaluated; a choice is still open. |
| **Deferred** | Not used in the initial release. |

## 2. Version verification (2026-12-17)

Versions were checked against official pages on 2026-12-17. **"Shown" means the page displayed it; it does not establish support duration unless stated.** Exact versions are re-verified and pinned at Milestone 0.

| Technology | Official source | Observed | Verification status | Proposed baseline |
|---|---|---|---|---|
| Spring Boot | https://spring.io/projects/spring-boot | Page header shows "Spring Boot 4.2.0"; no support table in the retrieved page | Version shown; support window **unverified** | Latest GA 4.2.x at IM0 (verify Java 21 compatibility and OSS support dates on spring.io "Version Mappings") |
| Spring Modulith | https://github.com/spring-projects/spring-modulith/releases | "2.2 GA" marked Latest; notes say "Upgrade to Spring Boot 4.2.0" | Verified (release page) | 2.2.x, for module verification only |
| Java | Oracle roadmap page returned HTTP 403; java.com redirected to another host (not followed) | — | **Unverified** in this task | Java 21 (approved constraint); LTS status and support dates to be verified from the JDK distributor chosen (e.g. Eclipse Temurin) |
| PostgreSQL | https://www.postgresql.org/support/versioning/ | 19 (19.0, released 2026-11-19), 18 (18.7), 17, 16, 15 supported; 5-year support policy | Verified | **PostgreSQL 18** for pilot (mature, supported to 2030-11-14); re-evaluate 19 after its first minor releases |
| Node.js (build tooling only) | https://nodejs.org/en/about/previous-releases | v26, v24, v22 listed as LTS; v26.15.0 "Latest LTS"; EOL dates not stated on page | Verified (LTS status) | Node 24 LTS for CI and builds (already used locally, v24.22.1); move to 26 when the toolchain supports it |
| React | https://react.dev/versions | "Latest version: 19.3" (2026-09-09) | Verified | React 19.x |
| Vite | https://github.com/vitejs/vite/releases | v8.4.4 marked Latest | Verified | Vite 8.x |
| Telegram Bot API | https://core.telegram.org/bots/api | "November 22, 2026, Bot API 10.5" | Verified (see TD-020) | Bot API features used must exist in 10.x; Mini App features gated with `isVersionAtLeast` |

All other library versions below are **not verified** in this task and are written as "current stable at IM0".

## 3. Backend

| Technology | Purpose | Compatibility | Version strategy | Alternatives | Advantages | Disadvantages | Licensing | Operational cost | Security maintenance | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| Java 21 | Runtime | All Spring Boot 4.x lines target Java 17+ (to verify) | Pin distributor and patch; monthly patch review | Java 25 | Approved; virtual threads available | Must track JDK patch cadence | GPLv2+CE (OpenJDK distributions) | None | Patch CVEs within 14 days (proposed, NFR-SEC-014) | Approved constraint |
| Spring Boot 4.2.x | Application framework | Java 21 | Latest patch of one minor line; upgrade minor lines within support | Quarkus, Micronaut | Approved direction; mature security and data stack | Large dependency graph | Apache-2.0 | None | Dependabot/Renovate + OWASP check | Approved constraint (version proposed) |
| Maven (wrapper) | Build | Java 21 | Wrapper pinned; reproducible builds | Gradle | Declarative, simple multi-module builds, strong Spring support, easy for coding agents | Verbose XML | Apache-2.0 | None | Plugin pinning | Proposed (ADR-002) |
| Spring MVC | REST API | Servlet stack | — | WebFlux | Simple blocking model fits JDBC transactions; virtual threads optional | Thread-per-request | Apache-2.0 | — | — | Proposed |
| Spring Security | AuthN/AuthZ, CSRF, headers | — | — | Custom filters | Proven session, CSRF, method security | Configuration complexity | Apache-2.0 | — | Track advisories | Proposed |
| Spring Data JPA (Hibernate) + JdbcClient | Persistence | PostgreSQL | — | jOOQ, MyBatis | Productive CRUD; explicit SQL via JdbcClient for conditional updates and locking | ORM pitfalls (lazy loading, flush order) | LGPL (Hibernate), Apache-2.0 | — | — | Proposed (ADR-016: critical paths use explicit SQL) |
| Bean Validation (Hibernate Validator) | Input validation | — | — | Manual | Declarative DTO validation | — | Apache-2.0 | — | — | Proposed |
| Flyway (community) | Schema migrations | PostgreSQL 18 support to verify at IM0 | Versioned SQL migrations only | Liquibase | Plain SQL; simple ordering | Some features commercial | Apache-2.0 (community) | — | — | Proposed (ADR-010) |
| Spring Modulith 2.2.x | Module boundary verification and documentation | Spring Boot 4.2 | Same line as Boot | ArchUnit only | Verifies module dependencies; generates module docs | Event registry not used (custom outbox, ADR-019) | Apache-2.0 | — | — | Proposed (ADR-002) |
| ArchUnit | Architecture rules (layering, forbidden imports) | JUnit 5 | — | — | Complements Modulith for intra-module layering | — | Apache-2.0 | — | — | Proposed |
| springdoc-openapi | Runtime OpenAPI for contract tests | Boot 4 compatibility to verify | — | Contract-first codegen | Generated doc compared with the design contract in CI | Version lag behind Boot | Apache-2.0 | — | — | Candidate |
| Spring Boot Actuator + Micrometer | Health, metrics | — | — | — | Standard health/readiness, Prometheus format | Endpoint exposure must be restricted | Apache-2.0 | — | Management port not public | Proposed |
| Structured logging (Logback JSON via Boot structured logging) | Logs | Boot 3.4+ feature, to verify in 4.x | — | Log4j2 | JSON logs with MDC correlation | — | EPL/LGPL | — | Redaction filters | Proposed |
| ShedLock (JDBC) | Single execution of scheduled jobs | Spring scheduling | — | Quartz | Tiny, DB-backed | One more table | Apache-2.0 | — | — | Proposed (ADR-020) |
| Bucket4j (in-process) | Application rate limiting | — | — | Redis-backed limiter | No extra infrastructure for one instance | Per-instance counters only | Apache-2.0 | — | — | Proposed; Redis/Postgres backend if scaled out (ADR-023) |
| Argon2id via Spring Security Crypto (Bouncy Castle) | Password hashing | — | — | bcrypt, scrypt | OWASP-recommended memory-hard algorithm | Memory cost per login (rate-limited) | MIT (BC) | CPU/memory | Parameters per OI-036 | Proposed |
| TOTP library (RFC 6238) | Administrator MFA | — | — | WebAuthn (later) | Authenticator apps supported (RD-B10) | Phishable compared with WebAuthn | Library-specific (to choose at IM1) | — | — | Proposed |
| Apache POI (streaming) / Commons CSV | P1 imports/exports | — | — | FastExcel | Mature | POI memory use (use SAX/streaming) | Apache-2.0 | — | Zip-bomb limits | Proposed (P1) |
| Image processing (Thumbnailator/ImageIO + WebP plugin, or libvips binding) | Re-encode, resize, strip EXIF | — | — | External service | In-process, no extra container | Native WebP support to verify | Varies | CPU | Decoder CVEs | Candidate (decide IM3) |

## 4. Frontend

| Technology | Purpose | Version strategy | Alternatives | Advantages | Disadvantages | Licensing | Status |
|---|---|---|---|---|---|---|---|
| React 19.x + TypeScript (strict) | UI | Pinned via lockfile; monthly update window | Vue, Svelte | Approved direction; ecosystem | Bundle size discipline needed | MIT / Apache-2.0 | Approved constraint (version proposed) |
| Vite 8.x | Build and dev server | Pinned | Next.js | Fast SPA builds; no server rendering needed (Mini App and dashboards are authenticated SPAs) | — | MIT | Proposed |
| pnpm workspaces | Monorepo packages | Pinned | npm workspaces | Strict, disk-efficient | Another tool | MIT | Proposed |
| React Router (data router) | Routing | — | TanStack Router | Mature | — | MIT | Proposed |
| TanStack Query | Server state | — | SWR, RTK Query | Caching, retries, mutation state | — | MIT | Proposed |
| React Hook Form + Zod | Forms and schema validation | — | Formik, Valibot | Small, typed; schemas shared with generated API types | Two validation layers (server is authoritative) | MIT | Proposed |
| openapi-typescript + openapi-fetch | Generated API types and client | Regenerated from the contract | Orval | Thin, typed client from the design contract | — | MIT | Proposed |
| Tailwind CSS | Styling with design tokens | — | CSS Modules | Token mapping from Design System | Class verbosity | MIT | Proposed |
| Radix UI primitives (or React Aria) | Accessible primitives | — | Headless UI | Keyboard and ARIA behaviors | Styling effort | MIT / Apache-2.0 | Candidate (decide IM0) |
| i18next / react-i18next with ICU | Khmer/English localization | — | FormatJS | Namespaces, lazy loading, plurals | — | MIT | Proposed |
| Charting (Recharts or Chart.js) | P1 analytics | — | ECharts | Small set of charts | — | MIT | Candidate (P1) |
| Telegram WebApp script | Mini App integration | Loaded from Telegram per platform documentation | — | Official | Loaded from a third-party origin (CSP allow-list) | Telegram terms | Required |

## 5. Persistence and infrastructure

| Technology | Purpose | Status | Notes |
|---|---|---|---|
| PostgreSQL 18 | System of record | Approved constraint (version proposed) | Extensions: `pg_trgm` (search), `pgcrypto` not required (hashing in app) |
| Redis | Cache, rate limits, sessions | **Not adopted for pilot** (ADR-023) | Re-evaluate when running more than one web instance or when measured need appears |
| S3-compatible object storage | Files | Approved direction; provider open (OI-033) | Local: an S3-compatible emulator container (for example MinIO; license terms to be confirmed at IM0, used only as a local development tool) |
| Reverse proxy (Caddy) | TLS, static assets | Proposed | Automatic certificates; alternative Nginx |
| Docker / Docker Compose | Local and single-host environments | Approved constraint | ARM64 images for local (MacBook Pro §§IM4§§) |
| GitHub Actions | CI/CD | Approved constraint | Workflows designed only (IMP-005) |
| Transactional outbox (PostgreSQL table) | Reliable side effects | Proposed (ADR-019) | No broker |

## 6. Testing

| Tool | Use | Status |
|---|---|---|
| JUnit 5, AssertJ | Unit and integration tests | Proposed |
| Testcontainers (PostgreSQL, S3 emulator) | Integration tests against real PostgreSQL | Proposed |
| MockMvc (and RestAssured where useful) | HTTP-level tests incl. security filters | Proposed |
| Spring Modulith + ArchUnit tests | Module and layering rules | Proposed |
| Vitest + React Testing Library + MSW | Frontend unit/component tests | Proposed |
| Playwright | End-to-end (browser), Mini App in a simulated WebView with test init data | Proposed |
| axe-core (Playwright) | Automated accessibility checks | Proposed (manual audit still required, RD-D09) |
| k6 | Load testing | Proposed |
| OWASP ZAP baseline | Dynamic security scan in staging | Proposed |
| Gitleaks, Trivy, dependency scanning | Secrets, images, dependencies | Proposed (IMP-005) |

## 7. Provider dependencies (§9.3 investigation)

No service was purchased, provisioned or contacted. **No price below is verified**; figures are planning placeholders to be replaced by written quotes.

| Capability | Required capability | Candidate providers | Confirmed capability | Cost estimate | Pricing status | Data residency / privacy | External dependency | Owner approval needed |
|---|---|---|---|---|---|---|---|---|
| Telegram | Bot API, Mini App hosting in Telegram clients, webhooks | Telegram (only option) | Bot API and Mini App capabilities verified from official documentation (TD-020 §2) | No fee for standard Bot API use per current understanding — **not verified** | Unverified | User identifiers processed by Telegram; customer messaging permission rules (OI-007) | Yes | Bot username registration and terms acceptance |
| Transactional email | Recovery verification, password reset, security alerts (RD-D13); SPF/DKIM/DMARC | Amazon SES, Postmark, Mailgun, Brevo | None verified | Low (pilot volume is small) | Unverified | Recovery email addresses leave TeleCart; choose a provider with a DPA | Yes (OI-031) | Yes |
| Object storage | S3 API, private buckets, presigned URLs, versioning, server-side encryption, lifecycle rules | AWS S3 (ap-southeast-1), Cloudflare R2, Backblaze B2, DigitalOcean Spaces, Wasabi | None verified | Low at pilot scale | Unverified | Evidence and verification files are sensitive; region near Cambodia preferred (Singapore) | Yes (OI-033) | Yes |
| Map pin | Optional map tiles + pin picker (D3.3) | OpenStreetMap tiles via a commercial tile host, Google Maps, Mapbox | None verified | Varies by usage | Unverified | Location is PII; tile requests reveal client IP to provider | Yes (OI-040) | Yes; disabling map pins is acceptable (optional feature) |
| Hosting | Linux VM(s) with Docker, private networking, firewall, snapshots | DigitalOcean, Hetzner, Vultr, AWS Lightsail/EC2, Linode/Akamai (Singapore region where available) | None verified | Pilot single VM: low tens of USD/month (placeholder) | Unverified | Region choice affects latency and data location | Yes (OI-034) | Yes |
| Database hosting | PostgreSQL 18 with PITR, automated backups, encryption, private access | Managed PostgreSQL of the hosting provider, AWS RDS, or self-managed on VM with WAL archiving | None verified | Managed: higher than self-managed (placeholder) | Unverified | Same as hosting | Yes | Yes (cost) |
| Backup storage | Separate encrypted storage in another account/region | Object storage of a second provider or second account | None verified | Low | Unverified | Backups contain all personal data; encrypted before upload | Yes | Yes |
| Monitoring | Uptime checks, metrics, logs, error tracking, alert delivery | Grafana Cloud free tier, Better Stack, Sentry, UptimeRobot, self-hosted Prometheus/Grafana | None verified | Free tiers may suffice for pilot (unverified) | Unverified | Logs are redacted; error payloads scrubbed | Yes (OI-035) | Yes |
| Phone verification | Prove control of a phone number (FR-ONB-001) | Telegram contact sharing via bot (`request_contact`, verified as a Bot API capability, TD-020), SMS OTP providers | Telegram button exists; whether a shared contact proves control is an **unverified assumption** | Telegram: none; SMS: per message | Unverified | Phone numbers are confidential verification data | Yes (OI-004) | Yes |
| Future KHQR/Bakong automation | Automated payment verification (P2) | None assumed | **No access verified**; no NBC API capability claimed | — | — | — | Yes (OI-044) | Yes (P2 only) |
| Exchange rate (P1 conditional) | Reliable rate for converted display | National Bank of Cambodia published rates, commercial APIs | None verified | — | Unverified | — | Yes (OI-030) | Yes |

## 8. Versions resolved and pinned in IM0 (2026-12-18)

Resolved from Maven Central, the npm registry and Docker Hub on 2026-12-17/18 and pinned (Maven parent/BOMs + wrapper checksum; `frontend/pnpm-lock.yaml` with exact versions; image tags).

| Area | Pinned |
|---|---|
| JDK / runtime | Temurin 21.0.13 (local Homebrew OpenJDK 21.0.13; images `eclipse-temurin:21-jdk-noble` / `21-jre-noble`, arm64 verified) |
| Build | Maven 3.9.16 via Maven Wrapper 3.3.4 (only-script, SHA-256 pinned) |
| Spring | Spring Boot 4.2.0 (Spring Framework 7, Spring Security 7.2.0, Hibernate 7.4.15, Jackson 3.1.8, Tomcat 11.0.27), Spring Modulith 2.2.0 |
| Database | PostgreSQL 18.7 (`postgres:18.7-alpine`, arm64), JDBC 42.7.14, Flyway 12.11.0 (Boot-managed; Flyway 13.x exists but is not yet the Boot-managed line) |
| Tests | JUnit 6.1.3, Testcontainers 2.0.5, ArchUnit 1.5.1, Playwright 1.66.0 (Chromium headless shell), axe-core/playwright 4.14.1 |
| Frontend | Node 24 LTS (24.24.0 in CI/images, 24.22.1 local), pnpm 12.29.0, React 19.3.1, React Router 8.5.5, Vite 8.4.4, Vitest 5.1.2, i18next 27.2.13 / react-i18next 18.0.3 |
| Tooling | TypeScript 5.9.3, ESLint 9.39.5, typescript-eslint 8.76.0, Prettier 3.10.3, Redocly CLI 2.94.1, openapi-typescript 7.13.0 |
| Local web server | Caddy 2.10.2 (`caddy:2.10-alpine`) for the Compose `full` profile |
| CI scanners | gitleaks 8.30.1, actionlint 1.7.12 (local check) |

**Deviations from §3–§6 (recorded, not silent):**

| Deviation | Reason |
|---|---|
| TypeScript 5.9.3 instead of 7.0.x / 6.x | typescript-eslint 8.76 supports TS < 6.1; openapi-typescript 7.13 requires TS ^5 |
| ESLint 9.39.5 instead of 10.x | eslint-plugin-jsx-a11y 6.10.2 does not yet support ESLint 10 (ESLint 9 is marked deprecated upstream) |
| Tailwind, TanStack Query, React Hook Form, Zod not installed | Not needed by IM0 screens (one read-only status call, no forms); design tokens are CSS custom properties; added when a milestone needs them |
| No UUID library | RFC 9562 v7 generator implemented in `platform.id` (≈40 lines, unit-tested) |
| Spring Data JPA present without entities | First entities arrive in IM1; IM0 persistence uses `JdbcClient` (explicit SQL, ADR-016) |
| Structured logs | Spring Boot ECS JSON format in `docker` and `ci` profiles; human-readable in `local` |

## 9. Additions in IM1 (2026-12-18)

Latest releases verified on Maven Central, the npm registry and GitHub tags on 2026-12-18.

| Area | Added | Use |
|---|---|---|
| Password hashing | Bouncy Castle `bcprov-jdk18on` 1.87 (via Spring Security `Argon2PasswordEncoder`) | Argon2id |
| TOTP | `com.eatthepath:java-otp` 1.0.0; `commons-codec` 1.23.0 (Boot-managed) for Base32 | RFC 6238 |
| Email | `spring-boot-starter-mail` (Angus Mail, Boot-managed) | SMTP delivery from the outbox |
| Local email | Mailpit `axllent/mailpit:v1.35.1` (Compose, loopback only) | Captures all local email |
| SBOM | `cyclonedx-maven-plugin` 2.9.3 (invoked explicitly, not bound to the build) | Backend runtime dependency SBOM |
| Vulnerability scan | OSV-Scanner `ghcr.io/google/osv-scanner:v2.8.0` (no API key; downloads the OSV database over the network) | Backend SBOM + `pnpm-lock.yaml` (`scripts/dev.sh deps-scan`, CI security job) |
| QR code | `qrcode` 1.5.4 (MIT), `@types/qrcode` 1.5.6 (admin app only) | Authenticator enrolment QR code |
| Password blocklist | SecLists subset (MIT, notice in `backend/src/main/resources/security/`) | Common-password check |

Not added: Redis, a JWT library, a UUID library (the IM0 generator passed the RFC 9562 review), or any cloud SDK.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-005 | Initial draft. |
| 1.1.0 | 2026-12-18 | TASK-006 | §8 versions resolved and pinned in IM0 and recorded deviations. |
| 1.2.0 | 2026-12-18 | TASK-007 | §9 IM1 additions. |
