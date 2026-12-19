# TeleCart — Requirements Revision and Traceability Report (Checkpoint L)

| Attribute | Value |
|---|---|
| Document ID | PRV-011 |
| Version | 1.0.0 |
| Status | Draft — Pending Technical and Product Owner Review (records approved decisions RD-L01 to RD-L08) |
| Last updated | 2026-12-19 |
| Task | TASK-011 (PROMPT-011) |
| Related documents | [Decision Register](PRODUCT_REVISION_DECISION_REGISTER.md), [Feature Disposition Matrix](FEATURE_DISPOSITION_MATRIX.md) 1.0, [Functional Requirements](../01-requirements/FUNCTIONAL_REQUIREMENTS.md) 1.4.0, [Requirements Decision Register](../01-requirements/REQUIREMENTS_DECISION_REGISTER.md) 1.6.0 |

## 1. Decisions applied

| Owner decision | Register | Authoritative changes |
|---|---|---|
| PR-01 Telegram-first seller authentication | RD-L01; B1-A2 (amends B1, supersedes RD-B01 in part) | FR-AUTH-020 to FR-AUTH-025, FR-ONB-011; FR-AUTH-001/003 revised; FR-AUTH-004 → FR-AUTH-021; FR-AUTH-011 → FR-AUTH-022; BR-L01 to BR-L04; NFR-SEC-021; UC-AUTH-008 to 010; PAC-AUTH-014 to 017; E2E-093 to 095; ADR-034 |
| PR-02 Application structure | RD-L02 | FR-AUTH-026, FR-STORE-025; ADR-033; IA V2 |
| PR-03 Explicit publication intent | RD-L03 | FR-CAT-020 (Add to store / Save as draft); BR-L05; UC-CAT-007; PAC-CAT-008 |
| PR-04 Release scope | RD-L04 | Release labels on all 336 requirements; FR-DATA-002 and FR-ANLY-008 superseded with CSV alternatives; FR-PRICE-005 deferred (R2, not removed); FR-PRICE-009 R1.1; FR-ANLY-001 R1.0; Product Scope release plan; FR-STORE-023, 024, 026; FR-GOV-010 |
| PR-05 Product lifecycle | RD-L05 | FR-CAT-021; FR-CAT-015 revised; BR-L06; PAC-CAT-009; E2E-096; OI-069 resolved |
| PR-06 Payment, fulfillment, refunds | RD-L06 | No rule changed; exact workflows reconciled in the order milestone; legal inputs OI-017, OI-021, OI-046 |
| PR-07 Minimum administration | RD-L07 | FR-ADMIN-020 to FR-ADMIN-022; BR-L07; UC-ADMIN-011; PAC-ADMIN-010/011; OI-072 decided; OI-070 stays open |
| PR-08 Roadmap and metrics | RD-L08 | Implementation Roadmap (revised); NFR-USE-007 to NFR-USE-011 as design targets (not measured); RR-L05 |

## 2. Reconciliation of the 336 original functional requirements

| Disposition (approved) | Count |
|---|---|
| KEEP | 246 |
| SIMPLIFY (presentation or scope narrowed, rule unchanged) | 36 |
| REDESIGN (presentation) | 4 |
| DEFER (later release) | 45 |
| SUPERSEDED (FR-AUTH-004, FR-AUTH-011 — already superseded and now replaced; FR-DATA-002, FR-ANLY-008 — removed from planned scope with alternatives) | 4 |
| ADD (FR-ANLY-001 promoted to R1.0) | 1 |
| **Total** | **336** |

| Release | Count of original requirements |
|---|---|
| R1.0 (including 23 marked "minimal") | 287 |
| R1.1 | 5 (FR-CAT-011, FR-INV-015, FR-INV-019, FR-NOTIF-009, FR-PRICE-009) |
| R2 | 29 |
| R3 | 11 |
| — (superseded) | 4 |

Every original requirement keeps its identifier and text; a "Release (RD-L04)" line records its release and disposition. No requirement was deleted.

## 3. The nine proposed additions

| Proposal | Approved requirements |
|---|---|
| ADD-01 Seller Mini App | FR-STORE-025 |
| ADD-02 Telegram onboarding and linking | FR-AUTH-020, FR-AUTH-021, FR-AUTH-022, FR-ONB-011 (plus FR-AUTH-023 to FR-AUTH-026 from the PR-01/PR-02 conditions) |
| ADD-03 Guided setup | FR-STORE-023 |
| ADD-04 Quick product creation | FR-CAT-020 (with the PR-03 condition: Add to store / Save as draft) |
| ADD-05 Sharing | FR-STORE-024 |
| ADD-06 Seller home and sales summary | FR-STORE-026, FR-ANLY-001 (promoted) |
| ADD-07 Reversible hiding vs archive | FR-CAT-021 |
| ADD-08 Minimum administrator screens | FR-ADMIN-020, FR-ADMIN-021 (plus FR-ADMIN-022 from PR-07) |
| ADD-09 KPI instrumentation | FR-GOV-010 |

New functional requirements: **18**; total functional requirements now **354** (336 original + 18). Business-requirement traceability of each new requirement is inherited from the requirement it extends or replaces (listed in its table).

## 4. Matrix verification against the decisions

| Check | Result |
|---|---|
| Automatic currency conversion is deferred, not removed | FR-PRICE-005 DEFER R2 |
| Excel import and redundant analytics export removed with CSV alternatives | FR-DATA-002, FR-ANLY-008 SUPERSEDED; FR-DATA-001, FR-DATA-017 R2 |
| Simple promotions in R1.1 | FR-PRICE-009 R1.1 |
| R1.1 list (low-stock alerts, bulk stock, per-SKU thresholds, image-variant linking, simple promotions) | FR-INV-015, FR-NOTIF-009, FR-INV-019, FR-INV-014 (per-SKU screen), FR-CAT-011, FR-PRICE-009 |
| Automatic KHQR verification R3, may be brought forward | FR-PAY-025 R3 with the condition |
| OI-069 resolved by PR-05 | FR-CAT-015 KEEP (permanent, confirmed); FR-CAT-021 added |
| No product auto-publication | FR-CAT-020 requires the explicit Add to store action |
| Administrator screens remain required | FR-ADMIN-020, FR-ADMIN-021 R1.0; OI-070 open |

## 5. Contradictions removed from active documents

| Earlier statement | Now |
|---|---|
| RD-B01: seller login is username and password only | Superseded in part by RD-L01 / B1-A2; website login unchanged |
| FR-AUTH-004 / FR-AUTH-011 superseded without replacement | Replaced by FR-AUTH-021 / FR-AUTH-022 |
| PRV-001 to PRV-010 "proposed" | Approved documents marked approved; the journeys proposal is superseded by the journey specification; "save and show" wording corrected to Add to store / Save as draft |
| Product Scope without release labels | Release plan section added |
| Seller dashboard as the primary seller interface (product design) | Product Design Index records IA V2 as governing the next design phase |

## 6. Preserved evidence and statuses

- Implementation status of every requirement is unchanged (IMP-007 to IMP-010).
- Acceptance results are unchanged: the OI-070 criterion of IMP-009 stays **FAIL**; BLOCKED criteria stay blocked; new acceptance criteria are **Not Executed**.
- OI-019 is not resolved: legal approval needs actual legal review evidence (BR-L07).

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-19 | TASK-011 | Initial report. |
