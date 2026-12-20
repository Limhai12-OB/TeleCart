# TeleCart — Design Direction Concepts (Checkpoint A)

| Attribute | Value |
|---|---|
| Document ID | PDV2-001 |
| Version | 1.0.1 |
| Status | Draft — reviewed by the owner 2026-12-20: **neither A nor B approved** (both felt dated and overly simple). Preserved for comparison; see [Concept C](CONCEPT_C_MODERN_PREMIUM.md) |
| Last updated | 2026-12-20 |
| Task | TASK-012 (PROMPT-012, Batch A) |
| Inputs | [Figma brief](../06-product-revision/FIGMA_DESIGN_BRIEF.md), [Design System V2 requirements](../06-product-revision/DESIGN_SYSTEM_V2_REQUIREMENTS.md), [IA V2](../06-product-revision/INFORMATION_ARCHITECTURE_V2.md), [Seller Mini App navigation](../06-product-revision/NAV_SELLER_MINI_APP.md), [Customer Mini App navigation](../06-product-revision/NAV_CUSTOMER_MINI_APP.md), [Seller website navigation](../06-product-revision/NAV_SELLER_WEBSITE.md), [Journey specification](../06-product-revision/SIMPLIFIED_USER_JOURNEY_SPECIFICATION.md), [Terminology guide](../06-product-revision/CONTENT_AND_TERMINOLOGY_GUIDE.md), [Telegram feasibility](../06-product-revision/TELEGRAM_FEASIBILITY_REPORT.md), [UX issue register](../06-product-revision/UX_ISSUE_REGISTER.md) |
| Related | [Design decision register](DESIGN_DECISION_REGISTER.md), [Figma workspace index](FIGMA_WORKSPACE_INDEX.md) |

## 1. Summary

Two visual directions were drawn on the same four representative screens: Seller Mini App home, Add product, Customer Mini App store home and Seller website products at 1440 px. Each also has a Khmer, dark-theme version of the seller home.

**Recommendation: Concept A (clean, Telegram-native)**, with one change taken from Concept B: primary actions use TeleCart blue, not Telegram's button colour (DD-02). Concept B's larger product photos are offered as an option for the customer store only (DD-03).

The full high-fidelity work (Batches B to N) does **not** start until the owner chooses a direction.

## 2. Where to see the concepts

| Item | Location |
|---|---|
| Interactive preview canvas (private to the owner until shared from claude.ai) | https://claude.ai/artifact/SmbrHRizXWdLP38gd9Psfx |
| Source of every artboard (HTML design components) | [`concepts/`](concepts/) in this folder |

These are **not Figma files**. No Figma integration is available in this environment (see [Figma workspace index](FIGMA_WORKSPACE_INDEX.md) and OI-077). The previews are design mock-ups only, not production code. They are not used by any application.

Artboards on the canvas:

| Artboard | Concept A file | Concept B file |
|---|---|---|
| Seller Mini App — Home (light, English), SM-03 | `Main.dc.html` | `B-SellerHome.dc.html` |
| Seller Mini App — Add product, SM-07 (F3) | `A-AddProduct.dc.html` | `B-AddProduct.dc.html` |
| Customer Mini App — Store home, CM-02 | `A-Storefront.dc.html` | `B-Storefront.dc.html` |
| Seller website — Products, 1440 × 900 | `A-ProductsDesktop.dc.html` | `B-ProductsDesktop.dc.html` |
| Seller home — Khmer, dark | `A-SellerHome-km-dark.dc.html` | `B-SellerHome-km-dark.dc.html` |

## 3. What both concepts share (fixed by approved decisions)

- The same screens, contents and actions. Only the visual direction differs.
- Telegram's own header, back button and bottom button. They are drawn grey or themed and marked as Telegram's, so the layout shows the real space left. No custom in-app header in the Mini Apps (PRV-012A §1).
- One primary action per screen in the Telegram bottom button. *Add to store* and *Save as draft* on Add product (RD-L03).
- Add product order: photo, name, price, stock. Then a yes/no question for options and a collapsed *More details* section (F3, UX-02, UX-11, AUD-02).
- A photo fallback line ("Photo won’t open? Send it to the TeleCart bot") because photo picking inside Telegram is unverified (OI-076).
- Bottom tabs: Home, Products, Stock, Orders. Store settings are reached from Home, not from a ninth tab (UX-01).
- Seller website: one-row top bar or sidebar, persistent store selector, table with a detail panel, no horizontal tabs (PRV-012C, UX-01, UX-10).
- Status shown with a symbol and words, never colour alone. Product-state words follow the terminology guide: *In store*, *Draft*, *Hidden from store*, *Sold out*.
- Existing brand: the TeleCart name, the shopping-bag mark with its gradient, primary blue `#1E5AA8`, and the Inter and Noto Sans Khmer fonts.
- Synthetic data only: "Sokha Crafts", made-up products, prices and a shortened link.

## 4. Concept A — Clean, minimal, Telegram-native

- Looks like part of Telegram. Uses white or Telegram-themed backgrounds, grouped rows separated by thin dividers, small grey section captions, no cards and no shadows.
- The Telegram header and bottom button keep the theme colours from the user's Telegram client.
- Seller home: store name with switcher, *Live* status, setup progress bar with two next steps, order rows, two sales figures and *Add product*.
- Add product: compact photo tiles, underlined fields, a segmented yes/no control, and a *More details* row.
- Customer store: small round logo, search, category chips, square product photos in two columns.
- Website: light sidebar, table with 36 px thumbnails, detail panel on the right.

## 5. Concept B — Commerce-forward, richer brand

- Uses more of the TeleCart identity. A blue brand band holds the store name. The Telegram header is coloured to match (`setHeaderColor`, documented by Telegram but not yet tested on real devices).
- Uses white cards on a pale background with soft shadows, and larger rounded shapes.
- Seller home: three summary tiles (new orders, today, 7 days), a setup ring, and a strip of product photos.
- Add product: a full-width photo area at the top, boxed fields and large option buttons.
- Customer store: cover photo, overlapping logo, 4:5 product photos with "Only 2 left" and "Sold out" labels.
- Website: navy sidebar with the store selector inside it, three summary tiles, the table inside a card, and a large image in the detail panel.
- The bottom button uses TeleCart blue (`MainButton.setParams`, documented but not yet tested on devices).

## 6. Comparison

| Criterion | Concept A | Concept B | Better |
|---|---|---|---|
| Usability for first-time sellers | One column of plain rows; everything on Home is a tap target with a clear label; nothing decorative to interpret | Summary tiles and ring add visual interest but also more things to read; the photo strip duplicates the Products tab | A |
| Visual consistency across the four apps | The same row, divider and caption pattern works in both Mini Apps, the website and the admin site | Cards, bands and tiles need more rules per surface; the admin site should not look like B's storefront | A |
| Seller accessibility | Larger effective text area; fewer low-contrast decorative surfaces. Risk: Telegram's default button colour is 4.13:1 with white text (see §7) | Brand blue main button is 6.81:1. Shadows and tints add low-contrast edges | Tie (A with DD-02 fixes A's risk) |
| Customer shopping experience | Clean and fast; square photos show more products per screen | Cover and 4:5 photos make products more attractive and the store more personal | B |
| Khmer readability | Full-width rows give Khmer room to wrap to a second line without breaking the layout | Fixed-width tiles and labels truncate or wrap awkwardly in Khmer ("៧ ថ្ងៃ" had to be shortened) | A |
| Implementation complexity | Close to the approved DS V2 requirements (list row, flat sections, DS2-01/03/14); few new components | Extra components (summary tile, ring, cover header, photo strip), header colouring and more visual-regression baselines | A |
| Telegram compatibility | Follows Telegram's theme and looks native in light and dark | Overrides header and button colours; looks branded but less native; colour overrides are documented but untested on devices | A |

Result: A is better on five criteria, B on one, and one is tied.

## 7. Measured colour contrast

Calculated with the WCAG 2.1 contrast formula. These checks alone do not prove accessibility compliance.

| Pair | Ratio | AA for normal text (4.5:1) |
|---|---|---|
| White on Telegram light button `#2481CC` (illustrative default) | 4.13:1 | Fails |
| White on Telegram dark button `#5288C1` (illustrative default) | 3.72:1 | Fails |
| Telegram light hint `#999999` on white (illustrative default) | 2.85:1 | Fails |
| White on TeleCart blue `#1E5AA8` | 6.81:1 | Passes |
| White on dark-theme primary `#2563C4` | 5.74:1 | Passes |
| Concept A muted text `#6D6D72` on white | 5.15:1 | Passes |
| Concept A dark muted `#8FA3B8` on `#17212B` | 6.28:1 | Passes |
| Concept B muted `#475569` on white | 7.58:1 | Passes |
| Warning `#B45309` / success `#15803D` on white | 5.02:1 / 5.02:1 | Passes |

The Telegram colours are illustrative defaults. Each user's client supplies the real values at runtime, and they differ by platform and theme. Conclusion: TeleCart should take only the background, text and secondary background from Telegram, and keep its own tokens for muted text and primary actions. This applies whichever concept is chosen.

## 8. Recommendation and reasoning

**Concept A**, adjusted as follows:

1. **Primary action colour (DD-02):** the bottom button and primary buttons use TeleCart blue in both themes, set through the documented MainButton parameters. Reason: Telegram's default button colours measured below AA, and the brand colour is kept. To be confirmed on real devices with the OI-076 checklist. Fallback: Telegram's own button colour if overriding proves unreliable.
2. **Customer store imagery (DD-03, optional):** use B's cover photo and 4:5 product photos in the customer store only, if the owner prefers a more shop-like look. Seller screens stay Concept A.

Why A: the main user is a non-technical seller working one-handed in Telegram. A looks native to Telegram, leaves room for longer Khmer text, needs fewer new components, and directly carries out the approved DS V2 requirements (flat sections, list rows, no nested cards). B's strengths are mostly on the customer side, which DD-03 can adopt without bringing B's extra seller-side elements.

## 9. Decisions requested at Checkpoint A

| ID | Question | Options | Recommended |
|---|---|---|---|
| DD-01 | Visual direction | A · B · other | A |
| DD-02 | Primary action colour inside the Mini Apps | TeleCart blue · Telegram theme button colour | TeleCart blue |
| DD-03 | Customer store imagery | A square photos · B cover + 4:5 photos | Owner preference; either fits A |
| DD-04 | Design tool, since Figma is not available here (OI-077) | Owner connects a Figma integration and repeats verification · Designer builds the Figma file from these specifications · Accept the claude.ai design canvas plus repository specifications as the design source of record | Owner decision |

Details and status: [Design decision register](DESIGN_DECISION_REGISTER.md).

## 10. Limitations

- Not Figma. No Auto Layout components, Figma variables or Figma prototypes exist yet (DD-04).
- Static comps. Only links and layout are drawn; no prototype interactions.
- No usability session, screen-reader test or real-device check was run.
- Khmer text is provisional and needs native review (RD-K07). Telegram's own header text ("Close") stays in the user's Telegram language.
- Telegram theme values are illustrative. Header and button colour overrides are documented by Telegram and unverified on devices.
- Product photos are drawn placeholders, not real photography.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-20 | TASK-012 | Two concepts, comparison, contrast measurements and recommendation for Checkpoint A. |
| 1.0.1 | 2026-12-20 | TASK-012.1 | Owner feedback recorded in the status; superseded as recommendation by PDV2-004. |
