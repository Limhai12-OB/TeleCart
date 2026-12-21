import { useState, type FormEvent } from 'react';
import { Plus, Trash2, Truck } from 'lucide-react';
import { Button, Checkbox, IconButton, LoadingIndicator, TextArea, TextField } from '@telecart/ui';
import { useTranslation } from '@telecart/i18n';
import type { FulfillmentSettings } from '@telecart/api-client';
import { api } from '../api';
import { ActionResult, LoadFailed } from '../shared';
import { useAction, useLoad, useUnsavedChanges } from '../lib';
import { StoreGate } from './StoreGate';

type ZoneDraft = {
  zoneId?: string;
  nameKm: string;
  nameEn: string;
  fee: string;
  periodKm: string;
  periodEn: string;
  active: boolean;
};
type Draft = {
  deliveryEnabled: boolean;
  zones: ZoneDraft[];
  pickupEnabled: boolean;
  location: string;
  instructionsKm: string;
  instructionsEn: string;
  hours: string;
};

const opt = (v: string) => (v.trim() === '' ? undefined : v.trim());

function draftOf(s: FulfillmentSettings): Draft {
  return {
    deliveryEnabled: s.deliveryEnabled,
    zones: (s.zones ?? []).map((z) => ({
      zoneId: z.zoneId,
      nameKm: z.name.km ?? '',
      nameEn: z.name.en ?? '',
      fee: z.fee.amount,
      periodKm: z.estimatedPeriod?.km ?? '',
      periodEn: z.estimatedPeriod?.en ?? '',
      active: z.active,
    })),
    pickupEnabled: s.pickupEnabled,
    location: s.pickup?.location ?? '',
    instructionsKm: s.pickup?.instructions?.km ?? '',
    instructionsEn: s.pickup?.instructions?.en ?? '',
    hours: s.pickup?.collectionPeriodHours ? String(s.pickup.collectionPeriodHours) : '',
  };
}

/**
 * Delivery and pickup (PROMPT-014B batch G; FR-STORE-008). Fees use the store currency; the server
 * validates zones, fees and pickup details, and keeps the version so two edits never overwrite each
 * other.
 */
function FulfillmentFor({ storeId }: { storeId: string }) {
  const { t } = useTranslation();
  const settings = useLoad(() => api.seller.fulfillment(storeId), `fulfillment:${storeId}`);
  const store = useLoad(() => api.seller.store(storeId), `store:${storeId}`);
  const action = useAction();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [source, setSource] = useState<FulfillmentSettings | null>(null);
  if (settings.data !== source) {
    setSource(settings.data);
    setDraft(settings.data ? draftOf(settings.data) : null);
  }
  const dirty =
    !!draft && !!settings.data && JSON.stringify(draft) !== JSON.stringify(draftOf(settings.data));
  useUnsavedChanges(dirty);

  if (settings.failed || store.failed) return <LoadFailed onRetry={settings.reload} />;
  if (!settings.data || !store.data || !draft) return <LoadingIndicator label={t('dashboard.loading')} />;
  const currency = store.data.primaryCurrency;

  const zone = (i: number, patch: Partial<ZoneDraft>) =>
    setDraft((d) => (d ? { ...d, zones: d.zones.map((z, j) => (j === i ? { ...z, ...patch } : z)) } : d));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const body: FulfillmentSettings = {
      deliveryEnabled: draft.deliveryEnabled,
      pickupEnabled: draft.pickupEnabled,
      zones: draft.zones.map((z) => ({
        zoneId: z.zoneId ?? crypto.randomUUID(),
        name: { km: opt(z.nameKm), en: opt(z.nameEn) },
        fee: { amount: z.fee.trim(), currency },
        estimatedPeriod:
          opt(z.periodKm) || opt(z.periodEn) ? { km: opt(z.periodKm), en: opt(z.periodEn) } : undefined,
        active: z.active,
      })),
      pickup: {
        enabled: draft.pickupEnabled,
        location: opt(draft.location),
        instructions:
          opt(draft.instructionsKm) || opt(draft.instructionsEn)
            ? { km: opt(draft.instructionsKm), en: opt(draft.instructionsEn) }
            : undefined,
        collectionPeriodHours: draft.hours.trim() === '' ? undefined : Number(draft.hours),
      },
    };
    const saved = await action.run(
      'save',
      () => api.seller.updateFulfillment(storeId, settings.data?.version ?? 0, body),
      t('common.saved'),
    );
    if (saved) settings.replace(saved);
  };

  return (
    <form
      className="mini-stack"
      onSubmit={(e) => void submit(e)}
      noValidate
      aria-labelledby="fulfillment-title"
    >
      <section className="mini-intro">
        <span className="mini-intro__icon" aria-hidden="true">
          <Truck size={24} />
        </span>
        <h1 id="fulfillment-title">{t('nav.delivery')}</h1>
        <p>{t('fulfillment.intro')}</p>
      </section>
      <ActionResult action={action} />
      <fieldset className="mini-card mini-form">
        <legend className="mini-section-title">{t('fulfillment.deliveryTitle')}</legend>
        <Checkbox
          label={t('fulfillment.deliveryEnabled')}
          checked={draft.deliveryEnabled}
          onChange={(e) => {
            const checked = e.currentTarget.checked;
            setDraft((d) => (d ? { ...d, deliveryEnabled: checked } : d));
          }}
        />
        {action.fields.zones ? (
          <p className="tc-field__error" role="alert">
            {action.fields.zones}
          </p>
        ) : null}
        {draft.zones.map((z, i) => (
          <fieldset key={z.zoneId ?? `new-${i}`} className="mini-zone">
            <legend>{t('fulfillment.zone', { number: i + 1 })}</legend>
            <TextField
              label={t('fulfillment.zoneNameKm')}
              maxLength={100}
              value={z.nameKm}
              error={action.fields[`zones[${i}].name`]}
              onChange={(e) => zone(i, { nameKm: e.currentTarget.value })}
            />
            <TextField
              label={t('fulfillment.zoneNameEn')}
              maxLength={100}
              value={z.nameEn}
              onChange={(e) => zone(i, { nameEn: e.currentTarget.value })}
            />
            <TextField
              label={t('fulfillment.fee', { currency })}
              inputMode={currency === 'KHR' ? 'numeric' : 'decimal'}
              hint={currency === 'KHR' ? t('fulfillment.feeKhr') : t('fulfillment.feeUsd')}
              value={z.fee}
              error={action.fields[`zones[${i}].fee`]}
              onChange={(e) => zone(i, { fee: e.currentTarget.value })}
            />
            <TextField
              label={t('fulfillment.periodKm')}
              optionalLabel={t('common.optional')}
              maxLength={100}
              value={z.periodKm}
              onChange={(e) => zone(i, { periodKm: e.currentTarget.value })}
            />
            <TextField
              label={t('fulfillment.periodEn')}
              optionalLabel={t('common.optional')}
              maxLength={100}
              value={z.periodEn}
              onChange={(e) => zone(i, { periodEn: e.currentTarget.value })}
            />
            <div className="mini-toggle-row">
              <Checkbox
                label={t('fulfillment.zoneActive')}
                checked={z.active}
                onChange={(e) => zone(i, { active: e.currentTarget.checked })}
              />
              <IconButton
                icon={Trash2}
                label={t('fulfillment.removeZone', { number: i + 1 })}
                onClick={() => setDraft((d) => (d ? { ...d, zones: d.zones.filter((_, j) => j !== i) } : d))}
              />
            </div>
          </fieldset>
        ))}
        <Button
          variant="secondary"
          icon={Plus}
          disabled={draft.zones.length >= 100}
          onClick={() =>
            setDraft((d) =>
              d
                ? {
                    ...d,
                    zones: [
                      ...d.zones,
                      { nameKm: '', nameEn: '', fee: '', periodKm: '', periodEn: '', active: true },
                    ],
                  }
                : d,
            )
          }
        >
          {t('fulfillment.addZone')}
        </Button>
      </fieldset>
      <fieldset className="mini-card mini-form">
        <legend className="mini-section-title">{t('fulfillment.pickupTitle')}</legend>
        <Checkbox
          label={t('fulfillment.pickupEnabled')}
          checked={draft.pickupEnabled}
          onChange={(e) => {
            const checked = e.currentTarget.checked;
            setDraft((d) => (d ? { ...d, pickupEnabled: checked } : d));
          }}
        />
        {draft.pickupEnabled ? (
          <>
            <TextArea
              label={t('fulfillment.location')}
              required
              maxLength={500}
              rows={2}
              value={draft.location}
              error={action.fields['pickup.location']}
              onChange={(e) => {
                const value = e.currentTarget.value;
                setDraft((d) => (d ? { ...d, location: value } : d));
              }}
            />
            <TextArea
              label={t('fulfillment.instructionsKm')}
              optionalLabel={t('common.optional')}
              maxLength={500}
              rows={2}
              value={draft.instructionsKm}
              onChange={(e) => {
                const value = e.currentTarget.value;
                setDraft((d) => (d ? { ...d, instructionsKm: value } : d));
              }}
            />
            <TextArea
              label={t('fulfillment.instructionsEn')}
              optionalLabel={t('common.optional')}
              maxLength={500}
              rows={2}
              value={draft.instructionsEn}
              onChange={(e) => {
                const value = e.currentTarget.value;
                setDraft((d) => (d ? { ...d, instructionsEn: value } : d));
              }}
            />
            <TextField
              label={t('fulfillment.hours')}
              optionalLabel={t('common.optional')}
              hint={t('fulfillment.hoursHint')}
              inputMode="numeric"
              value={draft.hours}
              error={action.fields['pickup.collectionPeriodHours']}
              onChange={(e) => {
                const value = e.currentTarget.value;
                setDraft((d) => (d ? { ...d, hours: value } : d));
              }}
            />
          </>
        ) : null}
      </fieldset>
      <Button type="submit" block disabled={!dirty} loading={action.busy === 'save'}>
        {t('common.save')}
      </Button>
    </form>
  );
}

export function Fulfillment() {
  return <StoreGate>{(storeId) => <FulfillmentFor storeId={storeId} />}</StoreGate>;
}
