import { useEffect, useState, type ReactNode } from 'react';
import { Menu, X, type LucideIcon } from 'lucide-react';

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
  /** Account, language and sign-out at the bottom of the sidebar. */
  sidebarFooter?: ReactNode;
  /** Optional bottom tab bar on narrow screens (`.tc-tabbar__link` links). */
  tabs?: ReactNode;
  tabsLabel?: string;
  /** Changes on navigation; closes the narrow-screen menu. */
  routeKey?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [lastRoute, setLastRoute] = useState(routeKey);
  const navId = 'dash-nav';
  // The drawer closes after navigation (state reset during render instead of an effect).
  if (routeKey !== lastRoute) {
    setLastRoute(routeKey);
    if (open) setOpen(false);
  }
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <div className={`tc-shell${tabs ? ' tc-shell--tabs' : ''}`} data-app={app}>
      <header className="tc-shell__topbar">
        <button
          type="button"
          className="tc-icon-button"
          aria-expanded={open}
          aria-controls={navId}
          aria-label={menuLabel}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
        </button>
        <span className="tc-shell__topbar-brand">{brand}</span>
      </header>
      <aside className={`tc-shell__sidebar${open ? ' tc-shell__sidebar--open' : ''}`} id={navId}>
        <div className="tc-shell__brand">{brand}</div>
        {sidebarTop ? <div className="tc-shell__top">{sidebarTop}</div> : null}
        <nav className="tc-nav" aria-label={navLabel}>
          {nav}
        </nav>
        {sidebarFooter ? <div className="tc-shell__footer">{sidebarFooter}</div> : null}
      </aside>
      {open ? <div className="tc-shell__scrim" aria-hidden="true" onClick={() => setOpen(false)} /> : null}
      <div className="tc-shell__workspace">
        <main className="tc-shell__main" id="main">
          {children}
        </main>
      </div>
      {tabs ? (
        <nav className="tc-tabbar" aria-label={tabsLabel ?? navLabel}>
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
