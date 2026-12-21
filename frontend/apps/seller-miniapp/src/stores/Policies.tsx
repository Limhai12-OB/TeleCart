import { useState, type FormEvent } from 'react';
import { FileText } from 'lucide-react';
import {
  Alert,
  Button,
  Checkbox,
  LoadingIndicator,
  SegmentedControl,
  StatusBadge,
  TextArea,
  TextField,
} from '@telecart/ui';
import { formatDate, useTranslation } from '@telecart/i18n';
import type { PolicyVersion, StoreDisclosures as Disclosures } from '@telecart/api-client';
import { api } from '../api';
import { ActionResult, LoadFailed } from '../shared';
import { useAction, useLoad, useUnsavedChanges } from '../lib';
import { StoreGate } from './StoreGate';

type Refundable = PolicyVersion['deliveryFeeRefundable'];

const opt = (v: string) => (v.trim() === '' ? undefined : v.trim());
const pair = (km: string, en: string) => ({ km: opt(km), en: opt(en) });

/**
 * Return policy (PROMPT-014B batch G; FR-STORE-009, RD-J10). Publishing creates a new version for
 * future orders; orders keep the version they were placed under. The app proposes no window, fee
 * treatment or wording: the seller enters them and the server applies its limits.
 */
function ReturnPolicy({ storeId }: { storeId: string }) {
  const { t, i18n } = useTranslation();
  const policies = useLoad(() => api.seller.policies(storeId), `policies:${storeId}`);
  const action = useAction();
  const [days, setDays] = useState('');
  const [refundable, setRefundable] = useState<Refundable | ''>('');
  const [conditions, setConditions] = useState({ km: '', en: '' });
  const [treatment, setTreatment] = useState({ km: '', en: '' });
  const [editing, setEditing] = useState(false);
  useUnsavedChanges(editing && (days !== '' || conditions.km !== '' || conditions.en !== ''));

  if (policies.failed) return <LoadFailed onRetry={policies.reload} />;
  if (!policies.data) return <LoadingIndicator label={t('dashboard.loading')} />;
  const current: PolicyVersion | undefined = [...policies.data.items].sort(
    (a, b) => b.versionNumber - a.versionNumber,
  )[0];
  const ready =
    days.trim() !== '' &&
    refundable !== '' &&
    (conditions.km.trim() !== '' || conditions.en.trim() !== '') &&
    (treatment.km.trim() !== '' || treatment.en.trim() !== '');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!ready) return;
    const created = await action.run(
      'policy',
      () =>
        api.seller.publishPolicy(storeId, {
          returnWindowDays: Number(days),
          deliveryFeeRefundable: refundable,
          returnConditions: pair(conditions.km, conditions.en),
          deliveryFeeRefundTreatment: pair(treatment.km, treatment.en),
        }),
      t('policies.published'),
    );
    if (created) {
      setEditing(false);
      policies.reload();
    }
  };

  return (
    <section className="mini-card mini-form" aria-labelledby="policy-title">
      <h2 id="policy-title" className="mini-section-title">
        {t('policies.returnTitle')}
      </h2>
      <ActionResult action={action} />
      {current ? (
        <dl className="mini-facts">
          <div>
            <dt>{t('policies.version')}</dt>
            <dd>
              {current.versionNumber} · {formatDate(current.effectiveFrom, i18n.language)}
            </dd>
          </div>
          <div>
            <dt>{t('policies.window')}</dt>
            <dd>{t('policies.days', { count: current.returnWindowDays })}</dd>
          </div>
          <div>
            <dt>{t('policies.feeRefundable')}</dt>
            <dd>{t(`policies.refundable.${current.deliveryFeeRefundable}`)}</dd>
          </div>
        </dl>
      ) : (
        <p>{t('policies.none')}</p>
      )}
      {editing ? (
        <form className="mini-form" onSubmit={(e) => void submit(e)} noValidate>
          <TextField
            label={t('policies.window')}
            hint={t('policies.windowHint')}
            inputMode="numeric"
            required
            value={days}
            error={action.fields.returnWindowDays}
            onChange={(e) => setDays(e.currentTarget.value.replace(/[^0-9]/g, ''))}
          />
          <SegmentedControl<Refundable | ''>
            label={t('policies.feeRefundable')}
            value={refundable}
            onChange={setRefundable}
            options={[
              { value: 'YES', label: t('policies.refundable.YES') },
              { value: 'NO', label: t('policies.refundable.NO') },
              { value: 'CONDITIONAL', label: t('policies.refundable.CONDITIONAL') },
            ]}
          />
          <TextArea
            label={t('policies.conditionsKm')}
            maxLength={500}
            rows={3}
            value={conditions.km}
            error={action.fields.returnConditions}
            onChange={(e) => setConditions({ ...conditions, km: e.currentTarget.value })}
          />
          <TextArea
            label={t('policies.conditionsEn')}
            maxLength={500}
            rows={3}
            value={conditions.en}
            onChange={(e) => setConditions({ ...conditions, en: e.currentTarget.value })}
          />
          <TextArea
            label={t('policies.treatmentKm')}
            maxLength={500}
            rows={2}
            value={treatment.km}
            error={action.fields.deliveryFeeRefundTreatment}
            onChange={(e) => setTreatment({ ...treatment, km: e.currentTarget.value })}
          />
          <TextArea
            label={t('policies.treatmentEn')}
            maxLength={500}
            rows={2}
            value={treatment.en}
            onChange={(e) => setTreatment({ ...treatment, en: e.currentTarget.value })}
          />
          <p className="mini-muted">{t('policies.versionNote')}</p>
          <Button type="submit" block disabled={!ready} loading={action.busy === 'policy'}>
            {t('policies.publish')}
          </Button>
          <Button variant="ghost" onClick={() => setEditing(false)}>
            {t('reauth.cancel')}
          </Button>
        </form>
      ) : (
        <Button variant="secondary" onClick={() => setEditing(true)}>
          {current ? t('policies.newVersion') : t('policies.create')}
        </Button>
      )}
    </section>
  );
}

type DisclosureDraft = {
  publicSellerName: string;
  privacyKm: string;
  privacyEn: string;
  termsKm: string;
  termsEn: string;
  showRegistration: boolean;
};
const disclosureDraft = (d: Disclosures): DisclosureDraft => ({
  publicSellerName: d.publicSellerName ?? '',
  privacyKm: d.privacyNotice?.km ?? '',
  privacyEn: d.privacyNotice?.en ?? '',
  termsKm: d.terms?.km ?? '',
  termsEn: d.terms?.en ?? '',
  showRegistration: d.showRegistration,
});

/** Seller disclosures (FR-LEGAL; OI-019): legal approval stays with TeleCart and is shown, never set here. */
function StoreDisclosures({ storeId }: { storeId: string }) {
  const { t } = useTranslation();
  const disclosures = useLoad(() => api.seller.disclosures(storeId), `disclosures:${storeId}`);
  const action = useAction();
  const [draft, setDraft] = useState<DisclosureDraft | null>(null);
  const [source, setSource] = useState<Disclosures | null>(null);
  if (disclosures.data !== source) {
    setSource(disclosures.data);
    setDraft(disclosures.data ? disclosureDraft(disclosures.data) : null);
  }
  const dirty =
    !!draft &&
    !!disclosures.data &&
    JSON.stringify(draft) !== JSON.stringify(disclosureDraft(disclosures.data));
  useUnsavedChanges(dirty);
  if (disclosures.failed) return <LoadFailed onRetry={disclosures.reload} />;
  if (!disclosures.data || !draft) return <LoadingIndicator label={t('dashboard.loading')} />;
  const data = disclosures.data;
  const set = (key: keyof DisclosureDraft) => (e: { currentTarget: { value: string } }) => {
    const value = e.currentTarget.value;
    setDraft((d) => (d ? { ...d, [key]: value } : d));
  };
  return (
    <form
      id="disclosures"
      className="mini-card mini-form"
      aria-labelledby="disclosures-title"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void action
          .run(
            'save',
            () =>
              api.seller.updateDisclosures(storeId, data.version, {
                publicSellerName: opt(draft.publicSellerName),
                privacyNotice: pair(draft.privacyKm, draft.privacyEn),
                terms: pair(draft.termsKm, draft.termsEn),
                showRegistration: draft.showRegistration,
              }),
            t('common.saved'),
          )
          .then((saved) => saved && disclosures.replace(saved));
      }}
    >
      <div className="mini-toggle-row">
        <h2 id="disclosures-title" className="mini-section-title">
          {t('policies.disclosuresTitle')}
        </h2>
        <StatusBadge
          tone={
            data.legalStatus === 'APPROVED'
              ? 'success'
              : data.legalStatus === 'PENDING_LEGAL_APPROVAL'
                ? 'warning'
                : 'neutral'
          }
        >
          {t(`policies.legal.${data.legalStatus}`)}
        </StatusBadge>
      </div>
      <ActionResult action={action} />
      {data.legalStatus !== 'APPROVED' ? (
        <Alert tone="info" title={t('policies.legalTitle')}>
          <p>{t('policies.legalText')}</p>
        </Alert>
      ) : null}
      <TextField
        label={t('policies.publicSellerName')}
        maxLength={160}
        value={draft.publicSellerName}
        error={action.fields.publicSellerName}
        onChange={set('publicSellerName')}
      />
      <TextArea
        label={t('policies.privacyKm')}
        maxLength={4000}
        rows={4}
        value={draft.privacyKm}
        error={action.fields.privacyNotice}
        onChange={set('privacyKm')}
      />
      <TextArea
        label={t('policies.privacyEn')}
        maxLength={4000}
        rows={4}
        value={draft.privacyEn}
        onChange={set('privacyEn')}
      />
      <TextArea
        label={t('policies.termsKm')}
        maxLength={4000}
        rows={4}
        value={draft.termsKm}
        error={action.fields.terms}
        onChange={set('termsKm')}
      />
      <TextArea
        label={t('policies.termsEn')}
        maxLength={4000}
        rows={4}
        value={draft.termsEn}
        onChange={set('termsEn')}
      />
      <Checkbox
        label={t('policies.showRegistration')}
        checked={draft.showRegistration}
        onChange={(e) => {
          const checked = e.currentTarget.checked;
          setDraft((d) => (d ? { ...d, showRegistration: checked } : d));
        }}
      />
      <Button type="submit" block disabled={!dirty} loading={action.busy === 'save'}>
        {t('common.save')}
      </Button>
    </form>
  );
}

export function Policies() {
  const { t } = useTranslation();
  return (
    <StoreGate>
      {(storeId) => (
        <div className="mini-stack">
          <section className="mini-intro">
            <span className="mini-intro__icon" aria-hidden="true">
              <FileText size={24} />
            </span>
            <h1>{t('nav.policies')}</h1>
            <p>{t('policies.intro')}</p>
          </section>
          <ReturnPolicy storeId={storeId} />
          <StoreDisclosures storeId={storeId} />
        </div>
      )}
    </StoreGate>
  );
}
