# TeleCart — Design Decision Register (Product Design V2)

| Attribute | Value |
|---|---|
| Document ID | PDV2-002 |
| Version | 1.4.0 |
| Status | **Checkpoint B approved by the owner (2026-12-20, PROMPT-013)**: B-01, DD-01, DD-02, DD-04, DD-06, DD-07, DD-10 approved. Open: none of the design decisions; DD-05, DD-09 remain proposals; DD-03, DD-08, DD-11 applied as part of the approved design |
| Last updated | 2026-12-20 |
| Task | TASK-012 (PROMPT-012), TASK-012.1 (PROMPT-012.1), TASK-012.2 (PROMPT-012.2), TASK-013 (PROMPT-013) |
| Related | [Design direction concepts](DESIGN_DIRECTION_CONCEPTS.md), [Figma workspace index](FIGMA_WORKSPACE_INDEX.md), [Requirements Decision Register](../01-requirements/REQUIREMENTS_DECISION_REGISTER.md) |

Design decisions use the `DD-` prefix. A decision is **Approved** only when the owner has approved it in writing. Design decisions never change a business decision (BD), requirement (FR/NFR) or business rule (BR). Any conflict with one of those is escalated as an open issue.

## 1. Register

| ID | Decision | Options | Proposed | Status | Source / reason | Affects |
|---|---|---|---|---|---|---|
| B-01 | Final product design (Checkpoint B) | Approve · revise | Approve | **Approved — owner, 2026-12-20 (PROMPT-013 §3): "Concept C and Product Design V2 are approved as the implementation baseline. Reasonable visual refinements may be made during implementation, provided they remain consistent with the approved direction."** Not an acceptance of IM2, IM3, TASK-011 or of open legal and security requirements | PROMPT-012.2, PROMPT-013 | All applications |
| DD-01 | Visual direction for all four applications | Concept A (clean, Telegram-native) · Concept B (commerce-forward) · Concept C (modern premium commerce) | C | **Approved — owner, 2026-12-20 (PROMPT-012.2): "The project owner has approved Concept C — Modern Premium Commerce as the visual direction for TeleCart. Checkpoint A is officially approved."** Concepts A and B are kept as historical references only. No further direction exploration unless the owner asks. Later visual improvements are optional unless they materially affect usability, accessibility or security | PROMPT-012 §5, PROMPT-012.1, PROMPT-012.2 | All of Batches B–N |
| DD-02 | Primary action colour inside the Mini Apps | TeleCart blue `#1E5AA8` (dark: `#2D6CD2`) · Telegram theme `button_color` | TeleCart blue | **Approved — owner, 2026-12-20 (PROMPT-013 §3): "Retain TeleCart blue."** | PRV-015 §4; Telegram defaults measured 4.13:1 and 3.72:1 with white text | Tokens, bottom button binding |
| DD-03 | Customer store imagery | Square photos (A) · cover photo + 4:5 photos (B, also used in C) | Cover + 4:5 | Part of approved Concept C; applied in all customer screens | PROMPT-012 §9 | CM-02, CM-04, store header component |
| DD-04 | Design tool and source of record | (a) Figma integration · (b) designer-built Figma file · (c) design canvas plus repository specifications | (c) | **Approved — owner, 2026-12-20 (PROMPT-013 §3): "Figma is optional. Continue using the existing design workspace, source files, previews and developer handoff."** OI-077 resolved | Figma unavailable in this environment | Batches C, K, L |
| DD-05 | Brand elements | Keep name, shopping-bag mark with gradient, blue, Inter + Noto Sans Khmer · propose changes | Keep (no change proposed) | Proposed — no change without owner approval | PROMPT-012 §6; PRV-015 §1 | All |
| DD-06 | Telegram theme mapping rule | Take bg, text, secondary bg from Telegram; keep TeleCart muted text, borders, status and primary tokens | As stated (PDV2-011 §2.3) | **Approved — owner, 2026-12-20 (PROMPT-013 §3): respect Telegram theme preferences while maintaining semantic TeleCart tokens and accessible contrast** | Telegram hint `#999999` on white measured 2.85:1 | Tokens, customer Mini App |
| DD-07 | Telegram bottom button on tab-root screens | Show it · hide it on tab roots and use it on task screens | Hide on tab roots | **Approved — owner, 2026-12-20 (PROMPT-013 §3): use the native bottom button selectively; not on ordinary tab home screens; never duplicating an existing primary action.** Draft PRV-012A §2 is superseded on this point | PDV2-004 §8 | PRV-012A, PRV-012B, `@telecart/telegram` |
| DD-08 | Website and admin shell | Full-height sidebar · light sidebar on the canvas colour + inset rounded workspace | Light sidebar + inset workspace | Part of approved Concept C; applied | PROMPT-012.1 §9; PDV2-004 §3 | PRV-012C, PRV-012D (layout only) |
| DD-09 | Imagery in design samples | Original synthetic illustrations · stock photography · commissioned or seller-permitted photography | Illustrations now; real photography before usability sessions | Proposed | Licence certainty; PROMPT-012.1 §5 | Prototype content |
| DD-10 | Accessibility corrections to the Concept C tokens | Keep Concept C values · correct values that fail WCAG non-text contrast | Control border `#8A8A93` light / `#6A6A76` dark (≥ 3:1); light focus ring `#1E5AA8` (6.29:1 on the light canvas) | **Approved — owner, 2026-12-20 (PROMPT-013 §3).** Values to be verified against the implemented backgrounds and states (see the implementation record) | WCAG 1.4.11; PDV2-011 §2.4 | Tokens, all form components |
| DD-11 | Release boundary in website and admin tables | Multi-row stock save and CSV export · per-row stock save, no export | Per-row save; no export | Applied — follows approved RD-L04 (bulk stock R1.1, FR-INV-019; CSV export R2). Earlier drafts of SW-04, SW-06 and AD-08 were corrected in this task | RD-L04; PDV2-017 §3 | SW-04, SW-06, AD-08 |

## 1a. Refinements made during implementation (under B-01, TASK-013)

Recorded for owner review. None changes a business rule.

| ID | Refinement | Reason |
|---|---|---|
| RF-01 | The stock state and filter are called "Enough stock"; the quantity column stays "In stock" | One term for one meaning (review finding) |
| RF-02 | "Alert at N or less" instead of "Alert below N" (PRV-014) | The rule includes N |
| RF-03 | The publication section is called "Go live"; the archive confirmation says "Yes, archive permanently" | Plain words for the result |
| RF-04 | Light control border `#86868F` instead of `#8A8A93` (DD-10) | The verification required by DD-10 measured 2.97:1 on the muted surface; now 3.13:1 there and 3.33:1 on the page |
| RF-05 | Disabled text `#5B5B63` instead of `#6E6E77` | Readable on the disabled surface |
| RF-06 | Toasts and buttons do not fade | Text was below 4.5:1 during the fade |
| RF-07 | The native bottom, secondary and settings buttons are built but unused (DD-07) | No current customer screen qualifies |
| RF-08 | Forms with payment, delivery or administrator reasons are locked while a password or code is asked for | What is shown is what is saved |

## 2. Escalations

None. Batches A–N changed no approved business decision, requirement or business rule. DD-07 is recorded as an owner question, not as a conflict.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-20 | TASK-012 | DD-01 to DD-06 recorded for Checkpoint A. |
| 1.1.0 | 2026-12-20 | TASK-012.1 | Owner feedback on A/B recorded; DD-01 adds Concept C (proposed); DD-03 aligned with C; DD-07 to DD-09 added. |
| 1.2.0 | 2026-12-20 | TASK-012.2 | DD-01 approved by the owner (PROMPT-012.2); DD-03, DD-08 follow from it; DD-04 partly resolved; DD-02, DD-06, DD-07 applied pending confirmation; DD-10 and DD-11 added. |
| 1.3.0 | 2026-12-20 | TASK-013 | Checkpoint B recorded: B-01 added; DD-02, DD-04, DD-06, DD-07, DD-10 approved by the owner (PROMPT-013 §3); OI-077 resolved. |
| 1.4.0 | 2026-12-20 | TASK-013 | §1a: refinements RF-01 to RF-08 made during implementation; DD-10 verified with RF-04. |
