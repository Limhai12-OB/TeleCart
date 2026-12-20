# TeleCart — Concept C: Modern Premium Commerce

| Attribute | Value |
|---|---|
| Document ID | PDV2-004 |
| Version | 1.1.0 |
| Status | **Approved by the owner on 2026-12-20 (PROMPT-012.2, DD-01)** as the visual direction for TeleCart. Checkpoint A closed. The final values and rules are in the [Design System V2 specification](DESIGN_SYSTEM_V2_SPECIFICATION.md) and [token specification](DESIGN_TOKEN_SPECIFICATION.md), which take precedence over the preliminary foundations in this document (for example the focus ring and control border corrections, DD-10). |
| Last updated | 2026-12-20 |
| Task | TASK-012.1 (PROMPT-012.1); approval recorded in TASK-012.2 |
| Related | [Design direction concepts A and B](DESIGN_DIRECTION_CONCEPTS.md), [Design decision register](DESIGN_DECISION_REGISTER.md), [Figma workspace index](FIGMA_WORKSPACE_INDEX.md) |

## 1. Summary

The owner reviewed Concepts A and B at Checkpoint A. Neither was approved: both felt dated and too plain. Concept C combines A's simplicity and Telegram-native behaviour with B's commerce focus and stronger identity, in a contemporary visual language:

- neutral, slightly warm surfaces;
- product photography as the main visual material;
- confident type with clear weight contrast;
- TeleCart blue used only where it means "act here".

Concepts A and B are preserved unchanged on their own canvas page.

**Recommendation: adopt Concept C as the visual direction (DD-01)**, together with the proposals DD-07 to DD-09 listed in §7. Nothing beyond Checkpoint A has started.

## 2. Where to see it

| Item | Location |
|---|---|
| Design canvas, page "Concept C — Modern premium" (private to the owner until shared) | https://claude.ai/artifact/SmbrHRizXWdLP38gd9Psfx |
| Individual high-resolution previews (2×, JPEG) | [`concepts/previews/`](concepts/previews/) |
| Artboard sources | [`concepts/`](concepts/) (`C-*.dc.html`) |
| Original sample imagery (SVG) | [`concepts/assets/`](concepts/assets/) |
| Generator for the artboards | [`concepts/generator/`](concepts/generator/) |

Figma is still not available in this environment (OI-077, DD-04).

| # | Screen | Preview |
|---|---|---|
| 1 | Seller Mini App — Home | [C-SellerHome.jpg](concepts/previews/C-SellerHome.jpg) |
| 2 | Seller Mini App — Add product | [C-AddProduct.jpg](concepts/previews/C-AddProduct.jpg) |
| 3 | Seller Mini App — Product list | [C-ProductList.jpg](concepts/previews/C-ProductList.jpg) |
| 4 | Customer — Store home | [C-Storefront.jpg](concepts/previews/C-Storefront.jpg) |
| 5 | Customer — Product details | [C-ProductDetail.jpg](concepts/previews/C-ProductDetail.jpg) |
| 6 | Seller website — Products (1440) | [C-ProductsDesktop.jpg](concepts/previews/C-ProductsDesktop.jpg) |
| 7 | Administrator — Seller verification (1440) | [C-AdminVerification.jpg](concepts/previews/C-AdminVerification.jpg) |
| 8a | Home — English, dark | [C-SellerHome-dark.jpg](concepts/previews/C-SellerHome-dark.jpg) |
| 8b | Home — Khmer, light | [C-SellerHome-km.jpg](concepts/previews/C-SellerHome-km.jpg) |
| 8c | Home — Khmer, dark | [C-SellerHome-km-dark.jpg](concepts/previews/C-SellerHome-km-dark.jpg) |
| 8d | Store home — English, dark | [C-Storefront-dark.jpg](concepts/previews/C-Storefront-dark.jpg) |
| — | Preliminary foundations (palette, type, spacing, buttons, controls, navigation, product cards, status, feedback, motion) | [C-Foundations.jpg](concepts/previews/C-Foundations.jpg) |
| — | Micro-interactions (interactive on the canvas only) | `C-Interactions.dc.html` |

The previews were rendered with the repository's Playwright from the artboard sources, using local copies of the images. The interactive artboard has no static preview because it depends on the canvas runtime.

## 3. Design rationale

| Principle | How Concept C applies it |
|---|---|
| Lead with the task, not the dashboard | Seller home opens with "2 new orders need your attention", the two orders and their next action. Store setup is one progress line, product creation is one row, and the business summary is one figure with a 7-day bar chart. No metric tiles |
| Photography carries the brand of each store | Square and 4:5 product images, a store cover and a seller logo. The TeleCart frame stays neutral so every seller's products look good inside it |
| Blue means "act here" | Brand blue `#1E5AA8` appears only on primary buttons, the active navigation item, selection and links. There are no large blue surfaces, so B's brand band and navy sidebar are gone |
| Hierarchy through type, not boxes | Display 30/36 bold with tight tracking, secondary lines in a lighter grey of the same size, tabular prices. Groups are separated by space and hairlines. Cards are used only where an object is tappable as a whole |
| Native inside Telegram, not a Telegram settings page | Telegram's header and buttons are kept, with the header matched to the app background. TeleCart content uses its own type scale, a floating tab bar and pill buttons, so it does not look like grouped settings rows |
| Calm, purposeful motion | Press scale, selection cross-fade, cart badge bump, "Saved" confirmation and a sliding tab pill (§6). All are removed or simplified when the device asks for reduced motion |
| Same system, three densities | Mobile (comfortable), seller website (inset workspace, 14 px table text) and administrator (13 px, monochrome, data-first) |

### Meaningful differences from A and B (not just colour)

1. **Structure of Home.** A was a settings-style list and B a stack of tiles. C has a single attention hero with inline order rows, then progressive sections.
2. **Navigation.** A floating tab bar with a tinted active pill replaces the flat bar. On tab roots the Telegram bottom button is not shown, so two bars never stack (DD-07).
3. **Add product.** The photo comes first as a large cover tile next to an "Add photos" target. Name, price and stock sit in one grouped field block. Options are a single switch with a plain-language explanation, and "More details" previews its contents as chips.
4. **Storefront.** An editorial store header (cover, logo, one-line description, delivery and pickup facts), a rounded search, category chips, a "New this week" section and a 4:5 product grid with availability labels.
5. **Customer product page.** A gallery, then name, price and availability. Colour is chosen with named swatches and size with chips; a sold-out size is crossed out and disabled. The single primary action shows the price.
6. **Seller website.** A light sidebar on the canvas colour and an inset rounded workspace (no full-height blue rail). A compact table with 40 px photos, inline stock and status tags, and a detail panel with stock by option. Filters are a segmented control plus dashed "add filter" chips.
7. **Administrator.** The same system in a restrained form: monochrome primary buttons, masked personal data, a checks list, a private-evidence link, history, and the MFA and audit notice next to the decision buttons.

## 4. Sample store and data

The sample store is "Sokha Crafts", handmade goods from Cambodian makers. Its products: Indigo cotton T-shirt $12.00 (6 options, 48 in stock), Rattan round bag $24.00 (2 left), Silk krama scarf $9.50, Celadon tea cup $7.00, Palm sugar 500 g $4.50 (sold out), Coconut soap set $6.00 (draft), Lotus soy candle $11.00 (hidden), Seagrass market basket $16.00, and three more on the website screen. Orders #1041 and #1042 belong to customers "Vanna" and "Dara". The administrator queue uses invented shop names.

**All names, prices, orders and references are synthetic.** The product images are **original synthetic illustrations** drawn for this task (SVG, in `concepts/assets/`). They are not photographs, not stock images and not copied from any source, so no licence question arises. Before usability sessions they should be replaced with commissioned or seller-provided photography (DD-09).

## 5. Colour, type and contrast

Light: canvas `#F6F6F4`, surface `#FFFFFF`, line `#E7E7E4`, ink `#111113`, ink-2 `#5B5B63`, ink-3 `#6E6E77`, brand `#1E5AA8`, brand-soft `#EAF1FB`, success `#127A3D`, warning `#A65A00`, error `#B42318`.
Dark (its own palette, not an inversion): canvas `#0C0C0F`, surface `#15151A`, raised `#1D1D24`, line `#2A2A33`, ink `#F2F2F4`, ink-2 `#A6A6B0`, brand button `#2D6CD2`, brand text `#8CB6FF`, success `#6EE7A0`, warning `#F5C451`, error `#F87171`.

| Pair | Ratio (WCAG formula) |
|---|---|
| ink on canvas | 17.43:1 |
| ink-2 on canvas | 6.22:1 |
| ink-3 on white | 5.05:1 |
| ink-3 on canvas | 4.67:1 |
| white on brand | 6.81:1 |
| brand on brand-soft | 5.99:1 |
| success / warning / error on their tinted backgrounds | 4.87:1 / 4.68:1 / 5.75:1 |
| Dark: white on brand button | 5.02:1 |
| Dark: brand text on surface | 8.88:1 |
| Dark: ink-2 on surface | 7.54:1 |

All listed pairs pass WCAG AA for normal text. This does not prove the designs accessible: no screen-reader, keyboard or user testing has been done. The sky accent `#229ED9` is used only for focus rings, never for text.

Type: Inter and Noto Sans Khmer (already bundled). Khmer uses line height of at least 1.6, no negative tracking and headings 2–4 px smaller. Every Khmer sample wrapped without truncating important text. The longest Khmer labels ("ការបញ្ជាទិញ" in the tab bar, the setup next step) fit at 390 px.

## 6. Micro-interactions

| Interaction | Behaviour | Duration | Reduced motion |
|---|---|---|---|
| Button press | Scale 0.97 and darken | 120 ms | Colour change only |
| Selection | Fill and border cross-fade | 150 ms | Instant |
| Add to cart | Label becomes "Added", cart badge +1 with one bump, toast | 200 ms; toast 2 s | No bump |
| Update stock | Value changes; "Saved" for 2 s | 240 ms | Instant |
| Save product | Progress, then check, then back to list | Until the server replies, then 600 ms | Static check |
| Switch tab | Active pill moves; content does not animate | 180 ms | Pill jumps |
| Bottom sheet | Slides up; backdrop fades | 240 / 180 ms | Fade only |

Try them on the `C-Interactions` artboard. Telegram haptic feedback is documented by Telegram but has not been checked on devices.

## 7. Comparison of Concepts A, B and C

Ratings are the designer's judgement, from 1 (weak) to 5 (strong). They are not measured and must be validated in sessions with sellers (RD-L08).

| Criterion | A | B | C | Notes |
|---|---|---|---|---|
| Visual modernity | 2 | 3 | 5 | A reads as a settings page; B as a 2018-era branded app; C uses contemporary type, space and surfaces |
| Brand personality | 2 | 4 | 4 | B is louder; C expresses the brand through restraint, the blue action colour and the mark |
| Visual craftsmanship | 2 | 3 | 5 | C has consistent radii, a hairline system, tabular figures and considered states |
| Ease of use | 4 | 3 | 5 | C puts the next action first; A is simple but undirected; B has more to read |
| Mobile experience | 4 | 3 | 5 | Floating tab bar, ≥ 44 px targets, one primary action per screen, no stacked bars |
| Commerce experience | 2 | 4 | 5 | C's storefront and product page lead with imagery, availability and price |
| Khmer compatibility | 4 | 2 | 4 | A and C give Khmer room. C's large Khmer headings are heavy and need native review |
| Accessibility (design level) | 3 | 4 | 4 | C's palette passes AA. A relied on Telegram colours that failed AA. Not tested with users |
| Implementation complexity (5 = simplest) | 5 | 3 | 3 | C needs a floating tab bar, an image-first card, a photo tile and sheet patterns. Most reuse existing `@telecart/ui` tokens and components |
| Telegram compatibility | 5 | 3 | 4 | C keeps Telegram's header and buttons and matches header colour (documented, unverified); it does not imitate Telegram's own UI |

**Recommendation: Concept C.** It scores highest overall, answers the owner's feedback (more modern, more premium, still simple), and keeps A's strengths: one primary action, Telegram buttons, and room for Khmer. Its extra implementation cost is moderate, because the token names of the existing system can be kept and remapped.

## 8. Design proposals raised by Concept C (owner decision needed)

| ID | Proposal | Why | Affects |
|---|---|---|---|
| DD-07 | On tab-root screens (Home, Products, Stock, Orders; customer Store, Cart, My orders) do **not** show the Telegram bottom button. The primary action sits in the content instead ("Review orders", "+ Add"). The bottom button is used on task screens (add product, product, cart, checkout) | Avoids stacking a tab bar and a bottom button (~140 px). **This differs from the draft PRV-012A §2**, where Home's primary action is the bottom button, and needs owner approval | NAV_SELLER_MINI_APP, NAV_CUSTOMER_MINI_APP |
| DD-08 | Seller website and admin use a light sidebar on the canvas colour and an inset rounded workspace | Replaces the heavy-sidebar template look | NAV_SELLER_WEBSITE, NAV_ADMIN_WEBSITE (layout only) |
| DD-09 | Design samples use original synthetic illustrations. Real photography (commissioned, or with seller permission) before usability sessions | Legal certainty now; realism later | Prototype content |

DD-02 (TeleCart blue on primary actions) and DD-06 (theme mapping) are applied in C as proposed. DD-03 (customer store imagery) is applied as cover plus 4:5 photos.

## 9. Known limitations

- Not Figma (OI-077). The artboards are HTML design components on a claude.ai canvas: editable, but without Figma variables or variants.
- Static comps plus one interactive micro-interaction artboard. No end-to-end prototype flows yet (Batch L).
- Product images are illustrations, not photography.
- Khmer is provisional and machine-drafted; native review is required (RD-K07). Khmer weekday labels were omitted from the chart until reviewed.
- Telegram theme colours, header colour matching, bottom-button colour overrides and haptics are documented by Telegram but not verified on devices (OI-076 checklist).
- Contrast is calculated from colour values. No screen-reader, keyboard, zoom or user testing has been done.
- Only representative screens exist. The full screen set waits for Checkpoint A approval.
- The "Synthetic" disclaimer appears on the admin screen. All other screens use synthetic data without a visible disclaimer.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-20 | TASK-012.1 | Concept C designs, rationale, three-way comparison, preliminary foundations, proposals DD-07 to DD-09. |
| 1.1.0 | 2026-12-20 | TASK-012.2 | Status: approved by the owner (DD-01); superseding specifications linked. |
