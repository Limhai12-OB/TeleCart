# PROMPT-014B.2 — Security Remediation and Decision Brief

| Attribute | Value |
|---|---|
| Document ID | IMP-021 |
| Version | 1.0.1 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-23 |
| Purpose | Record of the Tomcat advisory remediation found by CI on the PROMPT-014B.1 integration, and a decision brief for the open PROMPT-014B.1 business questions. |
| Related documents | [IMP-020 PROMPT-014B.1 record](PROMPT_014B1_IMPLEMENTATION_RECORD.md), [Decision register](../01-requirements/REQUIREMENTS_DECISION_REGISTER.md), [Risks and Assumptions](../00-discovery/RISKS_AND_ASSUMPTIONS.md), [Seller Mini App readiness](../07-product-design-v2/SELLER_MINI_APP_READINESS.md), [CI/CD design](CI_CD_DESIGN.md) |

---

## 1. Trigger

CI on the final PROMPT-014B.1 commit `2d2dc8a` (push run 50984416761, nightly run 51205797161) failed in the Security job at the known-vulnerability scan (OSV-Scanner 2.8.0 over the backend CycloneDX SBOM and the frontend lockfile). All other jobs passed. The owner approved the remediation in PROMPT-014B.2 (2026-12-23).

## 2. Advisory, verified

| Item | Value | Source |
|---|---|---|
| Identifiers | GHSA-hjgg-fgrg-v37h, CVE-2026-118028 | GitHub advisory database API; OSV.dev |
| Title | RewriteValve `[F]`/`[G]`/`[R]` rule matches do not stop processing (execution after redirect) | Apache Tomcat 11 security page; GitHub advisory |
| Severity | Apache: **Important**. GitHub: **critical**, CVSS 9.1 | Apache security page; GitHub advisory |
| Affected (11.x) | 11.0.0-M18 to 11.0.27 (also 10.1.20–10.1.61, 9.0.87–9.0.123) | Apache security page; GitHub advisory |
| Fixed | 11.0.29 (11.0.28 was not released); fix commit b756a2b1 | Apache security page ("Fixed in Apache Tomcat 11.0.29") |
| Made public | 19 November 2026; GitHub record updated 2026-12-21, which is why `e35ce57` passed the same scan earlier | Apache security page; GitHub advisory |
| Affected TeleCart artefact | `org.apache.tomcat.embed:tomcat-embed-core` 11.0.27 (with `-el`, `-websocket`), managed by Spring Boot 4.2.0 | `mvn dependency:tree`, SBOM |
| TeleCart exposure | The backend does not configure a RewriteValve or customise the embedded Tomcat (source search for `RewriteValve`, `rewrite.config`, context valves, `TomcatServletWebServerFactory`: no match). Exposure believed low; not proven by testing | Repository search |

The same Apache page lists **CVE-2026-140028** (Important: TLS-mode cluster accepts unauthenticated channel messages over UDP), affecting **11.0.28 to 11.0.29** and fixed in **11.0.30**. Pinning 11.0.29 would therefore have moved to a release with a different published advisory (TeleCart does not use Tomcat clustering).

## 3. Remediation and compatibility

**Choice: Spring Boot parent 4.2.0 → 4.2.1** (`backend/pom.xml`), a supported patch release published on Maven Central whose dependency management sets `tomcat.version` to **11.0.30**. This was preferred over a version override, as the task asked, because it keeps every Tomcat module aligned by the Spring Boot BOM, needs no property to remember and remove later, and also covers CVE-2026-140028.

**No dependency override was added**, so there is nothing to remove later. Should a future Spring Boot release lag behind a Tomcat fix again, the fallback is a `tomcat.version` property with a comment naming the advisory, to be removed when the parent manages an equal or newer version.

Resolved runtime dependency changes (`mvn dependency:tree -Dscope=runtime`, before and after): every change is a patch release within the same minor line:

| Library | Before | After |
|---|---|---|
| Tomcat embed core, el, websocket | 11.0.27 | **11.0.30** (all three aligned) |
| Spring Boot modules | 4.2.0 | 4.2.1 |
| Spring Framework | 7.1.0 | 7.1.1 |
| Spring Security | 7.2.0 | 7.2.1 |
| Spring Data | 4.2.0 | 4.2.1 |
| Hibernate ORM | 7.4.15.Final | 7.4.18.Final |
| Jackson BOM | 3.1.8 | 3.1.9 |
| PostgreSQL JDBC | 42.7.14 | 42.7.15 |
| Micrometer | 1.18.0 | 1.18.1 |
| Logback | 1.6.6 | 1.6.8 |
| Flyway | 12.11.0 | 12.11.0 (unchanged) |

No vulnerability was suppressed, ignored or excluded; the CI scan configuration is unchanged.

## 4. Verification

All on 2026-12-23, branch `fix/prompt-014b2-tomcat-advisory`, with throwaway Testcontainers databases (the owner's development and seller test databases were not used).

| Check | Command | Result |
|---|---|---|
| Backend suite | `./mvnw -B clean verify` | **225 passed, 0 failed, 0 errors, 0 skipped**, BUILD SUCCESS. Includes the Telegram identity and verification (6, 12), seller authentication (11), Mini App account security (4), administrator (8) and customer (5) authentication, Telegram launch data validation (4), store access (2), tenant isolation (4), phone verification (4) and route conformance (1) tests |
| Dependency tree | `./mvnw dependency:tree -Dscope=runtime` | Tomcat embed core, el and websocket all 11.0.30; **11.0.27 no longer present** |
| SBOM and OSV | CycloneDX 2.9.3 `makeAggregateBom`; `osv-scanner:v2.8.0 scan source -L frontend/pnpm-lock.yaml -L backend/target/bom.json` (the CI command) | 453 frontend and 108 backend packages; **no issues found** (before: 1 critical, GHSA-hjgg-fgrg-v37h) |
| API contract | `pnpm contract:validate`, `contract:check-types` | 225 operations, 225 catalog rows, 94 implemented; generated types current |
| Frontend formatting, lint, build | `pnpm format:check`, `lint`, `build` | Pass (no frontend change in this task) |
| Gateway regression | `scripts/seller-test.sh verify` against the rebuilt isolated backend | See §4.1 |
| Secrets | gitleaks 8.30.1 on the staged diff | See commit |
| CI on the integrated commit | GitHub Actions push run | See §4.1 |

### 4.1 Isolated environment and CI

- Seller test environment rebuilt from commit `a0d4e3e` (`scripts/seller-test.sh down`, then `SELLER_TEST_REBUILD=1 scripts/seller-test.sh up`; the freshness check also reported the `pom.xml` change). The jar contains `spring-boot-4.2.1` and `tomcat-embed-core-11.0.30`.
- `status`: backend UP, gateway HTTP 200, test bot configured, messaging off, tunnel closed; Postgres and Mailpit healthy.
- `verify`: **8 of 8 passed** (content security policy, sign-in routes, Telegram registration without cookies, closed website, customer, admin and unknown routes, PROMPT-014B routes, methods, path normalisation, body limit).
- Data kept: three draft stores, two earlier delivery areas; seller accounts 8 (the run added one synthetic seller, §5).
- CI on the integrated commit: push run **51220401660** on `571bf13` (the remediation commits after the email-metadata rewrite, see §4.2) — **success**: backend, frontend, API contract, end-to-end and security (gitleaks, frontend dependency audit, OSV scan) passed; the responsive sweep was skipped as on every push. Recorded 2026-12-23 (PROMPT-014B.3).

### 4.2 Commit email rewrite

The first push was refused by GitHub (GH007, private email). With owner approval the three unpushed commits were re-authored with the GitHub no-reply address set for this repository only: `c33e9e0` → `7f9359e`, `a0d4e3e` → `f6e772f`, `6e7d1fe` → `571bf13`; tree, changes, messages and order identical. The old commits remain only in local branches that are not pushed (`backup/pre-email-rewrite-2026-12-23` and two working branches).

The backend has no separate formatter configured; formatting is covered by compilation in `verify` and by the frontend checks.

## 5. Gateway verification and synthetic sellers

`scripts/seller-test.sh verify` runs `frontend/e2e/seller-gateway.spec.ts`. Its third check registers a seller through the gateway with freshly signed, synthetic Telegram data and a random user number, so **each `verify` run adds one synthetic seller account without a store** to the isolated seller test database (7 accounts after the resume check on 2026-12-23; two of them own the three test stores). The records are synthetic, isolated and harmless, but they accumulate and make account counts misleading. Not changed here (no records deleted, no clean-up project, per PROMPT-014B.2 §D). Possible later fix: reuse one fixed synthetic test identity so repeated runs sign in instead of registering.

## 6. Decision brief (owner decisions; nothing implemented)

The two deadlines below were chosen by the owner on 2026-12-22 and are recorded as approved (RD-O05, RD-O07); they are listed so the owner can confirm or change them before the ordering milestone. OI-084 to OI-086 are open.

### 6.1 OI-084 — Administration of platform policies

| Aspect | Content |
|---|---|
| Today | Platform policy versions (RD-O01) can only be inserted by an operator with database access; the application role can only read them. |
| Recommendation | An administrator screen in the admin app: draft → review → approve → publish with an effective date. Published versions are immutable; a material change creates a new version that every store accepts again before its next publication or before the effective date. Approval by a second administrator (as the dual-approval direction in OI-072) and a recorded legal sign-off reference. |
| Security | Platform administrator realm only, with recent re-authentication for approve and publish; every step audited; sellers keep read-only access; a separate database grant for the admin write path. |
| Customer experience | Customers always see reviewed text; the version shown at order time is kept with the order. |
| Requirements impact | New FR-ADMIN requirements; FR-POL-001 to 004 reference them; OI-019 still gates any non-synthetic content. |
| Needed by | Before any non-synthetic platform policy is published. |

### 6.2 OI-085 — Quote revision before the customer accepts

| Aspect | Content |
|---|---|
| Today | The design (SM-04 §5a) allows one quote; to change it the seller must decline and the customer submits again. |
| Options | A. No revision (current design). B. Revisions allowed before acceptance. |
| Recommendation | **B, limited to two revisions.** Each revision is a new immutable quote version that supersedes the previous one; the customer is notified and gets a new 2-hour window. |
| Security | Acceptance must name the quote version; the server refuses a superseded version, so a customer cannot accept an old amount while the seller is revising. Acceptance stays idempotent; revisions and acceptances are audited. |
| Customer experience | Fewer cancelled requests for a simple fee correction; a revision is always shown as a change, never silently. |
| Inventory | Stock stays reserved; the cap of two revisions bounds the extra hold to about four hours. |
| Requirements impact | FR-ORDER-021 and SM-04 §5a (a revise transition in "Awaiting customer acceptance"); a new invariant on superseded quotes. |

### 6.3 OI-086 — Decline from the Telegram notification

| Aspect | Content |
|---|---|
| Today | The bot message has only **View order**; accept and decline happen in the signed-in Seller Mini App (RD-O09). |
| Recommendation | **Keep View order only for the MVP.** Declining releases stock and tells the customer, and cannot be undone; doing it in the Mini App keeps one place for the reason and confirmation. Revisit after real use. |
| Security, if wanted later | The callback must check that the Telegram user is the store's owner, that the order is still awaiting confirmation, and use a single-use, opaque reference with replay and duplicate protection; a confirmation step and a reason inside the bot; the same audit as the Mini App. |
| Customer experience | A bot button is faster for sellers, but a mistaken tap in a busy chat costs the customer their order. |
| Requirements impact | None if kept; otherwise FR-NOTIF-020, bot callback handling and an ADR on callback security. |

### 6.4 Seven-day return window (RD-O07, chosen 2026-12-22)

| Aspect | Content |
|---|---|
| Decision recorded | Returns within 7 days, Exchanges within 7 days, or Standard platform rules only; faulty, wrong or not-as-described items always covered; no "no returns" option. |
| Points to confirm | Whether 7 days meets Cambodian consumer law is **not verified** (legal review OI-021, OI-019); the start point should be the completion time recorded in TeleCart, because for delivery by app the hand-over is otherwise only the seller's word. |
| Customer experience | One clear number on every store; no reading of seller-written policies. |
| Requirements impact | FR-RET-009 superseded for new versions (already recorded); wording stays test-only until legal review. |

### 6.5 Two-hour quote acceptance deadline (RD-O05, chosen 2026-12-22)

| Aspect | Content |
|---|---|
| Decision recorded | After the seller confirms a changed amount, the customer has 2 hours to accept; then the order expires, stock is released and both are told. Pickup with an unchanged amount skips the step (RD-O06); the payment deadline starts at acceptance (RD-O11). |
| Points to confirm | A quote sent late in the evening can expire overnight; options are a reminder before expiry (for example 30 minutes before) and whether administrators may adjust the value within bounds, as for the seller deadline. Neither is decided or built. |
| Security | Expiry runs on the server (no client timer is trusted); acceptance after expiry is refused; repeated expiry processing is idempotent. |
| Inventory | Worst case hold: seller deadline (24 hours) plus 2 hours, plus any revisions if OI-085 option B is chosen. |
| Requirements impact | Already recorded in FR-ORDER-021, SM-04 §5a and INV-049 to INV-052. |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-23 | PROMPT-014B.2 | Initial record: advisory, Spring Boot 4.2.1 remediation, verification, synthetic seller note, decision brief. |
| 1.0.1 | 2026-12-23 | PROMPT-014B.3 | §4.1 CI success on `571bf13`; §4.2 commit email rewrite. |
