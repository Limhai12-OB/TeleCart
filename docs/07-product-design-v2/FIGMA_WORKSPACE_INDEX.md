# TeleCart — Figma Workspace Index

| Attribute | Value |
|---|---|
| Document ID | PDV2-003 |
| Version | 1.1.0 |
| Status | Draft — **no Figma file exists** |
| Last updated | 2026-12-20 |
| Task | TASK-012 (Batch K verification), TASK-012.1, TASK-012.2 |
| Related | [Design decision register](DESIGN_DECISION_REGISTER.md) (DD-04), [Risks and Assumptions](../00-discovery/RISKS_AND_ASSUMPTIONS.md) (OI-077) |

## 1. Figma integration verification (2026-12-20)

| Check | Result | Evidence |
|---|---|---|
| Figma MCP server available | **No** | The agent's tool search for "figma" returned no tools. The configured MCP servers in this environment are notion, playwright and a game-studio server; none is Figma |
| Account access | Not verifiable | No integration |
| File creation permission | Not verifiable | No integration |
| Project or workspace | Not verifiable | No integration |
| Supported design operations | None | No integration |

**No Figma file has been created, and no Figma link or node reference exists.** This document will list real links only after a file exists.

## 2. Design workspace in use (Checkpoints A and B)

Figma was re-checked for TASK-012.2: still no Figma tool in this environment (OI-077 remains open). As instructed in PROMPT-012.2 ("continue using the existing design workspace"), all design work is on the private claude.ai design canvas: **https://claude.ai/artifact/SmbrHRizXWdLP38gd9Psfx** ("TeleCart — Product Design V2 (Concept C approved)"). Sources are in [`design-v2/`](design-v2/) and [`concepts/`](concepts/).

| Canvas page | Boards | Maps to planned Figma page |
|---|---|---|
| 01 · Design System V2 | 3 (Component library, Foundations, Micro-interactions) | 02, 03 |
| 02 · Seller Mini App | 32 | 04 |
| 03 · Customer Mini App | 17 | 05 |
| 04 · Seller website | 7 | 06 |
| 05 · Administrator | 9 | 07 |
| 06 · Prototypes (clickable) | 9 (PR-01 to PR-09) | 08 |
| 07 · Responsive and localisation | 20 | 09 |
| Concept C — approved at Checkpoint A | 11 | 01 |
| Concepts A and B (historical) | 10 | 01 |

Pages 00 (cover), 10 (handoff) and 11 (review) are covered by the repository documents PDV2-000, PDV2-018 and PDV2-002. **What the canvas does not provide:** Figma variables and modes, component properties and instances editable by designers, Dev Mode, Figma prototype links and smart animate. Components are generated from code instead (PDV2-012 §1). No Figma-specific capability is claimed.

## 3. Planned file structure (when a Figma file is approved)

File name: **TeleCart — Product Design V2**

| Page | Content |
|---|---|
| 00 — Cover and design overview | Status, version, links to repository specs |
| 01 — Design direction concepts | Concepts A and B (PDV2-001) |
| 02 — Foundations and variables | Colour, type, spacing, radius, elevation, Telegram theme mapping; light and dark modes |
| 03 — Shared components | Component library (Batch C) |
| 04 — Seller Mini App | SM-01 to SM-20 |
| 05 — Customer Mini App | CM-01 to CM-13 |
| 06 — Seller website | Home, Products, Stock, Orders, Store settings, Account |
| 07 — Administrator website | Minimum administration (RD-L07) |
| 08 — User flows and prototypes | Nine priority journeys (PROMPT-012 §16) |
| 09 — Responsive and localization | Breakpoint and Khmer examples |
| 10 — Developer handoff | Specs, redlines, token export |
| 11 — Design review and decisions | DD register, review notes |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-20 | TASK-012 | Figma availability verified (not available); planned structure recorded. |
| 1.0.1 | 2026-12-20 | TASK-012.1 | Canvas pages updated (Concept C added). Figma still not available. |
| 1.1.0 | 2026-12-20 | TASK-012.2 | Figma re-checked (unavailable); canvas pages for the complete design set mapped to the planned Figma structure. |
