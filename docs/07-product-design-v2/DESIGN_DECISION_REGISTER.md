# TeleCart — Design Decision Register (Product Design V2)

| Attribute | Value |
|---|---|
| Document ID | PDV2-002 |
| Version | 1.1.0 |
| Status | Draft — decisions **pending owner** |
| Last updated | 2026-12-20 |
| Task | TASK-012 (PROMPT-012), TASK-012.1 (PROMPT-012.1) |
| Related | [Design direction concepts](DESIGN_DIRECTION_CONCEPTS.md), [Figma workspace index](FIGMA_WORKSPACE_INDEX.md), [Requirements Decision Register](../01-requirements/REQUIREMENTS_DECISION_REGISTER.md) |

Design decisions use the `DD-` prefix. A decision is **Approved** only when the owner has approved it in writing. Design decisions never change a business decision (BD), requirement (FR/NFR) or business rule (BR). Any conflict with one of those is escalated as an open issue.

## 1. Register

| ID | Decision | Options | Proposed | Status | Source / reason | Affects |
|---|---|---|---|---|---|---|
| DD-01 | Visual direction for all four applications | Concept A (clean, Telegram-native) · Concept B (commerce-forward) · Concept C (modern premium commerce) | **C** (was A before the owner's feedback) | **Pending owner (Checkpoint A)**. Owner feedback 2026-12-20: neither A nor B approved; both felt dated and overly simple | PROMPT-012 §5, PROMPT-012.1; comparisons in PDV2-001 §6 and PDV2-004 §7 | All of Batches B–N |
| DD-02 | Primary action colour inside the Mini Apps | TeleCart blue `#1E5AA8` (dark: `#2563C4`) · Telegram theme `button_color` | TeleCart blue | **Pending owner** | Open question in PRV-015 §4. Telegram's illustrative defaults measured 4.13:1 and 3.72:1 with white text | Tokens, bottom button binding, OI-076 device checklist |
| DD-03 | Customer store imagery | Square photos (A) · cover photo + 4:5 photos (B, also used in C) | Cover + 4:5 (as in C) | **Pending owner** | PROMPT-012 §9 asks to prioritise product imagery | CM-02, CM-04, store header component |
| DD-04 | Design tool and source of record | (a) Owner connects a Figma integration, then verification is repeated · (b) A designer builds `TeleCart — Product Design V2` in Figma from the repository specifications · (c) The claude.ai design canvas plus repository specifications become the source of record | — | **Pending owner** | Figma not available in this environment (OI-077) | Batches C, K, L; Figma workspace index |
| DD-05 | Brand elements | Keep name, shopping-bag mark with gradient, blue, Inter + Noto Sans Khmer · propose changes | Keep (no change proposed) | Proposed — no change without owner approval | PROMPT-012 §6; PRV-015 §1 | All |
| DD-06 | Telegram theme mapping rule | Take bg, text, secondary bg from Telegram; keep TeleCart muted text, borders, status and primary tokens | As stated | Proposed (part of Batch B) | Telegram hint `#999999` on white measured 2.85:1 | Tokens |
| DD-07 | Telegram bottom button on tab-root screens | Show it (draft PRV-012A §2: Home primary action = bottom button) · hide it on tab roots, put the primary action in the content, use the bottom button on task screens | Hide on tab roots | **Pending owner** — differs from the draft navigation specification | Avoids stacking the tab bar and the bottom button (~140 px); PDV2-004 §8 | PRV-012A, PRV-012B |
| DD-08 | Website and admin shell | Full-height sidebar · light sidebar on the canvas colour + inset rounded workspace | Light sidebar + inset workspace | **Pending owner** | PROMPT-012.1 §9; PDV2-004 §3 | PRV-012C, PRV-012D (layout only) |
| DD-09 | Imagery in design samples | Original synthetic illustrations · stock photography · commissioned or seller-permitted photography | Illustrations now; real photography before usability sessions | Proposed | Licence certainty; PROMPT-012.1 §5 | Prototype content |

## 2. Escalations

None. Batch A changed no approved business decision, requirement or business rule.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-20 | TASK-012 | DD-01 to DD-06 recorded for Checkpoint A. |
| 1.1.0 | 2026-12-20 | TASK-012.1 | Owner feedback on A/B recorded; DD-01 adds Concept C (proposed); DD-03 aligned with C; DD-07 to DD-09 added. |
