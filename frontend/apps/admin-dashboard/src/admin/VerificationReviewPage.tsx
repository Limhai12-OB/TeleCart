import { useCallback, useState } from 'react';
import { CheckCircle2, CircleDashed, UserCheck } from 'lucide-react';
import type { VerificationSubmission } from '@telecart/api-client';
import { formatDateTime, useTranslation } from '@telecart/i18n';
import {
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
import { useAdminAction } from './useAdminAction';
import { useAdminList } from './useAdminList';

const STATUSES = ['PENDING_REVIEW', 'APPROVED', 'REJECTED', 'REVOKED'] as const;
type Status = (typeof STATUSES)[number];

/** One identity check: text and icon, never colour alone. */
function Check({ done, title, meta }: { done: boolean; title: string; meta: string }) {
  const Icon = done ? CheckCircle2 : CircleDashed;
  return (
    <li>
      <Icon className={done ? 'admin-checks__done' : undefined} size={20} aria-hidden="true" />
      <RowTitle title={title} meta={meta} />
    </li>
  );
}

/** SCR-ADM-004 and SCR-ADM-005: seller verification queue and decision (FR-ADMIN-001, FR-ONB-004). */
export function VerificationReviewPage() {
  const { t, i18n } = useTranslation();
  const action = useAdminAction();
  const [status, setStatus] = useState<Status>('PENDING_REVIEW');
  const list = useAdminList<VerificationSubmission>(
    useCallback(() => api.admin.verificationQueue(status), [status]),
  );
  const [selected, setSelected] = useState<VerificationSubmission | null>(null);
  const [note, setNote] = useState('');

  async function decide(decision: 'APPROVE' | 'REJECT') {
    if (!selected) return;
    await action.run(
      decision,
      async (isCurrent) => {
        const result = await api.admin.decideVerification(
          selected.submissionId,
          decision,
          note.trim() || undefined,
        );
        if (isCurrent()) {
          setSelected(result);
          setNote('');
        }
        await list.reload();
      },
      {
        success: t('review.decided'),
        label: `${t(decision === 'APPROVE' ? 'review.approve' : 'review.reject')}: ${selected.username ?? selected.sellerId}`,
      },
    );
  }

  const when = (v?: string) => (v ? formatDateTime(v, i18n.language) : '—');
  const badge = (value: string) => (
    <StatusBadge tone={toneFor(value)}>{t(`review.status.${value}`)}</StatusBadge>
  );

  return (
    <div className="tc-stack tc-stack--lg">
      <PageHeader title={t('review.title')} description={t('review.text')} />
      <SegmentedControl
        label={t('review.filter')}
        hideLabel
        value={status}
        onChange={setStatus}
        options={STATUSES.map((s) => ({ value: s, label: t(`review.status.${s}`) }))}
      />
      <ReviewLayout
        list={
          <ListState list={list} empty={t('review.empty')} icon={UserCheck}>
            <DataTable
              caption={t('review.title')}
              rows={list.items ?? []}
              rowKey={(s) => s.submissionId}
              columns={[
                {
                  key: 'seller',
                  header: t('review.seller'),
                  render: (s) => (
                    <RowTitle
                      title={s.username ?? s.sellerId}
                      meta={t('review.submittedAt', { when: when(s.submittedAt) })}
                    />
                  ),
                },
                { key: 'status', header: t('review.statusLabel'), render: (s) => badge(s.status) },
                {
                  key: 'open',
                  header: t('review.details'),
                  render: (s) => (
                    <OpenButton
                      selected={s.submissionId === selected?.submissionId}
                      disabled={action.deciding}
                      onClick={() => {
                        action.reset(); // never confirm a decision about another seller
                        setSelected(s);
                        setNote('');
                      }}
                    />
                  ),
                },
              ]}
            />
          </ListState>
        }
        detail={
          selected ? (
            <DetailPanel
              itemId={selected.submissionId}
              title={selected.username ?? selected.sellerId}
              subtitle={t('review.submittedAt', { when: when(selected.submittedAt) })}
              status={badge(selected.status)}
            >
              <Facts
                items={[
                  [t('review.statusLabel'), t(`review.status.${selected.status}`)],
                  [t('review.phoneNumber'), selected.phoneMasked ?? '—'],
                  [
                    t('review.method'),
                    selected.phoneMethod
                      ? t(`review.methods.${selected.phoneMethod}`, { defaultValue: selected.phoneMethod })
                      : '—',
                  ],
                  selected.rejectionReason ? [t('review.reason'), selected.rejectionReason] : null,
                ]}
              />
              <div className="tc-stack tc-stack--sm">
                <h3>{t('review.checks')}</h3>
                <ul className="admin-checks">
                  <Check
                    done={Boolean(selected.telegramVerifiedAt)}
                    title={t('review.telegram')}
                    meta={when(selected.telegramVerifiedAt)}
                  />
                  <Check
                    done={Boolean(selected.phoneVerifiedAt)}
                    title={t('review.phone')}
                    meta={when(selected.phoneVerifiedAt)}
                  />
                </ul>
                <p className="app-muted">{t('review.checksNote')}</p>
              </div>
              <AdminFeedback action={action} />
              {selected.status === 'PENDING_REVIEW' ? (
                <div className="admin-decision">
                  <TextArea
                    label={t('review.note')}
                    hint={t('review.noteHint')}
                    optionalLabel={t('review.noteOptional')}
                    rows={3}
                    maxLength={4000}
                    value={note}
                    disabled={action.locked}
                    onChange={(e) => setNote(e.target.value)}
                  />
                  <p className="app-muted">{t('review.decisionNote')}</p>
                  <div className="admin-actions">
                    <Button
                      disabled={action.busy === 'REJECT'}
                      loading={action.busy === 'APPROVE'}
                      onClick={() => void decide('APPROVE')}
                    >
                      {t('review.approve')}
                    </Button>
                    <Button
                      variant="danger"
                      disabled={!note.trim() || action.busy === 'APPROVE'}
                      loading={action.busy === 'REJECT'}
                      onClick={() => void decide('REJECT')}
                    >
                      {t('review.reject')}
                    </Button>
                  </div>
                </div>
              ) : null}
            </DetailPanel>
          ) : null
        }
      />
    </div>
  );
}
