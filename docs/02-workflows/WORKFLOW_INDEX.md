# TeleCart — Workflow Index

| Attribute | Value |
|---|---|
| Document ID | WF-IDX |
| Version | 1.1.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-17 |
| Purpose | List the business workflows and their supporting specifications. |
| Scope | docs/02-workflows |
| Related documents | [SRS](../01-requirements/SOFTWARE_REQUIREMENTS_SPECIFICATION.md), [Stakeholders and Actors](../01-requirements/STAKEHOLDERS_AND_ACTORS.md) |
| Source references | PROMPT-003 §11–§16 |

---

## 1. Workflows

| ID | Workflow | Release | Document |
|---|---|---|---|
| WF-01 | Seller onboarding | P0 | [SELLER_ONBOARDING_WORKFLOW.md](SELLER_ONBOARDING_WORKFLOW.md) |
| WF-02 | Store lifecycle | P0 (ownership transfer P1) | [STORE_LIFECYCLE_WORKFLOW.md](STORE_LIFECYCLE_WORKFLOW.md) |
| WF-03 | Catalog management | P0 (bulk import and discounts P1) | [CATALOG_MANAGEMENT_WORKFLOW.md](CATALOG_MANAGEMENT_WORKFLOW.md) |
| WF-04 | Inventory management | P0 (external sales, low-stock alerts, bulk stock P1) | [INVENTORY_MANAGEMENT_WORKFLOW.md](INVENTORY_MANAGEMENT_WORKFLOW.md) |
| WF-05 | Customer shopping and checkout | P0 (reorder and advanced filters P1) | [CUSTOMER_SHOPPING_WORKFLOW.md](CUSTOMER_SHOPPING_WORKFLOW.md) |
| WF-06 | Order management | P0 | [ORDER_MANAGEMENT_WORKFLOW.md](ORDER_MANAGEMENT_WORKFLOW.md) |
| WF-07 | Payment management | P0 (receipts P1) | [PAYMENT_MANAGEMENT_WORKFLOW.md](PAYMENT_MANAGEMENT_WORKFLOW.md) |
| WF-08 | Fulfillment | P0 | [FULFILLMENT_WORKFLOW.md](FULFILLMENT_WORKFLOW.md) |
| WF-09 | Cancellation, returns and refunds | P0 (dedicated interfaces P1) | [CANCELLATION_RETURN_REFUND_WORKFLOW.md](CANCELLATION_RETURN_REFUND_WORKFLOW.md) |
| WF-10 | Notifications and bot actions | P0 | [NOTIFICATION_WORKFLOW.md](NOTIFICATION_WORKFLOW.md) |
| WF-11 | Platform administration | P0 | [ADMINISTRATION_WORKFLOW.md](ADMINISTRATION_WORKFLOW.md) |
| WF-12 | Business exceptions and recovery | P0 | [BUSINESS_EXCEPTION_WORKFLOWS.md](BUSINESS_EXCEPTION_WORKFLOWS.md) |
| WF-13 | Authentication and session management | P0 | [AUTHENTICATION_AND_SESSION_WORKFLOW.md](AUTHENTICATION_AND_SESSION_WORKFLOW.md) |
| WF-14 | Analytics and reporting | P1 | [ANALYTICS_AND_REPORTING_WORKFLOW.md](ANALYTICS_AND_REPORTING_WORKFLOW.md) |
| WF-15 | Data export | P1 (customer export conditional) | [DATA_EXPORT_WORKFLOW.md](DATA_EXPORT_WORKFLOW.md) |

## 2. Supporting specifications

| Document | Content |
|---|---|
| [Actors and Responsibilities](ACTORS_AND_RESPONSIBILITIES.md) | Responsibility assignment per workflow |
| [State Machines](STATE_MACHINES.md) | SM-01 to SM-11 and the cross-state compatibility matrix |
| [Business Invariants](BUSINESS_INVARIANTS.md) | INV-001 to INV-037 |
| [Use Case Catalog](USE_CASE_CATALOG.md) | UC-* |
| [Acceptance Criteria](ACCEPTANCE_CRITERIA.md) | Product acceptance criteria PAC-* |
| [End-to-End Scenarios](END_TO_END_SCENARIOS.md) | E2E-001 to E2E-078 |

Identifier note: business invariants use `INV-nnn`; functional inventory requirements use `FR-INV-nnn`. The two namespaces are distinct.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-17 | TASK-003 | Initial index. |
| 1.1.0 | 2026-12-17 | TASK-004 | Checkpoint F decisions (RD-F01 to RD-F08) and PROMPT-003.1 audit remediation. |
