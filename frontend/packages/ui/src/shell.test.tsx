import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Home, Package } from 'lucide-react';
import { useState } from 'react';
import { AppShell, EnvironmentLabel, NavItem } from './shell';
import { SubNav } from './subnav';

function Shell({ withTabs = true }: { withTabs?: boolean }) {
  const [route, setRoute] = useState('/');
  const link = (to: string, label: string, className: string) => (
    <a
      href={to}
      className={className}
      aria-current={route === to ? 'page' : undefined}
      onClick={(e) => {
        e.preventDefault();
        setRoute(to);
      }}
    >
      <NavItem icon={to === '/' ? Home : Package} label={label} />
    </a>
  );
  return (
    <AppShell
      app="test"
      brand={<span>Brand</span>}
      navLabel="Main navigation"
      menuLabel="Menu"
      routeKey={route}
      nav={
        <ul>
          <li>{link('/products', 'Products', 'tc-nav__link')}</li>
          <li>{link('/', 'Home', 'tc-nav__link')}</li>
        </ul>
      }
      sidebarTop={<EnvironmentLabel>Test environment</EnvironmentLabel>}
      tabsLabel="Quick navigation"
      tabs={withTabs ? link('/', 'Home', 'tc-tabbar__link') : undefined}
    >
      <h1>Page {route}</h1>
      <button type="button">Page action</button>
    </AppShell>
  );
}

const menu = () => screen.getByRole('button', { name: 'Menu' });
const drawer = () => document.getElementById('dash-nav') as HTMLElement;
const workspace = () => document.querySelector('.tc-shell__workspace') as HTMLElement;

describe('AppShell', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('has one main landmark and separately named navigations', () => {
    render(<Shell />);
    expect(screen.getAllByRole('main')).toHaveLength(1);
    expect(screen.getByRole('navigation', { name: 'Main navigation' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Quick navigation' })).toBeInTheDocument();
    expect(screen.getByText('Test environment')).toHaveClass('tc-env-label');
    expect(menu()).toHaveAttribute('aria-controls', 'dash-nav');
    expect(menu()).toHaveAttribute('aria-expanded', 'false');
    expect(workspace()).not.toHaveAttribute('inert');
  });

  it('has no tab bar unless tabs are given', () => {
    render(<Shell withTabs={false} />);
    expect(document.querySelector('.tc-tabbar')).toBeNull();
    expect(document.querySelector('.tc-shell--tabs')).toBeNull();
  });

  it('moves focus into the open menu and makes the page behind it unreachable', async () => {
    render(<Shell />);
    await userEvent.click(menu());
    expect(menu()).toHaveAttribute('aria-expanded', 'true');
    expect(drawer()).toHaveClass('tc-shell__sidebar--open');
    // The current page's link gets the focus, not simply the first one.
    const current = drawer().querySelector('a[aria-current="page"]');
    expect(current).toHaveTextContent('Home');
    expect(current).toHaveFocus();
    expect(workspace()).toHaveAttribute('inert');
    expect(document.querySelector('.tc-tabbar')).toHaveAttribute('inert');
    expect(document.documentElement.style.overflow).toBe('hidden');
  });

  it('closes with Escape and returns focus to the Menu button', async () => {
    render(<Shell />);
    await userEvent.click(menu());
    await userEvent.keyboard('{Escape}');
    expect(menu()).toHaveAttribute('aria-expanded', 'false');
    await waitFor(() => expect(menu()).toHaveFocus());
    expect(workspace()).not.toHaveAttribute('inert');
    expect(document.documentElement.style.overflow).toBe('');
  });

  it('closes when the backdrop is pressed', async () => {
    render(<Shell />);
    await userEvent.click(menu());
    await userEvent.click(document.querySelector('.tc-shell__scrim') as Element);
    expect(menu()).toHaveAttribute('aria-expanded', 'false');
    await waitFor(() => expect(menu()).toHaveFocus());
  });

  it('closes after navigation and moves focus to the new page', async () => {
    render(<Shell />);
    await userEvent.click(menu());
    await userEvent.click(screen.getByRole('link', { name: 'Products' }));
    expect(screen.getByRole('heading', { name: 'Page /products' })).toBeInTheDocument();
    expect(menu()).toHaveAttribute('aria-expanded', 'false');
    await waitFor(() => expect(screen.getByRole('main')).toHaveFocus());
  });

  it('closes when the link of the page already open is chosen', async () => {
    render(<Shell withTabs={false} />);
    await userEvent.click(menu());
    await userEvent.click(screen.getByRole('link', { name: 'Home' }));
    expect(menu()).toHaveAttribute('aria-expanded', 'false');
  });

  it('closes when the window becomes wide, so the page is never left inert', async () => {
    let notify: () => void = () => undefined;
    const query = {
      matches: false,
      addEventListener: (_: string, fn: () => void) => {
        notify = fn;
      },
      removeEventListener: () => undefined,
    };
    vi.stubGlobal('matchMedia', () => query);
    render(<Shell />);
    await userEvent.click(menu());
    expect(workspace()).toHaveAttribute('inert');
    query.matches = true;
    notify();
    await waitFor(() => expect(workspace()).not.toHaveAttribute('inert'));
  });

  it('keeps Tab inside the open menu and its Menu button, in both directions', async () => {
    render(<Shell />);
    await userEvent.click(menu());
    const seen = new Set<Element | null>();
    for (let i = 0; i < 6; i += 1) {
      await userEvent.tab();
      const active = document.activeElement;
      expect(active === menu() || drawer().contains(active)).toBe(true);
      seen.add(active);
    }
    expect(seen.size).toBe(3);
    menu().focus();
    await userEvent.tab({ shift: true });
    expect(within(drawer()).getByRole('link', { name: 'Home' })).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(menu()).toHaveFocus());
  });

  it.each([
    ['below 1024 px in the top bar', true, '.tc-shell__topbar'],
    ['from 1024 px in the sidebar', false, '#dash-nav'],
  ])('shows the switcher once, %s', (_, compact, place) => {
    vi.stubGlobal('matchMedia', () => ({
      matches: compact,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    render(
      <AppShell
        app="test"
        brand="Brand"
        navLabel="Main navigation"
        menuLabel="Menu"
        nav={<ul />}
        topbarEnd={<button type="button">Switch store</button>}
      >
        <h1>Page</h1>
      </AppShell>,
    );
    const control = screen.getByRole('button', { name: 'Switch store' });
    expect(control.closest(place)).not.toBeNull();
  });
});

describe('SubNav', () => {
  afterEach(() => vi.restoreAllMocks());

  it('brings the current item into view by scrolling only the row', async () => {
    const box = (left: number, width: number) => new DOMRect(left, 0, width, 44);
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      const nav = this.closest('nav');
      if (this === nav) return box(0, 320);
      const index = Array.from(nav?.querySelectorAll('a') ?? []).indexOf(this as HTMLAnchorElement);
      return box(index * 150 - (nav?.scrollLeft ?? 0), 140);
    });
    const intoView = vi.fn();
    Element.prototype.scrollIntoView = intoView;
    const view = (current: number) => (
      <SubNav label="Store settings">
        {['Details', 'Payments', 'Delivery', 'Go live'].map((name, i) => (
          <li key={name}>
            <a href={`/${i}`} aria-current={i === current ? 'page' : undefined}>
              {name}
            </a>
          </li>
        ))}
      </SubNav>
    );
    const { rerender } = render(view(3));
    const nav = screen.getByRole('navigation', { name: 'Store settings' });
    // Right edge 590, shown inside 320 px with 24 px to spare.
    expect(nav.scrollLeft).toBe(590 - 320 + 24);
    // A link reached with Tab is shown completely too.
    screen.getByRole('link', { name: 'Details' }).focus();
    expect(nav.scrollLeft).toBe(-24);
    nav.scrollLeft = 590 - 320 + 24;
    rerender(view(1));
    await waitFor(() => expect(nav.scrollLeft).toBe(150 - 24));
    expect(intoView).not.toHaveBeenCalled();
  });
});
