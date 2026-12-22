import { useState, type FormEvent, type ReactNode } from 'react';
import { Truck } from 'lucide-react';
import { Button, Disclosure, LoadingIndicator, TextArea, TextField } from '@telecart/ui';
import { useTranslation } from '@telecart/i18n';
import type { FulfillmentSettings, LocalizedText } from '@telecart/api-client';
import { api } from '../api';
import { ActionResult, LoadFailed } from '../shared';
import { useAction, useLoad, useUnsavedChanges } from '../lib';
import { StoreGate } from './StoreGate';

type Lang = 'km' | 'en';
type Draft = {
  pickup: boolean;
  byApp: boolean;
  byStore: boolean;
  location: string;
  /** One field in the usual case; both when the seller wrote both languages earlier (kept, never dropped). */
  instructions: Partial<Record<Lang, string>>;
  hours: string;
};

const opt = (v: string | undefined) => (v === undefined || v.trim() === '' ? undefined : v.trim());

/** The instruction keys to edit: those already written, or only the current language. */
function instructionKeys(text: LocalizedText | undefined, lang: Lang): Lang[] {
  const written = (['km', 'en'] as const).filter((k) => (text?.[k] ?? '').trim() !== '');
  return written.length > 0 ? [...written] : [lang];
}

function draftOf(s: FulfillmentSettings, lang: Lang): Draft {
  const text = s.pickup?.instructions;
  const instructions: Draft['instructions'] = {};
  for (const k of instructionKeys(text, lang)) instructions[k] = text?.[k] ?? '';
  return {
    pickup: s.pickupEnabled,
    byApp: s.deliveryByAppEnabled ?? false,
    byStore: s.deliveryByStoreEnabled ?? false,
    location: s.pickup?.location ?? '',
    instructions,
    hours: s.pickup?.collectionPeriodHours ? String(s.pickup.collectionPeriodHours) : '',
  };
}

function Method({
  checked,
  onChange,
  title,
  text,
  children,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  title: string;
  text: string;
  children?: ReactNode;
}) {
  return (
    <div className="mini-option-block">
      <label className="tc-checkbox mini-option">
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.currentTarget.checked)} />
        <strong>{title}</strong>
        <small>{text}</small>
      </label>
      {checked && children ? <div className="mini-option__more">{children}</div> : null}
    </div>
  );
}

/**
 * How customers get their order (PROMPT-014B.1, RD-O02): store pickup, delivery by app and delivery by store.
 * No delivery areas or fees: the seller confirms the fee per order (RD-O04). Earlier delivery areas stay stored;
 * this screen leaves them out of its request, so the server keeps them unchanged.
 */
function FulfillmentFor({ storeId }: { storeId: string }) {
  const { t, i18n } = useTranslation();
  const lang: Lang = i18n.language === 'en' ? 'en' : 'km';
  const settings = useLoad(() => api.seller.fulfillment(storeId), `fulfillment:${storeId}`);
  const action = useAction();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [source, setSource] = useState<FulfillmentSettings | null>(null);
  if (settings.data !== source) {
    setSource(settings.data);
    setDraft(settings.data ? draftOf(settings.data, lang) : null);
  }
  const dirty =
    !!draft && !!settings.data && JSON.stringify(draft) !== JSON.stringify(draftOf(settings.data, lang));
  useUnsavedChanges(dirty);

  if (settings.failed) return <LoadFailed onRetry={settings.reload} />;
  if (!settings.data || !draft) return <LoadingIndicator label={t('dashboard.loading')} />;
  const legacyZones = (settings.data.zones ?? []).length;
  const set = (patch: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...patch } : d));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const written = settings.data?.pickup?.instructions;
    const instructions: LocalizedText = { km: written?.km, en: written?.en };
    for (const [k, v] of Object.entries(draft.instructions) as [Lang, string][]) instructions[k] = opt(v);
    const body: FulfillmentSettings = {
      pickupEnabled: draft.pickup,
      deliveryByAppEnabled: draft.byApp,
      deliveryByStoreEnabled: draft.byStore,
      deliveryEnabled: draft.byApp || draft.byStore,
      pickup: {
        enabled: draft.pickup,
        location: opt(draft.location),
        instructions: instructions.km || instructions.en ? instructions : undefined,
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
  const keys = Object.keys(draft.instructions) as Lang[];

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
        <p>{t('methods.intro')}</p>
      </section>
      <ActionResult action={action} />
      <fieldset className="mini-card mini-form">
        <legend className="mini-section-title">{t('methods.legend')}</legend>
        <Method
          checked={draft.pickup}
          onChange={(pickup) => set({ pickup })}
          title={t('methods.pickup')}
          text={t('methods.pickupText')}
        >
          <TextArea
            label={t('methods.location')}
            hint={t('methods.locationHint')}
            required
            maxLength={500}
            rows={2}
            value={draft.location}
            error={action.fields['pickup.location']}
            onChange={(e) => set({ location: e.currentTarget.value })}
          />
          {keys.map((k) => (
            <TextArea
              key={k}
              label={
                keys.length > 1
                  ? `${t('methods.instructions')} (${k === 'km' ? 'ខ្មែរ' : 'English'})`
                  : t('methods.instructions')
              }
              optionalLabel={t('common.optional')}
              maxLength={500}
              rows={2}
              value={draft.instructions[k] ?? ''}
              onChange={(e) => {
                const value = e.currentTarget.value;
                setDraft((d) => (d ? { ...d, instructions: { ...d.instructions, [k]: value } } : d));
              }}
            />
          ))}
          <Disclosure label={t('methods.more')} forceOpen={!!action.fields['pickup.collectionPeriodHours']}>
            <TextField
              label={t('methods.hours')}
              optionalLabel={t('common.optional')}
              hint={t('methods.hoursHint')}
              inputMode="numeric"
              value={draft.hours}
              error={action.fields['pickup.collectionPeriodHours']}
              onChange={(e) => set({ hours: e.currentTarget.value.replace(/[^0-9]/g, '') })}
            />
          </Disclosure>
        </Method>
        <Method
          checked={draft.byApp}
          onChange={(byApp) => set({ byApp })}
          title={t('methods.byApp')}
          text={t('methods.byAppText')}
        />
        <Method
          checked={draft.byStore}
          onChange={(byStore) => set({ byStore })}
          title={t('methods.byStore')}
          text={t('methods.byStoreText')}
        />
        {draft.byApp || draft.byStore ? <p className="mini-muted">{t('methods.feeNote')}</p> : null}
        {!draft.pickup && !draft.byApp && !draft.byStore ? (
          <p className="mini-muted">{t('methods.noneNote')}</p>
        ) : null}
        {legacyZones > 0 ? (
          <p className="mini-muted">{t('methods.legacyZones', { count: legacyZones })}</p>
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
