import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Menu, X, type LucideIcon } from 'lucide-react';
import { useMediaQuery } from './useMediaQuery';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary';

/**
 * Authenticated application shell (Design System V2, DD-08): a light sidebar on the canvas colour
 * and an inset workspace on wide screens (≥ 1024 px); a one-row top bar with a menu drawer below
 * that, plus an optional bottom tab bar for the most used destinations (seller website, PRV-012C).
 * Navigation links are rendered by the app (router links), so this package stays router-free.
 */
export function AppShell({
  app,
  brand,
  navLabel,
  menuLabel,
  nav,
  sidebarTop,
  topbarEnd,
  sidebarFooter,
  tabs,
  tabsLabel,
  routeKey,
  children,
}: {
  app: string;
  brand: ReactNode;
  navLabel: string;
  /** Accessible name of the narrow-screen menu button (its state is aria-expanded). */
  menuLabel: string;
  /** The main navigation list (`<ul>` of `.tc-nav__link` links). */
  nav: ReactNode;
  /** Shown above the navigation (store selector, environment label). */
  sidebarTop?: ReactNode;
  /**
   * One control that must stay in reach in both modes (the store switcher): at the end of the top
   * bar below 1024 px, at the top of the sidebar from 1024 px. It is rendered in one place only, so
   * do not also pass it in `sidebarTop`.
   */
  topbarEnd?: ReactNode;
  /** Account, language and sign-out at the bottom of the sidebar. */
  sidebarFooter?: ReactNode;
  /** Optional bottom tab bar on narrow screens (`.tc-tabbar__link` links). */
  tabs?: ReactNode;
  tabsLabel?: string;
  /** Changes on navigation; closes the narrow-screen menu. */
  routeKey?: string;
  children: ReactNode;
}) {
  const compact = useMediaQuery('(max-width: 1023px)');
  const [open, setOpen] = useState(false);
  const [lastRoute, setLastRoute] = useState(routeKey);
  const navId = 'dash-nav';
  const menuButton = useRef<HTMLButtonElement>(null);
  const drawer = useRef<HTMLElement>(null);
  const main = useRef<HTMLElement>(null);
  // Where focus goes when the drawer closes: the Menu button, or the new page after navigation.
  const navigated = useRef(false);

  // The drawer closes after navigation (state reset during render instead of an effect).
  if (routeKey !== lastRoute) {
    setLastRoute(routeKey);
    if (open) setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const panel = drawer.current;
    const button = menuButton.current;
    const page = main.current;
    navigated.current = false;
    (
      panel?.querySelector<HTMLElement>('nav a[aria-current="page"]') ??
      panel?.querySelector<HTMLElement>('nav a') ??
      panel
    )?.focus();
    // The page behind the menu does not scroll (it is also inert, so it cannot be reached).
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
      if (e.key !== 'Tab' || !panel || !button) return;
      // Tab stays in the drawer and its Menu (close) button, which comes first in the order.
      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE));
      const last = items[items.length - 1] ?? panel;
      const active = document.activeElement;
      if (e.shiftKey && active === button) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        button.focus();
      } else if (active !== button && !panel.contains(active)) {
        e.preventDefault();
        (e.shiftKey ? last : button).focus();
      }
    };
    // A link to the page that is already open does not change the route but still closes the menu.
    const onClick = (e: MouseEvent) => {
      if (!(e.target instanceof Element) || !e.target.closest('a')) return;
      navigated.current = true;
      setOpen(false);
    };
    // The drawer only exists below 1024 px: growing the window must not leave the page inert.
    const wide = window.matchMedia?.('(min-width: 1024px)');
    const onWide = () => {
      if (wide?.matches) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    panel?.addEventListener('click', onClick);
    wide?.addEventListener?.('change', onWide);
    return () => {
      document.removeEventListener('keydown', onKey);
      panel?.removeEventListener('click', onClick);
      wide?.removeEventListener?.('change', onWide);
      root.style.overflow = overflow;
      (navigated.current ? page : button)?.focus({ preventScroll: true });
    };
  }, [open]);

  return (
    <div className={`tc-shell${tabs ? ' tc-shell--tabs' : ''}`} data-app={app}>
      <header className={`tc-shell__topbar${topbarEnd ? ' tc-shell__topbar--end' : ''}`}>
        <button
          ref={menuButton}
          type="button"
          className="tc-icon-button"
          aria-expanded={open}
          aria-controls={navId}
          aria-label={menuLabel}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
        </button>
        <span className="tc-shell__topbar-brand" inert={open}>
          {brand}
        </span>
        {topbarEnd && compact ? (
          <div className="tc-shell__topbar-end" inert={open}>
            {topbarEnd}
          </div>
        ) : null}
      </header>
      <aside
        ref={drawer}
        className={`tc-shell__sidebar${open ? ' tc-shell__sidebar--open' : ''}`}
        id={navId}
        tabIndex={open ? -1 : undefined}
      >
        <div className="tc-shell__brand">{brand}</div>
        {topbarEnd && !compact ? <div className="tc-shell__top">{topbarEnd}</div> : null}
        {sidebarTop ? <div className="tc-shell__top">{sidebarTop}</div> : null}
        <nav className="tc-nav" aria-label={navLabel}>
          {nav}
        </nav>
        {sidebarFooter ? <div className="tc-shell__footer">{sidebarFooter}</div> : null}
      </aside>
      {open ? <div className="tc-shell__scrim" aria-hidden="true" onClick={() => setOpen(false)} /> : null}
      <div className="tc-shell__workspace" inert={open}>
        <main ref={main} className="tc-shell__main" id="main" tabIndex={-1}>
          {children}
        </main>
      </div>
      {tabs ? (
        <nav className="tc-tabbar" inert={open} aria-label={tabsLabel ?? navLabel}>
          {tabs}
        </nav>
      ) : null}
    </div>
  );
}

/** Icon and label of a navigation or tab link (the app wraps it in its router link). */
export function NavItem({
  icon: Icon,
  label,
  badge,
}: {
  icon: LucideIcon;
  label: string;
  badge?: ReactNode;
}) {
  return (
    <>
      <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
      <span className="tc-nav__label">{label}</span>
      {badge !== undefined && badge !== null ? <span className="tc-nav__badge">{badge}</span> : null}
    </>
  );
}

/**
 * Environment label for the sidebar (administrator website, DD-08): the text comes from real
 * configuration. `neutral` is for production, `warning` for every other environment.
 */
export function EnvironmentLabel({
  children,
  tone = 'warning',
}: {
  children: ReactNode;
  tone?: 'warning' | 'neutral';
}) {
  return <span className={`tc-env-label tc-env-label--${tone}`}>{children}</span>;
}
