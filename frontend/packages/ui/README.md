# @telecart/ui — interface reference (Design System V2)

Shared tokens, styles and components for the seller, administrator and customer apps. Specifications: [component library](../../../docs/07-product-design-v2/COMPONENT_LIBRARY_SPECIFICATION.md), [tokens](../../../docs/07-product-design-v2/DESIGN_TOKEN_SPECIFICATION.md), [responsive rules](../../../docs/07-product-design-v2/RESPONSIVE_AND_LOCALISATION_SPECIFICATION.md).

## Rules

- Text always arrives as props (from i18n, English and Khmer). Components contain no user-visible words.
- Use `--tc-*` tokens, never hard-coded colours. `src/tokens.test.ts` enforces contrast (text 4.5:1, control borders and focus 3:1) and identical dark blocks. Change both dark blocks together.
- Do not use `text-subtle` on `surface-muted` (4.38:1) or the control border on `surface-muted` (2.97:1) in light.
- The package has no router dependency: apps pass their own link elements.
- `tokens.css` and `components.css` load with the package. Dashboards also import `@telecart/ui/dashboard.css` (shell, tables, dialogs, `dash-*` patterns).

Compact mode is every width below 1024 px. Page margin: `--tc-page-margin` (16 px under 360, 20 px on phones, 32 px from 768 px).

## Shell and page structure

| Component          | Props                                                                                                                             | Use                                                                                                                                                                                            |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AppShell`         | `app`, `brand`, `navLabel`, `menuLabel`, `nav`, `sidebarTop?`, `topbarEnd?`, `sidebarFooter?`, `tabs?`, `tabsLabel?`, `routeKey?` | Signed-in dashboards. Sidebar from 1024 px; below that a top bar, menu drawer and, with `tabs`, a floating tab bar (max 488 px). Pass `routeKey={pathname}` so the drawer closes on navigation |
| `SubNav`           | `label`, `children` (`<li>` with the app's links)                                                                                 | Sections of one area (store settings). Column from 1024 px, one scrolling row below; keeps the `aria-current` item in view without scrolling the page                                          |
| `NavItem`          | `icon`, `label`, `badge?`                                                                                                         | Content of a `.tc-nav__link` or `.tc-tabbar__link`. Set `aria-current="page"` on the link. Badges only for real counts                                                                         |
| `EnvironmentLabel` | `children`, `tone?: 'warning' \| 'neutral'`                                                                                       | Environment name in the administrator sidebar                                                                                                                                                  |
| `PageHeader`       | `title`, `eyebrow?`, `description?`, `actions?`                                                                                   | The page's only `h1`; put the main action in `actions`                                                                                                                                         |
| `AuthLayout`       | `brand`, `panel`, `top?`, `tone?`                                                                                                 | Signed-out pages (header, main and complementary landmarks)                                                                                                                                    |
| `Card`             | `title?`, `subtitle?`, `icon?`, `actions?`, `headingLevel?`                                                                       | Settings group. Never nest cards; a nested one is drawn flat                                                                                                                                   |

`topbarEnd` (store switcher): the shell renders it once, in the top bar below 1024 px and at the top of the sidebar from 1024 px, so it is never twice in the accessibility tree. Pass it only there, not in `sidebarTop` as well. It remounts when the width crosses 1024 px, so keep its state in the app. On phones the brand shrinks to its mark beside it.

Drawer behaviour: focus moves to the current link, Tab cycles through the drawer and the Menu button, the page behind is `inert` and does not scroll, Escape or the backdrop returns focus to Menu, and navigation moves focus to `#main`. Keep `#dash-nav` and `#main`; tests rely on them.

Shell helper classes: `.tc-shell__home` (brand link), `.tc-tabbar__item` (optional wrapper around a tab link), `.tc-account*`, `.tc-shell__footer-row`, `.tc-shell__meta` (quiet session facts), `.tc-settings-layout` (holds `SubNav` and the content).

## Lists and tables

| Component      | Props                                                                                    | Use                                                                                                               |
| -------------- | ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `List`         | `label?`                                                                                 | Wrapper (`ul`) for `ListRow`                                                                                      |
| `ListRow`      | `title`, `meta?`, `icon?` + `tone?`, or `image? {src, alt?}`, `trailing?`, `renderLink?` | Anything the user opens or scans. With `renderLink` the whole row is the target; buttons in `trailing` still work |
| `ListSkeleton` | `label`, `rows?`                                                                         | Loading state of a list; `label` is announced                                                                     |
| `DataTable`    | `caption`, `columns`, `rows`, `rowKey`, `empty?`                                         | Comparing values on wide screens; becomes compact rows at 720 px and below                                        |
| `Pagination`   | labels, `hasPrevious`, `hasNext`, `onPrevious`, `onNext`                                 | Cursor pages                                                                                                      |

```tsx
<List label={t('nav.products')}>
  <ListRow
    title={product.name}
    meta={`${price} · ${stock}`}
    image={{ src: product.imageUrl }}
    trailing={<StatusBadge tone={toneFor(product.status)}>{status}</StatusBadge>}
    renderLink={(p) => <Link to={`/products/${product.id}`} {...p} />}
  />
</List>
```

`DataColumn.compact` sets a column's phone layout: `pair` (default, "name: value" line), `inline` (value without its name: price, status), `actions` (buttons at the row end), `hidden` (repeated information only). The first column is always the row title.

## Forms and filters

| Component                                                                        | Props                                                                                                   | Use                                                                                                                                                                       |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TextField`, `TextArea`, `Select`, `PasswordField`                               | native props + `label`, `hint?`, `error?`, `optionalLabel?`                                             | Fields; errors are announced and linked                                                                                                                                   |
| `SearchField`                                                                    | `label`, `value`, `onChange(value)`, `clearLabel`, `placeholder?`, `showLabel?`, `maxLength?`           | List search (role `searchbox`). `showLabel` when beside labelled selects                                                                                                  |
| `ChipGroup`                                                                      | `label`, `value`, `options [{value, label, count?}]`, `onChange`                                        | One active list filter (`aria-pressed` buttons)                                                                                                                           |
| `SegmentedControl`                                                               | `label`, `value`, `options`, `onChange`, `hideLabel?`, `disabled?`                                      | A form value with 2–4 short options (radio group)                                                                                                                         |
| `Disclosure`                                                                     | `label`, `preview?: string[]`, `defaultOpen?`, `forceOpen?`                                             | "More details". Content stays mounted. Set `forceOpen` when a field inside has an error, and do not put a natively `required` field inside                                |
| `FormSection`, `FormGrid`                                                        | `title?`                                                                                                | Grouping and responsive columns                                                                                                                                           |
| `FormActions`                                                                    | `sticky?`, `note?`                                                                                      | Save row. `sticky` for long forms (one per page), with `note` such as "Unsaved changes". It must be inside the form it saves; it sticks only while that form is on screen |
| `Checkbox`, `FileUpload`, `ImagePreview`, `CopyField`, `Requirements`, `Toolbar` | see types                                                                                               | Unchanged API                                                                                                                                                             |
| `Button`                                                                         | `variant`: `primary`, `secondary`, `ghost`, `danger`, `destructive`; `size`, `block`, `loading`, `icon` | One `primary` per screen. `danger` opens a risky step; `destructive` confirms it in a dialog. `sm` is 36 px on desktop and 44 px in compact mode                          |
| `IconButton`                                                                     | `label`, `icon`                                                                                         | Icon-only action                                                                                                                                                          |

## Feedback

| Component                      | Props                                                                                          | Use                                                                                                          |
| ------------------------------ | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `Toast`                        | `message \| null`, `messageKey?`, `tone?`, `duration?`, `action?`, `dismissLabel`, `onDismiss` | Low-risk success. Keep it mounted and set `message`. Default 4 s, never under 2 s, paused on hover and focus |
| `Alert`, `ErrorMessage`        | `tone`, `title`, `reference?`, `action?`                                                       | Message that stays beside its cause                                                                          |
| `OfflineBanner`                | `title`, `children?`                                                                           | Once, at the top of the page content. `useOnline()` gives the same state                                     |
| `Dialog`                       | `title`, `description?`, `closeLabel`, `onClose`, `footer?`                                    | Short tasks; confirmation only for permanent or money actions. Bottom sheet below 600 px                     |
| `EmptyState`                   | `title`, `icon?`, `action?`, `headingLevel?`                                                   | `headingLevel={1}` when it is the whole page                                                                 |
| `LoadingIndicator`, `Skeleton` | `label` / size                                                                                 | Skeletons are static (no shimmer)                                                                            |
| `StatusBadge`, `toneFor`       | `tone`                                                                                         | Status words. `toneFor(status)` is the only status-to-tone map                                               |

```tsx
const [saved, setSaved] = useState<string | null>(null);
<Toast message={saved} dismissLabel={t('dismiss')} onDismiss={() => setSaved(null)} />;
```

Brand: `Brand`, `BrandMark`, `Avatar` (initials only).

## Deprecated

| Item                             | Use instead                                 |
| -------------------------------- | ------------------------------------------- |
| `.dash-tabs`                     | `SubNav`, `ChipGroup` or `SegmentedControl` |
| `.dash-list*`                    | `List` and `ListRow`                        |
| `.dash-form-grid`                | `FormGrid`                                  |
| `.dash-select`, `.dash-textarea` | `Select`, `TextArea`                        |
| `TextField` with `type="search"` | `SearchField`                               |

They still work. Remove one only after no app uses it and the browser suites pass.

## Deferred

No current screen uses these, so they are not built: product card, gallery, price, variant selector, cart item, order summary, timeline, payment QR, stepper, radio card, code input, photo picker, language-pair field, variant grid, metric row, audit row, masked field, detail panel, action sheet. Telegram buttons belong to `@telecart/telegram`.
