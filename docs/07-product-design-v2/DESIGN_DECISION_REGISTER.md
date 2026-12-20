# TeleCart — Design Decision Register (Product Design V2)

| Attribute | Value |
|---|---|
| Document ID | PDV2-002 |
| Version | 1.2.0 |
| Status | Draft — DD-01 **approved**; other decisions pending owner review at Checkpoint B |
| Last updated | 2026-12-20 |
| Task | TASK-012 (PROMPT-012), TASK-012.1 (PROMPT-012.1), TASK-012.2 (PROMPT-012.2) |
| Related | [Design direction concepts](DESIGN_DIRECTION_CONCEPTS.md), [Figma workspace index](FIGMA_WORKSPACE_INDEX.md), [Requirements Decision Register](../01-requirements/REQUIREMENTS_DECISION_REGISTER.md) |

Design decisions use the `DD-` prefix. A decision is **Approved** only when the owner has approved it in writing. Design decisions never change a business decision (BD), requirement (FR/NFR) or business rule (BR). Any conflict with one of those is escalated as an open issue.

## 1. Register

| ID | Decision | Options | Proposed | Status | Source / reason | Affects |
|---|---|---|---|---|---|---|
| DD-01 | Visual direction for all four applications | Concept A (clean, Telegram-native) · Concept B (commerce-forward) · Concept C (modern premium commerce) | C | **Approved — owner, 2026-12-20 (PROMPT-012.2): "The project owner has approved Concept C — Modern Premium Commerce as the visual direction for TeleCart. Checkpoint A is officially approved."** Concepts A and B are kept as historical references only. No further direction exploration unless the owner asks. Later visual improvements are optional unless they materially affect usability, accessibility or security | PROMPT-012 §5, PROMPT-012.1, PROMPT-012.2 | All of Batches B–N |
| DD-02 | Primary action colour inside the Mini Apps | TeleCart blue `#1E5AA8` (dark: `#2D6CD2`) · Telegram theme `button_color` | TeleCart blue | Applied in the approved designs; **confirmation pending (Checkpoint B)** | Open question in PRV-015 §4. Telegram's illustrative defaults measured 4.13:1 and 3.72:1 with white text | Tokens, bottom button binding, OI-076 device checklist |
| DD-03 | Customer store imagery | Square photos (A) · cover photo + 4:5 photos (B, also used in C) | Cover + 4:5 | Part of approved Concept C; applied in all customer screens | PROMPT-012 §9 | CM-02, CM-04, store header component |
| DD-04 | Design tool and source of record | (a) Owner connects a Figma integration, then verification is repeated · (b) A designer builds `TeleCart — Product Design V2` in Figma from the repository specifications · (c) The claude.ai design canvas plus repository specifications become the source of record | (c) for now; (a) or (b) remain possible later | **Partly resolved**: PROMPT-012.2 instructs continuing in the existing design workspace (the canvas). Whether Figma is required later is **pending owner** | Figma not available in this environment (OI-077) | Batches C, K, L; Figma workspace index |
| DD-05 | Brand elements | Keep name, shopping-bag mark with gradient, blue, Inter + Noto Sans Khmer · propose changes | Keep (no change proposed) | Proposed — no change without owner approval | PROMPT-012 §6; PRV-015 §1 | All |
| DD-06 | Telegram theme mapping rule | Take bg, text, secondary bg from Telegram; keep TeleCart muted text, borders, status and primary tokens | As stated (PDV2-011 §2.3) | Applied; confirmation pending (Checkpoint B) | Telegram hint `#999999` on white measured 2.85:1 | Tokens |
| DD-07 | Telegram bottom button on tab-root screens | Show it (draft PRV-012A §2: Home primary action = bottom button) · hide it on tab roots, put the primary action in the content, use the bottom button on task screens | Hide on tab roots | Applied in the designs; **pending owner** — differs from the draft navigation specification | Avoids stacking the tab bar and the bottom button (~140 px); PDV2-004 §8 | PRV-012A, PRV-012B |
| DD-08 | Website and admin shell | Full-height sidebar · light sidebar on the canvas colour + inset rounded workspace | Light sidebar + inset workspace | Part of approved Concept C; applied | PROMPT-012.1 §9; PDV2-004 §3 | PRV-012C, PRV-012D (layout only) |
| DD-09 | Imagery in design samples | Original synthetic illustrations · stock photography · commissioned or seller-permitted photography | Illustrations now; real photography before usability sessions | Proposed | Licence certainty; PROMPT-012.1 §5 | Prototype content |
| DD-10 | Accessibility corrections to the Concept C tokens | Keep the Concept C values · correct the values that fail WCAG non-text contrast | Correct: form controls use a new control-border token (`#8A8A93` light, `#6A6A76` dark; ≥ 3:1); the light-theme focus ring uses `#1E5AA8` (6.29:1) because sky `#229ED9` measured 2.79:1 on the light canvas | Applied (control borders in all artboards; focus correction in tokens, artboards still show the interim sky ring) — confirmation pending (Checkpoint B) | WCAG 1.4.11; measurements in PDV2-011 §2.4 | Tokens, all form components |
| DD-11 | Release boundary in website and admin tables | Multi-row stock save and CSV export · per-row stock save, no export | Per-row save; no export | Applied — follows approved RD-L04 (bulk stock R1.1, FR-INV-019; CSV export R2). Earlier drafts of SW-04, SW-06 and AD-08 were corrected in this task | RD-L04; PDV2-017 §3 | SW-04, SW-06, AD-08 |

## 2. Escalations

None. Batches A–N changed no approved business decision, requirement or business rule. DD-07 is recorded as an owner question, not as a conflict.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-20 | TASK-012 | DD-01 to DD-06 recorded for Checkpoint A. |
| 1.1.0 | 2026-12-20 | TASK-012.1 | Owner feedback on A/B recorded; DD-01 adds Concept C (proposed); DD-03 aligned with C; DD-07 to DD-09 added. |
| 1.2.0 | 2026-12-20 | TASK-012.2 | DD-01 approved by the owner (PROMPT-012.2); DD-03, DD-08 follow from it; DD-04 partly resolved; DD-02, DD-06, DD-07 applied pending confirmation; DD-10 and DD-11 added. |
