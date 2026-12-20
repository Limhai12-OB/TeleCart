import { useEffect, useRef, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { useTranslation } from '@telecart/i18n';
import { Button, EmptyState, ErrorMessage, LoadingIndicator, useReconnect } from '@telecart/ui';
import { errorText } from '../auth/errors';

/** Review layout (Concept C): the queue on the left and the opened item beside it on wide screens. */
export function ReviewLayout({ list, detail }: { list: ReactNode; detail: ReactNode }) {
  return (
    <div className={`admin-review${detail ? ' admin-review--open' : ''}`}>
      <div className="admin-review__list">{list}</div>
      {detail}
    </div>
  );
}

/** Also tries again by itself when the browser's connection comes back. */
function FailedList({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { t } = useTranslation();
  useReconnect(onRetry);
  return (
    <ErrorMessage
      title={errorText(t, error)}
      action={
        <Button variant="secondary" size="sm" onClick={onRetry}>
          {t('auth.common.retry')}
        </Button>
      }
    />
  );
}

/** Loading, failed (with retry), empty or the rows themselves. */
export function ListState({
  list,
  empty,
  icon,
  children,
}: {
  list: { items: unknown[] | null; error: unknown; retry: () => void };
  empty: string;
  icon: LucideIcon;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  if (list.error) {
    return <FailedList error={list.error} onRetry={list.retry} />;
  }
  if (!list.items) return <LoadingIndicator label={t('auth.common.loading')} />;
  if (list.items.length === 0) {
    return (
      <div className="admin-empty">
        <EmptyState title={empty} icon={icon} />
      </div>
    );
  }
  return <>{children}</>;
}

/** Name cell of a queue row. */
export function RowTitle({ title, meta }: { title: string; meta?: ReactNode }) {
  return (
    <span className="admin-row">
      <span className="admin-row__title">{title}</span>
      {meta ? <span className="admin-row__meta">{meta}</span> : null}
    </span>
  );
}

/** Opens a row; the opened row stays marked (colour plus aria-current). */
export function OpenButton({
  selected,
  disabled,
  onClick,
}: {
  selected: boolean;
  /** While a decision is being sent, so its result always belongs to the open item. */
  disabled?: boolean;
  onClick: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Button
      variant="secondary"
      size="sm"
      aria-current={selected ? 'true' : undefined}
      disabled={disabled}
      onClick={onClick}
    >
      {t('review.open')}
    </Button>
  );
}

/**
 * The opened item. Focus moves to its heading when another item is opened, so keyboard and screen
 * reader users (and phones, where it sits below the list) arrive at the details.
 */
export function DetailPanel({
  itemId,
  title,
  subtitle,
  status,
  children,
}: {
  itemId: string;
  title: string;
  subtitle?: ReactNode;
  status?: ReactNode;
  children: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), [itemId]);
  return (
    <section className="admin-detail" aria-labelledby="admin-detail-title">
      <header className="admin-detail__header">
        <div className="admin-detail__heading">
          <h2 id="admin-detail-title" ref={heading} tabIndex={-1}>
            {title}
          </h2>
          {subtitle ? <p className="app-muted">{subtitle}</p> : null}
        </div>
        {status}
      </header>
      {children}
    </section>
  );
}

/** Label and value pairs in two columns. */
export function Facts({ items }: { items: ReadonlyArray<readonly [string, ReactNode] | null> }) {
  return (
    <dl className="admin-facts">
      {items.map((item) =>
        item ? (
          <div key={item[0]}>
            <dt>{item[0]}</dt>
            <dd>{item[1]}</dd>
          </div>
        ) : null,
      )}
    </dl>
  );
}
