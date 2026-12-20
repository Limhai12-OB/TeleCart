import { useCallback, useState } from 'react';
import { FileCheck2, FileText, LockKeyhole } from 'lucide-react';
import { ApiError, type PaymentConfigReview } from '@telecart/api-client';
import { formatDateTime, useTranslation } from '@telecart/i18n';
import {
  Alert,
  Button,
  DataTable,
  PageHeader,
  SegmentedControl,
  StatusBadge,
  TextArea,
  toneFor,
} from '@telecart/ui';
import { api } from '../api';
import { AdminFeedback } from './hooks';
import { DetailPanel, Facts, ListState, OpenButton, ReviewLayout, RowTitle } from './review';
import { OPEN, useAdminAction } from './useAdminAction';
import { useAdminList } from './useAdminList';

const STATUSES = ['FLAGGED', 'VERIFIED', 'KEPT_DISABLED', 'REVERTED'] as const;
type Status = (typeof STATUSES)[number];

/** SCR-ADM-009: payment configuration reviews with five-minute evidence links (TOD-07, RD-J02, RD-J08). */
export function PaymentReviewsPage() {
  const { t, i18n } = useTranslation();
  const action = useAdminAction();
  const [status, setStatus] = useState<Status>('FLAGGED');
  const list = useAdminList<PaymentConfigReview>(
    useCallback(() => api.admin.paymentReviews(status), [status]),
  );
  const [selected, setSelected] = useState<PaymentConfigReview | null>(null);
  const [reason, setReason] = useState('');

  /**
   * A review that is not found any more was replaced when the seller changed the details. The old
   * details are closed, so they cannot be decided again, and the list shows the current reviews.
   */
  const gone = async (error: unknown, isCurrent: () => boolean): Promise<never> => {
    if (!(error instanceof ApiError) || error.status !== 404) throw error;
    if (isCurrent()) {
      setSelected(null);
      setReason('');
      await list.reload();
    }
    throw new ApiError('problem', 404, 'PAYMENT_REVIEW_CHANGED', error.correlationId, error.message);
  };

  const open = (reviewId: string) =>
    void action.run(OPEN, async (isCurrent) => {
      const item = await api.admin.paymentReview(reviewId).catch((e: unknown) => gone(e, isCurrent));
      if (!isCurrent()) return;
      setSelected(item);
      setReason('');
    });

  const method = (review: PaymentConfigReview) =>
    t(`payReview.method.${review.method}`, { defaultValue: review.method });
  const flags = (review: PaymentConfigReview) =>
    (review.flagReasons ?? []).map((x) => t(`payReview.flag.${x}`, { defaultValue: x })).join(' · ');
  const badge = (value: string) => (
    <StatusBadge tone={toneFor(value)}>{t(`payReview.status.${value}`)}</StatusBadge>
  );
  const detail = selected?.detail;
  const evidence = detail?.evidence ?? [];

  return (
    <div className="tc-stack tc-stack--lg">
      <PageHeader title={t('payReview.title')} description={t('payReview.text')} />
      <SegmentedControl
        label={t('review.filter')}
        hideLabel
        value={status}
        onChange={setStatus}
        options={STATUSES.map((s) => ({ value: s, label: t(`payReview.status.${s}`) }))}
      />
      <ReviewLayout
        list={
          <div className="tc-stack">
            {!(selected && detail) ? <AdminFeedback action={action} /> : null}
            <ListState list={list} empty={t('payReview.empty')} icon={FileCheck2}>
              <DataTable
                caption={t('payReview.title')}
                rows={list.items ?? []}
                rowKey={(r) => r.reviewId}
                columns={[
                  {
                    key: 'method',
                    header: t('payReview.methodLabel'),
                    render: (r) => (
                      <RowTitle
                        title={method(r)}
                        meta={
                          <>
                            {flags(r) ? <span>{flags(r)}</span> : null}
                            <span>{formatDateTime(r.flaggedAt, i18n.language)}</span>
                          </>
                        }
                      />
                    ),
                  },
                  { key: 'status', header: t('payReview.statusLabel'), render: (r) => badge(r.status) },
                  {
                    key: 'open',
                    header: t('review.details'),
                    render: (r) => (
                      <OpenButton
                        selected={r.reviewId === selected?.reviewId}
                        disabled={action.deciding}
                        onClick={() => open(r.reviewId)}
                      />
                    ),
                  },
                ]}
              />
            </ListState>
          </div>
        }
        detail={
          selected && detail ? (
            <DetailPanel
              itemId={selected.reviewId}
              title={[detail.storeName, method(selected)].filter(Boolean).join(' · ')}
              subtitle={flags(selected)}
              status={badge(selected.status)}
            >
              <AdminFeedback action={action} />
              <Facts
                items={[
                  [t('payReview.accountName'), detail.accountName ?? '—'],
                  detail.previousVerifiedAccountName
                    ? [t('payReview.previousName'), detail.previousVerifiedAccountName]
                    : null,
                  detail.bankName ? [t('payReview.bank'), detail.bankName] : null,
                  detail.accountNumberMasked ? [t('payReview.number'), detail.accountNumberMasked] : null,
                ]}
              />
              {selected.method === 'KHQR' ? (
                <Alert tone="warning" title={t('payReview.khqrHidden')}>
                  <p>{t('payReview.khqrHiddenText')}</p>
                </Alert>
              ) : null}
              <div className="tc-stack tc-stack--sm">
                <h3>{t('payReview.evidence')}</h3>
                {evidence.length === 0 ? (
                  <Alert tone="warning" title={t('payReview.noEvidence')} />
                ) : (
                  <ul className="admin-checks">
                    {evidence.map((e) => (
                      <li key={e.evidenceId}>
                        <FileText size={20} aria-hidden="true" />
                        <RowTitle
                          title={t(`payReview.fileType.${e.contentType}`, { defaultValue: e.contentType })}
                          meta={t(`payReview.scan.${e.scanStatus}`, { defaultValue: e.scanStatus })}
                        />
                        {e.url ? (
                          <a
                            className="dash-card-link"
                            href={e.url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <LockKeyhole size={16} aria-hidden="true" />
                            {t('payReview.download')}
                          </a>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
                <p className="app-muted">{t('payReview.linkNote')}</p>
              </div>
              {selected.status === 'FLAGGED' ? (
                <div className="admin-decision">
                  <TextArea
                    label={t('sellers.reason')}
                    rows={3}
                    required
                    maxLength={4000}
                    value={reason}
                    disabled={action.locked}
                    onChange={(e) => setReason(e.target.value)}
                  />
                  <p className="app-muted">{t('review.decisionNote')}</p>
                  <div className="admin-actions">
                    {(['VERIFY', 'KEEP_DISABLED', 'REVERT'] as const).map((d) => (
                      <Button
                        key={d}
                        variant={d === 'VERIFY' ? 'primary' : d === 'REVERT' ? 'danger' : 'secondary'}
                        disabled={
                          !reason.trim() ||
                          (d === 'VERIFY' && evidence.length === 0) ||
                          (action.deciding && action.busy !== d)
                        }
                        loading={action.busy === d}
                        onClick={() =>
                          void action.run(
                            d,
                            async (isCurrent) => {
                              await api.admin
                                .decidePaymentReview(selected.reviewId, d, reason.trim())
                                .catch((e: unknown) => gone(e, isCurrent));
                              const updated = await api.admin.paymentReview(selected.reviewId);
                              if (isCurrent()) setSelected(updated);
                              await list.reload();
                            },
                            {
                              success: t('review.decided'),
                              label: `${t(`payReview.decision.${d}`)}: ${[detail.storeName, method(selected)].filter(Boolean).join(' · ')}`,
                            },
                          )
                        }
                      >
                        {t(`payReview.decision.${d}`)}
                      </Button>
                    ))}
                  </div>
                </div>
              ) : detail.decisionReason ? (
                <p className="app-muted">{detail.decisionReason}</p>
              ) : null}
            </DetailPanel>
          ) : null
        }
      />
    </div>
  );
}
