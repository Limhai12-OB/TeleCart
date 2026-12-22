import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, NavLink, Route, Routes, useLocation, useParams } from 'react-router';
import {
  CreditCard,
  FileText,
  History,
  ImageUp,
  Link2,
  PauseCircle,
  Plus,
  Rocket,
  ScrollText,
  Trash2,
  Truck,
} from 'lucide-react';
import type {
  FulfillmentSettings,
  PaymentMethodSetting,
  PaymentSettings,
  PolicyVersionList,
  PublicationChecklist,
  ReturnPreference,
  Store,
  StorePlatformPolicies,
} from '@telecart/api-client';
import { formatDateTime, useTranslation } from '@telecart/i18n';
import {
  Alert,
  Button,
  Card,
  Checkbox,
  CopyField,
  Disclosure,
  FileUpload,
  FormActions,
  FormGrid,
  ImagePreview,
  List,
  ListRow,
  LoadingIndicator,
  PageHeader,
  StatusBadge,
  SubNav,
  TextArea,
  TextField,
  toneFor,
} from '@telecart/ui';
import { api } from '../api';
import { useAuth } from '../auth/useAuth';
import { errorText, fieldError } from '../auth/errors';
import { ActionFeedback } from './hooks';
import { localized, useAction } from './actions';
import { rememberActiveStore } from './activeStore';
import { ProductsTab } from './catalog/ProductsTab';
import { ProductEditor } from './catalog/ProductEditor';
import { CategoriesTab } from './catalog/CategoriesTab';
import { HistoryTab, InventoryTab } from './inventory/InventoryTab';
import { DisclosuresTab } from './DisclosuresTab';
import { checklistLink } from './checklist';
import { SELLING } from './format';
import { LoadError } from './LoadError';
import { UnsavedChangesProvider } from './UnsavedChanges';
import { useFormGuard } from './unsaved';
import { useRetry } from './useRetry';

type Text = { km?: string; en?: string };

/** One field per language, Khmer first (FR-LOC); single-line or multi-line. */
function LocalizedFields({
  label,
  value,
  onChange,
  multiline,
  disabled,
}: {
  label: string;
  value: Text;
  onChange: (v: Text) => void;
  multiline?: boolean;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <FormGrid>
      {(['km', 'en'] as const).map((lang) =>
        multiline ? (
          <TextArea
            key={lang}
            label={`${label} (${t(`lang.${lang}`)})`}
            maxLength={500}
            rows={3}
            value={value[lang] ?? ''}
            disabled={disabled}
            onChange={(e) => onChange({ ...value, [lang]: e.target.value })}
          />
        ) : (
          <TextField
            key={lang}
            label={`${label} (${t(`lang.${lang}`)})`}
            maxLength={100}
            value={value[lang] ?? ''}
            disabled={disabled}
            onChange={(e) => onChange({ ...value, [lang]: e.target.value })}
          />
        ),
      )}
    </FormGrid>
  );
}

/** SCR-SEL-011 to SCR-SEL-016: one store's workspace (FR-STORE-005 to FR-STORE-014, FR-PAY-001 to FR-PAY-005, FR-FUL-001 to FR-FUL-004). */
export function StorePage() {
  const { storeId = '' } = useParams();
  // One instance per store: nothing typed or loaded for one store can appear in another one.
  return (
    <UnsavedChangesProvider key={storeId}>
      <StoreWorkspace storeId={storeId} />
    </UnsavedChangesProvider>
  );
}

function StoreWorkspace({ storeId }: { storeId: string }) {
  const location = useLocation();
  const { t } = useTranslation();
  const { handleAuthError } = useAuth();
  const [store, setStore] = useState<Store | null>(null);
  const [error, setError] = useState<unknown>(null);
  const { attempt, retry } = useRetry(setError);

  useEffect(() => {
    let active = true;
    api.seller
      .store(storeId)
      .then((s) => {
        if (!active) return;
        setStore(s);
        rememberActiveStore(s.storeId);
      })
      .catch((e: unknown) => {
        if (active && !handleAuthError(e)) setError(e);
      });
    return () => {
      active = false;
    };
  }, [storeId, handleAuthError, attempt]);

  const base = `/stores/${storeId}`;
  const [, sub = '', detail = ''] = location.pathname.slice(base.length).split('/');
  const area: 'catalog' | 'stock' | 'settings' =
    sub === 'products' || sub === 'categories' ? 'catalog' : sub === 'inventory' ? 'stock' : 'settings';
  const titleKey = area === 'catalog' ? 'nav.products' : area === 'stock' ? 'nav.stock' : 'nav.store';
  if (error) {
    return (
      <div className="tc-stack tc-stack--lg">
        <PageHeader title={t(titleKey)} />
        <LoadError message={errorText(t, error)} onRetry={retry} />
      </div>
    );
  }
  if (!store) return <LoadingIndicator label={t('auth.common.loading')} />;
  // One navigation model (IA V2, AUD-03, UX-01): products and stock are main destinations; the store
  // settings are a list (a column on wide screens, one scrolling row on phones). No wrapping tabs.
  const sections: Record<typeof area, ReadonlyArray<readonly [string, string, boolean]>> = {
    settings: [
      ['', 'profile', true],
      ['/payments', 'payments', true],
      ['/delivery', 'delivery', true],
      ['/policies', 'policies', true],
      ['/disclosures', 'disclosures', true],
      ['/publication', 'publication', true],
      ['/pause-or-close', 'pauseOrClose', true],
    ],
    // The product editor is one calm page: no section row above it, only "Back to products".
    catalog: detail
      ? []
      : [
          ['/products', 'products', false],
          ['/categories', 'categories', true],
        ],
    stock: [],
  };
  const subnav =
    sections[area].length > 0 ? (
      <SubNav label={t(`storeArea.${area === 'catalog' ? 'catalog' : 'settings'}`)}>
        {sections[area].map(([path, key, end]) => (
          <li key={key}>
            <NavLink to={`${base}${path}`} end={end}>
              {t(`store.tab.${key}`)}
            </NavLink>
          </li>
        ))}
      </SubNav>
    ) : null;
  // One main action per page, beside its title (SW-02, SW-04).
  const actions =
    sub === 'products' && !detail && SELLING.includes(store.status) ? (
      <Link className="tc-button tc-button--primary" to={`${base}/products/new`}>
        <Plus size={18} aria-hidden="true" />
        {t('catalog.newProduct')}
      </Link>
    ) : sub === 'inventory' && !detail ? (
      <Link className="tc-button tc-button--secondary" to={`${base}/inventory/history`}>
        <History size={18} aria-hidden="true" />
        {t('inventory.historyLink')}
      </Link>
    ) : undefined;

  const routes = (
    <Routes>
      <Route index element={<ProfileTab store={store} onChange={setStore} />} />
      <Route path="payments" element={<PaymentsTab store={store} />} />
      <Route path="delivery" element={<DeliveryTab store={store} />} />
      <Route path="policies" element={<PoliciesTab store={store} />} />
      <Route path="products" element={<ProductsTab store={store} />} />
      <Route path="products/:productId" element={<ProductEditor store={store} />} />
      <Route path="categories" element={<CategoriesTab store={store} />} />
      <Route path="inventory" element={<InventoryTab store={store} />} />
      <Route path="inventory/history" element={<HistoryTab store={store} />} />
      <Route path="disclosures" element={<DisclosuresTab store={store} />} />
      <Route path="publication" element={<PublicationTab store={store} onChange={setStore} />} />
      <Route path="pause-or-close" element={<PauseOrCloseTab store={store} onChange={setStore} />} />
    </Routes>
  );

  return (
    <div className="tc-stack tc-stack--lg">
      <PageHeader
        eyebrow={store.name}
        title={t(titleKey)}
        actions={actions}
        description={
          <span className="dash-inline">
            <StatusBadge tone={toneFor(store.status)}>{t(`stores.status.${store.status}`)}</StatusBadge>
            <span>{store.primaryCurrency}</span>
          </span>
        }
      />
      {area === 'settings' ? (
        <div className="tc-settings-layout">
          {subnav}
          <div className="seller-settings">{routes}</div>
        </div>
      ) : (
        <>
          {subnav}
          {routes}
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- profile, branding, slug, link

const COLOUR = /^#[0-9A-Fa-f]{6}$/;
/** What browsers show in a colour input without a value. */
const NO_COLOUR = '#000000';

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
  const [uploaded, setUploaded] = useState<Record<string, string>>({});
  const readOnly = store.status === 'CLOSED';
  const profile = { name, description, contact, themeColor };
  const profileSaved = useFormGuard(profile);
  const slugSaved = useFormGuard(slug);
  const colourInvalid = themeColor.trim() !== '' && !COLOUR.test(themeColor.trim());

  async function save(event: FormEvent) {
    event.preventDefault();
    if (colourInvalid) return;
    await action.run(
      'save',
      async () => {
        onChange(
          await api.seller.updateStore(store.storeId, store.version, {
            name,
            description,
            contact,
            themeColor: themeColor.trim(),
          }),
        );
        profileSaved(profile);
      },
      { success: t('store.saved'), label: `${t('store.save')}: ${store.name}` },
    );
  }

  function upload(kind: 'LOGO' | 'BANNER', file: File) {
    void action.run(
      kind,
      async () => {
        await api.seller.uploadBranding(store.storeId, kind, file);
        setUploaded((u) => ({ ...u, [kind]: file.name }));
        onChange(await api.seller.store(store.storeId));
      },
      {
        success: t('store.uploaded'),
        label: `${t(kind === 'LOGO' ? 'store.logo' : 'store.banner')}: ${store.name}`,
      },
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
            error={fieldError(t, action.error, 'name', 'storeName')}
            onChange={(e) => setName(e.target.value)}
            disabled={readOnly}
            required
          />
          <LocalizedFields
            label={t('store.description')}
            value={description}
            onChange={setDescription}
            multiline
            disabled={readOnly}
          />
          <FormGrid>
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
              optionalLabel={t('form.optional')}
              value={contact.phone}
              error={fieldError(t, action.error, 'contact.phone')}
              onChange={(e) => setContact({ ...contact, phone: e.target.value })}
              disabled={readOnly}
            />
            <TextField
              label={t('store.address')}
              optionalLabel={t('form.optional')}
              value={contact.address}
              error={fieldError(t, action.error, 'contact.address')}
              onChange={(e) => setContact({ ...contact, address: e.target.value })}
              disabled={readOnly}
            />
            <div className="seller-colour">
              <TextField
                label={t('store.themeColor')}
                hint={t('store.themeColorHint')}
                optionalLabel={t('form.optional')}
                value={themeColor}
                maxLength={7}
                error={
                  colourInvalid
                    ? t('auth.fields.field.themeColor')
                    : fieldError(t, action.error, 'themeColor')
                }
                onChange={(e) => setThemeColor(e.target.value)}
                disabled={readOnly}
              />
              {/* The picker and the text show the same value; the text stays for exact brand codes. */}
              <input
                type="color"
                className="tc-input seller-colour__picker"
                aria-label={t('store.themeColorPick')}
                value={COLOUR.test(themeColor.trim()) ? themeColor.trim().toLowerCase() : NO_COLOUR}
                onChange={(e) => setThemeColor(e.target.value.toUpperCase())}
                disabled={readOnly}
              />
            </div>
          </FormGrid>
          <FormActions>
            <Button type="submit" loading={action.busy === 'save'} disabled={action.running || readOnly}>
              {t('store.save')}
            </Button>
          </FormActions>
        </form>
      </Card>
      <Card title={t('store.brandingTitle')} icon={ImageUp} subtitle={t('store.brandingText')}>
        <FormGrid>
          {(['LOGO', 'BANNER'] as const).map((kind) => {
            const key = kind.toLowerCase();
            const url = kind === 'LOGO' ? store.logoUrl : store.bannerUrl;
            return (
              <div key={kind}>
                <FileUpload
                  preview={
                    <ImagePreview
                      src={url}
                      alt={t(`store.${key}`)}
                      shape={kind === 'LOGO' ? 'square' : 'wide'}
                      emptyLabel={t('store.noImage')}
                    />
                  }
                  label={t(`store.${key}`)}
                  hint={t(kind === 'LOGO' ? 'store.logoHint' : 'store.bannerHint')}
                  accept="image/jpeg,image/png"
                  buttonLabel={url ? t('upload.replace') : t('upload.choose')}
                  dropLabel={t('upload.drop')}
                  busy={action.busy === kind}
                  busyLabel={t('pay.uploading')}
                  fileName={uploaded[kind]}
                  disabled={action.running || readOnly}
                  onFile={(file) => upload(kind, file)}
                />
              </div>
            );
          })}
        </FormGrid>
      </Card>
      <Card title={t('store.linkTitle')} icon={Link2} subtitle={t('store.linkText')}>
        <form
          className="tc-stack"
          onSubmit={(e) => {
            e.preventDefault();
            void action.run(
              'slug',
              async () => {
                onChange(await api.seller.changeSlug(store.storeId, slug));
                slugSaved(slug);
              },
              {
                success: t('store.slugChanged'),
                label: `${t('store.changeSlug')}: ${store.name}`,
              },
            );
          }}
          noValidate
        >
          <div className="tc-toolbar">
            <TextField
              label={t('stores.slug')}
              hint={t('store.slugChangeHint')}
              value={slug}
              maxLength={32}
              error={fieldError(t, action.error, 'slug')}
              onChange={(e) => setSlug(e.target.value.toLowerCase())}
              disabled={readOnly}
            />
          </div>
          <FormActions>
            <Button
              type="submit"
              variant="secondary"
              loading={action.busy === 'slug'}
              disabled={action.running || readOnly || slug === store.slug}
            >
              {t('store.changeSlug')}
            </Button>
          </FormActions>
        </form>
        {store.telegramLink ? (
          <div className="tc-stack tc-stack--sm">
            <CopyField
              label={t('store.telegramLinkLabel')}
              value={store.telegramLink}
              copyLabel={t('store.copyLink')}
              copiedLabel={t('store.copied')}
            />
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
  const { attempt, retry } = useRetry(setError);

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
  }, [store.storeId, handleAuthError, attempt]);

  if (error) return <LoadError message={errorText(t, error)} onRetry={retry} />;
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
  const [files, setFiles] = useState<Record<string, string>>({});
  const method = { enabled, accountName, bankName, khqrImageId };
  const saved = useFormGuard({ ...method, accountNumber });
  const readOnly = store.status === 'CLOSED' || action.locked;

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
        saved({ ...method, accountNumber: '' });
      },
      { success: t('pay.saved'), label: `${t('pay.save')}: ${t(`pay.method.${setting.method}`)}` },
    );
  }

  return (
    <Card
      title={t(`pay.method.${setting.method}`)}
      icon={CreditCard}
      actions={<StatusBadge tone={toneFor(setting.status)}>{t(`pay.status.${setting.status}`)}</StatusBadge>}
    >
      <ActionFeedback action={action} />
      <form className="tc-stack" onSubmit={(e) => void save(e)} noValidate>
        <Checkbox
          label={t('pay.enabled')}
          checked={enabled}
          onChange={(e) => setEnabled(e.target.checked)}
          disabled={readOnly}
        />
        {online ? (
          <FormGrid>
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
              <div>
                <FileUpload
                  preview={
                    <ImagePreview
                      src={
                        khqrImageId
                          ? `/api/v1/seller/stores/${store.storeId}/media/${khqrImageId}`
                          : undefined
                      }
                      alt={t('pay.khqrImage')}
                      shape="square"
                      emptyLabel={t('store.noImage')}
                    />
                  }
                  label={t('pay.khqrImage')}
                  hint={t('store.logoHint')}
                  accept="image/jpeg,image/png"
                  buttonLabel={khqrImageId ? t('upload.replace') : t('upload.choose')}
                  dropLabel={t('upload.drop')}
                  busy={action.busy === 'khqr'}
                  busyLabel={t('pay.uploading')}
                  fileName={files.khqr}
                  error={fieldError(t, action.error, 'khqrImageId')}
                  disabled={action.running || readOnly}
                  onFile={(file) =>
                    void action.run(
                      'khqr',
                      async () => {
                        setKhqrImageId((await api.seller.uploadKhqr(store.storeId, file)).mediaId);
                        setFiles((f) => ({ ...f, khqr: file.name }));
                      },
                      { label: `${t('pay.khqrImage')}: ${store.name}` },
                    )
                  }
                />
              </div>
            )}
          </FormGrid>
        ) : null}
        <FormActions>
          <Button type="submit" loading={action.busy === 'save'} disabled={action.running || readOnly}>
            {t('pay.save')}
          </Button>
        </FormActions>
      </form>
      {online && setting.status === 'PENDING_REVIEW' ? (
        <div className="dash-zone">
          <strong>{t('pay.evidenceTitle')}</strong>
          <FileUpload
            label={t('pay.evidenceLabel')}
            hint={t('pay.evidenceText')}
            accept="image/jpeg,image/png,application/pdf"
            buttonLabel={t('upload.choose')}
            dropLabel={t('upload.drop')}
            disabled={action.running}
            busy={action.busy === 'evidence'}
            busyLabel={t('pay.uploading')}
            fileName={files.evidence}
            onFile={(file) =>
              void action.run(
                'evidence',
                async () => {
                  await api.seller.uploadOwnershipEvidence(store.storeId, setting.method, file);
                  setFiles((f) => ({ ...f, evidence: file.name }));
                },
                {
                  success: t('pay.evidenceUploaded'),
                  label: `${t('pay.evidenceLabel')}: ${t(`pay.method.${setting.method}`)}`,
                },
              )
            }
          />
        </div>
      ) : null}
    </Card>
  );
}

// ---------------------------------------------------------------- delivery and pickup

/** What the seller can change on this page, compared to know whether something is unsaved. */
const deliveryValues = (s: FulfillmentSettings | null) => ({
  byApp: s?.deliveryByAppEnabled,
  byStore: s?.deliveryByStoreEnabled,
  pickup: { ...s?.pickup, enabled: s?.pickupEnabled },
});

/**
 * How customers get their order (PROMPT-014B.1, RD-O02): store pickup, delivery by app, delivery by store. The
 * same settings as the Seller Mini App. Delivery fees are confirmed per order (RD-O04), so this page has no
 * delivery areas; earlier areas stay stored because the request leaves them out.
 */
function DeliveryTab({ store }: { store: Store }) {
  const { t } = useTranslation();
  const { handleAuthError } = useAuth();
  const action = useAction();
  const [settings, setSettings] = useState<FulfillmentSettings | null>(null);
  const [error, setError] = useState<unknown>(null);
  const { attempt, retry } = useRetry(setError);

  const saved = useFormGuard(deliveryValues(settings));

  const apply = useCallback(
    (s: FulfillmentSettings) => {
      setSettings(s);
      saved(deliveryValues(s));
    },
    [saved],
  );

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
  }, [store.storeId, handleAuthError, attempt, apply]);

  if (error) return <LoadError message={errorText(t, error)} onRetry={retry} />;
  if (!settings) return <LoadingIndicator label={t('auth.common.loading')} />;
  const pickup = settings.pickup ?? { enabled: false };
  const readOnly = store.status === 'CLOSED' || action.locked;
  const byApp = settings.deliveryByAppEnabled ?? false;
  const byStore = settings.deliveryByStoreEnabled ?? false;
  const legacyZones = (settings.zones ?? []).length;

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!settings) return;
    await action.run(
      'save',
      async () => {
        apply(
          await api.seller.updateFulfillment(store.storeId, settings.version ?? 0, {
            deliveryEnabled: byApp || byStore,
            deliveryByAppEnabled: byApp,
            deliveryByStoreEnabled: byStore,
            pickupEnabled: settings.pickupEnabled,
            pickup: { ...pickup, enabled: settings.pickupEnabled },
          }),
        );
      },
      { success: t('delivery.saved'), label: `${t('delivery.save')}: ${store.name}` },
    );
  }

  const setPickup = (p: Partial<typeof pickup>) => setSettings({ ...settings, pickup: { ...pickup, ...p } });
  return (
    <div className="tc-stack tc-stack--lg">
      {/* Outside the form: the password prompt is a form itself and must not submit this one. */}
      <ActionFeedback action={action} />
      <form className="tc-stack tc-stack--lg" onSubmit={(e) => void save(e)} noValidate>
        <Card title={t('simple.methodsTitle')} icon={Truck} subtitle={t('simple.methodsText')}>
          <div className="tc-stack">
            <Checkbox
              label={t('simple.pickup')}
              checked={settings.pickupEnabled}
              onChange={(e) => setSettings({ ...settings, pickupEnabled: e.target.checked })}
              disabled={readOnly}
            />
            <p className="app-muted dash-option-text">{t('simple.pickupText')}</p>
            {settings.pickupEnabled ? (
              <div className="dash-zone">
                <FormGrid>
                  <TextField
                    label={t('delivery.pickupLocation')}
                    value={pickup.location ?? ''}
                    required
                    error={fieldError(t, action.error, 'pickup.location')}
                    onChange={(e) => setPickup({ location: e.target.value })}
                    disabled={readOnly}
                  />
                  <TextField
                    label={t('delivery.collectionHours')}
                    inputMode="numeric"
                    value={pickup.collectionPeriodHours?.toString() ?? ''}
                    error={fieldError(t, action.error, 'pickup.collectionPeriodHours')}
                    onChange={(e) =>
                      setPickup({
                        collectionPeriodHours: e.target.value ? Number(e.target.value) : undefined,
                      })
                    }
                    disabled={readOnly}
                  />
                </FormGrid>
                <LocalizedFields
                  label={t('delivery.instructions')}
                  value={pickup.instructions ?? {}}
                  onChange={(instructions) => setPickup({ instructions })}
                  multiline
                  disabled={readOnly}
                />
              </div>
            ) : null}
            <Checkbox
              label={t('simple.byApp')}
              checked={byApp}
              onChange={(e) => setSettings({ ...settings, deliveryByAppEnabled: e.target.checked })}
              disabled={readOnly}
            />
            <p className="app-muted dash-option-text">{t('simple.byAppText')}</p>
            <Checkbox
              label={t('simple.byStore')}
              checked={byStore}
              onChange={(e) => setSettings({ ...settings, deliveryByStoreEnabled: e.target.checked })}
              disabled={readOnly}
            />
            <p className="app-muted dash-option-text">{t('simple.byStoreText')}</p>
            {byApp || byStore ? <Alert tone="info" title={t('simple.feeNote')} /> : null}
            {legacyZones > 0 ? (
              <p className="app-muted">{t('simple.legacyZones', { count: legacyZones })}</p>
            ) : null}
          </div>
        </Card>
        <FormActions>
          <Button type="submit" loading={action.busy === 'save'} disabled={action.running || readOnly}>
            {t('delivery.save')}
          </Button>
        </FormActions>
      </form>
    </div>
  );
}

// ---------------------------------------------------------------- policies

const PREFERENCES: ReadonlyArray<ReturnPreference> = ['RETURNS_7_DAYS', 'EXCHANGES_7_DAYS', 'STANDARD_ONLY'];

/**
 * Return preference and TeleCart policies (PROMPT-014B.1; RD-O01, RD-O07, RD-O08), the same rules as the Seller
 * Mini App. A return choice publishes a version for new orders; earlier versions, including written ones, stay in
 * the history and keep governing their orders.
 */
function PoliciesTab({ store }: { store: Store }) {
  const { t, i18n } = useTranslation();
  const { handleAuthError } = useAuth();
  const action = useAction();
  const [list, setList] = useState<PolicyVersionList | null>(null);
  const [platform, setPlatform] = useState<StorePlatformPolicies | null>(null);
  const [error, setError] = useState<unknown>(null);
  const { attempt, retry } = useRetry(setError);
  const [choice, setChoice] = useState<ReturnPreference | null>(null);
  const [agreed, setAgreed] = useState(false);
  const saved = useFormGuard({ choice });

  useEffect(() => {
    let active = true;
    Promise.all([api.seller.policies(store.storeId), api.seller.platformPolicies(store.storeId)])
      .then(([l, p]) => {
        if (!active) return;
        setList(l);
        setPlatform(p);
        setChoice(null);
        saved({ choice: null });
      })
      .catch((e: unknown) => {
        if (active && !handleAuthError(e)) setError(e);
      });
    return () => {
      active = false;
    };
  }, [store.storeId, handleAuthError, attempt, saved]);

  if (error) return <LoadError message={errorText(t, error)} onRetry={retry} />;
  if (!list || !platform) return <LoadingIndicator label={t('auth.common.loading')} />;
  const readOnly = store.status === 'CLOSED';
  const current = list.items[0];
  const selected = choice ?? current?.returnPreference ?? null;
  const required = platform.items.filter((p) => p.acknowledgmentRequired);
  const returnsError = fieldError(t, action.error, 'returnPreference');

  async function publish(event: FormEvent) {
    event.preventDefault();
    if (!choice) return;
    await action.run(
      'publish',
      async () => {
        await api.seller.publishPolicy(store.storeId, { returnPreference: choice });
        setChoice(null);
        saved({ choice: null });
        setList(await api.seller.policies(store.storeId));
      },
      { success: t('simple.savedReturns'), label: `${t('simple.saveReturns')}: ${store.name}` },
    );
  }

  async function accept() {
    await action.run(
      'accept',
      async () => {
        try {
          setPlatform(
            await api.seller.acknowledgePlatformPolicies(
              store.storeId,
              required.map((p) => p.policyVersionId),
            ),
          );
          setAgreed(false);
        } catch (e) {
          setPlatform(await api.seller.platformPolicies(store.storeId));
          throw e;
        }
      },
      { success: t('simple.acceptedDone'), label: `${t('simple.submit')}: ${store.name}` },
    );
  }

  return (
    <div className="tc-stack tc-stack--lg">
      <ActionFeedback action={action} />
      <Card title={t('simple.returnsTitle')} icon={FileText} subtitle={t('simple.returnsText')}>
        <form className="tc-stack" onSubmit={(e) => void publish(e)} noValidate>
          {current && current.policyModel !== 'STANDARD' ? (
            <p className="app-muted">{t('simple.legacyPolicy')}</p>
          ) : null}
          <fieldset className="tc-stack dash-choice">
            <legend className="tc-visually-hidden">{t('simple.returnsTitle')}</legend>
            {PREFERENCES.map((p) => (
              <label key={p} className="dash-option">
                <input
                  type="radio"
                  name={`returns-${store.storeId}`}
                  value={p}
                  checked={selected === p}
                  disabled={readOnly}
                  onChange={() => setChoice(p)}
                />
                <strong>{t(`simple.${p}`)}</strong>
                <small>{t(`simple.${p}Text`)}</small>
              </label>
            ))}
          </fieldset>
          {returnsError ? <Alert tone="danger" title={returnsError} /> : null}
          <p className="app-muted">{t('simple.newOrders')}</p>
          <FormActions>
            <Button
              type="submit"
              loading={action.busy === 'publish'}
              disabled={action.running || readOnly || !choice || choice === current?.returnPreference}
            >
              {t('simple.saveReturns')}
            </Button>
          </FormActions>
        </form>
      </Card>
      <Card
        title={t('simple.platformTitle')}
        icon={ScrollText}
        subtitle={t('simple.platformText')}
        actions={
          <StatusBadge
            tone={
              platform.status === 'APPROVED'
                ? 'success'
                : platform.status === 'UNAVAILABLE'
                  ? 'neutral'
                  : 'warning'
            }
          >
            {t(`simple.status.${platform.status}`)}
          </StatusBadge>
        }
      >
        <div className="tc-stack">
          {platform.status === 'UNAVAILABLE' ? <p>{t('simple.unavailable')}</p> : null}
          {platform.status === 'TEST_CONTENT' ? <Alert tone="warning" title={t('simple.testText')} /> : null}
          {required.some((p) => p.acknowledged) && !platform.allAcknowledged ? (
            <p>{t('simple.changed')}</p>
          ) : null}
          {platform.items.map((p) => (
            <Disclosure
              key={p.policyVersionId}
              label={`${t(`simple.code.${p.code}`)} · ${t('simple.version', { number: p.versionNumber })}`}
            >
              <strong>{localized(p.title, i18n.language)}</strong>
              <p className="dash-policy-body">{localized(p.body, i18n.language)}</p>
              {p.acknowledged && p.acknowledgedAt ? (
                <p className="app-muted">
                  {t('simple.accepted', { date: formatDateTime(p.acknowledgedAt, i18n.language) })}
                </p>
              ) : null}
            </Disclosure>
          ))}
          {required.length > 0 && !platform.allAcknowledged && !readOnly ? (
            <>
              <Checkbox
                label={t('simple.accept')}
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
              />
              <FormActions>
                <Button
                  loading={action.busy === 'accept'}
                  disabled={action.running || !agreed}
                  onClick={() => void accept()}
                >
                  {t('simple.submit')}
                </Button>
              </FormActions>
            </>
          ) : null}
        </div>
      </Card>
      {list.items.length ? (
        <Card title={t('policy.history')}>
          <List label={t('policy.history')}>
            {list.items.map((p) => (
              <ListRow
                key={p.policyVersionId}
                title={t('policy.version', { number: p.versionNumber })}
                meta={
                  <>
                    <div>
                      {p.returnPreference
                        ? t(`simple.${p.returnPreference}`)
                        : t('simple.written', { days: p.returnWindowDays })}{' '}
                      · {formatDateTime(p.effectiveFrom, i18n.language)}
                    </div>
                    {p.returnConditions ? <div>{localized(p.returnConditions, i18n.language)}</div> : null}
                  </>
                }
              />
            ))}
          </List>
        </Card>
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
  const { attempt, retry } = useRetry(setError);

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
  }, [store.storeId, store.status, handleAuthError, attempt]);

  if (error) return <LoadError message={errorText(t, error)} onRetry={retry} />;
  if (!checklist) return <LoadingIndicator label={t('auth.common.loading')} />;
  const done = checklist.items.filter((i) => i.satisfied).length;

  return (
    <div className="tc-stack tc-stack--lg">
      <ActionFeedback action={action} />
      {store.status === 'PUBLISHED' ? <Alert tone="success" title={t('publish.liveNotice')} /> : null}
      {store.status === 'SUSPENDED' ? <Alert tone="warning" title={t('publish.suspendedNotice')} /> : null}
      {store.status === 'CLOSING' ? <Alert tone="warning" title={t('publish.closingNotice')} /> : null}
      {store.status === 'CLOSED' ? <Alert tone="info" title={t('publish.closedNotice')} /> : null}
      <Card
        title={t('publish.title')}
        icon={Rocket}
        subtitle={t('publish.progress', { done, total: checklist.items.length })}
      >
        <List label={t('publish.title')}>
          {checklist.items.map((item) => {
            const to = checklistLink(item, store.storeId);
            return (
              <ListRow
                key={item.code}
                title={t(`publish.item.${item.code}`, { defaultValue: t('publish.item.OTHER') })}
                meta={item.blockedBy && !item.satisfied ? t('publish.blockedBy') : undefined}
                renderLink={to ? (p) => <Link to={to} {...p} /> : undefined}
                trailing={
                  <StatusBadge tone={item.satisfied ? 'success' : item.blockedBy ? 'neutral' : 'warning'}>
                    {item.satisfied
                      ? t('publish.done')
                      : item.blockedBy
                        ? t('publish.notYetAvailable')
                        : t('publish.todo')}
                  </StatusBadge>
                }
              />
            );
          })}
        </List>
        {!checklist.ready && ['DRAFT', 'PAUSED'].includes(store.status) ? (
          <p className="app-muted">{t('publish.notReady')}</p>
        ) : null}
        <FormActions>
          {store.status === 'DRAFT' ? (
            <Button
              icon={Rocket}
              disabled={action.running || !checklist.ready}
              loading={action.busy === 'publish'}
              onClick={() =>
                void action.run('publish', async () => onChange(await api.seller.publish(store.storeId)), {
                  label: `${t('publish.publish')}: ${store.name}`,
                })
              }
            >
              {t('publish.publish')}
            </Button>
          ) : null}
          {store.status === 'PAUSED' ? (
            <Button
              disabled={action.running || !checklist.ready}
              loading={action.busy === 'resume'}
              onClick={() =>
                void action.run('resume', async () => onChange(await api.seller.resume(store.storeId)), {
                  label: `${t('publish.resume')}: ${store.name}`,
                })
              }
            >
              {t('publish.resume')}
            </Button>
          ) : null}
        </FormActions>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------- pause or close (AUD-05)

/** Pausing and closing live on their own page, away from "Go live" (same requests and confirmations). */
function PauseOrCloseTab({ store, onChange }: { store: Store; onChange: (s: Store) => void }) {
  const { t } = useTranslation();
  const action = useAction();
  const [confirmSlug, setConfirmSlug] = useState('');
  const [understood, setUnderstood] = useState(false);
  const [pauseReason, setPauseReason] = useState('');
  return (
    <div className="tc-stack tc-stack--lg">
      <ActionFeedback action={action} />
      {store.status === 'PUBLISHED' ? (
        <Card title={t('publish.pauseTitle')} icon={PauseCircle} subtitle={t('publish.pauseText')}>
          <TextField
            label={t('publish.pauseReason')}
            value={pauseReason}
            disabled={action.locked}
            onChange={(e) => setPauseReason(e.target.value)}
            required
          />
          <FormActions>
            <Button
              variant="secondary"
              disabled={action.running || !pauseReason.trim()}
              loading={action.busy === 'pause'}
              onClick={() =>
                void action.run(
                  'pause',
                  async () => onChange(await api.seller.pause(store.storeId, pauseReason.trim())),
                  { label: `${t('publish.pause')}: ${store.name}` },
                )
              }
            >
              {t('publish.pause')}
            </Button>
          </FormActions>
        </Card>
      ) : null}
      {store.status === 'DRAFT' ? <p className="app-muted">{t('publish.pauseUnavailable')}</p> : null}
      {store.status === 'PAUSED' ? (
        <Alert tone="info" title={t('publish.pausedNotice')}>
          <Link to={`/stores/${store.storeId}/publication`}>{t('store.tab.publication')}</Link>
        </Alert>
      ) : null}
      {store.status === 'SUSPENDED' ? <Alert tone="warning" title={t('publish.suspendedNotice')} /> : null}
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
              void action.run(
                'close',
                async () => {
                  onChange(
                    store.status === 'CLOSING'
                      ? await api.seller.finalizeClosure(store.storeId, confirmSlug)
                      : await api.seller.requestClosure(store.storeId, confirmSlug),
                  );
                },
                {
                  label: `${store.status === 'CLOSING' ? t('publish.finalize') : t('publish.close')}: ${store.name}`,
                },
              );
            }}
            noValidate
          >
            <TextField
              label={t('publish.confirmSlug', { slug: store.slug })}
              value={confirmSlug}
              disabled={action.locked}
              autoComplete="off"
              onChange={(e) => setConfirmSlug(e.target.value)}
            />
            <Checkbox
              label={t('publish.understand')}
              checked={understood}
              disabled={action.locked}
              onChange={(e) => setUnderstood(e.target.checked)}
            />
            <FormActions>
              <Button
                type="submit"
                variant="danger"
                disabled={action.running || confirmSlug.trim() !== store.slug || !understood}
                loading={action.busy === 'close'}
              >
                {store.status === 'CLOSING' ? t('publish.finalize') : t('publish.close')}
              </Button>
            </FormActions>
          </form>
        </Card>
      ) : null}
      {store.status === 'CLOSED' ? <Alert tone="info" title={t('publish.closedNotice')} /> : null}
    </div>
  );
}
