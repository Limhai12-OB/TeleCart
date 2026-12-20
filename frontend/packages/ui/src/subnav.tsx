import { useEffect, useRef, type ReactNode } from 'react';

/** Space kept beside the current item, so its neighbour shows that the row scrolls. */
const PEEK = 24;

/**
 * Section navigation: a column beside the content from 1024 px, one sideways-scrolling row below
 * that (UX-01). The app supplies the items (`<li>` with its router links, `aria-current="page"` on
 * the current one). The `<nav>` is the scrolling element; the current item is kept fully visible by
 * moving only the row, never the page.
 */
export function SubNav({ label, children }: { label: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = ref.current;
    if (!nav) return;
    const show = (current: Element) => {
      const row = nav.getBoundingClientRect();
      const item = current.getBoundingClientRect();
      if (item.left < row.left + PEEK) nav.scrollLeft += item.left - row.left - PEEK;
      else if (item.right > row.right - PEEK) nav.scrollLeft += item.right - row.right + PEEK;
    };
    const reveal = () => {
      const current = nav.querySelector('[aria-current]:not([aria-current="false"])');
      if (current) show(current);
    };
    // A link reached with the keyboard is shown completely, with its focus ring.
    const focused = (event: FocusEvent) => show(event.target as Element);
    nav.addEventListener('focusin', focused);
    reveal();
    // The router marks another link as current; labels change width with the language or the font.
    const marks = new MutationObserver(reveal);
    marks.observe(nav, { subtree: true, childList: true, attributeFilter: ['aria-current'] });
    const list = nav.firstElementChild;
    const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(reveal);
    if (list) sizes?.observe(list);
    return () => {
      nav.removeEventListener('focusin', focused);
      marks.disconnect();
      sizes?.disconnect();
    };
  }, []);
  return (
    <nav ref={ref} className="tc-subnav" aria-label={label}>
      <ul>{children}</ul>
    </nav>
  );
}
