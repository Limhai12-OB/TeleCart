import { useId, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronRight, type LucideIcon } from 'lucide-react';
import { Skeleton } from './components';

/** Rows separated by hairlines (DS2-03): no box per row and no card around the list. */
export function List({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <ul className="tc-list" aria-label={label}>
      {children}
    </ul>
  );
}

export type ListRowTone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger';

/** Props for the app's own link component; spread them on it so the whole row is the target. */
export type ListRowLinkProps = { className: string; children: ReactNode };

/**
 * One list row: icon or image, title, meta line and trailing content. With `renderLink` the title
 * becomes a link whose target covers the row; buttons in `trailing` stay separately usable. The
 * app supplies the link element, so this package has no router dependency:
 * `renderLink={(p) => <Link to="/stock" {...p} />}`.
 */
export function ListRow({
  title,
  meta,
  icon: Icon,
  tone = 'neutral',
  image,
  trailing,
  renderLink,
}: {
  title: ReactNode;
  meta?: ReactNode;
  icon?: LucideIcon;
  /** Colour of the icon tile; the meaning must also be in the text. */
  tone?: ListRowTone;
  /** Product or store picture. `alt` is empty when the title already names it. */
  image?: { src: string | null; alt?: string };
  trailing?: ReactNode;
  renderLink?: (props: ListRowLinkProps) => ReactNode;
}) {
  return (
    <li className="tc-list-row">
      {image ? (
        <span className="tc-list-row__media">
          {image.src ? <img src={image.src} alt={image.alt ?? ''} loading="lazy" /> : null}
        </span>
      ) : Icon ? (
        <span className={`tc-list-row__icon tc-list-row__icon--${tone}`} aria-hidden="true">
          <Icon size={20} strokeWidth={1.75} />
        </span>
      ) : null}
      <div className="tc-list-row__text">
        {renderLink ? (
          renderLink({ className: 'tc-list-row__title tc-list-row__link', children: title })
        ) : (
          <span className="tc-list-row__title">{title}</span>
        )}
        {meta ? <div className="tc-list-row__meta">{meta}</div> : null}
      </div>
      {trailing ? <div className="tc-list-row__trailing">{trailing}</div> : null}
      {renderLink ? <ChevronRight className="tc-list-row__chevron" size={18} aria-hidden="true" /> : null}
    </li>
  );
}

/** Loading rows in the shape of the list, with one spoken status. */
export function ListSkeleton({ label, rows = 3 }: { label: string; rows?: number }) {
  return (
    <div className="tc-list" role="status">
      <span className="tc-visually-hidden">{label}</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="tc-list-row" aria-hidden="true">
          <Skeleton width={44} height={44} />
          <div className="tc-list-row__text">
            <Skeleton width="55%" height={14} />
            <Skeleton width="30%" height={12} />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * "More details" (DS2-08): optional fields stay out of the way until asked for. The content stays
 * mounted, so typed values are kept. `preview` names what is inside. Pass `forceOpen` when a field
 * inside has an error, otherwise the error would be invisible.
 */
export function Disclosure({
  label,
  preview,
  defaultOpen = false,
  forceOpen = false,
  children,
}: {
  label: string;
  preview?: ReadonlyArray<string>;
  defaultOpen?: boolean;
  forceOpen?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  const [open, setOpen] = useState(defaultOpen || forceOpen);
  const [forced, setForced] = useState(forceOpen);
  if (forceOpen !== forced) {
    setForced(forceOpen);
    if (forceOpen) setOpen(true);
  }
  const showPreview = !open && preview !== undefined && preview.length > 0;
  return (
    <div className="tc-disclosure">
      <button
        type="button"
        className="tc-disclosure__button"
        aria-expanded={open}
        aria-controls={`${id}-content`}
        aria-describedby={showPreview ? `${id}-preview` : undefined}
        onClick={() => setOpen((v) => !v)}
      >
        {label}
        <ChevronDown size={20} aria-hidden="true" />
      </button>
      {showPreview ? (
        <p id={`${id}-preview`} className="tc-disclosure__preview">
          {preview.join(' · ')}
        </p>
      ) : null}
      <div id={`${id}-content`} className="tc-disclosure__content" hidden={!open}>
        {children}
      </div>
    </div>
  );
}
