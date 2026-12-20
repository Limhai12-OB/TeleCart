import { useEffect, useState, type FormEvent } from 'react';
import { Building2 } from 'lucide-react';
import type { BusinessProfile } from '@telecart/api-client';
import { useTranslation } from '@telecart/i18n';
import { Button, Card, FormActions, FormGrid, Select, StatusBadge, TextField } from '@telecart/ui';
import { api } from '../api';
import { fieldError } from '../auth/errors';
import { useAction } from './actions';
import { ActionFeedback } from './hooks';

type SellerType = 'INDIVIDUAL' | 'BUSINESS';

/**
 * Private business profile (RD-K03). Registration and address are asked only for businesses and
 * required only when TeleCart's policy gates say so; verified phone and Telegram are reused.
 */
export function BusinessProfileCard() {
  const { t } = useTranslation();
  const action = useAction();
  const [profile, setProfile] = useState<BusinessProfile | null>(null);
  const [form, setForm] = useState({
    sellerType: 'INDIVIDUAL' as SellerType,
    legalName: '',
    tradingName: '',
    registrationNumber: '',
    businessAddress: '',
    province: '',
  });

  useEffect(() => {
    api.seller
      .businessProfile()
      .then((p) => {
        setProfile(p);
        setForm({
          sellerType: (p.sellerType ?? 'INDIVIDUAL') as SellerType,
          legalName: p.legalName ?? '',
          tradingName: p.tradingName ?? '',
          registrationNumber: p.registrationNumber ?? '',
          businessAddress: p.businessAddress ?? '',
          province: p.province ?? '',
        });
      })
      .catch(() => setProfile(null));
  }, []);

  if (!profile) return null;
  const business = form.sellerType === 'BUSINESS';
  const opt = (v: string) => (v.trim() ? v.trim() : undefined);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!profile) return;
    await action.run(
      'save',
      async () =>
        setProfile(
          await api.seller.updateBusinessProfile(profile.version, {
            sellerType: form.sellerType,
            legalName: form.legalName.trim(),
            tradingName: opt(form.tradingName),
            registrationNumber: business ? opt(form.registrationNumber) : undefined,
            businessAddress: opt(form.businessAddress),
            province: opt(form.province),
          }),
        ),
      { success: t('profile.saved'), label: t('profile.save') },
    );
  }

  return (
    <Card
      title={t('profile.title')}
      icon={Building2}
      subtitle={t('profile.text')}
      actions={
        <StatusBadge tone={profile.complete ? 'success' : 'neutral'}>
          {profile.complete ? t('profile.complete') : t('profile.incomplete')}
        </StatusBadge>
      }
    >
      <form className="tc-stack" onSubmit={(e) => void save(e)} noValidate>
        <ActionFeedback action={action} />
        <Select
          label={t('profile.sellerType')}
          value={form.sellerType}
          onChange={(e) => setForm({ ...form, sellerType: e.target.value as SellerType })}
          options={(['INDIVIDUAL', 'BUSINESS'] as const).map((v) => ({
            value: v,
            label: t(`profile.sellerTypes.${v}`),
          }))}
        />
        <FormGrid>
          <TextField
            label={t(`profile.legalName.${form.sellerType}`)}
            value={form.legalName}
            maxLength={160}
            required
            autoComplete={business ? 'organization' : 'name'}
            error={fieldError(t, action.error, 'legalName', business ? 'businessName' : 'legalName')}
            onChange={(e) => setForm({ ...form, legalName: e.target.value })}
          />
          <TextField
            label={t('profile.tradingName')}
            value={form.tradingName}
            maxLength={160}
            optionalLabel={t('form.optional')}
            onChange={(e) => setForm({ ...form, tradingName: e.target.value })}
          />
          {business ? (
            <TextField
              label={t('profile.registration')}
              value={form.registrationNumber}
              maxLength={64}
              required={profile.registrationRequired}
              optionalLabel={profile.registrationRequired ? undefined : t('form.optional')}
              error={fieldError(t, action.error, 'registrationNumber')}
              onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })}
            />
          ) : null}
          <TextField
            label={t('profile.address')}
            hint={t('profile.addressHint')}
            value={form.businessAddress}
            maxLength={500}
            autoComplete="street-address"
            required={business && profile.addressRequired}
            optionalLabel={business && profile.addressRequired ? undefined : t('form.optional')}
            error={fieldError(t, action.error, 'businessAddress')}
            onChange={(e) => setForm({ ...form, businessAddress: e.target.value })}
          />
          <TextField
            label={t('profile.province')}
            value={form.province}
            maxLength={64}
            optionalLabel={t('form.optional')}
            onChange={(e) => setForm({ ...form, province: e.target.value })}
          />
        </FormGrid>
        <p className="app-muted">
          {t('profile.verified')}
          {profile.phoneMasked ? ` ${t('profile.phone', { phone: profile.phoneMasked })}` : ''}
        </p>
        <FormActions>
          <Button type="submit" disabled={action.running} loading={action.busy === 'save'}>
            {t('profile.save')}
          </Button>
        </FormActions>
      </form>
    </Card>
  );
}
