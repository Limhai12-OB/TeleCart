import { useState, type FormEvent } from 'react';
import { FileText } from 'lucide-react';
import {
  Alert,
  Button,
  Checkbox,
  Disclosure,
  LoadingIndicator,
  StatusBadge,
  TextField,
  type StatusTone,
} from '@telecart/ui';
import { formatDate, useTranslation } from '@telecart/i18n';
import type {
  LocalizedText,
  PlatformPolicyStatus,
  PolicyVersion,
  ReturnPreference,
  StoreDisclosures as Disclosures,
} from '@telecart/api-client';
import { api } from '../api';
import { ActionResult, LoadFailed } from '../shared';
import { useAction, useLoad, useUnsavedChanges } from '../lib';
import { StoreGate } from './StoreGate';

const PREFERENCES: ReadonlyArray<ReturnPreference> = ['RETURNS_7_DAYS', 'EXCHANGES_7_DAYS', 'STANDARD_ONLY'];

const pick = (text: LocalizedText | undefined, lang: string) =>
  (lang === 'en' ? (text?.en ?? text?.km) : (text?.km ?? text?.en)) ?? '';

const statusTone = (status: PlatformPolicyStatus | Disclosures['legalStatus']): StatusTone =>
  status === 'APPROVED'
    ? 'success'
    : status === 'PENDING_LEGAL_APPROVAL' || status === 'TEST_CONTENT'
      ? 'warning'
      : 'neutral';

/**
 * Return preference (RD-O07, RD-O08): one of three choices. Windows, conditions and the delivery-fee rule are
 * TeleCart standard rules, so the seller writes nothing. A change publishes a version for new orders only.
 */
function Returns({ storeId }: { storeId: string }) {
  const { t } = useTranslation();
  const policies = useLoad(() => api.seller.policies(storeId), `policies:${storeId}`);
  const action = useAction();
  const [choice, setChoice] = useState<ReturnPreference | null>(null);
  const current: PolicyVersion | undefined = policies.data
    ? [...policies.data.items].sort((a, b) => b.versionNumber - a.versionNumber)[0]
    : undefined;
  const saved = current?.returnPreference ?? null;
  const selected = choice ?? saved;
  useUnsavedChanges(choice !== null && choice !== saved);
  if (policies.failed) return <LoadFailed onRetry={policies.reload} />;
  if (!policies.data) return <LoadingIndicator label={t('dashboard.loading')} />;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!choice || choice === saved) return;
    const created = await action.run(
      'returns',
      () => api.seller.publishPolicy(storeId, { returnPreference: choice }),
      t('returns.saved'),
    );
    if (created) {
      setChoice(null);
      policies.reload();
    }
  };

  return (
    <form
      className="mini-card mini-form"
      onSubmit={(e) => void submit(e)}
      noValidate
      aria-labelledby="returns-title"
    >
      <h2 id="returns-title" className="mini-section-title">
        {t('returns.title')}
      </h2>
      <ActionResult action={action} />
      {current && current.policyModel !== 'STANDARD' ? (
        <p className="mini-muted">{t('returns.legacy')}</p>
      ) : null}
      <fieldset className="mini-choice">
        <legend className="tc-visually-hidden">{t('returns.legend')}</legend>
        {PREFERENCES.map((p) => (
          <label key={p} className="tc-checkbox mini-option">
            <input
              type="radio"
              name={`returns-${storeId}`}
              value={p}
              checked={selected === p}
              onChange={() => setChoice(p)}
            />
            <strong>{t(`returns.${p}`)}</strong>
            <small>{t(`returns.${p}Text`)}</small>
          </label>
        ))}
      </fieldset>
      <p className="mini-muted">{t('returns.always')}</p>
      {action.fields.returnPreference ? (
        <p className="tc-field__error" role="alert">
          {action.fields.returnPreference}
        </p>
      ) : null}
      <p className="mini-muted">{t('returns.newOrders')}</p>
      <Button type="submit" block disabled={!choice || choice === saved} loading={action.busy === 'returns'}>
        {t('returns.save')}
      </Button>
    </form>
  );
}

/**
 * TeleCart policies (RD-O01): read-only, versioned, bilingual. The seller accepts the versions in force once per
 * store. Synthetic text is labelled as test text; legal approval stays with TeleCart (OI-019).
 */
function PlatformPolicies({ storeId }: { storeId: string }) {
  const { t, i18n } = useTranslation();
  const policies = useLoad(() => api.seller.platformPolicies(storeId), `platform-policies:${storeId}`);
  const action = useAction();
  const [agreed, setAgreed] = useState(false);
  if (policies.failed) return <LoadFailed onRetry={policies.reload} />;
  if (!policies.data) return <LoadingIndicator label={t('dashboard.loading')} />;
  const data = policies.data;
  const required = data.items.filter((p) => p.acknowledgmentRequired);
  const earlier = required.some((p) => p.acknowledged) && !data.allAcknowledged;

  const accept = async () => {
    const result = await action.run(
      'accept',
      () =>
        api.seller.acknowledgePlatformPolicies(
          storeId,
          required.map((p) => p.policyVersionId),
        ),
      t('platform.done'),
    );
    if (result) {
      setAgreed(false);
      policies.replace(result);
    } else policies.reload();
  };

  return (
    <section id="platform-policies" className="mini-card mini-form" aria-labelledby="platform-title">
      <div className="mini-toggle-row">
        <h2 id="platform-title" className="mini-section-title">
          {t('platform.title')}
        </h2>
        <StatusBadge tone={statusTone(data.status)}>{t(`platform.status.${data.status}`)}</StatusBadge>
      </div>
      <p className="mini-muted">{t('platform.intro')}</p>
      <ActionResult action={action} />
      {data.status === 'UNAVAILABLE' ? <p>{t('platform.unavailableText')}</p> : null}
      {data.status === 'TEST_CONTENT' ? (
        <Alert tone="warning" title={t('platform.status.TEST_CONTENT')}>
          <p>{t('platform.testText')}</p>
        </Alert>
      ) : null}
      {earlier ? <p>{t('platform.changed')}</p> : null}
      {data.items.map((p) => (
        <Disclosure
          key={p.policyVersionId}
          label={`${t(`platform.code.${p.code}`)} · ${t('platform.version', { number: p.versionNumber })}`}
        >
          <h3 className="mini-policy__title">{pick(p.title, i18n.language)}</h3>
          <p className="mini-policy__body">{pick(p.body, i18n.language)}</p>
          {p.acknowledged && p.acknowledgedAt ? (
            <p className="mini-muted">
              {t('platform.accepted', { date: formatDate(p.acknowledgedAt, i18n.language) })}
            </p>
          ) : null}
        </Disclosure>
      ))}
      {required.length > 0 && !data.allAcknowledged ? (
        <>
          <Checkbox
            label={t('platform.accept')}
            checked={agreed}
            onChange={(e) => setAgreed(e.currentTarget.checked)}
          />
          <Button block disabled={!agreed} loading={action.busy === 'accept'} onClick={() => void accept()}>
            {t('platform.submit')}
          </Button>
        </>
      ) : null}
    </section>
  );
}

/**
 * Seller-specific details shown to customers (RD-K04 as simplified by RD-O01): the public seller name and, where
 * registration applies, whether to show the registration number. The privacy notice and terms are TeleCart's;
 * texts a seller wrote earlier stay stored because this form leaves them out of its request.
 */
function SellerInfo({ storeId }: { storeId: string }) {
  const { t } = useTranslation();
  const disclosures = useLoad(() => api.seller.disclosures(storeId), `disclosures:${storeId}`);
  const action = useAction();
  const [draft, setDraft] = useState<{ name: string; showRegistration: boolean } | null>(null);
  const [source, setSource] = useState<Disclosures | null>(null);
  if (disclosures.data !== source) {
    setSource(disclosures.data);
    setDraft(
      disclosures.data
        ? {
            name: disclosures.data.publicSellerName ?? '',
            showRegistration: disclosures.data.showRegistration,
          }
        : null,
    );
  }
  const data = disclosures.data;
  const dirty =
    !!draft &&
    !!data &&
    (draft.name !== (data.publicSellerName ?? '') || draft.showRegistration !== data.showRegistration);
  useUnsavedChanges(dirty);
  if (disclosures.failed) return <LoadFailed onRetry={disclosures.reload} />;
  if (!data || !draft) return <LoadingIndicator label={t('dashboard.loading')} />;
  const registration = data.sections.find((s) => s.code === 'BUSINESS_REGISTRATION');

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
                publicSellerName: draft.name.trim() === '' ? undefined : draft.name.trim(),
                showRegistration: draft.showRegistration,
              }),
            t('common.saved'),
          )
          .then((saved) => saved && disclosures.replace(saved));
      }}
    >
      <div className="mini-toggle-row">
        <h2 id="disclosures-title" className="mini-section-title">
          {t('sellerInfo.title')}
        </h2>
        <StatusBadge tone={statusTone(data.legalStatus)}>
          {t(`policies.legal.${data.legalStatus}`)}
        </StatusBadge>
      </div>
      <p className="mini-muted">{t('sellerInfo.text')}</p>
      <ActionResult action={action} />
      <TextField
        label={t('policies.publicSellerName')}
        maxLength={160}
        value={draft.name}
        error={action.fields.publicSellerName}
        onChange={(e) => {
          const name = e.currentTarget.value;
          setDraft((d) => (d ? { ...d, name } : d));
        }}
      />
      {registration && registration.state !== 'NOT_APPLICABLE' ? (
        <Checkbox
          label={t('policies.showRegistration')}
          checked={draft.showRegistration}
          onChange={(e) => {
            const checked = e.currentTarget.checked;
            setDraft((d) => (d ? { ...d, showRegistration: checked } : d));
          }}
        />
      ) : null}
      {data.legalStatus !== 'APPROVED' ? <p className="mini-muted">{t('policies.legalText')}</p> : null}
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
          <Returns storeId={storeId} />
          <PlatformPolicies storeId={storeId} />
          <SellerInfo storeId={storeId} />
        </div>
      )}
    </StoreGate>
  );
}
