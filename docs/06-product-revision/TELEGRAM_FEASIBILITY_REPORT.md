# TeleCart — Telegram Feasibility Investigation Report (OI-076 and design inputs)

| Attribute | Value |
|---|---|
| Document ID | PRV-016 |
| Version | 1.2.0 |
| Status | Draft — Pending Technical and Product Owner Review |
| Last updated | 2026-12-20 |
| Task | TASK-011 (PROMPT-011, Batch J) |
| Related documents | [Telegram Seller Architecture](TELEGRAM_SELLER_ARCHITECTURE_PROPOSAL.md), [Telegram Integration Architecture](../04-technical-design/TELEGRAM_INTEGRATION_ARCHITECTURE.md), [Risks](../00-discovery/RISKS_AND_ASSUMPTIONS.md) OI-076 |

## 1. Evidence levels

| Level | Meaning | Used here |
|---|---|---|
| A. Documented | Stated in the official Telegram documentation (core.telegram.org/bots/webapps, /api/links; read 2026-12-18; Bot API 10.1) | Yes |
| B. Browser-tested | Executed with Playwright in Chromium (desktop Chrome and Android-emulated Chrome, Pixel 7 profile) on the disposable harness | Yes |
| C. Telegram emulator | A Telegram client emulator | **Not available — not used** |
| D. Real Telegram client | Android, iOS, Desktop apps | **Not executed** (needs the owner checklist §5; the owner's bot configuration was not changed) |
| E. Unverified assumption | Neither documented nor tested | Marked explicitly |

## 2. Photo selection and capture (OI-076)

Harness: `frontend/e2e/feasibility/photo-input-harness.html` (test-only page, no backend, no network except the optional Telegram script) with `photo-input.feasibility.spec.ts` and its own config (no app servers). Command: `cd frontend && TELECART_FEASIBILITY=1 pnpm exec playwright test --config e2e/feasibility/playwright.feasibility.config.ts`. Result on 2026-12-19: **8 passed, 0 failed** (4 checks × 2 browser profiles).

| Capability | A. Documented | B. Browser-tested | D. Telegram clients |
|---|---|---|---|
| Select one existing image (`<input type=file accept=image/*>`) | Not stated | Chooser opens; file received with name, type, size; preview renders | Unverified |
| Select several images (`multiple`) | Not stated | Chooser reports multiple; 3 files received in one change event | Unverified (iOS and Android pickers may limit multi-select) |
| Take a photo (`capture="environment"`) | Not stated | Attribute present; chooser opens; camera itself cannot be exercised in an automated browser | Unverified |
| Permission prompts (camera, photos) | Not stated | Not applicable in automation | Unverified |
| Cancelled selection | Not stated | `cancel` listener present; dismissing a native chooser cannot be automated — **unverified** | Unverified |
| Upload failure and retry | n/a (app logic) | Simulated failure keeps the selection; retry succeeds | Same logic applies; network behaviour unverified |
| Download from a Mini App | `downloadFile` (Bot API 8.0) | — | — |

**Conclusion.** Image selection works in standard browser engines; whether Telegram's in-app web views on Android, iOS and Desktop open the system picker, allow multiple selection and the camera is **not documented and not verified**. The Release 1.0 seller design must therefore (1) use a standard file input with `accept="image/jpeg,image/png"` (and `multiple` where helpful), (2) treat camera capture as optional, (3) keep upload failure recoverable without losing entered data, and (4) provide a fallback: send the photo to the TeleCart bot chat and pick it in the Seller Mini App (requires bot media handling — to be designed). The owner checklist in §5 closes OI-076.

## 3. Navigation, viewport, safe areas and sharing (design inputs)

| Topic | Documented capability (A) | Design implication |
|---|---|---|
| Back navigation | `BackButton` in the Telegram header (6.1+) | Use Telegram's back button in the Mini Apps; no duplicate in-page back arrows on top-level screens |
| Primary action | `BottomButton` (main) and `SecondaryButton` (7.10+) | Use the bottom button for the main action of a screen (Add to store, Place order); avoid floating custom bars that collide with it |
| Settings | `SettingsButton` in the context menu (7.0+) | Put rarely used settings (language, account) behind it or a single settings screen |
| Viewport | `viewportHeight`, `viewportStableHeight`, `isExpanded`, `expand()` | Design for a non-expanded start; keep critical content in the stable height; do not rely on full height |
| Safe areas | `safeAreaInset`, `contentSafeAreaInset` (8.0+) with CSS variables | Bottom padding = safe area + bottom button; no content under system bars |
| Fullscreen | `requestFullscreen` (8.0+), device-dependent | Not needed for commerce screens |
| Theme | `colorScheme`, theme parameters | Customer app follows Telegram theme; seller app follows it too, with TeleCart accent |
| Sharing | `shareMessage` (prepared inline messages), `switchInlineQuery`, `openTelegramLink` (documented methods; details per Bot API) | Share store: prefer a Telegram share action, with copy link and QR as universal fallbacks (FR-STORE-024); exact method chosen in implementation after a client test |
| Contact | `requestContact` (6.9+) | Phone by contact sharing stays (RD-K01); one tap in the Seller Mini App |
| Storage | CloudStorage, DeviceStorage, SecureStorage (9.0) | Only non-sensitive preferences (language, last store); never tokens beyond what the security design allows |
| Home screen shortcut | `addToHomeScreen` (8.0+) | Optional prompt for sellers after setup |

Browser-tested environment report (harness §Telegram environment): outside Telegram the page reports `inTelegram: false`; inside Telegram the same page lists platform, version, viewport, safe areas and which share methods exist — part of the owner checklist.

### Implementation status (TASK-013, 2026-12-20)

Theme mapping, back button, viewport, safe areas, header colour, haptics and the main, secondary and settings button bindings exist in `frontend/packages/telegram` with unit tests (level B evidence at most). **Level D is still not executed**: no Telegram client for Android, iOS or Desktop was used. Details: [PDV2-020 §8](../07-product-design-v2/DESIGN_SYSTEM_V2_IMPLEMENTATION_RECORD.md#8-telegram-integration-and-feasibility).

## 4. Unverified platform assumptions (must not be relied on yet)

1. File input, multiple selection and camera capture behave like a browser inside Telegram on Android, iOS and Desktop.
2. A cancelled picker returns control to the Mini App without reloading it.
3. Large photos (up to 10 MB) upload within acceptable time on mobile networks in Cambodia.
4. The chosen share method shows a usable preview in chats and channels.
5. `startapp` parameters up to TeleCart's limit (≤ 64 URL-safe characters) pass unchanged.

## 5. Owner real-device checklist (closes OI-076; no changes to the existing bot without approval)

The detailed procedure is in [PDV2-021 §6](../07-product-design-v2/SELLER_MINI_APP_READINESS.md#6-telegram-device-procedure). **Status: not executed.**

Preparation (needs the owner's approval because it touches Telegram configuration): create a **separate test bot** in BotFather (not the TeleCart bot), serve `photo-input-harness.html` over HTTPS through a temporary Quick Tunnel, register it as that test bot's Mini App URL. Then, on Telegram Android, iOS and Desktop:

| # | Step | Record |
|---|---|---|
| 1 | Open the test Mini App; read the "Telegram environment" block | Platform, version, viewport, safe areas, share methods present |
| 2 | "One photo from the gallery" → pick a photo | Picker opened? Photo name, type, size logged? Preview shown? |
| 3 | "Several photos" → pick 3 | Multi-select allowed? How many received? |
| 4 | "Take a photo" → take a photo | Camera offered? Permission prompt? Photo received? |
| 5 | Open a picker and cancel | Mini App still open? "cancel" logged? |
| 6 | Tick "Make the next upload fail", Upload, then Retry | Error shown, photos kept, retry succeeds |
| 7 | Send screenshots of the log to the team | — |

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-19 | TASK-011 | Initial report. |
| 1.1.0 | 2026-12-20 | TASK-013 | Implementation status of the Telegram bindings; real clients still unverified. |
| 1.2.0 | 2026-12-20 | TASK-013.2 | Detailed device procedure linked. |
