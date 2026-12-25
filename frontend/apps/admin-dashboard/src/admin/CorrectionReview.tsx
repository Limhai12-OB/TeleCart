import { formatDateTime, formatMoney, useTranslation } from '@telecart/i18n';
import { StatusBadge, type StatusTone } from '@telecart/ui';
import type { components } from '@telecart/api-client';
import { Facts, RowTitle } from './review';

type S = components['schemas'];
const CORRECTION_TONE: Record<S['CorrectionDetail']['status'], StatusTone> = {
  PENDING: 'warning',
  APPROVED: 'success',
  REJECTED: 'neutral',
  STALE: 'neutral',
};

/**
 * RD-V07 financial correction under review: what the seller asked to change, the difference before and
 * after, the affected refund and the order state. Nothing is applied until an administrator approves.
 */
export function CorrectionDetails({
  correction: c,
  orderStatus,
  paymentStatus,
}: {
  correction: S['CorrectionDetail'];
  orderStatus?: string;
  paymentStatus?: string;
}) {
  const { t, i18n } = useTranslation();
  const time = (iso?: string) => (iso ? formatDateTime(iso, i18n.language) : '—');
  return (
    <section
      className="tc-stack tc-stack--sm"
      aria-labelledby="correction-title"
      data-testid="correction-review"
    >
      <div className="admin-detail__header">
        <h3 id="correction-title">{t(`correction.kindTitle.${c.kind}`)}</h3>
        <StatusBadge tone={CORRECTION_TONE[c.status]}>{t(`correction.status.${c.status}`)}</StatusBadge>
      </div>
      <Facts
        items={[
          [t('correction.original'), formatMoney(c.originalAmount)],
          [t('correction.proposed'), formatMoney(c.proposedAmount)],
          c.differenceBefore ? [t('correction.differenceBefore'), formatMoney(c.differenceBefore)] : null,
          c.differenceAfter ? [t('correction.differenceAfter'), formatMoney(c.differenceAfter)] : null,
          [t('correction.reason'), c.reason],
          [t('correction.requestedAt'), time(c.requestedAt)],
          orderStatus ? [t('correction.orderState'), t(`caseLabel.orderStatus.${orderStatus}`)] : null,
          paymentStatus
            ? [t('correction.paymentState'), t(`caseLabel.paymentStatus.${paymentStatus}`)]
            : null,
          c.decidedAt ? [t('correction.decidedAt'), time(c.decidedAt)] : null,
          c.decisionNote ? [t('correction.decisionNote'), c.decisionNote] : null,
        ]}
      />
      {c.refund ? (
        <div className="tc-stack tc-stack--sm">
          <h4>{t('correction.refund')}</h4>
          <RowTitle
            title={`${formatMoney(c.refund.amount)} · ${t(`caseLabel.refundStatus.${c.refund.status}`)}`}
            meta={`${t(`caseLabel.refundReason.${c.refund.reason}`)} · ${time(c.refund.createdAt)}`}
          />
        </div>
      ) : null}
      <p className="app-muted">{t('correction.rule')}</p>
    </section>
  );
}

/** RD-V03: the declined faulty-product claim behind a FAULT_CLAIM_DECLINED case (no money or stock change). */
export function DeclinedClaim({ request: r }: { request: S['ReturnRequest'] }) {
  const { t, i18n } = useTranslation();
  const time = (iso?: string) => (iso ? formatDateTime(iso, i18n.language) : '—');
  return (
    <section className="tc-stack tc-stack--sm" aria-labelledby="claim-title" data-testid="declined-claim">
      <h3 id="claim-title">{t('correction.claim.title')}</h3>
      <Facts
        items={[
          [t('correction.claim.kind'), t(`correction.claim.kindName.${r.kind}`)],
          [t('correction.claim.reason'), t(`correction.claim.reasonName.${r.reasonCode}`)],
          [t('correction.claim.status'), t(`correction.claim.statusName.${r.status}`)],
          r.note ? [t('correction.claim.customerNote'), r.note] : null,
          r.decisionNote ? [t('correction.claim.sellerReason'), r.decisionNote] : null,
          [t('correction.claim.createdAt'), time(r.createdAt)],
          r.decidedAt ? [t('correction.claim.decidedAt'), time(r.decidedAt)] : null,
        ]}
      />
      <ul className="admin-checks" aria-label={t('correction.claim.items')}>
        {r.items.map((i) => (
          <li key={i.lineId}>
            <RowTitle
              title={
                (i18n.language === 'km' ? i.productName?.km : i.productName?.en) ??
                i.productName?.en ??
                i.productName?.km ??
                i.lineId
              }
              meta={t('correction.claim.units', { count: i.quantity })}
            />
          </li>
        ))}
      </ul>
      <p className="app-muted">{t('correction.claim.limits')}</p>
    </section>
  );
}
