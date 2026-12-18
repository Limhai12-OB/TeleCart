import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { NavLink, Route, Routes, useParams } from 'react-router';
import { Copy, CreditCard, FileText, ImageUp, Plus, Rocket, Trash2, Truck, Upload } from 'lucide-react';
import type {
  FulfillmentSettings,
  PaymentMethodSetting,
  PaymentSettings,
  PolicyVersionList,
  PublicationChecklist,
  Store,
} from '@telecart/api-client';
import { useTranslation } from '@telecart/i18n';
import {
  Alert,
  Button,
  Card,
  ErrorMessage,
  LoadingIndicator,
  PageHeader,
  StatusBadge,
  TextField,
} from '@telecart/ui';
import { api } from '../api';
import { useAuth } from '../auth/useAuth';
import { errorText, fieldError } from '../auth/errors';
import { ActionFeedback } from './hooks';
import { localized, useAction } from './actions';
import { STORE_TONE } from './format';

type Text = { km?: string; en?: string };

function LocalizedFields({
  label,
  value,
  onChange,
  multiline,
}: {
  label: string;
  value: Text;
  onChange: (v: Text) => void;
  multiline?: boolean;
}) {
  const { t } = useTranslation();
  if (multiline) {
    return (
      <div className="dash-form-grid">
        {(['km', 'en'] as const).map((lang) => (
          <label key={lang} className="tc-field">
            <span className="tc-field__label">{`${label} (${t(`lang.${lang}`)})`}</span>
            <textarea
              className="dash-textarea"
              maxLength={500}
              value={value[lang] ?? ''}
              onChange={(e) => onChange({ ...value, [lang]: e.target.value })}
            />
          </label>
        ))}
      </div>
    );
  }
  return (
    <div className="dash-form-grid">
      {(['km', 'en'] as const).map((lang) => (
        <TextField
          key={lang}
          label={`${label} (${t(`lang.${lang}`)})`}
          maxLength={100}
          value={value[lang] ?? ''}
          onChange={(e) => onChange({ ...value, [lang]: e.target.value })}
        />
      ))}
    </div>
  );
}

/** SCR-SEL-011 to SCR-SEL-016: one store's workspace (FR-STORE-005 to FR-STORE-014, FR-PAY-001 to FR-PAY-005, FR-FUL-001 to FR-FUL-004). */
export function StorePage() {
  const { storeId = '' } = useParams();
  const { t } = useTranslation();
  const { handleAuthError } = useAuth();
  const [store, setStore] = useState<Store | null>(null);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    let active = true;
    api.seller
      .store(storeId)
      .then((s) => active && setStore(s))
      .catch((e: unknown) => {
        if (active && !handleAuthError(e)) setError(e);
      });
    return () => {
      active = false;
    };
  }, [storeId, handleAuthError]);

  if (error) return <ErrorMessage title={errorText(t, error)} />;
  if (!store) return <LoadingIndicator label={t('auth.common.loading')} />;
  const base = `/stores/${store.storeId}`;
  const tabs = [
    ['', 'profile'],
    ['/payments', 'payments'],
    ['/delivery', 'delivery'],
    ['/policies', 'policies'],
    ['/publication', 'publication'],
  ] as const;

  return (
    <div className="tc-stack tc-stack--lg">
      <PageHeader eyebrow={t('nav.stores')} title={store.name} description={store.slug} />
      <div className="dash-inline">
        <StatusBadge tone={STORE_TONE[store.status] ?? 'neutral'}>
          {t(`stores.status.${store.status}`)}
        </StatusBadge>
        <span className="app-muted">{store.primaryCurrency}</span>
      </div>
      <nav className="dash-tabs" aria-label={t('store.tabs')}>
        {tabs.map(([path, key]) => (
          <NavLink key={key} to={`${base}${path}`} end>
            {t(`store.tab.${key}`)}
          </NavLink>
        ))}
      </nav>
      <Routes>
        <Route index element={<ProfileTab store={store} onChange={setStore} />} />
        <Route path="payments" element={<PaymentsTab store={store} />} />
        <Route path="delivery" element={<DeliveryTab store={store} />} />
        <Route path="policies" element={<PoliciesTab store={store} />} />
        <Route path="publication" element={<PublicationTab store={store} onChange={setStore} />} />
      </Routes>
    </div>
  );
}

// ---------------------------------------------------------------- profile, branding, slug, link

function ProfileTab({ store, onChange }: { store: Store; onChange: (s: Store) => void }) {
  const { t } = useTranslation();
  const action = useAction();
  const [name, setName] = useState(store.name);
  const [description, setDescription] = useState<Text>(store.description ?? {});
  const [contact, setContact] = useState({
    telegramUsername: store.contact?.telegramUsername ?? '',
    phone: store.contact?.phone ?? '',
    address: store.contact?.address ?? '',
  });
  const [themeColor, setThemeColor] = useState(store.themeColor ?? '');
  const [slug, setSlug] = useState(store.slug);
  const readOnly = store.status === 'CLOSED';

  async function save(event: FormEvent) {
    event.preventDefault();
    await action.run(
      'save',
      async () => {
        onChange(
          await api.seller.updateStore(store.storeId, store.version, {
            name,
            description,
            contact,
            themeColor,
          }),
        );
      },
      t('store.saved'),
    );
  }

  function upload(kind: 'LOGO' | 'BANNER', file: File | undefined) {
    if (!file) return;
    void action.run(
      kind,
      async () => {
        await api.seller.uploadBranding(store.storeId, kind, file);
        onChange(await api.seller.store(store.storeId));
      },
      t('store.uploaded'),
    );
  }

  return (
    <div className="tc-stack tc-stack--lg">
      <ActionFeedback action={action} />
      <Card title={t('store.profileTitle')} icon={FileText}>
        <form className="tc-stack" onSubmit={(e) => void save(e)} noValidate>
          <TextField
            label={t('stores.name')}
            value={name}
            maxLength={80}
            error={fieldError(t, action.error, 'name')}
            onChange={(e) => setName(e.target.value)}
            disabled={readOnly}
            required
          />
          <LocalizedFields
            label={t('store.description')}
            value={description}
            onChange={setDescription}
            multiline
          />
          <div className="dash-form-grid">
            <TextField
              label={t('store.telegramUsername')}
              hint={t('store.telegramUsernameHint')}
              value={contact.telegramUsername}
              error={fieldError(t, action.error, 'contact.telegramUsername')}
              onChange={(e) => setContact({ ...contact, telegramUsername: e.target.value })}
              disabled={readOnly}
            />
            <TextField
              label={t('store.contactPhone')}
              type="tel"
              value={contact.phone}
              error={fieldError(t, action.error, 'contact.phone')}
              onChange={(e) => setContact({ ...contact, phone: e.target.value })}
              disabled={readOnly}
            />
            <TextField
              label={t('store.address')}
              value={contact.address}
              onChange={(e) => setContact({ ...contact, address: e.target.value })}
              disabled={readOnly}
            />
            <TextField
              label={t('store.themeColor')}
              hint="#1A73E8"
              value={themeColor}
              error={fieldError(t, action.error, 'themeColor')}
              onChange={(e) => setThemeColor(e.target.value)}
              disabled={readOnly}
            />
          </div>
          <div>
            <Button type="submit" loading={action.busy === 'save'} disabled={readOnly}>
              {t('store.save')}
            </Button>
          </div>
        </form>
      </Card>
      <Card title={t('store.brandingTitle')} icon={ImageUp} subtitle={t('store.brandingText')}>
        <div className="dash-form-grid">
          {(['LOGO', 'BANNER'] as const).map((kind) => {
            const url = kind === 'LOGO' ? store.logoUrl : store.bannerUrl;
            return (
              <div key={kind} className="tc-stack">
                <span className="tc-field__label">{t(`store.${kind.toLowerCase()}`)}</span>
                {url ? (
                  <img className="dash-preview" src={url} alt={t(`store.${kind.toLowerCase()}`)} />
                ) : (
                  <span className="app-muted">{t('store.noImage')}</span>
                )}
                <label className="tc-field">
                  <span className="tc-visually-hidden">{t(`store.${kind.toLowerCase()}`)}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png"
                    disabled={readOnly || action.busy === kind}
                    onChange={(e) => upload(kind, e.target.files?.[0])}
                  />
                </label>
              </div>
            );
          })}
        </div>
      </Card>
      <Card title={t('store.linkTitle')} icon={Copy} subtitle={t('store.linkText')}>
        <form
          className="tc-stack"
          onSubmit={(e) => {
            e.preventDefault();
            void action.run(
              'slug',
              async () => onChange(await api.seller.changeSlug(store.storeId, slug)),
              t('store.slugChanged'),
            );
          }}
          noValidate
        >
          <TextField
            label={t('stores.slug')}
            hint={t('store.slugChangeHint')}
            value={slug}
            maxLength={32}
            error={fieldError(t, action.error, 'slug')}
            onChange={(e) => setSlug(e.target.value.toLowerCase())}
            disabled={readOnly}
          />
          <div>
            <Button
              type="submit"
              variant="secondary"
              loading={action.busy === 'slug'}
              disabled={readOnly || slug === store.slug}
            >
              {t('store.changeSlug')}
            </Button>
          </div>
        </form>
        {store.telegramLink ? (
          <div className="tc-stack">
            <code className="dash-list__meta">{store.telegramLink}</code>
            <div className="dash-inline">
              <Button
                variant="secondary"
                icon={Copy}
                onClick={() =>
                  void navigator.clipboard
                    ?.writeText(store.telegramLink ?? '')
                    .then(() => action.setNotice(t('store.copied')))
                }
              >
                {t('store.copyLink')}
              </Button>
            </div>
            {store.status !== 'PUBLISHED' && store.status !== 'PAUSED' ? (
              <p className="app-muted">{t('store.linkInactive')}</p>
            ) : null}
          </div>
        ) : (
          <p className="app-muted">{t('store.linkUnavailable')}</p>
        )}
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------- payments

const ONLINE = ['KHQR', 'BANK_TRANSFER'];

function PaymentsTab({ store }: { store: Store }) {
  const { t } = useTranslation();
  const { handleAuthError } = useAuth();
  const [settings, setSettings] = useState<PaymentSettings | null>(null);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    let active = true;
    api.seller
      .payments(store.storeId)
      .then((s) => active && setSettings(s))
      .catch((e: unknown) => {
        if (active && !handleAuthError(e)) setError(e);
      });
    return () => {
      active = false;
    };
  }, [store.storeId, handleAuthError]);

  if (error) return <ErrorMessage title={errorText(t, error)} />;
  if (!settings) return <LoadingIndicator label={t('auth.common.loading')} />;
  return (
    <div className="tc-stack tc-stack--lg">
      <Alert tone="info" title={t('pay.reviewNotice')} />
      {settings.methods.map((m) => (
        <PaymentMethodCard key={m.method} store={store} setting={m} onChange={setSettings} />
      ))}
    </div>
  );
}

const PAY_TONE = {
  ACTIVE: 'success',
  PENDING_REVIEW: 'info',
  TEMPORARILY_DISABLED: 'warning',
  DISABLED: 'neutral',
} as const;

function PaymentMethodCard({
  store,
  setting,
  onChange,
}: {
  store: Store;
  setting: PaymentMethodSetting;
  onChange: (s: PaymentSettings) => void;
}) {
  const { t } = useTranslation();
  const action = useAction();
  const online = ONLINE.includes(setting.method);
  const [enabled, setEnabled] = useState(setting.enabled);
  const [accountName, setAccountName] = useState(setting.accountName ?? '');
  const [bankName, setBankName] = useState(setting.bankName ?? '');
  const [accountNumber, setAccountNumber] = useState('');
  const [khqrImageId, setKhqrImageId] = useState<string | undefined>(setting.khqrImageId);
  const readOnly = store.status === 'CLOSED';

  async function save(event: FormEvent) {
    event.preventDefault();
    await action.run(
      'save',
      async () => {
        const body = online
          ? setting.method === 'KHQR'
            ? { enabled, accountName, khqrImageId }
            : { enabled, accountName, bankName, ...(accountNumber ? { accountNumber } : {}) }
          : { enabled };
        onChange(await api.seller.updatePayment(store.storeId, setting.method, setting.version, body));
        setAccountNumber('');
      },
      t('pay.saved'),
    );
  }

  return (
    <Card
      title={t(`pay.method.${setting.method}`)}
      icon={CreditCard}
      actions={<StatusBadge tone={PAY_TONE[setting.status]}>{t(`pay.status.${setting.status}`)}</StatusBadge>}
    >
      <ActionFeedback action={action} />
      <form className="tc-stack" onSubmit={(e) => void save(e)} noValidate>
        <label className="tc-checkbox">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            disabled={readOnly}
          />
          <span>{t('pay.enabled')}</span>
        </label>
        {online ? (
          <div className="dash-form-grid">
            <TextField
              label={t('pay.accountName')}
              value={accountName}
              error={fieldError(t, action.error, 'accountName')}
              onChange={(e) => setAccountName(e.target.value)}
              disabled={readOnly}
            />
            {setting.method === 'BANK_TRANSFER' ? (
              <>
                <TextField
                  label={t('pay.bankName')}
                  value={bankName}
                  error={fieldError(t, action.error, 'bankName')}
                  onChange={(e) => setBankName(e.target.value)}
                  disabled={readOnly}
                />
                <TextField
                  label={t('pay.accountNumber')}
                  hint={
                    setting.accountNumberMasked
                      ? t('pay.currentNumber', { masked: setting.accountNumberMasked })
                      : undefined
                  }
                  inputMode="numeric"
                  autoComplete="off"
                  value={accountNumber}
                  error={fieldError(t, action.error, 'accountNumber')}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  disabled={readOnly}
                />
              </>
            ) : (
              <label className="tc-field">
                <span className="tc-field__label">{t('pay.khqrImage')}</span>
                {khqrImageId ? (
                  <img
                    className="dash-preview"
                    src={`/api/v1/seller/stores/${store.storeId}/media/${khqrImageId}`}
                    alt={t('pay.khqrImage')}
                  />
                ) : null}
                <input
                  type="file"
                  accept="image/jpeg,image/png"
                  disabled={readOnly}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file)
                      void action.run('khqr', async () =>
                        setKhqrImageId((await api.seller.uploadKhqr(store.storeId, file)).mediaId),
                      );
                  }}
                />
                <span className="tc-field__error">{fieldError(t, action.error, 'khqrImageId')}</span>
              </label>
            )}
          </div>
        ) : null}
        <div>
          <Button type="submit" loading={action.busy === 'save'} disabled={readOnly}>
            {t('pay.save')}
          </Button>
        </div>
      </form>
      {online && setting.status === 'PENDING_REVIEW' ? (
        <div className="dash-zone">
          <strong>{t('pay.evidenceTitle')}</strong>
          <p className="app-muted">{t('pay.evidenceText')}</p>
          <label className="tc-field">
            <span className="tc-visually-hidden">{t('pay.evidenceTitle')}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,application/pdf"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file)
                  void action.run(
                    'evidence',
                    async () =>
                      void (await api.seller.uploadOwnershipEvidence(store.storeId, setting.method, file)),
                    t('pay.evidenceUploaded'),
                  );
              }}
            />
          </label>
          {action.busy === 'evidence' ? (
            <LoadingIndicator label={t('pay.uploading')} />
          ) : (
            <Upload size={16} aria-hidden="true" />
          )}
        </div>
      ) : null}
    </Card>
  );
}

// ---------------------------------------------------------------- delivery and pickup

type ZoneDraft = { zoneId?: string; name: Text; fee: string; estimatedPeriod: Text; active: boolean };

function DeliveryTab({ store }: { store: Store }) {
  const { t } = useTranslation();
  const { handleAuthError } = useAuth();
  const action = useAction();
  const [settings, setSettings] = useState<FulfillmentSettings | null>(null);
  const [zones, setZones] = useState<ZoneDraft[]>([]);
  const [error, setError] = useState<unknown>(null);

  const apply = useCallback((s: FulfillmentSettings) => {
    setSettings(s);
    setZones(
      (s.zones ?? []).map((z) => ({
        zoneId: z.zoneId,
        name: z.name,
        fee: z.fee.amount,
        estimatedPeriod: z.estimatedPeriod ?? {},
        active: z.active,
      })),
    );
  }, []);

  useEffect(() => {
    let active = true;
    api.seller
      .fulfillment(store.storeId)
      .then((s) => active && apply(s))
      .catch((e: unknown) => {
        if (active && !handleAuthError(e)) setError(e);
      });
    return () => {
      active = false;
    };
  }, [store.storeId, handleAuthError, apply]);

  if (error) return <ErrorMessage title={errorText(t, error)} />;
  if (!settings) return <LoadingIndicator label={t('auth.common.loading')} />;
  const pickup = settings.pickup ?? { enabled: false };
  const readOnly = store.status === 'CLOSED';

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!settings) return;
    await action.run(
      'save',
      async () => {
        apply(
          await api.seller.updateFulfillment(store.storeId, settings.version ?? 0, {
            deliveryEnabled: settings.deliveryEnabled,
            pickupEnabled: settings.pickupEnabled,
            pickup: { ...pickup, enabled: settings.pickupEnabled },
            zones: zones.map((z) => ({
              zoneId: z.zoneId ?? crypto.randomUUID(),
              name: z.name,
              fee: { amount: z.fee.trim(), currency: store.primaryCurrency },
              estimatedPeriod: z.estimatedPeriod,
              active: z.active,
            })),
          }),
        );
      },
      t('delivery.saved'),
    );
  }

  const setPickup = (p: Partial<typeof pickup>) => setSettings({ ...settings, pickup: { ...pickup, ...p } });
  return (
    <form className="tc-stack tc-stack--lg" onSubmit={(e) => void save(e)} noValidate>
      <ActionFeedback action={action} />
      <Card
        title={t('delivery.title')}
        icon={Truck}
        subtitle={t('delivery.text', { currency: store.primaryCurrency })}
      >
        <label className="tc-checkbox">
          <input
            type="checkbox"
            checked={settings.deliveryEnabled}
            onChange={(e) => setSettings({ ...settings, deliveryEnabled: e.target.checked })}
            disabled={readOnly}
          />
          <span>{t('delivery.enabled')}</span>
        </label>
        {zones.map((z, i) => (
          <div key={z.zoneId ?? `new-${i}`} className="dash-zone">
            <LocalizedFields
              label={t('delivery.zoneName')}
              value={z.name}
              onChange={(name) => setZones(zones.map((x, j) => (j === i ? { ...x, name } : x)))}
            />
            <div className="dash-form-grid">
              <TextField
                label={t('delivery.fee', { currency: store.primaryCurrency })}
                hint={store.primaryCurrency === 'KHR' ? t('delivery.khrHint') : t('delivery.usdHint')}
                inputMode="decimal"
                value={z.fee}
                error={fieldError(t, action.error, `zones[${i}].fee`)}
                onChange={(e) => setZones(zones.map((x, j) => (j === i ? { ...x, fee: e.target.value } : x)))}
              />
            </div>
            <LocalizedFields
              label={t('delivery.estimate')}
              value={z.estimatedPeriod}
              onChange={(estimatedPeriod) =>
                setZones(zones.map((x, j) => (j === i ? { ...x, estimatedPeriod } : x)))
              }
            />
            <div className="dash-inline">
              <label className="tc-checkbox">
                <input
                  type="checkbox"
                  checked={z.active}
                  onChange={(e) =>
                    setZones(zones.map((x, j) => (j === i ? { ...x, active: e.target.checked } : x)))
                  }
                />
                <span>{t('delivery.zoneActive')}</span>
              </label>
              <Button
                variant="ghost"
                size="sm"
                icon={Trash2}
                onClick={() => setZones(zones.filter((_, j) => j !== i))}
              >
                {t('delivery.removeZone')}
              </Button>
            </div>
          </div>
        ))}
        <div>
          <Button
            variant="secondary"
            icon={Plus}
            disabled={readOnly || zones.length >= 100}
            onClick={() => setZones([...zones, { name: {}, fee: '', estimatedPeriod: {}, active: true }])}
          >
            {t('delivery.addZone')}
          </Button>
        </div>
      </Card>
      <Card title={t('delivery.pickupTitle')} icon={Truck}>
        <label className="tc-checkbox">
          <input
            type="checkbox"
            checked={settings.pickupEnabled}
            onChange={(e) => setSettings({ ...settings, pickupEnabled: e.target.checked })}
            disabled={readOnly}
          />
          <span>{t('delivery.pickupEnabled')}</span>
        </label>
        <div className="dash-form-grid">
          <TextField
            label={t('delivery.pickupLocation')}
            value={pickup.location ?? ''}
            error={fieldError(t, action.error, 'pickup.location')}
            onChange={(e) => setPickup({ location: e.target.value })}
            disabled={readOnly}
          />
          <TextField
            label={t('delivery.collectionHours')}
            inputMode="numeric"
            value={pickup.collectionPeriodHours?.toString() ?? ''}
            onChange={(e) =>
              setPickup({ collectionPeriodHours: e.target.value ? Number(e.target.value) : undefined })
            }
            disabled={readOnly}
          />
        </div>
        <LocalizedFields
          label={t('delivery.instructions')}
          value={pickup.instructions ?? {}}
          onChange={(instructions) => setPickup({ instructions })}
          multiline
        />
      </Card>
      <div>
        <Button type="submit" loading={action.busy === 'save'} disabled={readOnly}>
          {t('delivery.save')}
        </Button>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------- policies

function PoliciesTab({ store }: { store: Store }) {
  const { t, i18n } = useTranslation();
  const { handleAuthError } = useAuth();
  const action = useAction();
  const [list, setList] = useState<PolicyVersionList | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [form, setForm] = useState({
    returnWindowDays: '7',
    returnConditions: {} as Text,
    deliveryFeeRefundTreatment: {} as Text,
    deliveryFeeRefundable: 'NO' as 'YES' | 'NO' | 'CONDITIONAL',
    disclosures: {} as Text,
  });

  useEffect(() => {
    let active = true;
    api.seller
      .policies(store.storeId)
      .then((l) => {
        if (!active) return;
        setList(l);
        const current = l.items[0];
        if (current) {
          setForm({
            returnWindowDays: String(current.returnWindowDays),
            returnConditions: current.returnConditions ?? {},
            deliveryFeeRefundTreatment: current.deliveryFeeRefundTreatment ?? {},
            deliveryFeeRefundable: current.deliveryFeeRefundable,
            disclosures: current.disclosures ?? {},
          });
        }
      })
      .catch((e: unknown) => {
        if (active && !handleAuthError(e)) setError(e);
      });
    return () => {
      active = false;
    };
  }, [store.storeId, handleAuthError]);

  if (error) return <ErrorMessage title={errorText(t, error)} />;
  if (!list) return <LoadingIndicator label={t('auth.common.loading')} />;
  const readOnly = store.status === 'CLOSED';

  async function publish(event: FormEvent) {
    event.preventDefault();
    await action.run(
      'publish',
      async () => {
        await api.seller.publishPolicy(store.storeId, {
          ...form,
          returnWindowDays: Number(form.returnWindowDays),
        });
        setList(await api.seller.policies(store.storeId));
      },
      t('policy.published'),
    );
  }

  return (
    <div className="tc-stack tc-stack--lg">
      <ActionFeedback action={action} />
      <Card title={t('policy.title')} icon={FileText} subtitle={t('policy.text')}>
        <form className="tc-stack" onSubmit={(e) => void publish(e)} noValidate>
          <div className="dash-form-grid">
            <TextField
              label={t('policy.window')}
              inputMode="numeric"
              value={form.returnWindowDays}
              error={fieldError(t, action.error, 'returnWindowDays')}
              onChange={(e) => setForm({ ...form, returnWindowDays: e.target.value })}
              disabled={readOnly}
            />
            <label className="tc-field">
              <span className="tc-field__label">{t('policy.refundable')}</span>
              <select
                className="dash-select"
                value={form.deliveryFeeRefundable}
                onChange={(e) =>
                  setForm({ ...form, deliveryFeeRefundable: e.target.value as 'YES' | 'NO' | 'CONDITIONAL' })
                }
                disabled={readOnly}
              >
                {(['YES', 'NO', 'CONDITIONAL'] as const).map((v) => (
                  <option key={v} value={v}>
                    {t(`policy.refundable${v}`)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <LocalizedFields
            label={t('policy.conditions')}
            value={form.returnConditions}
            onChange={(returnConditions) => setForm({ ...form, returnConditions })}
            multiline
          />
          <LocalizedFields
            label={t('policy.treatment')}
            value={form.deliveryFeeRefundTreatment}
            onChange={(deliveryFeeRefundTreatment) => setForm({ ...form, deliveryFeeRefundTreatment })}
            multiline
          />
          <LocalizedFields
            label={t('policy.disclosures')}
            value={form.disclosures}
            onChange={(disclosures) => setForm({ ...form, disclosures })}
            multiline
          />
          <div>
            <Button type="submit" loading={action.busy === 'publish'} disabled={readOnly}>
              {t('policy.publish')}
            </Button>
          </div>
        </form>
      </Card>
      {list.items.length ? (
        <ul className="dash-list" aria-label={t('policy.history')}>
          {list.items.map((p) => (
            <li key={p.policyVersionId}>
              <div className="dash-list__main">
                <span className="dash-list__title">{t('policy.version', { number: p.versionNumber })}</span>
                <span className="dash-list__meta">
                  {t('policy.summary', {
                    days: p.returnWindowDays,
                    date: new Date(p.effectiveFrom).toLocaleString(i18n.language),
                  })}
                </span>
                <span className="dash-list__meta">{localized(p.returnConditions, i18n.language)}</span>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------- publication and lifecycle

function PublicationTab({ store, onChange }: { store: Store; onChange: (s: Store) => void }) {
  const { t } = useTranslation();
  const { handleAuthError } = useAuth();
  const action = useAction();
  const [checklist, setChecklist] = useState<PublicationChecklist | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [confirmSlug, setConfirmSlug] = useState('');
  const [understood, setUnderstood] = useState(false);
  const [pauseReason, setPauseReason] = useState('');

  useEffect(() => {
    let active = true;
    api.seller
      .checklist(store.storeId)
      .then((c) => active && setChecklist(c))
      .catch((e: unknown) => {
        if (active && !handleAuthError(e)) setError(e);
      });
    return () => {
      active = false;
    };
  }, [store.storeId, store.status, handleAuthError]);

  if (error) return <ErrorMessage title={errorText(t, error)} />;
  if (!checklist) return <LoadingIndicator label={t('auth.common.loading')} />;

  return (
    <div className="tc-stack tc-stack--lg">
      <ActionFeedback action={action} />
      <Card title={t('publish.title')} icon={Rocket} subtitle={t('publish.text')}>
        <ul className="dash-list">
          {checklist.items.map((item) => (
            <li key={item.code}>
              <div className="dash-list__main">
                <span className="dash-list__title">
                  {t(`publish.item.${item.code}`, { defaultValue: item.code })}
                </span>
                {item.blockedBy ? (
                  <span className="dash-list__meta">{t('publish.blockedBy', { by: item.blockedBy })}</span>
                ) : null}
              </div>
              <StatusBadge tone={item.satisfied ? 'success' : item.blockedBy ? 'info' : 'warning'}>
                {item.satisfied
                  ? t('publish.done')
                  : item.blockedBy
                    ? t('publish.notYetAvailable')
                    : t('publish.todo')}
              </StatusBadge>
            </li>
          ))}
        </ul>
        <div className="dash-inline">
          {store.status === 'DRAFT' ? (
            <Button
              icon={Rocket}
              disabled={!checklist.ready}
              loading={action.busy === 'publish'}
              onClick={() =>
                void action.run('publish', async () => onChange(await api.seller.publish(store.storeId)))
              }
            >
              {t('publish.publish')}
            </Button>
          ) : null}
          {store.status === 'PAUSED' ? (
            <Button
              disabled={!checklist.ready}
              loading={action.busy === 'resume'}
              onClick={() =>
                void action.run('resume', async () => onChange(await api.seller.resume(store.storeId)))
              }
            >
              {t('publish.resume')}
            </Button>
          ) : null}
        </div>
        {!checklist.ready ? <p className="app-muted">{t('publish.notReady')}</p> : null}
      </Card>
      {store.status === 'PUBLISHED' ? (
        <Card title={t('publish.pauseTitle')}>
          <TextField
            label={t('publish.pauseReason')}
            value={pauseReason}
            onChange={(e) => setPauseReason(e.target.value)}
          />
          <div>
            <Button
              variant="secondary"
              disabled={!pauseReason.trim()}
              loading={action.busy === 'pause'}
              onClick={() =>
                void action.run('pause', async () =>
                  onChange(await api.seller.pause(store.storeId, pauseReason.trim())),
                )
              }
            >
              {t('publish.pause')}
            </Button>
          </div>
        </Card>
      ) : null}
      {store.status === 'CLOSING' ? <Alert tone="warning" title={t('publish.closingNotice')} /> : null}
      {['DRAFT', 'PUBLISHED', 'PAUSED', 'CLOSING'].includes(store.status) ? (
        <Card
          title={t('publish.closeTitle')}
          icon={Trash2}
          subtitle={store.status === 'DRAFT' ? t('publish.closeDraftText') : t('publish.closeText')}
        >
          <form
            className="tc-stack"
            onSubmit={(e) => {
              e.preventDefault();
              void action.run('close', async () => {
                onChange(
                  store.status === 'CLOSING'
                    ? await api.seller.finalizeClosure(store.storeId, confirmSlug)
                    : await api.seller.requestClosure(store.storeId, confirmSlug),
                );
              });
            }}
            noValidate
          >
            <TextField
              label={t('publish.confirmSlug', { slug: store.slug })}
              value={confirmSlug}
              autoComplete="off"
              onChange={(e) => setConfirmSlug(e.target.value)}
            />
            <label className="tc-checkbox">
              <input type="checkbox" checked={understood} onChange={(e) => setUnderstood(e.target.checked)} />
              <span>{t('publish.understand')}</span>
            </label>
            <div>
              <Button
                type="submit"
                variant="danger"
                disabled={confirmSlug.trim() !== store.slug || !understood}
                loading={action.busy === 'close'}
              >
                {store.status === 'CLOSING' ? t('publish.finalize') : t('publish.close')}
              </Button>
            </div>
          </form>
        </Card>
      ) : null}
      {store.status === 'CLOSED' ? <Alert tone="info" title={t('publish.closedNotice')} /> : null}
    </div>
  );
}
