import { useEffect, useState } from 'react';
import { FileCheck2, FileText } from 'lucide-react';
import type { PaymentConfigReview } from '@telecart/api-client';
import { useTranslation } from '@telecart/i18n';
import {
  Alert,
  Button,
  Card,
  EmptyState,
  ErrorMessage,
  LoadingIndicator,
  PageHeader,
  StatusBadge,
} from '@telecart/ui';
import { api } from '../api';
import { useAdminAuth } from '../auth/useAdminAuth';
import { errorText } from '../auth/errors';
import { AdminFeedback } from './hooks';
import { useAdminAction } from './useAdminAction';

const STATUSES = ['FLAGGED', 'VERIFIED', 'KEPT_DISABLED', 'REVERTED'] as const;

/** SCR-ADM-009: payment configuration reviews with five-minute evidence links (TOD-07, RD-J02, RD-J08). */
export function PaymentReviewsPage() {
  const { t, i18n } = useTranslation();
  const { handleAuthError } = useAdminAuth();
  const action = useAdminAction();
  const [status, setStatus] = useState<(typeof STATUSES)[number]>('FLAGGED');
  const [items, setItems] = useState<PaymentConfigReview[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [selected, setSelected] = useState<PaymentConfigReview | null>(null);
  const [reason, setReason] = useState('');

  useEffect(() => {
    let active = true;
    api.admin
      .paymentReviews(status)
      .then((page) => active && setItems(page.items))
      .catch((e: unknown) => {
        if (active && !handleAuthError(e)) setError(e);
      });
    return () => {
      active = false;
    };
  }, [status, handleAuthError]);

  const open = (reviewId: string) =>
    void action.run('open', async () => {
      setSelected(await api.admin.paymentReview(reviewId));
      setReason('');
    });

  const detail = selected?.detail;
  return (
    <div className="tc-stack tc-stack--lg">
      <PageHeader
        eyebrow={t('nav.payments')}
        title={t('payReview.title')}
        description={t('payReview.text')}
      />
      <label className="tc-field">
        <span className="tc-field__label">{t('review.filter')}</span>
        <select
          className="dash-select"
          value={status}
          onChange={(e) => setStatus(e.target.value as (typeof STATUSES)[number])}
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(`payReview.status.${s}`)}
            </option>
          ))}
        </select>
      </label>
      {error ? <ErrorMessage title={errorText(t, error)} /> : null}
      {!items ? (
        <LoadingIndicator label={t('auth.common.loading')} />
      ) : items.length === 0 ? (
        <div className="tc-card">
          <EmptyState title={t('payReview.empty')} icon={FileCheck2} />
        </div>
      ) : (
        <ul className="dash-list">
          {items.map((r) => (
            <li key={r.reviewId}>
              <div className="dash-list__main">
                <span className="dash-list__title">
                  {t(`payReview.method.${r.method}`, { defaultValue: r.method })}
                </span>
                <span className="dash-list__meta">
                  {(r.flagReasons ?? [])
                    .map((x) => t(`payReview.flag.${x}`, { defaultValue: x }))
                    .join(' · ')}
                </span>
                <span className="dash-list__meta">{new Date(r.flaggedAt).toLocaleString(i18n.language)}</span>
              </div>
              <Button variant="secondary" size="sm" onClick={() => open(r.reviewId)}>
                {t('review.open')}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {selected && detail ? (
        <Card
          title={`${detail.storeName ?? ''} · ${t(`payReview.method.${selected.method}`, { defaultValue: selected.method })}`}
          icon={FileCheck2}
          actions={<StatusBadge tone="info">{t(`payReview.status.${selected.status}`)}</StatusBadge>}
        >
          <AdminFeedback action={action} />
          <dl className="auth-facts">
            <dt>{t('payReview.accountName')}</dt>
            <dd>{detail.accountName ?? '—'}</dd>
            {detail.previousVerifiedAccountName ? (
              <>
                <dt>{t('payReview.previousName')}</dt>
                <dd>{detail.previousVerifiedAccountName}</dd>
              </>
            ) : null}
            {detail.bankName ? (
              <>
                <dt>{t('payReview.bank')}</dt>
                <dd>{detail.bankName}</dd>
              </>
            ) : null}
            {detail.accountNumberMasked ? (
              <>
                <dt>{t('payReview.number')}</dt>
                <dd>{detail.accountNumberMasked}</dd>
              </>
            ) : null}
          </dl>
          <div className="tc-stack">
            <strong>{t('payReview.evidence')}</strong>
            {(detail.evidence ?? []).length === 0 ? (
              <Alert tone="warning" title={t('payReview.noEvidence')} />
            ) : null}
            <ul className="dash-list">
              {(detail.evidence ?? []).map((e) => (
                <li key={e.evidenceId}>
                  <div className="dash-list__main">
                    <span className="dash-list__title">{e.contentType}</span>
                    <span className="dash-list__meta">{t('payReview.scan', { status: e.scanStatus })}</span>
                  </div>
                  {e.url ? (
                    <a className="dash-card-link" href={e.url} target="_blank" rel="noopener noreferrer">
                      <FileText size={16} aria-hidden="true" /> {t('payReview.download')}
                    </a>
                  ) : null}
                </li>
              ))}
            </ul>
            <p className="app-muted">{t('payReview.linkNote')}</p>
          </div>
          {selected.status === 'FLAGGED' ? (
            <div className="tc-stack">
              <label className="tc-field">
                <span className="tc-field__label">{t('sellers.reason')}</span>
                <textarea
                  className="dash-textarea"
                  maxLength={4000}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </label>
              <div className="dash-inline">
                {(['VERIFY', 'KEEP_DISABLED', 'REVERT'] as const).map((d) => (
                  <Button
                    key={d}
                    variant={d === 'VERIFY' ? 'primary' : d === 'REVERT' ? 'danger' : 'secondary'}
                    disabled={!reason.trim() || (d === 'VERIFY' && (detail.evidence ?? []).length === 0)}
                    loading={action.busy === d}
                    onClick={() =>
                      void action.run(
                        d,
                        async () => {
                          await api.admin.decidePaymentReview(selected.reviewId, d, reason.trim());
                          setSelected(await api.admin.paymentReview(selected.reviewId));
                          setItems((await api.admin.paymentReviews(status)).items);
                        },
                        t('review.decided'),
                      )
                    }
                  >
                    {t(`payReview.decision.${d}`)}
                  </Button>
                ))}
              </div>
            </div>
          ) : (
            <p className="app-muted">{detail.decisionReason}</p>
          )}
        </Card>
      ) : null}
    </div>
  );
}
