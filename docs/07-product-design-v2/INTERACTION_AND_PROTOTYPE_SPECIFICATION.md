# TeleCart — Interaction and Prototype Specification

| Attribute | Value |
|---|---|
| Document ID | PDV2-015 |
| Version | 1.0.1 |
| Status | Approved as the implementation baseline at Checkpoint B (B-01, 2026-12-20). Implementation results: [PDV2-020](DESIGN_SYSTEM_V2_IMPLEMENTATION_RECORD.md) |
| Last updated | 2026-12-20 |
| Task | TASK-012.2 (PROMPT-012 Batches H and L) |
| Workspace | Canvas page "06 · Prototypes (clickable)" |

## 1. Prototype tool and its real capabilities

The prototypes are interactive HTML boards on the claude.ai design canvas, not Figma prototypes (OI-077, DD-04).

| Capability | Available? |
|---|---|
| Tap a hotspot to go to the next screen; Back; Restart; step counter | **Yes** (board state machine) |
| Error and recovery states inside a flow | Yes, where listed in §2 |
| Hover highlight of tappable areas | Yes (pointer devices) |
| Smart animate, overlays with transitions, scroll inside a screen, text entry | **No.** Screens are static between taps. Typed values are pre-filled |
| Running inside real Telegram clients, real BottomButton, haptics, keyboard | **No.** Telegram chrome is drawn in HTML |
| Shareable link | Only when the owner shares the canvas; it is private to the owner today |

**Verification status:** the prototype boards were generated and their markup was checked, but clicking through them inside the canvas runtime **was not tested in this task**. The owner should click each flow at Checkpoint B and report any broken hotspot.

## 2. Prototype coverage (Batch L)

| # | Board | Flow | Steps (screens) | Hotspots | Includes |
|---|---|---|---|---|---|
| 1 | `PR-01-SellerOnboarding` | Seller onboarding and store setup (F1, F2) | SM-01 → SM-19 → SM-04a → SM-04b → SM-04c → SM-04d → SM-03a | Bottom button, Skip, Back | Validation error on the delivery step; waiting for TeleCart |
| 2 | `PR-02-AddFirstProduct` | Add first product (F3) | SM-06a → SM-07 → SM-07b → SM-06 + toast | Add product, Add to store / Save as draft, Back | Upload failure and missing price, then recovery |
| 3 | `PR-03-AddVariableProduct` | Add variable product (F4) | SM-07 (options switch) → SM-09 → SM-06 + toast | Options switch, Save options | — |
| 4 | `PR-04-UpdateStock` | Update stock (F5) | SM-10 → SM-11 sheet → SM-10 + toast → SM-12 | Option row, Save stock | Reason recorded; undo in toast |
| 5 | `PR-05-PublishAndShare` | Publish and share (S9, S10, F7) | SM-17 → SM-04d → SM-17b → SM-05 | Confirm email, Share store, Share to a chat | Blocked publication (recovery email) |
| 6 | `PR-06-CustomerBrowse` | Browse and choose (C1–C6) | Store home → CM-04 → CM-05 | T-shirt card, Add to cart | Sold-out option shown disabled |
| 7 | `PR-07-CartCheckout` | Cart and checkout (C6–C9) | CM-05 → CM-06 → CM-07 → CM-08 → CM-09 → CM-10a | Bottom button, Share phone | Availability change in cart |
| 8 | `PR-08-SellerOrderProcessing` | Receive and process orders (F6, S11–S13) | SM-13 → SM-14a → SM-13 + toast → SM-14b → SM-14c → toast | Order rows, Accept, Money received, Mark as sent | "Check your bank app first" |
| 9 | `PR-09-CustomerTracking` | Pay and track an order (C8–C10) | CM-11 → CM-10b → CM-10c → CM-12a → CM-12c | Order row, Upload, Send, Ask to cancel | Cancellation after confirmation needs the seller |

**Not prototyped (static screens only):** account linking (SM-02), archive confirmation (SM-08b), cancel and refund recording (SM-14d), cancelled and refunded order (CM-12b), all website and administrator screens. Their interactions are specified in PDV2-014 and §4 below.

## 3. Telegram platform behaviour (Batch H)

Status: **Documented** = described in Telegram's Mini App documentation and not yet checked on devices. **Verified** = tested inside Telegram clients. **Nothing is verified yet**: the OI-076 device checklist is still open (TELEGRAM_FEASIBILITY_REPORT).

| Topic | Design | Status | Fallback if it fails on a client |
|---|---|---|---|
| Theme parameters | bg, secondary bg and text from Telegram; TeleCart keeps muted, border, status, primary (DD-06) | Documented | TeleCart light or dark palette from `colorScheme` |
| Header colour | `setHeaderColor` = canvas | Documented | Telegram default header |
| Safe areas | `safeAreaInset` + `contentSafeAreaInset` → `--tc-safe-*`; nothing under the bottom button or tab bar | Documented | Fixed 24 px bottom padding |
| Viewport | `expand()` on open; layouts use `viewportStableHeight`; no 100vh | Documented | Scrollable page |
| Back | BackButton below tab roots; Android back closes sheets first | Documented | In-content back link |
| BottomButton / SecondaryButton | Text, colour (`setParams`), `showProgress` while saving, disabled with a note above | Documented (SecondaryButton needs Bot API 7.10+) | In-content sticky button with the same label (web fallback component) |
| SettingsButton | Opens Account | Documented | Account row on Home |
| Keyboard | Bottom button stays above the keyboard; focused field scrolled into view; numeric keyboards for price and stock (`inputmode="decimal"`, `numeric`) | Not verified | Content padding equal to keyboard height via `viewportChanged` |
| Native sharing | "Share to a chat" via Telegram's share flow (`shareMessage` / `switchInlineQuery` family) | Not verified (needs bot configuration) | Copy link plus QR code |
| Deep links | The store link opens the Customer Mini App on the store (Mini App direct link with a `startapp` parameter). The artboards show `t.me/TeleCartBot?start=sokha-crafts` as a **placeholder**: the final link format follows ADR-033 and the bot configuration | Documented; exact format to confirm in implementation | Store slug search on CM-01 |
| Contact | `requestContact` for the customer phone and seller verification | Documented | Typed phone number |
| Image selection | `<input type="file" accept="image/*" multiple>` with camera option | **Unverified on Telegram Android, iOS, Desktop (OI-076)** | "Send the photo to the TeleCart bot", then pick it from the tile |
| Initialization | Skeletons until init data is validated on the server | — | — |
| Authentication failure | SM-00: plain message, Close and reopen | — | — |
| Connection loss | Offline banner, cached data shown, automatic retry, actions disabled with a reason | — | — |
| Close and reopen | Forms autosave drafts locally per store; setup progress saved on the server | — | — |
| Haptics | Light impact on add to cart and save | Documented | None |

## 4. Interaction rules

| Pattern | Rule |
|---|---|
| Primary action | One per screen. Disabled only with a visible reason |
| Saving | Optimistic only for reversible, low-risk actions (stock steppers in a sheet are not optimistic; they save on "Save stock") |
| Confirmation | Only for permanent or money-related actions: Archive permanently, Cancel order, Money received / Not received, Decline, Reveal, Hide product, legal approval (RD-L05). Others use a toast with Undo where possible |
| Idempotency in UI | Primary buttons show progress and ignore repeat taps until the server replies (checkout, verification, refunds; AGENTS.md §7) |
| Validation | On blur and on submit; errors name the fix; the first error gets focus; values are kept |
| Lists | Pull to refresh (Mini Apps); infinite list with "Load more" in compact mode; pagination on desktop |
| Sheets | Swipe down, Back or the scrim closes them unless they hold unsaved input, in which case ask once |
| Toasts | 2 s, above the bottom button, one at a time, with an action where useful; `role="status"` |
| Motion | See the motion table on the Foundations board; all with reduced-motion alternatives |
| Notifications | Bot messages are optional extras. The Mini App and dashboard always show the same state (AGENTS.md §7) |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-20 | TASK-012.2 | Prototype coverage, Telegram behaviour table and interaction rules. |
| 1.0.1 | 2026-12-20 | TASK-013.2 | Status updated after Checkpoint B. |
