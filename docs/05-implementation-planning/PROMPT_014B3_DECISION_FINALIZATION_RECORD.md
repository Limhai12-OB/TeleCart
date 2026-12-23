# PROMPT-014B.3 — Business Decision Finalization and Manual Acceptance Preparation

| Attribute | Value |
|---|---|
| Document ID | IMP-022 |
| Version | 1.0.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-23 |
| Purpose | Record of the five finalized decisions, the requirement reconciliation, open-issue review, environment preparation and acceptance session preparation. |
| Related documents | [Decision register, Checkpoint P](../01-requirements/REQUIREMENTS_DECISION_REGISTER.md), [Business Decisions §10](../00-discovery/BUSINESS_DECISIONS.md#10-decision-amendments), [Functional Requirements §3.23](../01-requirements/FUNCTIONAL_REQUIREMENTS.md), [IMP-021](PROMPT_014B2_SECURITY_REMEDIATION_RECORD.md), [PDV2-021](../07-product-design-v2/SELLER_MINI_APP_READINESS.md) |

---

## 1. Baseline

`main` = `origin/main` = `571bf13`, clean tree. CI push run 51220401660 on `571bf13`: success (security job including the OSV scan). Resolved: Spring Boot 4.2.1, Tomcat embed 11.0.30 (`backend/pom.xml`, seller test jar). No scan suppression: the CI OSV step is unchanged and no OSV configuration file exists.

## 2. Decisions finalized (approved, not implemented)

| Decision | Resolves | Requirement | Milestone | Open detail |
|---|---|---|---|---|
| RD-P01 platform policy administration, independent second approver, MFA and step-up, audit | OI-084 | FR-POL-005, INV-056, PAC-ADMIN-012 | Administration | — |
| RD-P02 at most three quote versions (initial and two revisions), latest only, safe failure, atomic with acceptance | OI-085 | FR-ORDER-023, INV-053, PAC-ORD-007/008 | Ordering | OI-087 |
| RD-P03 View order only in seller notifications; no order mutation by callback; D5.3 amended (D5.3-A1) | OI-086 | FR-NOTIF-021, INV-055, PAC-NOTIF-008 | Ordering | — |
| RD-P04 7 days from server-recorded completion; stored policy version; never shortened; consumer rights first | RD-O07 refined | FR-RET-020, PAC-RET-014 | Returns | OI-089, OI-090 |
| RD-P05 2 hours on server time; one reminder; no administrator extension; idempotent, race-safe expiry | RD-O05 refined | FR-ORDER-024, INV-054, PAC-ORD-009 | Ordering | OI-088 |

**Change to a confirmed decision.** RD-P03 modifies D5.3 (bot accept, reject and fulfillment updates). Following BUSINESS_DECISIONS §9, D5.3 keeps its text with a change note and amendment D5.3-A1; FR-NOTIF-010 to 012 are marked superseded for the MVP, not deleted.

## 3. Contradiction review

| Topic | Finding |
|---|---|
| Seller confirmation deadline | Unchanged (D1.5, 24 h default); quotes start only after confirmation. No conflict |
| Acceptance deadline | 2 h, server time, no extension (RD-P05). Interaction with revisions undecided (OI-087); no reset rule assumed |
| Inventory reservation | Revisions create no reservation; expiry releases once. Longest hold depends on OI-087 (24 h + 2 h, or up to 24 h + 6 h with option A), always bounded (INV-052) |
| Payment deadline | Starts at acceptance of the latest version only (RD-O11, RD-P02); expired or superseded quotes create no obligation. No conflict |
| Quote revisions | Items cannot change (D1.6); only fee, estimate and amount. No conflict |
| Return eligibility | From recorded completion (RD-P04). **Conflict with shipped wording** "of receiving" in three apps (OI-090); counting rule open (OI-089) |
| Cancellation and refunds | Unchanged; delivery fee refund rule RD-O08 applies. No conflict |
| Legal approval | Separate gate everywhere (OI-019); synthetic policies never satisfy it. No conflict |
| Telegram actions | D5.3 and FR-NOTIF-010 to 012 vs RD-P03: resolved by amendment D5.3-A1. The bot experience, notification workflow, fulfillment workflow, integration architecture and API catalog now say View order only |

## 4. Open issues

| Issue | Status after review |
|---|---|
| OI-019 legal approval | Open; unchanged |
| OI-055 native Khmer review | Open; new Khmer texts will follow the ordering milestone |
| OI-076 photo feasibility | Open; result sheet PDV2-021 §6.3b prepared |
| OI-079 administrator KHQR image | Open; unchanged |
| OI-080 independent security review | Open; self-review only |
| OI-082 live phone verification | Open: refusal check and per-client results missing |
| OI-083 FR-ONB-011 | Closure criteria (decision, tests) met; **closure recommended on owner review of IMP-019**; not closed by the agent |
| OI-084 to OI-086 | Resolved as decisions; implementation pending |
| OI-087 to OI-090 | New, open |
| Firefox and WebKit stalls | Open; located to the test proxy path (IMP-020 §12.1); proxy log ready for the next occurrence |

## 5. Implementation discrepancy

OI-090: the return-choice texts (Seller Mini App, seller website, storefront; English and Khmer) say the 7 days run "of receiving" the order; RD-P04 says from the recorded completion. No behaviour depends on it yet. Proposed narrow correction (not made): change the six strings and update the two affected screenshot baselines after inspection.

## 6. Environment and synthetic policies

- Seller test environment inspected without restart: backend UP, gateway HTTP 200, Postgres and Mailpit healthy, test bot configured, tunnel closed, messaging off; jar contains Spring Boot 4.2.1 and Tomcat 11.0.30.
- `seed-policies` review: guarded (isolated database URL and port, development port and bot token refused), inserts only synthetic platform policy rows, `ON CONFLICT DO NOTHING`.
- **Defect found and fixed:** `scripts/seller-test-policies.sql` did not set the schema, so its first run failed and inserted nothing (`ON_ERROR_STOP`). Added `SET search_path = telecart;`. Second run inserted Terms, Privacy notice and Standard shopping rules (version 1, synthetic); a repeat changed nothing; the public platform policy endpoint returns them.
- Data unchanged: 8 seller accounts, 3 draft stores, 2 earlier delivery areas. Gateway `verify` not repeated (8 of 8 from 2026-12-23 still applies; each run adds a synthetic seller).

## 7. Acceptance and upload preparation

- PROMPT-014B.1 session: PDV2-021 §6.4d, groups A (policies, 8 checks), B (fulfillment, 7), C (store and payment, 6; C6 website not possible here), D (Telegram, 6), E (publication protection, 2).
- Upload feasibility: PDV2-021 §6.3 steps with the §6.3b result sheet (U1–U8), separate throwaway bot, synthetic images, after the acceptance session.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-23 | TASK-014B.3 | Initial record. |
