import { CheckCircle2, KeyRound } from 'lucide-react';
import type { CustomerOrder } from '@telecart/api-client';
import { useTranslation } from '@telecart/i18n';
import { StatusBadge } from '@telecart/ui';
import { cambodiaTime } from './orderLogic';
import { FULFILLMENT_TONE, isCashPayment } from './progressLogic';

/**
 * CM-10 delivery or pickup progress (FR-FUL-*; RD-T03): the steps the seller recorded, the pickup
 * code while the order is ready for pickup (only from the server's `pickupCode`), and, once complete,
 * the completion time and the return window as information only (RD-Q03, OI-019).
 */
export function ProgressCard({ order }: { order: CustomerOrder }) {
  const { t, i18n } = useTranslation();
  const progress = order.fulfillmentProgress;
  const time = (iso: string) => cambodiaTime(iso, i18n.language);
  const pickup = order.fulfillment.method === 'PICKUP';
  const active = order.status === 'CONFIRMED' || order.status === 'COMPLETED';
  if (!progress || (!active && progress.status === 'NOT_STARTED')) return null;

  const steps: { key: string; label: string; at?: string }[] = [];
  if (progress.preparingAt)
    steps.push({ key: 'preparing', label: t('order016c.progress.preparing'), at: progress.preparingAt });
  if (progress.readyAt)
    steps.push({ key: 'ready', label: t('order016c.progress.ready'), at: progress.readyAt });
  if (progress.dispatchedAt)
    steps.push({ key: 'dispatched', label: t('order016c.progress.dispatched'), at: progress.dispatchedAt });
  if (progress.outForDeliveryAt)
    steps.push({ key: 'out', label: t('order016c.progress.outForDelivery'), at: progress.outForDeliveryAt });
  if (progress.deliveryFailure) steps.push({ key: 'problem', label: t('order016c.progress.problem') });
  if (progress.deliveredAt)
    steps.push({ key: 'delivered', label: t('order016c.progress.delivered'), at: progress.deliveredAt });
  if (progress.collectedAt)
    steps.push({ key: 'collected', label: t('order016c.progress.collected'), at: progress.collectedAt });
  if (progress.returnedAt)
    steps.push({ key: 'returned', label: t('order016c.progress.returned'), at: progress.returnedAt });

  const ready = progress.status === 'READY_FOR_PICKUP';
  const onlineUnverified =
    order.payment && !isCashPayment(order.payment.method) && order.payment.status !== 'VERIFIED';

  return (
    <section className="mini-card" aria-labelledby="progress-title" data-testid="customer-progress">
      <div className="mini-card-head">
        <h2 id="progress-title" className="mini-section-title">
          {t(pickup ? 'order016c.progress.titlePickup' : 'order016c.progress.title')}
        </h2>
        <StatusBadge tone={FULFILLMENT_TONE[progress.status]}>
          {t(`order016c.fulfillmentStatus.${progress.status}`)}
        </StatusBadge>
      </div>
      {ready && order.pickupCode ? (
        <div className="mini-pickup-code" data-testid="pickup-code-card">
          <h3 className="mini-subtitle">
            <KeyRound size={18} aria-hidden="true" /> {t('order016c.progress.codeTitle')}
          </h3>
          <p className="mini-pickup-code__digits" data-testid="pickup-code">
            <span aria-hidden="true">{order.pickupCode}</span>
            <span className="tc-visually-hidden">
              {t('order016c.progress.codeLabel', { digits: order.pickupCode.split('').join(' ') })}
            </span>
          </p>
          <p>
            <strong>{t('order016c.progress.codeText')}</strong>
          </p>
          <p className="mini-muted">{t('order016c.progress.codePrivate')}</p>
        </div>
      ) : null}
      {ready && progress.collectionDeadline ? (
        <p>
          <strong>{t('order016c.progress.collectBy', { time: time(progress.collectionDeadline) })}</strong>
        </p>
      ) : null}
      {ready && onlineUnverified ? <p className="mini-muted">{t('order016c.progress.payFirst')}</p> : null}
      {steps.length > 0 ? (
        <ol className="mini-timeline" aria-label={t('order016c.progress.steps')}>
          {steps.map((s) => (
            <li key={s.key}>
              <span>{s.label}</span>
              {s.at ? <span className="mini-muted">{time(s.at)}</span> : null}
            </li>
          ))}
        </ol>
      ) : (
        <p className="mini-muted">{t('order016c.progress.notStarted')}</p>
      )}
      {order.status === 'COMPLETED' ? (
        <div className="mini-note mini-note--success" data-testid="order-completed">
          <CheckCircle2 size={20} aria-hidden="true" />
          <div>
            <h3 className="mini-note__title">{t('order016c.completed.title')}</h3>
            {order.completedAt ? (
              <p>{t('order016c.completed.at', { time: time(order.completedAt) })}</p>
            ) : null}
            {order.returnWindowEndsAt ? (
              <p className="mini-muted">
                {t('order016c.completed.returns', { time: time(order.returnWindowEndsAt) })}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
