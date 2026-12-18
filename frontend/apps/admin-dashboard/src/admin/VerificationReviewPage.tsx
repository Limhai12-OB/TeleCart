import { useEffect, useState } from 'react';
import { UserCheck } from 'lucide-react';
import type { VerificationSubmission } from '@telecart/api-client';
import { useTranslation } from '@telecart/i18n';
import {
  Button,
  Card,
  EmptyState,
  ErrorMessage,
  LoadingIndicator,
  PageHeader,
  Select,
  StatusBadge,
  TextArea,
} from '@telecart/ui';
import { api } from '../api';
import { useAdminAuth } from '../auth/useAdminAuth';
import { errorText } from '../auth/errors';
import { AdminFeedback } from './hooks';
import { useAdminAction } from './useAdminAction';

const STATUSES = ['PENDING_REVIEW', 'APPROVED', 'REJECTED', 'REVOKED'] as const;

/** SCR-ADM-004 and SCR-ADM-005: seller verification queue and decision (FR-ADMIN-001, FR-ONB-004). */
export function VerificationReviewPage() {
  const { t, i18n } = useTranslation();
  const { handleAuthError } = useAdminAuth();
  const action = useAdminAction();
  const [status, setStatus] = useState<(typeof STATUSES)[number]>('PENDING_REVIEW');
  const [items, setItems] = useState<VerificationSubmission[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [selected, setSelected] = useState<VerificationSubmission | null>(null);
  const [note, setNote] = useState('');

  useEffect(() => {
    let active = true;
    api.admin
      .verificationQueue(status)
      .then((page) => active && setItems(page.items))
      .catch((e: unknown) => {
        if (active && !handleAuthError(e)) setError(e);
      });
    return () => {
      active = false;
    };
  }, [status, handleAuthError]);

  async function decide(decision: 'APPROVE' | 'REJECT') {
    if (!selected) return;
    await action.run(
      decision,
      async () => {
        const result = await api.admin.decideVerification(
          selected.submissionId,
          decision,
          note.trim() || undefined,
        );
        setSelected(result);
        setItems((await api.admin.verificationQueue(status)).items);
        setNote('');
      },
      t('review.decided'),
    );
  }

  const when = (v?: string) => (v ? new Date(v).toLocaleString(i18n.language) : '—');
  return (
    <div className="tc-stack tc-stack--lg">
      <PageHeader eyebrow={t('nav.verification')} title={t('review.title')} description={t('review.text')} />
      <div className="dash-filter">
        <Select
          label={t('review.filter')}
          value={status}
          onChange={(e) => setStatus(e.target.value as (typeof STATUSES)[number])}
          options={STATUSES.map((s) => ({ value: s, label: t(`review.status.${s}`) }))}
        />
      </div>
      {error ? <ErrorMessage title={errorText(t, error)} /> : null}
      {!items ? (
        <LoadingIndicator label={t('auth.common.loading')} />
      ) : items.length === 0 ? (
        <div className="tc-card">
          <EmptyState title={t('review.empty')} icon={UserCheck} />
        </div>
      ) : (
        <ul className="dash-list">
          {items.map((s) => (
            <li key={s.submissionId}>
              <div className="dash-list__main">
                <span className="dash-list__title">{s.username ?? s.sellerId}</span>
                <span className="dash-list__meta">
                  {t('review.submittedAt', { when: when(s.submittedAt) })}
                </span>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setSelected(s);
                  setNote('');
                }}
              >
                {t('review.open')}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {selected ? (
        <Card
          title={selected.username ?? selected.sellerId}
          icon={UserCheck}
          actions={<StatusBadge tone="info">{t(`review.status.${selected.status}`)}</StatusBadge>}
        >
          <dl className="tc-facts">
            <dt>{t('review.telegram')}</dt>
            <dd>{when(selected.telegramVerifiedAt)}</dd>
            <dt>{t('review.phone')}</dt>
            <dd>
              {selected.phoneMasked ? `${selected.phoneMasked} · ${when(selected.phoneVerifiedAt)}` : '—'}
            </dd>
            <dt>{t('review.method')}</dt>
            <dd>
              {selected.phoneMethod
                ? t(`review.methods.${selected.phoneMethod}`, { defaultValue: selected.phoneMethod })
                : '—'}
            </dd>
            <dt>{t('review.statusLabel')}</dt>
            <dd>{t(`review.status.${selected.status}`)}</dd>
            <dt>{t('review.submitted')}</dt>
            <dd>{when(selected.submittedAt)}</dd>
            {selected.rejectionReason ? (
              <>
                <dt>{t('review.reason')}</dt>
                <dd>{selected.rejectionReason}</dd>
              </>
            ) : null}
          </dl>
          <AdminFeedback action={action} />
          {selected.status === 'PENDING_REVIEW' ? (
            <div className="tc-stack">
              <TextArea
                label={t('review.note')}
                hint={t('review.noteHint')}
                optionalLabel={t('review.noteOptional')}
                rows={3}
                maxLength={4000}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
              <div className="dash-inline">
                <Button loading={action.busy === 'APPROVE'} onClick={() => void decide('APPROVE')}>
                  {t('review.approve')}
                </Button>
                <Button
                  variant="danger"
                  disabled={!note.trim()}
                  loading={action.busy === 'REJECT'}
                  onClick={() => void decide('REJECT')}
                >
                  {t('review.reject')}
                </Button>
              </div>
            </div>
          ) : null}
        </Card>
      ) : null}
    </div>
  );
}
