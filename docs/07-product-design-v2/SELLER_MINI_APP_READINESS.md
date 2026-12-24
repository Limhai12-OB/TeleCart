# Seller Mini App Readiness (PROMPT-014)

| Attribute | Value |
|---|---|
| Document ID | PDV2-021 |
| Version | 1.9.0 |
| Status | Draft — Pending Product Owner Review. Questions §5 answered (RD-M01 to RD-M10). Waves 1 to 3 implemented in PROMPT-014A; dispositions in [IMP-016](../05-implementation-planning/PROMPT_014A_IMPLEMENTATION_RECORD.md) §2. Device procedure: **Seller Mini App sign-in and linking owner-observed on iOS and Desktop (2026-12-21, [IMP-017](../05-implementation-planning/TELEGRAM_SELLER_VERIFICATION_RECORD.md)); Android and the photo test (§6.3) not executed. PROMPT-014B store screens: device checklist §6.4c prepared, not executed**. PROMPT-014C products, categories and stock: checklist §6.4e, not executed; consolidated deferred checks §6.4f |
| Last updated | 2026-12-24 |
| Task | TASK-013.2 (PROMPT-013.2 §8 and §10); TASK-014A (§5 note, §6.4a); TASK-014A.1 (§6.4a environment, §6.4b checklist); TASK-014A.2 (§6.4b owner results); PROMPT-014B (§6.4a step 3 messaging, §6.4c store checklist) |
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

**Status:** Part 3 (Seller Mini App sign-in) partly executed by the owner on Telegram iOS and Desktop on 2026-12-21 (§6.4b, IMP-017). Parts 1 and 2 (photos, customer app) not executed on any device for this procedure. Browser and emulator runs do not count.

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

**Reviewed 2026-12-23 (OI-076), not run.** The harness file is present and unchanged since 2026-12-20; the image versions match `compose.yaml` (Caddy 2.10, cloudflared 2026.12.2). Use a **separate throwaway bot**: pointing @TeleCartSellerTestBot's menu button at the harness would replace the Seller Mini App address. The harness needs no TeleCart service running. Record each step per client (iOS, Android, Desktop) with the client version; browser and Playwright results do not count as device evidence. Steps 1 and 3 change BotFather settings and step 2 opens a public tunnel, so the owner starts them. Production uploads stay unimplemented (RD-N01).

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

### 6.3b Upload feasibility result sheet (OI-076, after the acceptance session)

Prepared 2026-12-23 (PROMPT-014B.3); **not executed**. Follow the steps of §6.3 with a separate throwaway bot and synthetic pictures only (for example a photo of a plain object, a 5 MB JPEG and a PNG screenshot; no faces, documents or payment screens). Record the Telegram version and device for each client. Browser or Playwright results do not count; Android needs a real Android device.

| # | Check | Record | iOS | Android | Desktop |
|---|---|---|---|---|---|
| U1 | Photo library, one picture | Picker opens; preview; name, type, size in the log | Pending | Pending | Pending |
| U2 | Several pictures | How many arrive out of three | Pending | Pending | Pending |
| U3 | Camera capture | Camera or library opens; permission prompt; picture received (Desktop: record what happens) | Pending | Pending | Pending |
| U4 | File selection | A PNG and a large JPEG (about 5 MB) chosen from files: type and size shown correctly | Pending | Pending | Pending |
| U5 | Cancel | Close each picker without choosing: app still open; `cancel` logged or not | Pending | Pending | Pending |
| U6 | Permission refused | Remove photo and camera permission, retry U1 and U3: message shown, app still usable; restore permission | Pending | Pending | Not applicable |
| U7 | Failed and retried upload (simulated) | Pictures stay; retry succeeds | Pending | Pending | Pending |
| U8 | Theme and size changes | `themeChanged`, `viewportChanged`, safe-area values | Pending | Pending | Pending |

No production upload endpoint exists and none is opened in the seller gateway; this sheet only decides whether uploads can be built (OI-076).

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

### 6.4a Part 3: Seller Mini App (test bot, OI-076) — first owner session held 2026-12-21 (iOS, Desktop)

Owner decision Q9 (RD-M09) approves a separate test bot and a temporary seller tunnel **in principle**. The TeleCart development bot, its menu button, webhook and Main Mini App are never touched by this procedure. The owner created the test bot `@TeleCartSellerTestBot` and held the first session on 2026-12-21; the tunnel was closed and the environment stopped afterwards with its data kept (IMP-017 §5).

**The isolated environment** (`scripts/seller-test.sh`, also `scripts/dev.sh seller-test <command>`):

| Part | Address (loopback only) | Isolation |
|---|---|---|
| PostgreSQL | 127.0.0.1:55460 | Compose project `telecart-sellertest`, own volume; the development database (5432) is never used |
| Mailpit | SMTP 11050, web 18050 | Own instance; mail never leaves the machine |
| Backend | API 18380, management 18381 | Copied jar, generated secrets in `.seller-test/` (git-ignored), own storage folder; Telegram bot messages disabled |
| Seller gateway | 13230 | Same seller-only allowlist as port 3200; serves the built Seller Mini App |
| Tunnel | temporary `https://….trycloudflare.com` | Opened only with `tunnel-start --confirmed`; points at the seller gateway only |

Safeguards: the script refuses to start, or to open the tunnel, when the configured token is the development bot's token (compared by hash, never printed); from the development `.env` it reads only the database port and the bot token, for these checks and for `verify`. The gateway does not forward the bot webhook. Data survives `down` and `up`; only `reset --yes-delete-test-data` deletes it.

**Step 1 — once (owner, in your own terminal):**

1. `scripts/seller-test.sh setup` (already done on the development Mac in PROMPT-014A.1; running it again keeps the existing secrets).
2. In Telegram, open **@BotFather**, send `/newbot` and create a **new** bot, for example "TeleCart Seller Test". Do not use @TeleCartDevBot.
3. `scripts/seller-test.sh set-bot`: type the bot username and paste the token (hidden). It is saved only in `.seller-test/bot.env` (mode 600). Never paste the token into a chat, an issue or a repository file.
4. `scripts/seller-test.sh up`, then `scripts/seller-test.sh seed` (creates a synthetic website seller for the linking test; its credentials are in `.seller-test/synthetic-sellers.txt`).
5. `scripts/seller-test.sh verify`: development-bot launch data must be refused, test-bot launch data accepted, and the gateway tests pass.

**Step 2 — each testing session (owner confirms first):**

1. `scripts/seller-test.sh status` (all services up, test bot configured).
2. `scripts/seller-test.sh tunnel-start --confirmed`. Copy the printed address. It changes every time.
3. In BotFather, give the **test bot** the address, either:
   - `/newapp` → choose the test bot → title, description and picture → the address → a short name. Open it with `https://t.me/<test bot>/<short name>` (add `?startapp=account` to try a start value); or
   - `/mybots` → test bot → **Bot Settings** → **Menu Button** → the address.
4. Run the checklist in §6.4b on each device.
5. `scripts/seller-test.sh tunnel-stop`, then `scripts/seller-test.sh down`. The BotFather address stops working until the next session.

**Step 3 — only when the session tests phone verification or bot notices (PROMPT-014B batch L, RD-N02; owner confirms the session first):**

1. With the tunnel open: `scripts/seller-test.sh messaging-on --confirmed`. This restarts the backend with bot messages on, makes the seller gateway forward **only** `POST /api/v1/integrations/telegram/webhook` (64 KB limit, secret header checked by the backend, at most 120 webhook requests a minute), and registers the test bot's webhook at the tunnel address with a new secret. The development bot is refused, as in every other command.
2. `scripts/seller-test.sh messaging-status` shows the webhook state at Telegram (address host, pending updates, last error; no token or secret).
3. The bot answers only enrolled test participants: Telegram accounts that signed in to the seller app here, or that are verified for a seller account here. Messages from anyone else are ignored and nothing is sent to them.
4. When done: `scripts/seller-test.sh messaging-off` (removes the webhook at Telegram and stops bot messages). `tunnel-stop` and `down` also turn messaging off first.

Store links and QR codes are not generated in this environment: the test bot opens the seller app, not a customer storefront (`TELECART_STORE_CUSTOMER_BOT_USERNAME` is empty), so check 22 below needs a separate, owner-authorised fixture.

### 6.4b Seller Mini App real-device checklist

Record one row per device and check; attach a screenshot for every failure (app area only, no names or chats).

**Session 1 (2026-12-21, owner, two Telegram accounts, Telegram iOS and Telegram Desktop).** The owner reported results for both clients together, without a per-device breakdown and without client versions. Those results are entered as **Owner: pass (iOS/Desktop)** in one merged column; they become per-device results only when the owner attributes them. "Owner: partial" means only part of the expected behaviour was reported. Database evidence is in IMP-017 §3. Nothing here is an independent review.

| # | Check | Expected | Android | iOS / Desktop (session 1, not itemised) |
|---|---|---|---|---|
| 1 | First launch with a new Telegram account | "Sell with TeleCart"; creating an account with the terms box ticked opens Home | Pending | **Owner: pass**; database: one registration, one link (IMP-017 O-1) |
| 2 | Returning seller | Reopening signs in straight to Home | Pending | **Owner: pass**; database: repeated sign-ins, no new account (O-2) |
| 3 | Link an existing account | Second Telegram account, "I already have an account", synthetic seller from `seed`: wrong password shows an error and keeps the form; right password opens Home | Pending | **Owner: partial** — right password links and keeps store, password state and verified email (O-6, O-7); wrong password not reported (automated test only) |
| 4 | Invalid or expired launch data | Waiting more than 5 minutes before the app starts, or a link opened outside Telegram, shows "Your session has ended" or "Open this app from Telegram"; nothing signs in | Pending | Pending (not reported) |
| 5 | Reload | "Reload page" in the Telegram menu: the app asks to reopen (launch data is accepted once, OI-060) | Pending | Pending (not reported) |
| 6 | Close and reopen | Signs in again | Pending | **Owner: pass**, both accounts; the linked account needs no password (O-3, O-8) |
| 7 | Session end | Account → "Sign out of the seller app" shows "You signed out"; after 30 minutes idle the next action shows "Your session has ended" | Pending | **Owner: partial** — sign-out and signing in again pass (O-5); idle end not reported |
| 8 | English and Khmer | Account → language; all text switches, nothing cut off | Pending | **Owner: pass** for switching (O-4); truncation not separately reported; Khmer copy still provisional (OI-055) |
| 9 | Light and dark | Switch the Telegram theme with the app open; text stays readable | Pending | Pending (not reported) |
| 10 | Back navigation | On Account, Telegram's back button returns to Home; on Home it is hidden; Android system back behaves the same | Pending | Pending (not reported) |
| 11 | Viewport and safe areas | Half and full height, rotation, small Desktop window: nothing under the notch, home bar or Telegram buttons; no sideways scrolling | Pending | Pending (not reported) |
| 12 | Bottom button | First-launch screen: Telegram's own button in TeleCart blue performs the action; Home shows none | Pending | Pending (not reported) |
| 13 | Start value | `?startapp=account` opens Account after sign-in; `?startapp=admin` opens Home | Pending | Pending (not reported) |
| 14 | Account separation | Switching between two Telegram accounts shows each account's own stores only | Pending | **Owner: pass** — Account 1 shows its empty list, not Account 2's store (O-9); database: no shared links or stores (IMP-017 §3.2) |

Browser, emulator and Playwright runs do not count as device results. Photo input stays covered by Part 1; the seller app has no product screens yet (PROMPT-014B).

### 6.4c Store setup and management real-device checklist (PROMPT-014B)

Prepared 2026-12-21; **not executed**. One column per client; write the Telegram app version in the first row. Use only synthetic stores and data; never publish the owner's development store. Rows of §6.4b that are still Pending also apply. Every result is the owner's observation; nothing here is filled in from browser or Playwright runs.

| # | Check | Expected | iOS | Android | Desktop |
|---|---|---|---|---|---|
| 1 | Open the Seller Mini App | Signs in; Home shows the store or "Create your first store" | Pending | Pending | Pending |
| 2 | Authenticate an existing seller | Linked synthetic seller opens Home without a password | Pending | Pending | Pending |
| 3 | Create a draft store | Home → Create a store → name, link, currency, language → store dashboard as Draft | Pending | Pending | Pending |
| 4 | Store name and link validation | Empty name refused; a taken or reserved link shows a message; the button stays off until the link is free | Pending | Pending | Pending |
| 5 | Save partial setup | Save the store description only; it stays after "Saved" | Pending | Pending | Pending |
| 6 | Close and reopen | Close Telegram's app window and reopen; same store opens | Pending | Pending | Pending |
| 7 | Resume setup | Checklist shows the same progress as before closing; saved fields are still filled in | Pending | Pending | Pending |
| 8 | Create or switch stores | Add a second store (quota allowing); the switcher changes store and every screen shows the chosen store only | Pending | Pending | Pending |
| 9 | Store isolation | With a second Telegram account, no store of the first account appears | Pending | Pending | Pending |
| 10 | Business information | Account → Seller verification → business details save; required fields are explained | Pending | Pending | Pending |
| 11 | Recovery email | Add an email; "We sent a code" appears | Pending | Pending | Pending |
| 12 | Verify recovery email | Code from the isolated Mailpit (`http://127.0.0.1:18050`) confirms it; a wrong code shows an error | Pending | Pending | Pending |
| 13 | Establish a password | A seller without a password sets one (username, password, repeat); "Password set" appears | Pending | Pending | Pending |
| 14 | Incorrect password confirmation | Turning on cash on delivery asks for the password; a wrong one shows an error and changes nothing | Pending | Pending | Pending |
| 15 | Correct password confirmation | The right password applies the change once | Pending | Pending | Pending |
| 16 | Phone verification | Needs step 3 (messaging). Account → Seller verification → phone → "Verify in Telegram" opens the test bot; sharing the contact verifies the phone; sharing another person's contact is refused | Pending | Pending | Pending |
| 17 | Payment methods | Cash methods turn on and off; bank details go to "Under review"; KHQR explains the website upload | Pending | Pending | Pending |
| 18 | Delivery and pickup | Add a zone with a fee; turn on pickup with a location; reopen and see them kept | Pending | Pending | Pending |
| 19 | Store policies | Publish a return policy version; disclosures save; legal approval shows "Waiting for TeleCart" | Pending | Pending | Pending |
| 20 | Publication readiness | Checklist shows done, to do, under review and waiting for TeleCart; no Publish button while anything is open | Pending | Pending | Pending |
| 21 | Draft sharing blocked | Store → Share store says sharing is off; no QR code | Pending | Pending | Pending |
| 22 | Published-store sharing | Only with an owner-authorised published fixture and a customer bot route: link, copy, Telegram share sheet, QR code that opens the store | Pending (not possible in the isolated environment) | Pending | Pending |
| 23 | English and Khmer | All new screens switch fully; no keys, nothing cut off; Khmer still provisional (OI-055) | Pending | Pending | Pending |
| 24 | Light and dark | All new screens readable in both Telegram themes; the QR code keeps a light background | Pending | Pending | Pending |
| 25 | Back navigation | Telegram back goes from a settings page to Store, from Store and Account to Home, and is hidden on Home | Pending | Pending | Pending |
| 26 | Keyboard and safe areas | Fields stay visible above the keyboard; the bottom tabs sit above the home bar; nothing hidden behind Telegram's buttons | Pending | Pending | Pending |
| 27 | Sign out and return | Sign out, reopen: signs in again; the last store choice was forgotten | Pending | Pending | Pending |
| 28 | Network interruption | Airplane mode while saving shows "Check your connection"; saving again after reconnecting works once, with no duplicate store or policy version | Pending | Pending | Pending |

#### 6.4c-1 Owner-reported results (recorded 2026-12-22, PROMPT-014B.1 §3)

The owner reported these §6.4c checks as successful in the isolated environment with the test bot. The report did not name the Telegram client for each check, so the per-client columns above stay **Pending**; none of this was reproduced independently by the agent, and nothing here comes from browser or Playwright runs. The checklist as a whole is **not** accepted.

| §6.4c item | Owner report | Note |
|---|---|---|
| 3 Create a draft store | Reported passed | — |
| 6–8 Close, reopen, resume; switch stores; selection kept | Reported passed | "Store switching and persistence" |
| 5, 8 Store details; settings isolated per store | Reported passed | "Store details and store settings isolation" |
| 11–12 Recovery email and verification | Reported passed | — |
| 13–15 Password and account security | Reported passed | Incorrect and correct confirmation not itemised |
| 16 Phone verification by Telegram contact | Reported passed | Owner saw a verified phone number in the Seller Mini App; the "another person's contact is refused" part was not reported |
| 10 Business information; seller review submission | Reported passed | Review outcome is TeleCart's and not part of the report |
| 18 Delivery and pickup | Reported passed (PROMPT-014B design with zones) | Feedback recorded as product change request CR-014B-02, implemented as the three methods in PROMPT-014B.1 |
| 17 Cash payment configuration; bank transfer and payment security | Reported passed | KHQR not reported |
| 19 Store policies | Not reported as passed | Feedback recorded as product change request CR-014B-01 (simplify policies), implemented in PROMPT-014B.1 |
| 1, 2, 4, 9, 20–28 | Not reported | Stay Pending, including Android, published-store sharing (22), uploads (OI-076) and the independent review (OI-080) |

### 6.4d Simplified policies and fulfillment acceptance session (PROMPT-014B.1)

Regrouped 2026-12-23 (PROMPT-014B.3) into groups A to E; it replaces the 17-item list of version 1.5.1 and keeps every check. **Not executed.** Results are the owner's observations per client; nothing is filled in from automated runs. Synthetic data only; do not publish any store.

**Environment state 2026-12-23:** isolated environment running from `571bf13` (Spring Boot 4.2.1, Tomcat 11.0.30); backend UP, gateway HTTP 200, Postgres and Mailpit healthy, tunnel closed, messaging off. Synthetic platform policies seeded (Terms, Privacy notice, Standard shopping rules, version 1, marked test text). Existing data: three draft stores on two seller accounts — the account with two stores serves C1–C2; one store already has Store pickup and Delivery by store and two earlier delivery areas (B6). Use these; no new account is needed. Gateway checks: 8 of 8 on 2026-12-23 (not repeated, because each run adds a synthetic seller, IMP-021 §5).

Path in the app: Home → Manage → **Policies** (groups A, E) and **How customers get orders** (group B); Home → store name → switch store (group C).

#### Group A — Simplified policies

| # | Check | Expected (actual screen text) | iOS | Android | Desktop |
|---|---|---|---|---|---|
| A1 | Standard policies shown | Policies has three parts: **Returns**, **TeleCart policies**, **Shown to customers**. TeleCart policies lists Terms, Privacy notice and Standard shopping rules, each "Version 1", opening read-only; badge **Test text** and the warning "This is test text, not legal wording. Stores cannot go live with it." | Pending | Pending | Pending |
| A2 | No seller-written legal forms | No privacy notice, terms or other bilingual text boxes on Policies or Shown to customers; Returns has no free-text box | Pending | Pending | Pending |
| A3 | Khmer and English policy content | Switch language: policy titles and texts change language; nothing cut off; Khmer provisional (OI-055) | Pending | Pending | Pending |
| A4 | Policy acceptance | Tick "I have read these policies and accept them for this store." → **Accept policies** → "Policies accepted." and "Accepted on {date}"; Home checklist item **TeleCart policies accepted** turns done | Pending | Pending | Pending |
| A5 | Return preference | Choose Returns within 7 days, Exchanges within 7 days or Standard rules only → **Save return choice** → "Return choice saved."; note "A change applies to new orders only."; "Faulty, wrong or not-as-described items are always covered…" shown. Note: text says "of receiving"; the approved start is order completion (OI-090) — record, do not fail for it | Pending | Pending | Pending |
| A6 | Seller-specific details | Shown to customers: seller name saves; registration checkbox only when it applies; details otherwise come from the store and seller profile | Pending | Pending | Pending |
| A7 | Persistence | Close Telegram completely and reopen: acceptance, return choice and seller name kept | Pending | Pending | Pending |
| A8 | Legal approval still enforced | Home checklist shows **TeleCart legal approval** "Waiting for TeleCart: nothing for you to do yet"; publishing stays unavailable even with policies accepted | Pending | Pending | Pending |

#### Group B — Simplified fulfillment (How customers get orders)

| # | Check | Expected (actual screen text) | iOS | Android | Desktop |
|---|---|---|---|---|---|
| B1 | Store pickup | Tick **Store pickup** → **Pickup location** (required) and **Collection instructions** (optional) appear; saving without a location shows an error; with one it saves | Pending | Pending | Pending |
| B2 | Delivery by app | Tick **Delivery by app**: "You book a delivery app, such as Grab or PassApp, for each order. TeleCart does not book it for you." | Pending | Pending | Pending |
| B3 | Delivery by store | Tick only **Delivery by store** and save; Home item **Pickup or delivery** done | Pending | Pending | Pending |
| B4 | Several methods | All three ticked, saved, reopened: all still ticked | Pending | Pending | Pending |
| B5 | Conditional fields | Untick Store pickup → location fields disappear; tick again → saved values return. Untick all three on a draft → it saves, "Choose at least one before your store can go live." and the checklist item is not done | Pending | Pending | Pending |
| B6 | No zones, fees or delivery times | No delivery area, fee or delivery time fields; with a delivery method ticked, the note "You confirm the delivery fee for each order…"; on the store with old areas: "2 delivery areas from earlier setup are kept but no longer used." | Pending | Pending | Pending |
| B7 | Save and reload | Every change survives closing and reopening; failed saves show an error and keep the entries | Pending | Pending | Pending |

#### Group C — Store and payment consistency

| # | Check | Expected | iOS | Android | Desktop |
|---|---|---|---|---|---|
| C1 | Settings isolation | On the account with two stores, give each different methods, return choice and acceptance; neither shows the other's | Pending | Pending | Pending |
| C2 | Store switching | Switching stores changes every screen to the chosen store; the choice is kept after reopening | Pending | Pending | Pending |
| C3 | Compatible payment methods | With only **Cash at pickup** enabled and pickup off, Home item **A payment method customers can use** is not done; turning pickup on makes it done (same for Cash on delivery with a delivery method) | Pending | Pending | Pending |
| C4 | Existing payment settings kept | Earlier payment settings unchanged; bank transfer changes still ask for the password and go under review | Pending | Pending | Pending |
| C5 | Publication readiness | Checklist shows the simplified items (policies accepted, return preference, pickup or delivery, seller details) and a count from the server; no item promises publication | Pending | Pending | Pending |
| C6 | Website consistency | **Not possible in this environment** (no seller website; the development website uses the development database). Covered by automated tests (IMP-020 §12); a manual check needs a session with both clients on one database | Not run | Not run | Not run |

#### Group D — Telegram experience

| # | Check | Expected | iOS | Android | Desktop |
|---|---|---|---|---|---|
| D1 | English and Khmer | New screens switch fully; no keys or cut text; Khmer provisional (OI-055) | Pending | Pending | Pending |
| D2 | Light and dark | Readable in both Telegram themes | Pending | Pending | Pending |
| D3 | Navigation and back button | Telegram back button returns from Policies and How customers get orders to Home; no dead ends | Pending | Pending | Pending |
| D4 | Safe areas and keyboard | Nothing hidden behind the notch, home bar or keyboard; fields scroll into view | Pending | Pending | Pending |
| D5 | Action buttons | Checkboxes, radio buttons and Save buttons easy to tap; Save disabled while saving | Pending | Pending | Pending |
| D6 | Close and reopen | Reopening returns signed in to the same store | Pending | Pending | Pending |

#### Group E — Publication protection

| # | Check | Expected | iOS | Android | Desktop |
|---|---|---|---|---|---|
| E1 | Cannot publish | With the checklist incomplete, no publish action is available or it is refused with the missing items: seller verification, policies accepted, usable payment method, usable fulfillment method, at least one product for sale, legal approval | Pending | Pending | Pending |
| E2 | Legal gate survives | Even with every seller item done, **TeleCart legal approval** stays waiting and the store stays a draft. Do not publish a real store | Pending | Pending | Pending |

Commands (no tunnel or messaging is opened unless named):

```
scripts/seller-test.sh status
scripts/seller-test.sh seed-policies              # already done 2026-12-23; safe to repeat
scripts/seller-test.sh tunnel-start --confirmed   # when you start; set the printed URL in BotFather
# messaging is not needed for this session
scripts/seller-test.sh tunnel-stop
scripts/seller-test.sh down                       # data kept
```

### 6.4e Products, categories and stock real-device checklist (PROMPT-014C)

**Not executed.** Owner observations per client only; browser runs and Playwright WebKit do not count. Synthetic products only, on a draft store; do not publish. No photo is added from Telegram (OI-076); existing photos added on the website may be shown.

| # | Check | Expected | iOS | Android | Desktop |
|---|---|---|---|---|---|
| P1 | Tabs | With a store: Home, Products, Stock, Store; Account from Telegram's settings button (⋯ menu), Home and Store | Pending | Pending | Pending |
| P2 | Empty list | Products shows "No products yet" and one add button | Pending | Pending | Pending |
| P3 | Save draft | Name, price, quantity → **Save draft** → "Saved as a draft. Customers do not see it."; badge Draft | Pending | Pending | Pending |
| P4 | Add to store | **Add to store** with a price → badge In store; with price 0 it stays a draft and says why | Pending | Pending | Pending |
| P5 | Validation | No name, or a price with 3 decimals (USD) or decimals (KHR): message under the field, nothing saved | Pending | Pending | Pending |
| P6 | Double tap | Tapping Save twice quickly creates one product | Pending | Pending | Pending |
| P7 | Edit | Change name, price, category; leave with unsaved changes → asked to confirm; reopen → saved values | Pending | Pending | Pending |
| P8 | Categories | Store → Categories: create, add a subcategory, rename, assign to a product, filter the list by it; removing a category in use is refused with a reason | Pending | Pending | Pending |
| P9 | Options | Has options → Size S, M, L (template) → price and stock per option → save; product shows a price range | Pending | Pending | Pending |
| P10 | Option edit | Change one option's price, SKU code and availability | Pending | Pending | Pending |
| P11 | Stock change | Stock → Change: New stock arrived +5, Sold outside TeleCart −2; numbers update; history lists both | Pending | Pending | Pending |
| P12 | Below reserved | A removal larger than available is refused before sending | Pending | Pending | Pending |
| P13 | Hide and show | Hide from store → Hidden; Show again → In store | Pending | Pending | Pending |
| P14 | Archive | Archive permanently asks for confirmation; afterwards the product is under Archived and cannot be edited | Pending | Pending | Pending |
| P15 | Store switching | Products and stock of store 1 never appear under store 2 | Pending | Pending | Pending |
| P16 | Search and pages | Search finds a product by name; "Show more" loads the next page | Pending | Pending | Pending |
| P17 | Website | Product created in the app appears on the seller website and the other way round (needs a session where both use one database; not possible in the isolated environment) | Not run | Not run | Not run |
| P18 | Khmer, themes, back button, keyboard | Every new screen in Khmer and English, light and dark; back button one level up; fields not hidden by the keyboard; tab bar never covers Save | Pending | Pending | Pending |
| P19 | Photo placeholder | Products without photos show the placeholder; the add screen says photos come later | Pending | Pending | Pending |

### 6.4f Consolidated deferred manual checks (2026-12-23)

Everything still waiting for a person on a real Telegram client. Owner-reported results so far: PROMPT-014A (iOS, Desktop; IMP-017), PROMPT-014B (11 areas, §6.4c-1) and PROMPT-014B.1 (46 checks on one client, IMP-023 §1).

| Source | Still deferred |
|---|---|
| PROMPT-014A (§6.4b) | Android throughout; the remaining OI-076 seller checks |
| PROMPT-014B (§6.4c) | Android throughout; published-store sharing (check 22, needs an authorized published fixture); second-client confirmation of the owner-reported areas |
| PROMPT-014B.1 (§6.4d) | A1, A2, A7, B2–B7, C1–C6 (C6 needs a shared-database session), D2–D6 and the English part of D1, E1–E2 server-side refusal; every Android and second-client result |
| PROMPT-014C (§6.4e) | P1–P19 on every client (P17 needs a shared-database session) |
| PROMPT-015 (§6.4g) | S1–S15 on every client; needs an authorized published synthetic store and a customer Mini App session |
| PROMPT-016A (§6.4h) | C1–C13 on every client; needs an authorized published synthetic store and a customer Mini App session; C13 also needs test-bot messaging on |
| OI-076 photo session (§6.3, §6.3b) | U1–U8 on iOS, Android and Desktop; gates every Telegram upload |
| Native Khmer review (OI-055) | All Khmer text, including the new catalog and storefront strings |

### 6.4g Customer storefront and cart real-device checklist (PROMPT-015)

**Not executed.** Needs a customer Mini App session on a real Telegram client with a **published synthetic store**. Publication is legally gated (OI-019), so this needs either an owner-authorized test fixture on an isolated database (as the automated tests use) or a session after legal approval; the isolated seller test environment has no customer route today. Browser runs and Playwright WebKit do not count. Synthetic data only.

| # | Check | Expected | iOS | Android | Desktop |
|---|---|---|---|---|---|
| S1 | Open the store link | Store card with name, logo or initial, "Ordering opens soon"; Store · Cart bar; no second header | Pending | Pending | Pending |
| S2 | Categories and pages | Category chips filter the grid; subcategory chips appear; "Show more products" loads more | Pending | Pending | Pending |
| S3 | Search and filters | Search by name; In stock filter; "No products found" with Clear filters | Pending | Pending | Pending |
| S4 | Product | Photos (or placeholder), price or "From", description; Previous/Next photo | Pending | Pending | Pending |
| S5 | Options | Choosing size and colour resolves one option; sold-out values are struck through and cannot be chosen | Pending | Pending | Pending |
| S6 | Add to cart | Telegram's bottom button (or the in-page button) adds; a quick double tap adds once; the cart count updates | Pending | Pending | Pending |
| S7 | Cart | Steppers, Remove, Empty cart with confirmation; subtotal; "Delivery: Confirmed by the store"; Checkout disabled with the explanation | Pending | Pending | Pending |
| S8 | Close and reopen | Closing Telegram and opening the store again keeps the cart | Pending | Pending | Pending |
| S9 | Two stores | A second store has its own, separate cart | Pending | Pending | Pending |
| S10 | Seller changes | After the seller changes a price or lowers stock, the cart explains it (old → new price; "Only n available") | Pending | Pending | Pending |
| S11 | Hidden product | A product the seller hides disappears from the store and shows "No longer available" in the cart | Pending | Pending | Pending |
| S12 | Unavailable store | A draft or suspended store shows "This store is not open yet" | Pending | Pending | Pending |
| S13 | Store information | Return choice "within 7 days after your order is completed", delivery methods without fees, pickup location, contact; rules marked as test text | Pending | Pending | Pending |
| S14 | Khmer, themes, back button, keyboard, safe areas | Every new screen in Khmer and English, light and dark; back returns to the filtered list; search field not hidden by the keyboard; the Store · Cart bar and bottom button never cover content | Pending | Pending | Pending |
| S15 | Network | Losing the connection shows a recoverable error; reconnecting reloads | Pending | Pending | Pending |

### 6.4h Checkout and order requests real-device checklist (PROMPT-016A)

**Not executed.** Same preconditions as §6.4g (a published synthetic store on an isolated database, customer Mini App session). C11 needs the seller signed in to the Seller Mini App on the same database; C13 needs the seller's bot link and test-bot messaging switched on for the session only (`scripts/seller-test.sh messaging-on`, then `messaging-off`). Browser runs and Playwright WebKit do not count. Synthetic data only.

| # | Check | Expected | iOS | Android | Desktop |
|---|---|---|---|---|---|
| C1 | Continue to checkout | From the cart, "Continue to checkout" opens Checkout; as a guest it asks to open the store from Telegram | Pending | Pending | Pending |
| C2 | Store pickup | Pickup location and instructions shown; no address field; "No delivery fee" and a total | Pending | Pending | Pending |
| C3 | Contact details | Name and phone prefilled from the last order; phone hint says it is not verified | Pending | Pending | Pending |
| C4 | Delivery by app and by store | Address required (message if empty); app name only for delivery by app; keyboard does not hide the field | Pending | Pending | Pending |
| C5 | Payment preference | Only cash at pickup for pickup, cash on delivery for delivery; "You do not pay now" | Pending | Pending | Pending |
| C6 | Review | Items, quantities, subtotal; delivery shows "Seller will confirm" and no total | Pending | Pending | Pending |
| C7 | Price changed meanwhile | After the seller changes a price, Confirm shows "A price changed" and the new price; nothing is sent | Pending | Pending | Pending |
| C8 | Send once | A quick double tap sends one request; "Order requested", "Awaiting seller confirmation", deadline in Cambodia time | Pending | Pending | Pending |
| C9 | Paused store | A paused store keeps the cart but "Continue to checkout" is disabled with an explanation | Pending | Pending | Pending |
| C10 | My orders | The request appears under My orders; close and reopen Telegram, it is still there; back button returns to the list | Pending | Pending | Pending |
| C11 | Seller view and stock | Seller Home shows "1 request waiting for you"; the read-only detail shows items, contact and address; Stock shows the units reserved | Pending | Pending | Pending |
| C12 | Cancel | "Cancel order request" asks for confirmation; afterwards "You cancelled this request"; the seller's stock is released | Pending | Pending | Pending |
| C13 | Seller notice | The seller's bot receives one message with reference, items, subtotal, method and "fee to be confirmed", no phone or address, and no accept or decline buttons | Pending | Pending | Pending |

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
| 1.2.0 | 2026-12-21 | TASK-014A.1 | §6.4a isolated test environment and owner steps; §6.4b real-device checklist (all pending). |
| 1.3.0 | 2026-12-21 | TASK-014A.2 | §6.4b session 1 owner results (iOS and Desktop, not itemised), row 14 account separation; §6 and §6.4a status; Android and photo test still pending. |
| 1.4.0 | 2026-12-21 | PROMPT-014B | §6.4a step 3 isolated messaging session; §6.4c 28-item store checklist by client (not executed). |
| 1.5.0 | 2026-12-22 | TASK-014B.1 | §6.4c-1 owner-reported PROMPT-014B results (client not itemised; checklist not accepted; policy and delivery feedback as CR-014B-01 and CR-014B-02); §6.4d 16-item PROMPT-014B.1 checklist with commands (not executed). |
| 1.5.1 | 2026-12-23 | PROMPT-014B.1 resume | §6.4d readiness note and item 9 (conditional fields), 17 items; §6.3 photo session reviewed. |
| 1.6.0 | 2026-12-23 | PROMPT-014B.3 | §6.4d regrouped into groups A–E with actual screen text and environment state; §6.3b upload feasibility result sheet. |
| 1.7.0 | 2026-12-23 | PROMPT-014C | §6.4e products, categories and stock device checklist (P1–P19); §6.4f consolidated deferred manual checks, including the owner-reported PROMPT-014B.1 results (IMP-023 §1). |
| 1.8.0 | 2026-12-23 | PROMPT-015 | §6.4g customer storefront and cart device checklist S1–S15 (not executed); §6.4f updated. |
| 1.9.0 | 2026-12-24 | PROMPT-016A | §6.4h checkout and order-request device checklist C1–C13 (not executed); §6.4f updated. |
