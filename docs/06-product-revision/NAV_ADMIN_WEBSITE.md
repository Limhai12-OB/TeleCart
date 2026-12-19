# TeleCart — Administrator Website Navigation Specification

| Attribute | Value |
|---|---|
| Document ID | PRV-012D |
| Version | 1.0.0 |
| Status | Draft — Pending Product Owner Review |
| Last updated | 2026-12-19 |
| Task | TASK-011 (PROMPT-011, Batch G) |
| Related | [IA V2](INFORMATION_ARCHITECTURE_V2.md) §6, RD-L07, FR-ADMIN-020 to FR-ADMIN-022, OI-070 |

## 1. Shell

Private address only; never served through the public Telegram gateway (RD-L02). Desktop-first (≥ 1280 px), usable at 768 px. Top bar: logo, environment label, administrator name, sign out. Left navigation with queue counts.

## 2. Navigation

| Item | Screens | Status today |
|---|---|---|
| Overview | Queue counts, recent actions | Built (IM2) |
| Seller verification | Queue (filter by status), application detail with evidence viewer, approve / reject / request changes | Built (IM2) |
| Sellers | Search, seller detail, restrict / restore | Built (IM2: restrictions with reason) |
| Stores | Search, store detail, suspend / reinstate / restore as paused, business profile (masked fields with reveal reason) | Suspension built (IM2); masked business profile **not built** (FR-ADMIN-021) |
| Products | Search by store, hide / unhide with reason | **Not built** (FR-ADMIN-020, OI-070) |
| Payment issues | Review queue | Built as payment reviews (IM2) |
| Legal records | Record approval (MFA, legal reference), second approval, withdraw, history | **Not built** (FR-ADMIN-022, OI-072); no screen exists today — the legal gate is set outside the application |
| Audit history | Filterable log | **Not built** — shown as a planned navigation item; audit records exist on the server |
| Security | Own MFA and sessions | Built |

## 3. Rules

1. Every action that changes another person's data requires a reason and MFA step-up; reasons are audited.
2. Sensitive fields (address, registration number, documents) are masked by default.
3. Dual-approval actions show who recorded the first approval and refuse the same administrator.
4. No bulk destructive actions in R1.0.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-19 | TASK-011 | Initial specification. |
