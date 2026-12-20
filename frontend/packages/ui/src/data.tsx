import { useEffect, useId, useRef, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

export interface DataColumn<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  /** Numbers and amounts align to the end. */
  numeric?: boolean;
  /**
   * Phones only (the first column is always the row title): `pair` (default) shows "name: value" on
   * its own line; `inline` shows the value alone beside the others (price, status); `actions` puts
   * the row's buttons at the end; `hidden` leaves the cell out (only for repeated information).
   */
  compact?: 'pair' | 'inline' | 'actions' | 'hidden';
}

/**
 * Data table (IM3): a real table with a caption and column headers on wide screens; on narrow
 * screens each row becomes a card whose cells carry their column name (data-label), so nothing
 * scrolls sideways. The wrapper is a labelled region.
 */
export function DataTable<T>({
  caption,
  columns,
  rows,
  rowKey,
  empty,
}: {
  caption: string;
  columns: ReadonlyArray<DataColumn<T>>;
  rows: ReadonlyArray<T>;
  rowKey: (row: T) => string;
  empty?: ReactNode;
}) {
  if (rows.length === 0 && empty) return <>{empty}</>;
  return (
    <div className="tc-table-wrap" role="region" aria-label={caption}>
      <table className="tc-table">
        <caption className="tc-visually-hidden">{caption}</caption>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} scope="col" className={c.numeric ? 'tc-table__num' : undefined}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)}>
              {columns.map((c) => (
                <td
                  key={c.key}
                  data-label={c.header}
                  data-compact={c.compact}
                  className={c.numeric ? 'tc-table__num' : undefined}
                >
                  {c.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** The page does not scroll while any dialog is open, whichever of two open dialogs closes first. */
let openDialogs = 0;
let pageOverflow = '';
function lockPageScroll() {
  const { style } = document.documentElement;
  if (openDialogs++ === 0) {
    pageOverflow = style.overflow;
    style.overflow = 'hidden';
  }
  return () => {
    if (--openDialogs === 0) style.overflow = pageOverflow;
  };
}

/**
 * Modal dialog (IM3): labelled by its title, focus moves inside on open, Tab stays inside, Escape
 * and the close button cancel, and focus returns to the opener on close.
 */
export function Dialog({
  title,
  description,
  closeLabel,
  onClose,
  children,
  footer,
}: {
  title: string;
  description?: ReactNode;
  closeLabel: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const element = ref.current;
    const first = element?.querySelector<HTMLElement>(
      'input:not([disabled]), select:not([disabled]), textarea:not([disabled])',
    );
    (first ?? element)?.focus();
    const unlockPageScroll = lockPageScroll();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        close.current();
        return;
      }
      if (e.key !== 'Tab' || !element) return;
      const items = Array.from(element.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const firstItem = items[0] as HTMLElement;
      const lastItem = items[items.length - 1] as HTMLElement;
      // With focus on the dialog itself (no fields), Shift+Tab must not leave it either.
      if (e.shiftKey && (document.activeElement === firstItem || document.activeElement === element)) {
        e.preventDefault();
        lastItem.focus();
      } else if (!e.shiftKey && document.activeElement === lastItem) {
        e.preventDefault();
        firstItem.focus();
      }
    };
    element?.addEventListener('keydown', onKey);
    return () => {
      element?.removeEventListener('keydown', onKey);
      unlockPageScroll();
      opener?.focus?.();
    };
  }, []);

  return (
    <div className="tc-modal">
      <div
        ref={ref}
        className="tc-modal__dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
      >
        <div className="tc-modal__header">
          <h2 id={titleId} className="tc-card__title">
            {title}
          </h2>
          <button type="button" className="tc-icon-button" aria-label={closeLabel} onClick={onClose}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        {description ? (
          <p id={descriptionId} className="tc-card__subtitle">
            {description}
          </p>
        ) : null}
        <div className="tc-modal__body">{children}</div>
        {footer ? <div className="tc-form-actions">{footer}</div> : null}
      </div>
    </div>
  );
}

/** Cursor pagination: previous pages are remembered by the caller; the label says where you are. */
export function Pagination({
  label,
  pageLabel,
  previousLabel,
  nextLabel,
  hasPrevious,
  hasNext,
  onPrevious,
  onNext,
}: {
  label: string;
  pageLabel: string;
  previousLabel: string;
  nextLabel: string;
  hasPrevious: boolean;
  hasNext: boolean;
  onPrevious: () => void;
  onNext: () => void;
}) {
  return (
    <nav className="tc-pagination" aria-label={label}>
      <button
        type="button"
        className="tc-button tc-button--secondary tc-button--sm"
        disabled={!hasPrevious}
        onClick={onPrevious}
      >
        <ChevronLeft size={16} aria-hidden="true" />
        {previousLabel}
      </button>
      <span className="tc-pagination__page" aria-live="polite">
        {pageLabel}
      </span>
      <button
        type="button"
        className="tc-button tc-button--secondary tc-button--sm"
        disabled={!hasNext}
        onClick={onNext}
      >
        {nextLabel}
        <ChevronRight size={16} aria-hidden="true" />
      </button>
    </nav>
  );
}
