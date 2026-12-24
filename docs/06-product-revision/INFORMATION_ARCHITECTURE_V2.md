# TeleCart — Information Architecture V2

| Attribute | Value |
|---|---|
| Document ID | PRV-012 |
| Version | 1.1.0 |
| Status | Draft — Pending Product Owner Review (input to Figma, PROMPT-012) |
| Last updated | 2026-12-19 |
| Task | TASK-011 (PROMPT-011, Batch G) |
| Source decisions | RD-L01 to RD-L08; [Telegram Seller Architecture](TELEGRAM_SELLER_ARCHITECTURE_PROPOSAL.md); ADR-033, ADR-034 |
| Related documents | [Seller Mini App navigation](NAV_SELLER_MINI_APP.md), [Customer Mini App navigation](NAV_CUSTOMER_MINI_APP.md), [Seller website navigation](NAV_SELLER_WEBSITE.md), [Administrator navigation](NAV_ADMIN_WEBSITE.md), [Journey specification](SIMPLIFIED_USER_JOURNEY_SPECIFICATION.md), [UI/UX audit](UI_UX_AUDIT_REPORT.md) |

## 1. Principles

1. **One job per screen.** Each screen has one primary action, placed in Telegram's bottom button inside the Mini Apps.
2. **Tasks, not data structures.** Navigation follows what sellers do (sell, add products, update stock, handle orders, share), not the database (attributes, SKUs, movements, disclosures).
3. **Progressive disclosure.** Essential fields first; "More details" for description, category, cost price, SKU code, second language, thresholds.
4. **Shallow navigation.** At most 4 bottom-tab destinations; every ordinary task reachable in ≤ 2 taps from Home.
5. **Telegram-native chrome.** Telegram back button, bottom button, theme and safe areas; no custom header rows in the Mini Apps.
6. **No dead ends or "Soon" items.** Unbuilt areas are absent, not disabled.
7. **No internal identifiers.** Never show issue IDs (OI-019), milestone names (IM1) or system states to sellers or customers.
8. **Same model everywhere.** The seller website uses the same destinations and names as the Seller Mini App, laid out for wide screens.
9. **Context separation.** Seller, customer and administrator surfaces have separate entry points, sessions and navigation (FR-AUTH-026).

## 2. Surfaces

| Surface | Users | Entry | Role |
|---|---|---|---|
| Customer Mini App | Customers | Store link `t.me/<bot>?startapp=s_<store>`; bot menu | Browse, cart, checkout, orders |
| Seller Mini App | Store owners | `t.me/<bot>/seller`; bot menu button "Manage my store"; notification buttons | All ordinary seller work (FR-STORE-025) |
| Seller website | Store owners (optional) | Web address, username and password (FR-AUTH-024) | Same tasks with wide-screen layouts; bulk work in later releases |
| Administrator website | Platform administrators | Private address, MFA | Review, moderation, safety, legal records |
| Bot chat | Everyone | Telegram | Notifications with buttons opening the right Mini App screen |

## 3. Seller Mini App — sitemap

```
Home ─┬─ Next steps (guided setup until published)
      ├─ Orders needing action (R1.0 order milestone)
      ├─ Sales summary (today / 7 / 30 days)
      └─ Share store (sheet: Share to Telegram · Copy link · QR code)
Products ─┬─ Product list (search, filter sheet)
          ├─ Add product (photo → name → price → stock → Add to store | Save as draft)
          └─ Product ─┬─ Edit details (More details expandable)
                      ├─ Options and variants (one step)
                      ├─ Photos
                      └─ Visibility: Show in store · Hide from store · Show again · Archive permanently (advanced)
Stock ─┬─ Stock list (product → variants inline, quick +/− and set)
       └─ Stock history (per product)
Orders ─┬─ Order list (to confirm, to pack, to deliver, done)   [R1.0 order milestone]
        └─ Order detail (actions: confirm payment, mark ready, delivered, cancel)
Store (from Home header or Settings) ─┬─ Store profile (name, logo, description, link)
                                      ├─ Payments (cash, KHQR, bank)
                                      ├─ Delivery and pickup
                                      ├─ Policies (returns)
                                      ├─ Business details and disclosures
                                      ├─ Categories
                                      └─ Publish / Unpublish
Account (Telegram settings button) ─┬─ Verification status
                                    ├─ Recovery email, password (for the website)
                                    ├─ Language
                                    ├─ Linked Telegram account
                                    └─ Switch store / Create store
```

Bottom tabs: **Home · Products · Orders · Stock** (order approved by RD-Q05, 2026-12-23). Store settings and account are secondary (Home header and Telegram settings button). Before the order milestone ships, the Orders tab is absent (principle 6) and the implemented app keeps a temporary Store tab (Home · Products · Stock · Store), which goes when Orders is added.

## 4. Customer Mini App — sitemap

```
Store home ─┬─ Search
            ├─ Categories
            └─ Product ─ Choose option ─ Add to cart
Cart ─ Checkout (delivery or pickup → contact → payment method → review → Place order)
My orders ─ Order (status, payment instructions, upload proof, cancel request)
Store info (policies, contact, business details)
```

Bottom bar (only inside a store): **Store · Cart · My orders**. No store directory (marketplace features are P2). *As built in PROMPT-015:* Store home, search, categories, product with options, cart and store information exist; the bar is **Store · Cart** until My orders and checkout are built (PRV-012B §2a).

## 5. Seller website — sitemap

Same destinations as the Seller Mini App: left navigation **Home · Products · Stock · Orders · Store · Account**, one store at a time with a store switcher. Wide screens show list and detail side by side (product list + editor; order list + order). Bulk functions (CSV, R2) live only here.

## 6. Administrator website — sitemap

```
Overview (queues with counts)
Sellers ─ Verification queue ─ Application (evidence viewer, approve / reject / request changes)
        └─ Seller (status, suspension, linked Telegram — masked)
Stores ─ Store (moderation: hide / unhide; business profile — masked fields, reveal with reason)
Products ─ Product moderation (search by store, hide / unhide with reason)     [FR-ADMIN-020]
Payments ─ Payment issues (review queue)
Legal ─ Legal approval records (record, second approval, withdraw)            [FR-ADMIN-022]
Audit ─ Audit history (filters)
Security ─ Own MFA, sessions
```

## 7. Mapping from the current seller dashboard

| Current (IM3 web dashboard) | V2 location |
|---|---|
| Overview | Home |
| Verification | Account → Verification; next steps on Home |
| Account security | Account (password, recovery email, devices) |
| Stores list | Account → Switch store / Create store |
| Store tabs: Profile, Payments, Delivery, Policies, Disclosures, Publication | Store settings list + guided setup on Home |
| Store tab: Products | Products tab |
| Store tab: Categories | Store → Categories; category picker inside product details |
| Store tab: Inventory | Stock tab |
| Inventory history | Stock → product → history |
| Orders (Soon) | Orders tab, once built |

## 8. Entry and deep links

| Link | Opens |
|---|---|
| `t.me/<bot>?startapp=s_<store>` | Customer Mini App, store home |
| `t.me/<bot>?startapp=p_<product>` | Customer Mini App, product |
| `t.me/<bot>/seller` | Seller Mini App, Home |
| `t.me/<bot>/seller?startapp=o_<order>` | Seller Mini App, order (from a notification) |
| `t.me/<bot>/seller?startapp=lk_<token>` | Seller Mini App, link existing website account (one-time token) |

Parameters stay within 64 URL-safe characters (Telegram limit unverified, §4 of the feasibility report); every link is authorized on the server.

## Revision history

| Version | Date | Task | Changes |
|---|---|---|---|
| 1.0.0 | 2026-12-19 | TASK-011 | Initial information architecture. |
| 1.1.0 | 2026-12-23 | PROMPT-015 | Seller tab order Home, Products, Orders, Stock (RD-Q05); customer sitemap marked with what PROMPT-015 built. |
