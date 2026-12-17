# TeleCart — Success Metrics

| Attribute | Value |
|---|---|
| Document ID | TC-DISC-010 |
| Version | 1.2.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-17 |
| Related documents | [Product Vision](PRODUCT_VISION.md), [Market Validation Plan](MARKET_VALIDATION_PLAN.md), [MVP Roadmap](MVP_ROADMAP.md), [Business Decisions](BUSINESS_DECISIONS.md) |

---

> **Targets, not results.** Every number in this document is a **target**. No KPI has been measured and none has been achieved. Actual results will be recorded separately in a pilot results report when measured.

## 1. Primary success metric

| Attribute | Definition |
|---|---|
| ID | KPI-P01 |
| Name | Weekly active sellers successfully processing real customer orders |
| Definition | Number of published stores' owners who, in a given calendar week, move at least one real customer order to **Completed** status (fulfilled and payment settled). |
| Objective | Prove that sellers rely on TeleCart for real business (BO-001). |
| Formula | Count of distinct seller accounts with ≥ 1 completed real order in the week |
| Frequency | Weekly |
| Data source | Order records (completion events), excluding test orders |
| Target | No separate target approved; interpreted together with KPI-001, KPI-004 and KPI-005 |
| Responsible role | Product Owner |
| Limitations | Requires reliable flagging of test orders; a seller with genuinely low demand may be inactive in a week without having abandoned TeleCart. |

## 2. Approved KPI targets

Approved by the product owner as initial targets (E4.7):

| KPI ID | KPI | Initial target |
|---|---|---|
| KPI-001 | Pilot sellers | 10 |
| KPI-002 | Seller onboarding time, excluding verification review | Under 10 minutes |
| KPI-003 | Seller activation rate | At least 70% |
| KPI-004 | Successful pilot orders | 100 |
| KPI-005 | Weekly active seller rate | At least 60% |
| KPI-006 | Reduction in repetitive order-related messages | At least 50% |
| KPI-007 | Checkout API success rate | At least 99% |
| KPI-008 | Duplicate orders caused by retries | 0 |
| KPI-009 | Overselling caused by system errors | 0 |
| KPI-010 | Cross-store data leakage | 0 |
| KPI-011 | Pilot service availability | At least 99.5% |
| KPI-012 | Seller satisfaction | At least 4 out of 5 |

### 2.1 KPI verification (v1.0.1)

**Count.** There are **12** approved KPI targets (KPI-001 to KPI-012), plus the primary success metric KPI-P01, which has no separate numeric target. The PROMPT-001.1 audit prompt referred to "11" KPI targets. The product owner resolved this in **D-03**: all 12 are retained.

**Wording check.** The KPI names and target values in §2 were compared word for word with the KPI table in the TASK-001 brief (PROMPT-001 §10). All 12 names and all 12 targets match. No KPI was removed, reworded or replaced.

**What is confirmed and what is proposed.** Only the KPI name and target value are product-owner-confirmed (E4.7). Everything else in §3 and §6 was written by the documentation author and is proposed:

| KPI | Name and target match source | Definition | Measurement period | Data source | Responsible role | Release applicability |
|---|---|---|---|---|---|---|
| KPI-001 | Yes | Proposed | Proposed (pilot) | Proposed | Proposed | P0 pilot |
| KPI-002 | Yes | Proposed | Proposed (per seller) | Proposed | Proposed | P0 pilot |
| KPI-003 | Yes | Proposed (activation window unresolved, OI-012) | Proposed | Proposed | Proposed | P0 pilot |
| KPI-004 | Yes | Proposed | Proposed (pilot) | Proposed | Proposed | P0 pilot |
| KPI-005 | Yes | Proposed | Proposed (weeks 3–8) | Proposed | Proposed | P0 pilot |
| KPI-006 | Yes | Proposed | Proposed (baseline, weeks 4 and 8) | Proposed (manual sampling) | Proposed | P0 pilot |
| KPI-007 | Yes | Proposed (exclusion of business validation outcomes) | Proposed | Proposed | Proposed | P0 pilot; proposed to continue through beta |
| KPI-008 | Yes | Proposed | Continuous | Proposed | Proposed | P0 pilot; proposed to continue through beta |
| KPI-009 | Yes | Proposed | Continuous | Proposed | Proposed | P0 pilot; proposed to continue through beta |
| KPI-010 | Yes | Proposed | Continuous | Proposed | Proposed | P0 pilot and every later release |
| KPI-011 | Yes ("Pilot service availability") | Proposed (maintenance and Telegram outage treatment unresolved) | Proposed | Proposed | Proposed | P0 pilot; beta target not set |
| KPI-012 | Yes | Proposed | Proposed (week 8) | Proposed | Proposed | P0 pilot |

**Discrepancies.** No KPI conflicts with the confirmed source. The remaining open item is approval of the proposed definitions and periods (OI-012).

## 3. Measurement definitions

Definitions below are the KPI definitions. Measurement windows, denominators, data sources, eligibility, exclusions and reporting responsibilities were approved by the product owner in RD-E13 and are recorded in §6, which governs where this table differs. KPI targets are unchanged.

| KPI | Definition | Business objective | Formula (numerator / denominator) | Frequency | Proposed data source | Target | Responsible role | Known limitations |
|---|---|---|---|---|---|---|---|---|
| KPI-001 | Sellers onboarded into the private pilot who have published at least one store | BO-002 | Count of pilot seller accounts with a published store | Weekly during recruitment; final at pilot end | Seller and store records; pilot roster | 10 | Product Owner | Counts participation, not success. |
| KPI-002 | Time from starting registration to having a store ready to publish (all required setup complete), excluding time waiting for verification review | BO-002 | Median of (setup-complete time − registration start time − verification wait time) per pilot seller | Per seller; summarized at pilot end | Event timestamps; observed onboarding sessions | Under 10 minutes | Product Owner | Excludes catalog loading beyond the minimum required; small sample (10). Median proposed to reduce outlier effect. |
| KPI-003 | Share of registered pilot sellers who publish a store **and** complete at least one real order within the activation window | BO-002 | Activated sellers / registered pilot sellers × 100 | End of activation window | Seller, store and order records | ≥ 70% | Product Owner | Activation window proposed as 14 days after verification approval. |
| KPI-004 | Real customer orders that reach **Completed** during the pilot | BO-001 | Count of completed non-test orders across pilot stores | Weekly cumulative | Order records | 100 | Product Owner | Depends on sellers' own demand; excludes cancelled, rejected and expired orders. |
| KPI-005 | Share of pilot sellers active in a week | BO-001 | Sellers meeting KPI-P01 in the week / pilot sellers with a published store × 100 | Weekly; reported as average over the observation window | Order records | ≥ 60% | Product Owner | Seasonal demand affects activity. |
| KPI-006 | Reduction in repetitive order-related messages per order compared to the seller's baseline | BO-003 | (Baseline messages per order − pilot messages per order) / baseline messages per order × 100 | Baseline before onboarding; resample at weeks 4 and 8 | Seller chat samples using defined categories ([Market Validation Plan §7](MARKET_VALIDATION_PLAN.md#7-baseline-measurements)) | ≥ 50% | Business Analyst | Manual counting; depends on seller cooperation; privacy — only counts recorded, not message content. |
| KPI-007 | Share of checkout submissions handled successfully by the checkout API | BO-004 | Successful checkout responses / valid checkout requests × 100 | Daily; reported weekly | Application metrics and logs | ≥ 99% | Technical Lead | **Excludes expected business validation outcomes** (out of stock, price changed, store paused, invalid input) from failures; these are correct responses. |
| KPI-008 | Orders created twice because of a retried or repeated submission | BO-004 | Count of duplicate orders attributable to retries | Continuous; reported weekly | Idempotency logs; order audit; seller reports | 0 | Technical Lead | Requires a clear definition of duplicate vs genuine repeat order. |
| KPI-009 | Orders accepted that could not be fulfilled because the system allowed available stock to be exceeded | BO-004 | Count of overselling incidents caused by system errors | Continuous; reported weekly | Inventory movement history; incident reports | 0 | Technical Lead | Excludes overselling caused by unrecorded external sales or seller data entry (tracked separately). |
| KPI-010 | Incidents where a user could see or change another store's or another customer's data | BO-004 | Count of confirmed cross-store data leakage incidents | Continuous | Security tests, audit, incident reports | 0 | Security Lead | Undetected leaks cannot be counted; isolation tests reduce this risk. |
| KPI-011 | Share of time the pilot service is available to sellers and customers | BO-004 | Available minutes / total minutes in the period × 100 | Monthly; reported weekly | External uptime monitoring of storefront, dashboard and checkout | ≥ 99.5% | Operations Lead | Proposed: approved maintenance windows announced in advance are reported separately; Telegram platform outages reported separately. Requires approval. |
| KPI-012 | Average seller rating of TeleCart | BO-005 | Sum of ratings / number of responses (scale 1–5) | End of pilot (optionally mid-pilot) | Seller survey | ≥ 4.0 | Product Owner | Small sample; response bias; supplement with interview findings. |

## 4. Measurement methodology

1. **Test data exclusion.** Test and demo orders are flagged and excluded from all business KPIs.
2. **Real orders only.** KPI-P01, KPI-003, KPI-004 and KPI-005 count only real customer orders.
3. **Reliability vs business outcomes.** Reliability KPIs (KPI-007, KPI-011) exclude expected business validation outcomes such as out-of-stock or invalid input, which are correct system behavior.
4. **Separation of causes.** Overselling and duplicates are classified by cause (system vs seller process) before counting against KPI-008 and KPI-009.
5. **Privacy.** Measurement uses aggregate counts. Message samples for KPI-006 record counts by category, not content.
6. **Honest reporting.** Results are reported as measured, including misses.

## 5. Data collection requirements (for Phase 1 requirements)

| Requirement | Supports |
|---|---|
| Timestamped events for registration start, setup completion, verification submission and decision, publication | KPI-002, KPI-003 |
| Order state transitions with timestamps and a test flag | KPI-P01, KPI-004, KPI-005 |
| Checkout request outcomes classified as success, business validation outcome, or system failure | KPI-007 |
| Idempotency key logging on checkout | KPI-008 |
| Inventory movement history with cause | KPI-009 |
| Security incident log | KPI-010 |
| External uptime monitoring | KPI-011 |
| Survey tool for seller satisfaction | KPI-012 |
| Payment verification time (submission to decision) | Operational indicator (RISK-019) |
| Notification delivery success and retry counts | Operational indicator (RISK-013) |

## 6. Measurement periods and observation windows (approved, RD-E13)

The product owner approved these windows in RD-E13 (TASK-003). They replace the TASK-002 proposals (8-week observation, 14-day activation), which are kept in the [Changelog](../CHANGELOG.md) history. The pilot lasts four weeks (RD-E12).

| KPI | Window | Denominator / population | Data source | Eligibility and exclusions | Reporting responsibility |
|---|---|---|---|---|---|
| KPI-P01 | Weekly (calendar week, Monday–Sunday, Asia/Phnom_Penh) | Count, no denominator | Order completion events | Real (non-test) Completed orders only (FR-GOV-005) | Product Owner |
| KPI-001 | Entire pilot | Count of pilot seller accounts with a published store | Seller and store records | Pilot cohort only; test accounts excluded | Product Owner |
| KPI-002 | Per onboarding session | Median across pilot sellers | Registration and setup-complete events | Excludes time waiting for administrator review | Product Owner |
| KPI-003 | Within 7 days of verification approval | Registered pilot sellers | Seller, store and order events | Activation = published store and ≥ 1 real Completed order within 7 days | Product Owner |
| KPI-004 | Entire pilot | Count | Order records | Real Completed orders; test orders excluded | Product Owner |
| KPI-005 | Weekly | Pilot sellers with a published store in that week | Order records | Sellers meeting KPI-P01 in the week | Product Owner |
| KPI-006 | Baseline before pilot versus pilot | Messages per order at baseline | Message sampling with seller consent | Same sellers in both samples; no real personal message content stored in the repository | Product Owner |
| KPI-007 | Continuous; reported weekly | Valid checkout requests | Application metrics | Excludes requests rejected for valid business reasons (validation, limits) | Technical Lead |
| KPI-008 | Continuous | Count | Idempotency logs; order audit | System-caused duplicates only | Technical Lead |
| KPI-009 | Continuous | Count | Inventory movements; incident reports | System-caused overselling only | Technical Lead |
| KPI-010 | Continuous | Count | Security tests; audit; incidents | Confirmed incidents | Security Lead |
| KPI-011 | Monthly | Total minutes in the month | External uptime monitoring | Planned downtime **counts** against the target (RD-D05) | Operations Lead |
| KPI-012 | End of pilot | Survey responses | Seller survey | Pilot sellers | Product Owner |

**Wording reconciliation.** RD-E13 lists the 12 targets with short names (for example "Onboarding time excluding review"). The canonical KPI IDs and names in §2 are unchanged; each short name corresponds one-to-one to the KPI with the same position and target. No measurement has been taken.

## 7. Pilot evaluation criteria

The pilot is evaluated against all KPI targets. The product owner decides on public beta using the criteria in [Market Validation Plan §12](MARKET_VALIDATION_PLAN.md#12-criteria-for-proceeding-to-public-beta-proposed) and [MVP Roadmap §7](MVP_ROADMAP.md#7-public-beta-readiness-criteria). Zero-tolerance KPIs (KPI-008, KPI-009, KPI-010) require root-cause analysis for any incident before beta.

## 8. Reliability indicators

| Indicator | Use |
|---|---|
| KPI-007 Checkout success rate | Core transaction reliability |
| KPI-008 Duplicate orders | Idempotency |
| KPI-009 Overselling | Inventory correctness |
| KPI-010 Cross-store leakage | Isolation and security |
| KPI-011 Availability | Service reliability |
| Notification delivery rate (proposed, no target) | Bot reliability |
| Restore test success (proposed) | Recovery readiness |

## 9. Seller satisfaction evaluation

- Survey question: "Overall, how satisfied are you with TeleCart?" on a 1–5 scale, available in Khmer and English.
- Supporting questions (proposed): ease of setup, time saved, confidence in payment handling, likelihood to continue, likelihood to recommend.
- Combined with check-in interviews to explain the score.

## 10. Proposed reporting cadence

| Report | Cadence | Audience |
|---|---|---|
| Pilot weekly dashboard (KPI-P01, KPI-004, KPI-005, KPI-007, incidents) | Weekly | Product owner |
| Pilot mid-point review | Week 4 | Product owner |
| Pilot final report with all KPIs against targets | End of pilot | Product owner |
| Reliability incident report | Within days of any zero-tolerance incident | Product owner, Technical Lead |

## 11. Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-16 | TASK-001 | Initial KPI definitions. |
| 1.0.1 | 2026-12-17 | TASK-002 | §2.1 added: KPI count confirmed as 12 (D-03), wording verified against source, confirmed vs proposed elements marked, release applicability recorded (audit H-2). |
| 1.1.0 | 2026-12-17 | TASK-003 | Measurement windows, denominators, sources, exclusions and responsibilities approved by RD-E13 (§6); KPI targets and IDs unchanged. |
| 1.2.0 | 2026-12-17 | TASK-004 | §3 wording aligned with the approved RD-E13 definitions (audit L3). |
