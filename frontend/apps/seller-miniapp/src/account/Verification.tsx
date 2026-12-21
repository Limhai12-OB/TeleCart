import { useState, type FormEvent } from 'react';
import { BadgeCheck, Phone } from 'lucide-react';
import {
  Alert,
  Button,
  LoadingIndicator,
  SegmentedControl,
  StatusBadge,
  TextArea,
  TextField,
} from '@telecart/ui';
import { useTranslation } from '@telecart/i18n';
import type { BusinessProfile } from '@telecart/api-client';
import { openTelegramLink } from '@telecart/telegram';
import { api } from '../api';
import { useSellerSession } from '../sessionContext';
import { ActionResult, LoadFailed } from '../shared';
import { useAction, useLoad, useUnsavedChanges } from '../lib';

type Profile = BusinessProfile;
type SellerType = 'INDIVIDUAL' | 'BUSINESS';
type Draft = {
  sellerType: SellerType | '';
  legalName: string;
  tradingName: string;
  registrationNumber: string;
  businessAddress: string;
  province: string;
};

const draftOf = (p: Profile): Draft => ({
  sellerType: p.sellerType ?? '',
  legalName: p.legalName ?? '',
  tradingName: p.tradingName ?? '',
  registrationNumber: p.registrationNumber ?? '',
  businessAddress: p.businessAddress ?? '',
  province: p.province ?? '',
});
const opt = (v: string) => (v.trim() === '' ? undefined : v.trim());

/** Business details (FR-ONB-004, RD-H): individual seller or registered business. */
function BusinessForm({ profile, onSaved }: { profile: Profile; onSaved: (p: Profile) => void }) {
  const { t } = useTranslation();
  const action = useAction();
  const [draft, setDraft] = useState<Draft>(() => draftOf(profile));
  const [source, setSource] = useState(profile);
  if (source !== profile) {
    setSource(profile);
    setDraft(draftOf(profile));
  }
  const dirty = JSON.stringify(draft) !== JSON.stringify(draftOf(profile));
  useUnsavedChanges(dirty);
  const set = (key: keyof Draft) => (e: { currentTarget: { value: string } }) => {
    const value = e.currentTarget.value;
    setDraft((d) => ({ ...d, [key]: value }));
  };
  const business = draft.sellerType === 'BUSINESS';
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (draft.sellerType === '') return;
    const saved = await action.run(
      'save',
      () =>
        api.seller.updateBusinessProfile(profile.version, {
          sellerType: draft.sellerType as SellerType,
          legalName: draft.legalName.trim(),
          tradingName: opt(draft.tradingName),
          registrationNumber: business ? opt(draft.registrationNumber) : undefined,
          businessAddress: opt(draft.businessAddress),
          province: opt(draft.province),
        }),
      t('common.saved'),
    );
    if (saved) onSaved(saved);
  };
  return (
    <form
      className="mini-card mini-form"
      onSubmit={(e) => void submit(e)}
      aria-labelledby="business-title"
      noValidate
    >
      <div className="mini-toggle-row">
        <h2 id="business-title" className="mini-section-title">
          {t('verification.businessTitle')}
        </h2>
        <StatusBadge tone={profile.complete ? 'success' : 'neutral'}>
          {profile.complete ? t('verification.complete') : t('verification.incomplete')}
        </StatusBadge>
      </div>
      <ActionResult action={action} />
      <SegmentedControl<SellerType | ''>
        label={t('verification.sellerType')}
        value={draft.sellerType}
        onChange={(v) => setDraft((d) => ({ ...d, sellerType: v }))}
        options={[
          { value: 'INDIVIDUAL', label: t('verification.individual') },
          { value: 'BUSINESS', label: t('verification.business') },
        ]}
      />
      <TextField
        label={business ? t('verification.legalNameBusiness') : t('verification.legalNameIndividual')}
        required
        maxLength={160}
        value={draft.legalName}
        error={action.fields.legalName}
        onChange={set('legalName')}
      />
      <TextField
        label={t('verification.tradingName')}
        optionalLabel={t('common.optional')}
        maxLength={160}
        value={draft.tradingName}
        onChange={set('tradingName')}
      />
      {business ? (
        <TextField
          label={t('verification.registrationNumber')}
          required={profile.registrationRequired}
          maxLength={64}
          value={draft.registrationNumber}
          error={action.fields.registrationNumber}
          onChange={set('registrationNumber')}
        />
      ) : null}
      <TextArea
        label={t('verification.address')}
        optionalLabel={profile.addressRequired && business ? undefined : t('common.optional')}
        maxLength={500}
        rows={2}
        value={draft.businessAddress}
        error={action.fields.businessAddress}
        onChange={set('businessAddress')}
      />
      <TextField
        label={t('verification.province')}
        optionalLabel={t('common.optional')}
        maxLength={80}
        value={draft.province}
        onChange={set('province')}
      />
      <Button
        type="submit"
        block
        disabled={!dirty || draft.sellerType === '' || draft.legalName.trim() === ''}
        loading={action.busy === 'save'}
      >
        {t('common.save')}
      </Button>
    </form>
  );
}

/**
 * Phone verification by sharing the Telegram contact with the bot (RD-K01). Signing in with
 * Telegram does not prove the phone number; the bot checks that the shared contact is the seller's
 * own Telegram account. Needs the bot to receive messages (isolated test bot: messaging mode).
 */
function PhoneVerification({ profile, onStarted }: { profile: Profile; onStarted: () => void }) {
  const { t } = useTranslation();
  const { webApp } = useSellerSession();
  const action = useAction();
  const [phone, setPhone] = useState('');
  const [link, setLink] = useState<string | null>(null);
  if (profile.phoneVerified) {
    return (
      <section className="mini-card mini-form" aria-labelledby="phone-title">
        <h2 id="phone-title" className="mini-section-title">
          <Phone size={20} aria-hidden="true" /> {t('verification.phoneTitle')}
        </h2>
        <p>
          {t('account.phoneVerified')}
          {profile.phoneMasked ? ` · ${profile.phoneMasked}` : ''}
        </p>
      </section>
    );
  }
  return (
    <form
      className="mini-card mini-form"
      aria-labelledby="phone-title"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void action
          .run('phone', () => api.seller.startPhoneVerification(phone.trim()))
          .then((challenge) => {
            if (!challenge) return;
            onStarted();
            if (challenge.telegramLink) {
              setLink(challenge.telegramLink);
              openTelegramLink(webApp, challenge.telegramLink);
            }
          });
      }}
    >
      <h2 id="phone-title" className="mini-section-title">
        <Phone size={20} aria-hidden="true" /> {t('verification.phoneTitle')}
      </h2>
      <p>{t('verification.phoneText')}</p>
      <ActionResult action={action} />
      {!profile.telegramVerified ? <Alert tone="info" title={t('verification.telegramFirst')} /> : null}
      <TextField
        label={t('profile.phone')}
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        hint={t('verification.phoneHint')}
        maxLength={32}
        value={phone}
        error={action.fields.phoneE164}
        onChange={(e) => setPhone(e.currentTarget.value)}
      />
      <Button type="submit" block disabled={phone.trim().length < 8} loading={action.busy === 'phone'}>
        {t('verification.phoneStart')}
      </Button>
      {link ? (
        <Alert tone="info" title={t('verification.phoneInBot')}>
          <p>{t('verification.phoneInBotText')}</p>
          <Button variant="secondary" onClick={() => openTelegramLink(webApp, link)}>
            {t('verification.openBot')}
          </Button>
        </Alert>
      ) : null}
    </form>
  );
}

export function Verification() {
  const { t } = useTranslation();
  const identity = useLoad(() => api.sellerApp.identity(), 'identity');
  const profile = useLoad(() => api.seller.businessProfile(), 'business-profile');
  const submit = useAction();
  if (identity.failed || profile.failed)
    return <LoadFailed onRetry={() => (identity.reload(), profile.reload())} />;
  if (!identity.data || !profile.data) return <LoadingIndicator label={t('dashboard.loading')} />;
  const status = identity.data.verificationStatus;
  const canSubmit = status === 'NOT_SUBMITTED' || status === 'REJECTED' || status === 'REVOKED';
  const ready = profile.data.telegramVerified && profile.data.phoneVerified;
  return (
    <div className="mini-stack">
      <section className="mini-intro">
        <span className="mini-intro__icon" aria-hidden="true">
          <BadgeCheck size={24} />
        </span>
        <h1>{t('nav.verification')}</h1>
        <p>{t('verification.intro')}</p>
      </section>
      <section className="mini-card mini-form" aria-labelledby="status-title">
        <div className="mini-toggle-row">
          <h2 id="status-title" className="mini-section-title">
            {t('verification.statusTitle')}
          </h2>
          <StatusBadge
            tone={
              status === 'APPROVED'
                ? 'success'
                : status === 'PENDING_REVIEW'
                  ? 'warning'
                  : status === 'NOT_SUBMITTED'
                    ? 'neutral'
                    : 'danger'
            }
          >
            {t(`verification.status.${status}`)}
          </StatusBadge>
        </div>
        <p>{t(`verification.statusText.${status}`)}</p>
        {status === 'REJECTED' && identity.data.rejectionReason ? (
          <Alert tone="warning" title={t('verification.rejectedTitle')}>
            <p>{identity.data.rejectionReason}</p>
          </Alert>
        ) : null}
        <dl className="mini-facts">
          <div>
            <dt>{t('account.telegramVerified')}</dt>
            <dd>{profile.data.telegramVerified ? t('account.yes') : t('account.no')}</dd>
          </div>
          <div>
            <dt>{t('account.phone')}</dt>
            <dd>{profile.data.phoneVerified ? t('account.phoneVerified') : t('account.phoneMissing')}</dd>
          </div>
        </dl>
        <ActionResult action={submit} />
        {canSubmit ? (
          <Button
            disabled={!ready}
            loading={submit.busy === 'submit'}
            onClick={() =>
              void submit
                .run('submit', () => api.seller.submitVerification(), t('verification.submitted'))
                .then((r) => r && identity.reload())
            }
          >
            {status === 'NOT_SUBMITTED' ? t('verification.submit') : t('verification.resubmit')}
          </Button>
        ) : null}
        {canSubmit && !ready ? <p className="mini-muted">{t('verification.submitNeeds')}</p> : null}
        <p className="mini-muted">{t('verification.noAutoApproval')}</p>
      </section>
      <PhoneVerification profile={profile.data} onStarted={() => undefined} />
      <BusinessForm profile={profile.data} onSaved={profile.replace} />
      <Alert tone="info" title={t('verification.evidenceTitle')}>
        <p>{t('verification.evidenceText')}</p>
      </Alert>
    </div>
  );
}
