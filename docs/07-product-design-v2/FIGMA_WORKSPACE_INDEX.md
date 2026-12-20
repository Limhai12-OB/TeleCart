# TeleCart — Figma Workspace Index

| Attribute | Value |
|---|---|
| Document ID | PDV2-003 |
| Version | 1.0.1 |
| Status | Draft — **no Figma file exists** |
| Last updated | 2026-12-20 |
| Task | TASK-012 (PROMPT-012, Batch K verification) |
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

## 2. Substitute used for Checkpoint A

The concept previews (A and B on page "Concepts A and B", C on page "Concept C — Modern premium") are on a private claude.ai design canvas: https://claude.ai/artifact/SmbrHRizXWdLP38gd9Psfx. Their sources are in [`concepts/`](concepts/). The canvas offers artboards, editable text and comments. It has no Figma variables, component variants or Figma prototype links, so it does not meet PROMPT-012 Batch K as written. The owner decides the way forward (DD-04).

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
