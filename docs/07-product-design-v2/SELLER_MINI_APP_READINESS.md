# Seller Mini App Readiness (PROMPT-014)

| Attribute | Value |
|---|---|
| Document ID | PDV2-021 |
| Version | 1.1.0 |
| Status | Draft — Pending Product Owner Review. Questions §5 answered (RD-M01 to RD-M10). Waves 1 to 3 implemented in PROMPT-014A; dispositions in [IMP-016](../05-implementation-planning/PROMPT_014A_IMPLEMENTATION_RECORD.md) §2. Device procedure: **not executed** |
| Last updated | 2026-12-21 |
| Task | TASK-013.2 (PROMPT-013.2 §8 and §10); TASK-014A (§5 note, §6.4a) |
| Related documents | [Acceptance reconciliation](../handover/ACCEPTANCE_RECONCILIATION.md), [Seller architecture proposal](../06-product-revision/TELEGRAM_SELLER_ARCHITECTURE_PROPOSAL.md), [Functional requirements](../01-requirements/FUNCTIONAL_REQUIREMENTS.md), [ADR-033 and ADR-034](../04-technical-design/ARCHITECTURE_DECISION_RECORDS.md), [Telegram feasibility](../06-product-revision/TELEGRAM_FEASIBILITY_REPORT.md), [Telegram integration](../04-technical-design/TELEGRAM_INTEGRATION_ARCHITECTURE.md), [Design V2 record](DESIGN_SYSTEM_V2_IMPLEMENTATION_RECORD.md) |

**Facts** are in the "Exists" column and were read in the code at commit `954214a`. Everything under "Needed" is a **proposal**. Backend paths start at `backend/src/main/java/com/telecart/`.

## 1. Summary

- The backend for stores, products and stock can be reused. Its ownership checks do not depend on how the seller signed in.
- The largest gap is identity: no Telegram seller session, no sign-in link, and a database that requires a username, password and recovery email for every seller.
- A database migration is needed for identity only. It must be forward-only and keep existing accounts unchanged.
- The five catalog and stock gaps (D-14 to D-18) are small and independent. They can start first.
- The customer gateway must not change. The Seller Mini App needs its own address and its own route list.
- Photos inside Telegram are still unproven on real devices (OI-076).

## 2. Dependencies: what exists and what is needed

| ID | Dependency | Exists | Needed |
|---|---|---|---|
| D-01 | Telegram-first seller sign-in (FR-AUTH-020, 021) | `identity/telegram/TelegramInitDataValidator.java` checks signature, age and replay for customers. `identity/seller/SellerAuthService.java` signs in with a password only | Seller endpoints that reuse the validator: create an account after accepting the terms, or sign in through an active link |
| D-02 | Secure identity linking (FR-AUTH-022) | `seller_verification` keeps one verified Telegram user per seller; `bot_link` keeps the notification chat. Neither is a sign-in link | A separate sign-in link, one-to-one, with audit, alert and unlink that ends the Mini App sessions (Q1, Q2) |
| D-03 | Existing seller accounts | Website accounts with username, password and recovery email | "Link my existing account": password once, or a confirmed link from the website. Website sign-in stays unchanged |
| D-04 | Recovery email verification | `SellerAccountController.java`; the mailed link opens the website and needs a signed-in website session | A way to add and confirm the email for a seller who has only Telegram (Q7) |
| D-05 | Password setup and recovery (FR-AUTH-024) | Change needs the current password. Reset mails a verified address | "Set first username and password". Reset must handle accounts without a password |
| D-06 | Seller and customer separation (FR-AUTH-026) | `identity/session/IdentityAuthenticationFilter.java` picks the session type by path. Customer tokens are refused for seller calls (tested) | The same separation for the new session type, in both directions, and never for administrator calls |
| D-07 | Confirming sensitive operations (FR-AUTH-017, 025) | `identity/RecentAuthentication.java`, 10 minutes. A password sign-in counts as recent | A Telegram sign-in must **not** count. Payment changes need the password (Q4) |
| D-08 | Session lifecycle | `SessionStore.java`: 30 minutes idle lock, 24 hours maximum, unlock by password | Rules for sellers without a password, the new credential type (Q3), and a visible session type in the session list |
| D-09 | Store creation | `store/StoreService.java`, `SellerStoreController.java`: quota, unique link name, Idempotency-Key | Reuse. New guided screens only |
| D-10 | Store configuration | Profile, payments, delivery, policies, disclosures | Reuse. Phone-first screens. Payment changes wait for D-07 |
| D-11 | Store switching | Server returns only owned stores; the website remembers the last one | Reuse the rules. Check the remembered store against the server list at each start |
| D-12 | Publication readiness | `StoreLifecycleService.checklist`: ten items; legal approval is separate | Reuse, plus D-13. Explain items that only TeleCart can finish |
| D-13 | Recovery email gate (FR-AUTH-023) | **Not enforced.** The account already knows if the email is verified | One more checklist item, refused on the server (Q5) |
| D-14 | Quick product creation (FR-CAT-020) | `catalog/ProductService.java`: create always makes a draft with no stock; photos, stock and showing are separate calls | One server operation with "Add to store" and "Save as draft". If not eligible: keep the draft and list what is missing (Q8) |
| D-15 | Saving options in one step | Attributes, each option and stock are separate calls | One all-or-nothing operation for option types, options, prices and first stock |
| D-16 | Idempotency-Key for `createVariant` | **Missing.** A repeated combination is refused, so a retry can show an error after success | Use `platform/idempotency/IdempotentCommands.java` (Q6) |
| D-17 | Product names in stock history | `inventory/InventoryViews.java`: movements have only the SKU code | Add product name and option values |
| D-18 | Photos in stock lists | Balances have name and option values, no photo | Add one small photo reference per row |
| D-19 | Stock rules | Row locks, insert-only ledger, never below reserved or zero, database checks | Keep unchanged. D-14 and D-15 must go through the same stock service |
| D-20 | Two named Mini Apps (ADR-033) | Only `frontend/apps/customer-miniapp` | New `apps/seller-miniapp`, registered in BotFather as a named app. The customer app stays the main one |
| D-21 | Central bot | One bot, webhook with a secret, commands through `telegram/TelegramUpdateProcessor.java` | Keep. Add "Open in seller app" buttons later |
| D-22 | Secure routing | Customer app accepts only a store name as start value | A separate list of allowed seller start values. A start value opens a screen and never gives access |
| D-23 | Gateway boundary | `infrastructure/telegram/Caddyfile`: customer routes only; seller and administrator paths return 404; cookies removed; small request limit | A second gateway with its own address, seller routes only, room for photos, no administrator route |
| D-24 | Device behaviour | Bindings in `frontend/packages/telegram` are unit tested. Photo harness tested in browsers only | Run §6 on real devices before building photo screens |

## 3. Dependencies: impact, safety and order

"Contract" means `docs/04-technical-design/contracts/telecart-api-v1.openapi.yaml` and [API_ENDPOINT_CATALOG.md](../04-technical-design/API_ENDPOINT_CATALOG.md), which the contract check compares. Every new operation also needs the implemented-operations list in `frontend/scripts/check-contract.mjs` and regenerated client types. Waves are explained in §4.

| ID | Modules | Contract | Migration | Security | Tests | Needs | Wave |
|---|---|---|---|---|---|---|---|
| D-01 | identity, seller | New operations and a new security scheme | Yes: username, password and email become optional together with a consistency rule | No seller rights from Telegram identity alone; rate limits; terms version recorded | Forged, old, repeated and unlinked data; two first starts at once | D-02, Q1 | 2 |
| D-02 | identity, telegram, seller | New link, unlink and status operations | Yes: link table with unique active seller and unique active Telegram user | Proof of account ownership; recent confirmation for unlinking from the website; alert on each new link | PAC-AUTH-015; two links at once; link again after unlinking (also closes AC-T008-039, 041, 043) | Q1, Q2 | 2 |
| D-03 | identity | Part of D-02 | No change to existing rows | Password attempts use the existing limits | E2E-094; upgrade test with existing accounts | D-02 | 2 |
| D-04 | identity, notification | Confirmation that works without a website session | Perhaps, if a code replaces the link | Single use, bound to the address | Expired, reused and changed address | D-01, Q7 | 2 |
| D-05 | identity | New "set first password" operation | Covered by D-01 | Alert the seller; end other sessions as today | FR-AUTH-024 acceptance; reset without a password | D-01, Q4 | 2 |
| D-06 | identity | New security scheme | Session type column or table | Both apps use one bot, and the documented launch data does not name the app. So separation must come from endpoint, address, session type and link | PAC-AUTH-016 in all directions; E2E-095 | D-01 | 2 |
| D-07 | identity, store | Error code tells the app to ask for the password | No | Telegram sign-in never opens payment changes | PAC-AUTH-017 | D-05, Q4 | 2 |
| D-08 | identity | Session list shows the type | With D-06 | Short life; ends on unlink, suspension and lockdown | Idle, maximum age, unlink, restricted account | D-06, Q3 | 2 |
| D-09 | store | None | No | Ownership and quota stay on the server | Existing tests with the new session type | D-01 | 4 |
| D-10 | store | None | No | Payment review (RD-J08) stays | Existing tests, new screen tests | D-07, D-09 | 4 |
| D-11 | Seller Mini App | None | No | Forget the store on sign-out and unlink | Removed store, tampered value | D-09 | 4 |
| D-12 | store, Seller Mini App | Description of checklist codes | No | Legal approval stays closed (OI-019) | Checklist screen states | D-13 | 4 |
| D-13 | store, identity | New checklist code | No | Enforced on the server | PAC-STORE-012 | Q5 | 1 |
| D-14 | catalog, inventory | New operation | No, unless photos are staged first | Photo checks, quota and tenant checks apply to the whole operation | PAC-CAT-008; repeat with the same key; failure leaves nothing half made | D-19, Q8 | 1 (server), 5 (screen) |
| D-15 | catalog, inventory | New operation | No | Limits on options; stock only through the ledger | All or nothing; two at once; SKU uniqueness | D-16, D-19 | 1 (server), 5 (screen) |
| D-16 | catalog, api-client, seller website | Header added; the catalog text must also be corrected | No | None beyond the existing pattern | Same key twice gives one option; different content with the same key refused | Q6 | 1 |
| D-17 | inventory | New optional fields | No | Same tenant check | Names after a rename; archived product | — | 1 |
| D-18 | inventory, catalog | New optional field | No | Use the authorized photo path, never a public one for drafts | Product without photo; photo of another store; list speed | Q3 for loading | 1 |
| D-19 | inventory | None | No | Core protection, do not loosen | Existing concurrency tests stay green | — | all |
| D-20 | frontend, telegram | None | No | Seller code is never sent to customers | Build content check; screen, theme and language checks | D-23 | 3 |
| D-21 | telegram | None at first | No | Buttons only open the app; actions stay authorized on the server | Existing webhook tests | D-20 | 3 |
| D-22 | packages/telegram | None | No | Strict list; unknown values open the home screen | Unknown, long and foreign values | D-20 | 3 |
| D-23 | infrastructure, frontend | None | No | Seller allowlist only; **customer gateway unchanged**; nothing public without the owner's approval | A seller copy of `frontend/e2e/gateway.spec.ts`, including refused administrator routes; existing gateway tests unchanged | Q3, Q9 | 3 |
| D-24 | — | None | No | Test bot only, neutral photos | §6 | Q9 | 0, then 6 |

## 4. Recommended order

| Wave | Content | Why here |
|---|---|---|
| 0 | Owner decisions in §5; device test of photos (§6) | Later work depends on the answers |
| 1 | D-13, D-16, D-17, D-18, then D-15 and the server part of D-14 | Small, no identity change, useful for the website too |
| 2 | Identity: D-02, D-01, D-06, D-08, D-07, D-05, D-03, D-04, with an independent security review | Highest risk; nothing in the app works without it |
| 3 | Gateway, app shell and start values: D-23, D-20, D-22, D-21 | Needs the session type |
| 4 | Start, store setup, switching, readiness: D-09 to D-12 | Mostly reuse |
| 5 | Quick add, options and stock screens | Needs waves 1 and 4 and the photo result |
| 6 | Acceptance: PAC-AUTH-014 to 017, PAC-STORE-012, PAC-CAT-008, E2E-093 to 095, devices | E2E-093 can only run up to the closed legal gate and the order milestone |

PROMPT-014 may be too large for one task. Recommendation: waves 1 to 3 first, with a security review, then waves 4 to 6.

## 5. Questions

Q1, Q2 and Q4 concern approved security rules and need the **owner**. The others are technical choices that the owner can confirm together.

| # | Question | Recommendation |
|---|---|---|
| Q1 | Does a Telegram account that was verified earlier, or linked for bot messages, already count as a sign-in link? | **No.** It was given for another purpose. Ask once for the password or a confirmation from the website, then link |
| Q2 | An approved seller cannot change the verified Telegram account today. FR-AUTH-022 allows unlinking, and a lost account needs a new link. Which rule wins? | Keep the sign-in link separate from the verified identity. Unlinking is always allowed. Linking a **different** Telegram account needs the password or email recovery, an alert, and a new verification review |
| Q3 | Which credential and lock rule does the Seller Mini App use? | A short-lived token kept in memory, on its own address, as a separate session type. After the idle time, fresh Telegram launch data replaces the lock. Photos then load through the app instead of a plain image address. Confirm in the security review and on Telegram Web. Design the reload case (OI-060) at the same time |
| Q4 | What confirms a sensitive action for a seller without a password? | Set a password first for payment changes, store closure and changing an existing recovery email. A fresh Telegram session plus an alert is enough to set the **first** password and the **first** email |
| Q5 | Does the recovery email gate also apply to resuming or reinstating a store? | Yes for publishing. For resuming and reinstating too, with a clear message. No store can be published today, because the legal gate is closed |
| Q6 | Is the key for `createVariant` optional or required? | Required, as for `createProduct`. Change the website client in the same commit |
| Q7 | How does a Telegram-only seller confirm the recovery email? | A short code typed in the Mini App. The existing website link stays |
| Q8 | How are photos sent in quick add? | One request with one product, its first photo and stock, all or nothing. More photos follow on the product page |
| Q9 | May a separate test bot, a second tunnel and later a seller test address be used? | Yes, test bot only, opened for the session and closed afterwards. The existing bot stays unchanged |
| Q10 | Does the seller have to accept final terms? | Development can use the placeholder version. Real sellers must wait for approved terms (OI-057) |

**Owner decisions (PROMPT-014A §4, 2026-12-21):** Q1 to Q10 are approved with safeguards and recorded as RD-M01 to RD-M10 in the [Requirements Decision Register](../01-requirements/REQUIREMENTS_DECISION_REGISTER.md). The safeguards there are binding; where they differ from the recommendations above, the register wins.

**True blockers for PROMPT-014 (historical):** the owner's start instruction, and Q1 to Q4 for wave 2. OI-076 blocks only the photo screens. OI-019 blocks publishing, not building.

## 6. Telegram device procedure

**Status: not executed.** No result exists for any real device. Browser and emulator runs do not count.

### 6.1 What needs the owner's authorization

| Step | Authorization |
|---|---|
| A. Create a separate test bot in BotFather | Owner does it. Never use the TeleCart bot for the photo page |
| B. Put the photo test page on a temporary public address | Owner approves the second tunnel |
| C. Start the customer tunnel and change the TeleCart bot's menu button | Owner approves; this changes the existing bot |
| D. Change the Main Mini App address in BotFather (needed for store links) | Owner does it |

The webhook is not needed for this procedure. Leave it as it is.

### 6.2 Rules

- Use neutral test photos with neutral file names. The log shows file names.
- Take screenshots of the app area only. Hide names, chats and the bot token.
- Do not send photos of people, documents or payment codes.
- Telegram Android, Telegram iOS and Telegram Desktop are three separate runs. Write "not tested" for a missing device.

### 6.3 Part 1: photo test page (test bot)

The page is `frontend/e2e/feasibility/photo-input-harness.html`. It sends no photo anywhere: its upload is simulated. No project script serves it, and `scripts/dev.sh telegram-tunnel` can only show the customer app. The commands below are a **proposal and were not run**. They share one copied file and nothing else from the project.

1. In Telegram, open **@BotFather**, send `/newbot` and create a test bot. Keep its token private; this procedure does not use it.
2. In a terminal, from the project folder:

   ```bash
   mkdir -p "$HOME/telecart-photo-test"
   cp frontend/e2e/feasibility/photo-input-harness.html "$HOME/telecart-photo-test/index.html"
   docker network create tc-photo-test
   docker run -d --rm --name tc-photo-web --network tc-photo-test \
     -v "$HOME/telecart-photo-test:/usr/share/caddy:ro" caddy:2.10-alpine
   docker run -d --rm --name tc-photo-tunnel --network tc-photo-test \
     cloudflare/cloudflared:2026.12.2 tunnel --no-autoupdate --url http://tc-photo-web:80
   docker logs tc-photo-tunnel 2>&1 | grep trycloudflare.com
   ```

3. Copy the `https://….trycloudflare.com` address. In BotFather: `/mybots` → test bot → **Bot Settings** → **Menu Button** → enter the address.
4. Open the test bot on the device and tap the menu button. Scroll to "Telegram environment" and take a screenshot. `deviceVerified` always says `false`; only your written record confirms the device.
5. **One photo:** tap "One photo from the gallery" and choose a photo. Record: did the picker open, did a preview appear, what name, type and size does the log show?
6. **Several photos:** tap "Several photos" and choose three. Record how many arrived.
7. **Camera:** tap "Take a photo (camera)". Record: camera or gallery, any permission question, photo received?
8. **Permission refused:** remove Telegram's camera or photo permission in the phone settings, then repeat steps 5 and 7. Record the message and whether the page still works. Give the permission back and try again.
9. **Cancel:** open each picker and close it without choosing. Record whether the page is still open and whether the log says `cancel`. A missing log line alone is not a failure, because not every client reports it.
10. **Failed upload:** choose photos, tick "Make the next upload fail", tap Upload, then "Retry upload". The photos must stay and the second try must succeed. This is simulated. The page has no button to stop a running upload, so **stopping a running upload stays untested** until the real app exists.
11. **Theme:** with the page open, switch Telegram between light and dark. Record whether the log says `themeChanged`. The page's own colours are not judged.
12. **Size:** pull the app up and down, rotate the phone, and on Desktop resize the window. Record `viewportChanged` and the safe area values.
13. Clean up, also in BotFather (remove the menu button or delete the test bot):

   ```bash
   docker stop tc-photo-tunnel tc-photo-web
   docker network rm tc-photo-test
   ```

### 6.4 Part 2: customer Mini App (TeleCart bot)

1. Start the backend with `scripts/dev.sh backend` if it is not running.
2. Run `scripts/dev.sh telegram-up`, then `scripts/dev.sh telegram-tunnel`. Note the address.
3. Run `scripts/dev.sh telegram-menu`, then `scripts/dev.sh telegram-status`. The menu button must show the new address.
4. For the store link only: in BotFather, set the same address as the bot's **Main Mini App**.
5. **Start:** open the bot and tap **Open TeleCart**. Record whether the app opens and signs in.
6. **Header:** there must be one header, Telegram's own. A second TeleCart header is a failure.
7. **Theme:** switch Telegram between light and dark while the app is open, then reopen it. Text must stay readable and colours must follow.
8. **Store link:** open `https://t.me/<bot username>?startapp=<store link name>`. No store can be published while the legal gate is closed, so the correct result is the message "This store link is not open, or the store has closed." Do not open the legal gate for this test.
9. **Back:** on that page, tap Telegram's back button. The app must go to Home, not close. On Home the back button must not be shown. Try the Android system back gesture too.
10. **Safe areas:** use a phone with a notch or a home bar, upright and sideways. Nothing may lie under the notch, Telegram's buttons or the home bar.
11. **Viewport:** open the app half height, pull it to full height, scroll to the end. On Desktop make the window small. No content may be cut off or scroll sideways.
12. **Reopen and reload:** close and reopen the app. Then use "Reload page" in Telegram's menu, if it is there. After a reload the app may ask you to close and reopen it; record this (OI-060).
13. Run `scripts/dev.sh telegram-down`. The address stops working, so the menu button and Main Mini App stay broken until the next session.

### 6.4a Part 3: Seller Mini App (test bot, OI-076) — prepared by PROMPT-014A, not executed

Owner decision Q9 (RD-M09) approves a separate test bot and a temporary seller tunnel **in principle**. Nothing below has been run. The TeleCart bot, its menu button, webhook and Main Mini App are not touched.

**Before the session (owner):**

1. Create a separate test bot in BotFather (`/newbot`). Keep its token private and do not paste it into a chat or a file in the repository.
2. Confirm the testing session in writing (date, devices, who tests). No public tunnel is opened before this confirmation.

**Gap to close before the session:** the backend validates launch data with **one** bot token. Launch data from the test bot is accepted only by a backend started with the test bot's token. That backend must use a **separate database and storage** (an isolated stack like `scripts/qa.sh`, project name of its own) so that the owner's development data and the TeleCart bot keep working. No script for this exists yet; it is added only after the owner confirms the session. Until then the seller app can be tried in a browser at `http://localhost:3003` (shows "Open this app from Telegram") and through the loopback gateway `scripts/dev.sh seller-gateway-up` (`http://127.0.0.1:3200`).

**During the session (proposal):**

1. Start the isolated backend with the test bot's token, then the seller-only gateway pointed at it.
2. Start a temporary tunnel to the seller gateway only (port 3200). Never point it at the customer gateway, the backend, Mailpit or the database.
3. In BotFather: `/mybots` → test bot → **Bot Settings** → **Menu Button** → the tunnel address.
4. **First launch (new seller):** open the test bot and tap the menu button. The app must show "Sell with TeleCart" with two choices. Create an account with the terms box ticked. Record whether Home appears.
5. **Linking an existing account:** with a second Telegram account, choose "I already have an account" and use a synthetic website account created for the session. A wrong password must show an error and keep the form; the right one opens Home.
6. **Bottom button:** on the first-launch screen the action must be Telegram's own bottom button in TeleCart blue; Home shows no bottom button.
7. **Back button:** open Account, tap Telegram's back button: the app must return to Home, not close.
8. **Expiry and reload:** wait 30 minutes without using the app (or use "Reload page"); the app must say the session ended and ask to reopen it. Reopening from the menu button must sign in again. A reload alone cannot sign in again, because launch data is accepted only once (record this, OI-060).
9. **Sign-out:** Account → "Sign out of the seller app". Reopen from the menu button: it must sign in again.
10. **Theme, safe areas, viewport:** as in Part 2 steps 7, 10 and 11.
11. **Photos:** Part 1 covers photo input. The seller app has no product screens yet (PROMPT-014B), so real product photo upload stays untested.
12. Stop the tunnel and the gateway (`scripts/dev.sh seller-gateway-down`), stop the isolated backend, remove its stack and storage, and remove the menu button or delete the test bot.

Record the results in §6.5. Browser, emulator and Playwright runs do not count as device results.

### 6.5 What to record

One table for each device, with a screenshot for each failure:

| Field | Example |
|---|---|
| Date, tester role | 2026-12-21, owner |
| Device and system version | Phone model, Android version |
| Telegram version (from Telegram's settings) | Full number |
| Step and result | 1.6: pass, fail or not tested |
| What happened | "Chose 3, received 1" |

### 6.6 What a failure means

| Failure | Effect |
|---|---|
| The picker does not open, the photo never arrives, or the app closes or reloads while choosing | Photo screens must not be built on this path for that client. Fallback: send the photo to the bot and choose it in the app ([proposal, R-1](../06-product-revision/TELEGRAM_SELLER_ARCHITECTURE_PROPOSAL.md#6-risks)); this needs a design |
| Only one of several photos arrives | Offer one photo at a time on that client |
| No camera, but the gallery works | Acceptable; hide the camera action there |
| Second header, wrong back behaviour, covered or cut content | Defect in the customer app; fix before the Seller Mini App reuses it |
| Theme or size changes are not noticed | Defect, or a limit of that client; record the version |

OI-076 can close only when Android, iOS and Desktop each have a recorded result for steps 5 to 9 of part 1.

### 6.7 Platform facts

Official documentation, read 2026-12-20:

- [Mini Apps](https://core.telegram.org/bots/webapps) lists no launch data field that names the Mini App, and does not mention choosing files or using the camera. The test above is therefore necessary.
- [Deep links](https://core.telegram.org/api/links) gives `t.me/<bot>/<short name>?startapp=…` for named apps and `t.me/<bot>?startapp=…` for the main app. Allowed characters and length of the start value are not stated there.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-20 | TASK-013.2 | Dependency matrix, questions and device procedure. |
| 1.1.0 | 2026-12-21 | TASK-014A | §5 answers recorded; §6.4a Seller Mini App device procedure (not executed); status points to IMP-016. |
