# TeleCart — Manual Browser and VoiceOver Checklist

| Attribute | Value |
|---|---|
| Document ID | IMP-015 |
| Version | 1.0.0 |
| Status | Draft — Pending Product Owner Review |
| Execution status | **Not executed.** No step below has been performed on Safari or with VoiceOver |
| Last updated | 2026-12-20 |
| Task | TASK-013.2 (PROMPT-013.2 §7) |
| Related documents | [Manual Verification Requirements](MANUAL_VERIFICATION_REQUIREMENTS.md) (MV-01, MV-07), [Automated Test Execution Guide](AUTOMATED_TEST_EXECUTION_GUIDE.md), [QA Defect Register](QA_DEFECT_REGISTER.md) |

## 1. Why this is manual

- **Playwright WebKit is not Safari.** The automated cross-browser check (`frontend/e2e/cross-browser/run.sh`) uses the WebKit build for Linux in the Playwright container. Safari adds its own keyboard settings, focus behaviour, autofill, toolbars, zoom and privacy rules. A passing WebKit run does not verify Safari on macOS or iOS.
- **Automated accessibility checks are not a screen reader test.** axe-core and the keyboard tests check names, roles, focus and live regions in the page. They do not show what VoiceOver says, in which order, or whether it makes sense.
- Telegram's own in-app browser is a separate check (MV-01).

## 2. Before you start

1. Use synthetic accounts and data only. Never photograph or record the administrator QR code, setup key or recovery codes.
2. On the Mac, use the local apps: seller `http://localhost:3001`, administrator `http://localhost:3002`, customer `http://localhost:3000`.
3. An iPhone cannot open `localhost` of the Mac, and the development servers listen on the Mac only. Use the iOS Simulator on the same Mac, or postpone the iPhone rows until a test address exists. Record which one was used; the Simulator is not a physical device. Only the customer app has a tunnel procedure (TD-020).
4. Use a seller with one store and one product with stock, and an administrator account with an authenticator app.
5. Set the app language to English for the expected texts below. Repeat rows marked **KM** in Khmer.
6. VoiceOver: macOS `Cmd+F5` on/off, `VO` = `Ctrl+Option`, `VO+Right` next item, `VO+Space` activate. iOS: Settings → Accessibility → VoiceOver; swipe right for the next item, double-tap to activate.
7. The wording and order of announcements differ between versions. Judge whether the name, the role and the message are there, not the exact sentence.

Record for every row: **Pass**, **Fail** or **Blocked**, with a short note. A failure also goes to the [QA Defect Register](QA_DEFECT_REGISTER.md).

| Run information | Safari on macOS | Safari on iOS |
|---|---|---|
| Date and tester | | |
| Device (or Simulator) | | |
| System and Safari version | | |
| TeleCart commit | | |

## 3. Safari on macOS

Safari moves with Tab only between fields and lists by default. Run SM-02 to SM-05 with **Settings → Advanced → Press Tab to highlight each item on a webpage** turned on, then repeat SM-04 with it turned off.

| ID | Steps | Expected result | Result | Note |
|---|---|---|---|---|
| SM-01 | Open the seller app, type a wrong password, press Return. Then sign in correctly, reload the page | "The username or password is incorrect."; the username stays. After sign-in the reload keeps you signed in | | |
| SM-02 | Start at the address bar, use only Tab, Shift+Tab, Return and Space: sign in, open Products, open a product | Every stop shows a visible focus ring; nothing is skipped or trapped | | |
| SM-03 | Change the product name, then choose "Back to products" | "Leave without saving?" opens; Tab stays inside; Escape closes it; the change is still there | | |
| SM-04 | Stock: **click** "Adjust" with the mouse, then press Escape. Repeat, opening it with the keyboard | Focus starts on "Type of change", stays inside, and returns to the same "Adjust" button both times. Safari does not focus a button that is clicked, so check the mouse case carefully | | |
| SM-05 | Add a product with a photo, save, edit the price, save again | "Photo uploaded.", "Product saved."; the photo is not distorted | | |
| SM-06 | Stock: adjust with type Restock, quantity 5 and a reason | "Stock updated."; the row and Stock history show the change | | |
| SM-07 | More than 10 minutes after signing in, change the recovery email in Security | "Confirm it is you" opens with focus in Password; the change is saved only after the right password | | |
| SM-08 | Administrator: sign in with password and authenticator code. More than 5 minutes later open a seller, enter a reason and choose Restrict (synthetic seller) | A code is asked for; the prompt names the decision and the seller; nothing changes until the code is accepted | | |
| SM-09 | Zoom to 200% (`Cmd +`) on sign-in, the product editor, Stock and a payment review. **KM** | No sideways page scrolling, no cut or overlapping text; Khmer marks above and below letters are complete | | |
| SM-10 | System Settings → Accessibility → Motion → Reduce motion on; open the stock dialog | The dialog appears without sliding | | |
| SM-11 | Let Safari fill in the saved password and the one-time code | The values are accepted; icons do not cover the text | | |
| SM-12 | Customer app: open `/s/<store link name>` | The store page, or "This store link is not open, or the store has closed." for a draft store | | |

## 4. Safari on iOS

| ID | Steps | Expected result | Result | Note |
|---|---|---|---|---|
| SI-01 | Seller sign-in, wrong then right password. Tap into each field | Error as in SM-01; the page does not zoom in when a field is tapped; the keyboard does not cover the field | | |
| SI-02 | Open the Menu, then Products, then Menu again and close it | The page behind does not scroll; the menu closes after navigation | | |
| SI-03 | Add a product; choose a photo from the camera and from the library | Both sources are offered; "Photo uploaded." | | |
| SI-04 | Stock: open "Adjust", type a quantity, scroll inside the dialog, save | A number keyboard; the Save button can be reached above the keyboard; "Stock updated." | | |
| SI-05 | Security: confirm a recovery email change more than 10 minutes after sign-in | As SM-07 | | |
| SI-06 | Administrator sign-in with code autofill | The code is offered or can be pasted; sign-in works | | |
| SI-07 | Turn the phone sideways on the product editor and Stock | Nothing under the notch or the home indicator; no sideways page scrolling | | |
| SI-08 | Settings → Display → Text Size at the largest, and Safari page zoom 200%. **KM** | Text wraps; no control is lost | | |
| SI-09 | Customer app store page in light and dark mode. **KM** | Readable in both; the language button works | | |

## 5. VoiceOver

Run on macOS Safari first, then on iOS. Keep the screen curtain on (`VO+Shift+Fn+F11`; on iOS triple-tap with three fingers) for at least VO-01 and VO-05.

| ID | Steps | Expected announcement or result | macOS | iOS | Note |
|---|---|---|---|---|---|
| **VO-01 Seller sign-in** | | | | | |
| 01a | Open the seller app; list the headings (`VO+U`) | One main heading "Sign in to your seller account" | | | |
| 01b | Move through the form | "Username", edit text, required; "Password", secure text, required; "Show password", button; "Remember this device for 30 days", checkbox, unchecked; "Sign in", button | | | |
| 01c | Submit a wrong password | "The username or password is incorrect." is spoken without moving | | | |
| **VO-02 Product editor** | | | | | |
| 02a | Open a product; move through the fields | Every field has its name, its hint and "required" where it is | | | |
| 02b | Type the price 2.505 | "Enter an amount with at most 2 decimals." is spoken; the field is announced as invalid | | | |
| 02c | Choose a photo; then save | "Photo uploaded." and "Product saved." are spoken | | | |
| 02d | Change the name, choose "Back to products" | "Leave without saving?", dialog, and its explanation; only the dialog can be read; after Escape VoiceOver is back on the link | | | |
| **VO-03 Stock** | | | | | |
| 03a | Move through the stock table | The table name, the column names, and which product each "Adjust" button belongs to | | | |
| 03b | Open "Adjust" | "Adjust stock:" with the product name, dialog; then "Type of change" | | | |
| 03c | Choose Lost and a quantity above the stock | "Not possible: stock cannot go below zero…" is spoken or is read with the field; "Save adjustment" is dimmed | | | |
| 03d | Save a Restock | "Stock updated." is spoken; VoiceOver is back on the row | | | |
| **VO-04 Administrator decision with a code** | | | | | |
| 04a | Sign in; at the second step enter a wrong code | "Authenticator code or recovery code", edit text, with the hint "Each code works only once."; then "The sign-in details are incorrect." | | | |
| 04b | Verification: open a seller | VoiceOver moves to the heading with the seller name | | | |
| 04c | More than 5 minutes after the last code, choose Approve or Reject | It is clear that a code is needed **and for which decision and seller**. The focus moves to the code field: check that "Confirm with your authenticator code to continue" is spoken as well | | | |
| 04d | Enter a correct code | The result is spoken; the new status can be read | | | |
| 04e | Repeat 04c and choose Cancel | Nothing changes; VoiceOver does not jump to the top of the page | | | |
| **VO-05 Customer entry** | | | | | |
| 05a | Open the customer app outside Telegram. **KM** | "Open a store link to start" as the main heading; "Browsing as a guest"; Khmer is read with the Khmer voice, if one is installed | | | |
| 05b | Open a store link | The store name as the main heading; its logo has a name; the sections can be reached by heading | | | |
| 05c | Open an unknown link | "This store link is not open, or the store has closed." | | | |

## 6. Outcome

| Part | Executed | Pass | Fail | Blocked | Tester and date |
|---|---|---|---|---|---|
| Safari on macOS (12) | 0 | — | — | — | Not executed |
| Safari on iOS (9) | 0 | — | — | — | Not executed |
| VoiceOver (19 steps, macOS and iOS) | 0 | — | — | — | Not executed |

This checklist is not a WCAG conformance evaluation.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-20 | TASK-013.2 | Initial checklist; not executed. |
