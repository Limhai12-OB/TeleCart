import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Disclosure, List, ListRow, StatusBadge } from '@telecart/ui';
import { formatDateTime, formatMoney, useTranslation } from '@telecart/i18n';
import { useLoad } from '../lib';
import { aftersales } from './aftersalesApi';
import { REFUND_TONE, RETURN_TONE } from './aftersalesLogic';

/**
 * PROMPT-017 Orders tab follow-ups: cancellation requests waiting for an answer, open returns and open
 * refunds of the current store, each linking to its order. Shown only when something is open; a queue
 * that cannot be loaded is left out (the order list below still works).
 */
export function AftersalesQueues({ storeId }: { storeId: string }) {
  const { t, i18n } = useTranslation();
  const cancellations = useLoad(() => aftersales.cancellationQueue(storeId), `cancellations:${storeId}`);
  const returns = useLoad(() => aftersales.returnQueue(storeId), `returns:${storeId}`);
  const refunds = useLoad(() => aftersales.refundQueue(storeId), `refunds:${storeId}`);
  const c = cancellations.data?.items ?? [];
  const r = returns.data?.items ?? [];
  const f = refunds.data?.items ?? [];
  if (c.length + r.length + f.length === 0) return null;
  const time = (iso: string) => formatDateTime(iso, i18n.language);
  const link = (orderId: string) => (props: { className: string; children: ReactNode }) => (
    <Link to={`/orders/${orderId}`} {...props} />
  );
  return (
    <section
      className="mini-card mini-form"
      aria-labelledby="followups-title"
      data-testid="aftersales-queues"
    >
      <h2 id="followups-title" className="mini-section-title">
        {t('orders017.queues.title')}
      </h2>
      {c.length > 0 ? (
        <Disclosure label={t('orders017.queues.cancellations', { count: c.length })} defaultOpen>
          <List label={t('orders017.queues.cancellationsList')}>
            {c.map((x) => (
              <ListRow
                key={x.requestId}
                renderLink={link(x.orderId)}
                title={x.orderReference ?? t('orders017.queues.order')}
                meta={`${t(`orders017.cancellation.reason.${x.reasonCode}`)} · ${time(x.createdAt)}`}
              />
            ))}
          </List>
        </Disclosure>
      ) : null}
      {r.length > 0 ? (
        <Disclosure label={t('orders017.queues.returns', { count: r.length })} defaultOpen={c.length === 0}>
          <List label={t('orders017.queues.returnsList')}>
            {r.map((x) => (
              <ListRow
                key={x.returnId}
                renderLink={link(x.orderId)}
                title={x.orderReference}
                meta={`${t(`orders017.return.kindName.${x.kind}`)} · ${time(x.createdAt)}`}
                trailing={
                  <StatusBadge tone={RETURN_TONE[x.status]}>
                    {t(`orders017.return.status.${x.status}`)}
                  </StatusBadge>
                }
              />
            ))}
          </List>
        </Disclosure>
      ) : null}
      {f.length > 0 ? (
        <Disclosure
          label={t('orders017.queues.refunds', { count: f.length })}
          defaultOpen={c.length === 0 && r.length === 0}
        >
          <List label={t('orders017.queues.refundsList')}>
            {f.map((x) => (
              <ListRow
                key={x.refundId}
                renderLink={link(x.orderId)}
                title={`${x.orderReference} · ${formatMoney(x.amount)}`}
                meta={x.overdue ? t('orders017.refund.overdue') : t(`orders017.refund.reason.${x.reason}`)}
                trailing={
                  <StatusBadge tone={REFUND_TONE[x.status]}>
                    {t(`orders017.refund.status.${x.status}`)}
                  </StatusBadge>
                }
              />
            ))}
          </List>
        </Disclosure>
      ) : null}
    </section>
  );
}
