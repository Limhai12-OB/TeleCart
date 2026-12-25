import { useCallback, useRef, useState } from 'react';
import { Siren } from 'lucide-react';
import { ApiError, type components } from '@telecart/api-client';
import { formatDateTime, formatMoney, useTranslation } from '@telecart/i18n';
import {
  Alert,
  Button,
  DataTable,
  PageHeader,
  SegmentedControl,
  Select,
  StatusBadge,
  TextArea,
  type StatusTone,
} from '@telecart/ui';
import { adminRequest } from '../api';
import { AdminFeedback } from './hooks';
import { DetailPanel, Facts, ListState, OpenButton, ReviewLayout, RowTitle } from './review';
import { OPEN, useAdminAction } from './useAdminAction';
import { useAdminList } from './useAdminList';
import { CorrectionDetails, DeclinedClaim } from './CorrectionReview';
import {
  CASE_ACTIONS,
  KINDS,
  NOTE_MAX,
  correctionActions,
  noteMissing,
  resolutionsFor,
} from './correctionLogic';

type S = components['schemas'];
type Summary = S['OrderEscalationSummary'];
type Escalation = S['OrderEscalation'];
type Kind = Summary['kind'];
type Action = S['OrderEscalationAction']['action'];
type Resolution = NonNullable<S['OrderEscalationAction']['resolutionCode']>;

const STATUSES = ['ACTIVE', 'OPEN', 'ACKNOWLEDGED', 'RESOLVED'] as const;
type Status = (typeof STATUSES)[number];
const TONE: Record<Summary['status'], StatusTone> = {
  OPEN: 'warning',
  ACKNOWLEDGED: 'info',
  RESOLVED: 'success',
};

const path = (id?: string) =>
  `/admin/payment-reconciliation-escalations${id ? `/${encodeURIComponent(id)}` : ''}`;

/**
 * PROMPT-017 minimum escalation tools (OI-097, RD-U04, SM-10): the case queue, an audited detail view
 * and case actions. No action changes amounts, payment verification or stock; actions need a recent
 * authenticator confirmation (step-up) and are recorded in the audit log.
 */
export function EscalationsPage() {
  const { t, i18n } = useTranslation();
  const action = useAdminAction();
  const [status, setStatus] = useState<Status>('ACTIVE');
  const [kind, setKind] = useState<Kind | ''>('');
  const list = useAdminList<Summary>(
    useCallback(() => {
      const query = new URLSearchParams({ status, ...(kind ? { kind } : {}) });
      return adminRequest<S['OrderEscalationPage']>('GET', `${path()}?${query.toString()}`);
    }, [status, kind]),
  );
  const [selected, setSelected] = useState<Escalation | null>(null);
  const [note, setNote] = useState('');
  const [resolution, setResolution] = useState<Resolution | ''>('');
  const attempt = useRef<{ fingerprint: string; key: string } | null>(null);
  const time = (iso?: string) => (iso ? formatDateTime(iso, i18n.language) : '—');

  const open = (id: string) =>
    void action.run(OPEN, async (isCurrent) => {
      const item = await adminRequest<Escalation>('GET', path(id));
      if (!isCurrent()) return;
      setSelected(item);
      setNote('');
      setResolution('');
    });

  const act = (item: Escalation, name: Action) =>
    void action.run(
      name,
      async (isCurrent) => {
        const body: S['OrderEscalationAction'] = {
          expectedVersion: item.version,
          action: name,
          note: note.trim(),
          ...(name === 'RESOLVE' && resolution ? { resolutionCode: resolution } : {}),
        };
        // One key per input; the same input sent again after no answer is applied once.
        const fingerprint = `${item.escalationId}:${JSON.stringify(body)}`;
        if (!attempt.current || attempt.current.fingerprint !== fingerprint)
          attempt.current = { fingerprint, key: crypto.randomUUID() };
        try {
          const updated = await adminRequest<Escalation>(
            'POST',
            `${path(item.escalationId)}/actions`,
            body,
            attempt.current.key,
          );
          attempt.current = null;
          if (isCurrent()) {
            setSelected(updated);
            setNote('');
            setResolution('');
          }
        } catch (e) {
          if (e instanceof ApiError && e.kind === 'problem' && (e.status ?? 0) < 500) attempt.current = null;
          // The case or its correction changed meanwhile (CORRECTION_STALE keeps the case open): show it again.
          if (
            e instanceof ApiError &&
            (e.code === 'ESCALATION_CHANGED' || e.code === 'CORRECTION_STALE') &&
            isCurrent()
          ) {
            const fresh = await adminRequest<Escalation>('GET', path(item.escalationId));
            if (isCurrent()) setSelected(fresh);
          }
          throw e;
        }
        await list.reload();
      },
      {
        success: t(`escalation.done.${name}`),
        label: `${t(`escalation.action.${name}`)}: ${item.orderReference}`,
      },
    );

  const kindLabel = (k: Kind) => t(`escalation.kind.${k}`);
  const badge = (s: Summary['status']) => (
    <StatusBadge tone={TONE[s]}>{t(`escalation.status.${s}`)}</StatusBadge>
  );
  const allowed = new Set(selected?.allowedActions ?? []);
  const noteBad = noteMissing(note);
  const decisions = selected ? correctionActions(selected) : [];

  return (
    <div className="tc-stack tc-stack--lg">
      <PageHeader title={t('escalation.title')} description={t('escalation.text')} />
      <div className="tc-stack tc-stack--sm">
        <SegmentedControl
          label={t('review.filter')}
          hideLabel
          value={status}
          onChange={setStatus}
          options={STATUSES.map((s) => ({ value: s, label: t(`escalation.filter.${s}`) }))}
        />
        <Select
          label={t('escalation.kindLabel')}
          value={kind}
          onChange={(e) => setKind(e.target.value as Kind | '')}
          options={[
            { value: '', label: t('escalation.allKinds') },
            ...KINDS.map((k) => ({ value: k, label: kindLabel(k) })),
          ]}
        />
      </div>
      <ReviewLayout
        list={
          <div className="tc-stack">
            {!selected ? <AdminFeedback action={action} /> : null}
            <ListState list={list} empty={t('escalation.empty')} icon={Siren}>
              <DataTable
                caption={t('escalation.title')}
                rows={list.items ?? []}
                rowKey={(r) => r.escalationId}
                columns={[
                  {
                    key: 'order',
                    header: t('escalation.case'),
                    render: (r) => (
                      <RowTitle
                        title={`${r.orderReference} · ${kindLabel(r.kind)}`}
                        meta={
                          <>
                            {r.storeName ? <span>{r.storeName}</span> : null}
                            <span>{time(r.openedAt)}</span>
                          </>
                        }
                      />
                    ),
                  },
                  { key: 'status', header: t('escalation.statusLabel'), render: (r) => badge(r.status) },
                  {
                    key: 'open',
                    header: t('review.details'),
                    render: (r) => (
                      <OpenButton
                        selected={r.escalationId === selected?.escalationId}
                        disabled={action.deciding}
                        onClick={() => open(r.escalationId)}
                      />
                    ),
                  },
                ]}
              />
            </ListState>
          </div>
        }
        detail={
          selected ? (
            <DetailPanel
              itemId={selected.escalationId}
              title={`${selected.orderReference} · ${kindLabel(selected.kind)}`}
              subtitle={selected.storeName}
              status={badge(selected.status)}
            >
              <AdminFeedback action={action} />
              <Facts
                items={[
                  [
                    t('escalation.reason'),
                    t(`escalation.reasonCode.${selected.reasonCode}`, { defaultValue: selected.reasonCode }),
                  ],
                  [t('escalation.opened'), time(selected.openedAt)],
                  selected.orderStatus
                    ? [t('escalation.orderStatus'), t(`caseLabel.orderStatus.${selected.orderStatus}`)]
                    : null,
                  selected.paymentStatus
                    ? [t('escalation.paymentStatus'), t(`caseLabel.paymentStatus.${selected.paymentStatus}`)]
                    : null,
                  selected.paymentMethod
                    ? [t('escalation.method'), t(`caseLabel.paymentMethod.${selected.paymentMethod}`)]
                    : null,
                  selected.orderTotal ? [t('escalation.total'), formatMoney(selected.orderTotal)] : null,
                  selected.payableAt ? [t('escalation.payableAt'), time(selected.payableAt)] : null,
                  selected.paymentDeadline
                    ? [t('escalation.paymentDeadline'), time(selected.paymentDeadline)]
                    : null,
                  selected.reconciliationDeadline
                    ? [t('escalation.reconciliationDeadline'), time(selected.reconciliationDeadline)]
                    : null,
                  selected.stockHoldDeadline
                    ? [t('escalation.holdDeadline'), time(selected.stockHoldDeadline)]
                    : null,
                  selected.stockReleasedAt
                    ? [t('escalation.releasedAt'), time(selected.stockReleasedAt)]
                    : null,
                  selected.reservationStatus
                    ? [
                        t('escalation.reservation'),
                        `${selected.reservationStatus}${selected.reservedUnits !== undefined ? ` · ${t('escalation.units', { count: selected.reservedUnits })}` : ''}`,
                      ]
                    : null,
                  selected.reportedReference
                    ? [t('escalation.reportedReference'), selected.reportedReference]
                    : null,
                  selected.verifiedAmount
                    ? [t('escalation.verifiedAmount'), formatMoney(selected.verifiedAmount)]
                    : null,
                  selected.mismatchAmount
                    ? [t('escalation.mismatchAmount'), formatMoney(selected.mismatchAmount)]
                    : null,
                  selected.cashReceived
                    ? [t('escalation.cashReceived'), formatMoney(selected.cashReceived)]
                    : null,
                  selected.cashDifference
                    ? [t('escalation.cashDifference'), formatMoney(selected.cashDifference)]
                    : null,
                  selected.sellerRestriction
                    ? [t('escalation.seller'), t(`sellers.restriction.${selected.sellerRestriction}`)]
                    : null,
                  selected.openObligations !== undefined
                    ? [t('escalation.openObligations'), String(selected.openObligations)]
                    : null,
                  selected.resolutionCode
                    ? [
                        t('escalation.resolution'),
                        t(`escalation.resolutionCode.${selected.resolutionCode}`, {
                          defaultValue: selected.resolutionCode,
                        }),
                      ]
                    : null,
                  selected.resolvedAt ? [t('escalation.resolvedAt'), time(selected.resolvedAt)] : null,
                ]}
              />
              {selected.reportedReference ? <p className="app-muted">{t('escalation.claimNote')}</p> : null}
              {selected.correction ? (
                <CorrectionDetails
                  correction={selected.correction}
                  orderStatus={selected.orderStatus}
                  paymentStatus={selected.paymentStatus}
                />
              ) : null}
              {selected.returnRequest ? <DeclinedClaim request={selected.returnRequest} /> : null}
              {(selected.refunds ?? []).length > 0 ? (
                <div className="tc-stack tc-stack--sm">
                  <h3>{t('escalation.refunds')}</h3>
                  <ul className="admin-checks">
                    {(selected.refunds ?? []).map((r) => (
                      <li key={r.refundId}>
                        <RowTitle
                          title={`${formatMoney(r.amount)} · ${t(`caseLabel.refundStatus.${r.status}`)}`}
                          meta={`${t(`caseLabel.refundReason.${r.reason}`)}${r.overdue ? ` · ${t('escalation.overdue')}` : ''}${r.disputeReason ? ` · ${t(`caseLabel.disputeReason.${r.disputeReason}`)}` : ''}`}
                        />
                      </li>
                    ))}
                  </ul>
                  <p className="app-muted">{t('escalation.refundNote')}</p>
                </div>
              ) : null}
              {selected.history.length > 0 ? (
                <div className="tc-stack tc-stack--sm">
                  <h3>{t('escalation.history')}</h3>
                  <ol className="admin-checks">
                    {selected.history.map((h, n) => (
                      <li key={`${h.at}-${n}`}>
                        <RowTitle
                          title={`${h.dimension ?? ''} ${h.from ? `${h.from} → ` : ''}${h.to}`.trim()}
                          meta={time(h.at)}
                        />
                      </li>
                    ))}
                  </ol>
                </div>
              ) : null}
              {selected.notes.length > 0 ? (
                <div className="tc-stack tc-stack--sm">
                  <h3>{t('escalation.notes')}</h3>
                  <ol className="admin-checks">
                    {selected.notes.map((n, i) => (
                      <li key={`${n.createdAt}-${i}`}>
                        <RowTitle
                          title={n.note}
                          meta={`${t(`escalation.action.${n.action}`)} · ${time(n.createdAt)}`}
                        />
                      </li>
                    ))}
                  </ol>
                </div>
              ) : null}
              {allowed.size > 0 ? (
                <div className="admin-decision">
                  <TextArea
                    label={t('escalation.note')}
                    hint={t('escalation.noteHint')}
                    rows={3}
                    required
                    maxLength={NOTE_MAX}
                    value={note}
                    disabled={action.locked}
                    onChange={(e) => setNote(e.target.value)}
                  />
                  {allowed.has('RESOLVE') ? (
                    <Select
                      label={t('escalation.resolutionLabel')}
                      value={resolution}
                      disabled={action.locked}
                      onChange={(e) => setResolution(e.target.value as Resolution | '')}
                      options={[
                        { value: '', label: t('escalation.chooseResolution') },
                        ...resolutionsFor(selected.kind).map((r) => ({
                          value: r,
                          label: t(`escalation.resolutionCode.${r}`),
                        })),
                      ]}
                    />
                  ) : null}
                  <p className="app-muted">
                    {t(decisions.length > 0 ? 'correction.decisionLimits' : 'escalation.limits')}
                  </p>
                  {decisions.length > 0 ? (
                    <div className="admin-actions" data-testid="correction-decisions">
                      {decisions.map((a) => (
                        <Button
                          key={a}
                          variant={a === 'APPROVE_CORRECTION' ? 'primary' : 'danger'}
                          disabled={noteBad || (action.deciding && action.busy !== a)}
                          loading={action.busy === a}
                          onClick={() => act(selected, a)}
                          data-testid={
                            a === 'APPROVE_CORRECTION' ? 'approve-correction' : 'reject-correction'
                          }
                        >
                          {t(`escalation.action.${a}`)}
                        </Button>
                      ))}
                    </div>
                  ) : null}
                  <div className="admin-actions">
                    {CASE_ACTIONS.filter((a) => allowed.has(a)).map((a) => (
                      <Button
                        key={a}
                        variant={a === 'RESOLVE' ? 'primary' : a === 'CLOSE_REFUND' ? 'danger' : 'secondary'}
                        disabled={
                          noteBad ||
                          (a === 'RESOLVE' && !resolution) ||
                          (action.deciding && action.busy !== a)
                        }
                        loading={action.busy === a}
                        onClick={() => act(selected, a)}
                      >
                        {t(`escalation.action.${a}`)}
                      </Button>
                    ))}
                  </div>
                </div>
              ) : selected.status === 'RESOLVED' ? (
                <Alert tone="success" title={t('escalation.resolvedTitle')}>
                  {selected.resolutionNote ? <p>{selected.resolutionNote}</p> : null}
                </Alert>
              ) : null}
            </DetailPanel>
          ) : null
        }
      />
    </div>
  );
}
