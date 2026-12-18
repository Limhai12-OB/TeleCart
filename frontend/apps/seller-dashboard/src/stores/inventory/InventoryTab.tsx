import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Boxes, History, Search, SlidersHorizontal } from 'lucide-react';
import type { InventoryBalance, InventoryPage, LowStockSettings, Store } from '@telecart/api-client';
import { useTranslation } from '@telecart/i18n';
import {
  Button,
  Card,
  DataTable,
  Dialog,
  EmptyState,
  ErrorMessage,
  FormActions,
  FormGrid,
  LoadingIndicator,
  Pagination,
  Select,
  StatusBadge,
  TextArea,
  TextField,
  Toolbar,
  toneFor,
  type DataColumn,
} from '@telecart/ui';
import { api } from '../../api';
import { useAuth } from '../../auth/useAuth';
import { fieldError } from '../../auth/errors';
import { useAction } from '../actions';
import { CatalogFeedback } from '../catalog/common';
import { catalogError, skuName } from '../catalog/format';

const TYPES = [
  'INITIAL_STOCK',
  'RESTOCK',
  'EXTERNAL_SALE',
  'DAMAGED',
  'LOST',
  'MANUAL_CORRECTION',
  'MISSING_STOCK_CORRECTION',
] as const;
type AdjustmentType = (typeof TYPES)[number];
/** Sign of each type (BUSINESS_POLICIES §7.1) and whether a reason is required (FR-INV-010). */
const RULES: Record<AdjustmentType, { sign: 1 | -1 | 0; reason: boolean }> = {
  INITIAL_STOCK: { sign: 1, reason: false },
  RESTOCK: { sign: 1, reason: true },
  EXTERNAL_SALE: { sign: -1, reason: false },
  DAMAGED: { sign: -1, reason: true },
  LOST: { sign: -1, reason: true },
  MANUAL_CORRECTION: { sign: 0, reason: true },
  MISSING_STOCK_CORRECTION: { sign: -1, reason: true },
};

/** SCR-SEL-022 inventory overview, SCR-SEL-023 adjustment dialog, SCR-SEL-025 low-stock settings. */
export function InventoryTab({ store }: { store: Store }) {
  const { t, i18n } = useTranslation();
  const { handleAuthError } = useAuth();
  const [params] = useSearchParams();
  const productId = params.get('productId') ?? undefined;
  const [query, setQuery] = useState({ q: '', availability: '' });
  const [search, setSearch] = useState('');
  const [cursors, setCursors] = useState<string[]>([]);
  const [result, setResult] = useState<{ key: string; page?: InventoryPage; error?: unknown } | null>(null);
  const [adjusting, setAdjusting] = useState<InventoryBalance | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const cursor = cursors[cursors.length - 1];
  // Results are keyed by their request (and a revision bumped after each adjustment).
  const key = JSON.stringify({ ...query, productId, cursor, revision });
  const current = result?.key === key ? result : null;
  const page = current?.page ?? null;
  const error = current?.error ?? null;

  useEffect(() => {
    let active = true;
    api.seller
      .inventory(store.storeId, { ...query, productId, cursor, limit: 25 })
      .then((p) => active && setResult({ key, page: p }))
      .catch((e: unknown) => {
        if (active && !handleAuthError(e)) setResult({ key, error: e });
      });
    return () => {
      active = false;
    };
  }, [store.storeId, query, productId, cursor, key, handleAuthError]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (search.trim() !== query.q) {
        setCursors([]);
        setQuery((q) => ({ ...q, q: search.trim() }));
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [search, query.q]);

  const readOnly = store.status === 'CLOSED';
  const columns: DataColumn<InventoryBalance>[] = [
    {
      key: 'sku',
      header: t('inventory.columns.sku'),
      render: (b) => (
        <span className="tc-cell-product__text">
          <Link to={`/stores/${store.storeId}/products/${b.productId}`}>{skuName(b, i18n.language)}</Link>
          <span className="tc-cell-product__meta">{b.skuCode}</span>
        </span>
      ),
    },
    { key: 'onHand', header: t('inventory.columns.onHand'), numeric: true, render: (b) => b.onHand },
    { key: 'reserved', header: t('inventory.columns.reserved'), numeric: true, render: (b) => b.reserved },
    { key: 'available', header: t('inventory.columns.available'), numeric: true, render: (b) => b.available },
    {
      key: 'state',
      header: t('inventory.columns.state'),
      render: (b) => (
        <span className="tc-cell-product__text">
          <StatusBadge tone={toneFor(b.availability ?? 'OUT_OF_STOCK')}>
            {t(`catalog.availability.${b.availability ?? 'OUT_OF_STOCK'}`)}
          </StatusBadge>
          <span className="tc-cell-product__meta">
            {t('inventory.threshold', { n: b.effectiveThreshold ?? 5 })}
          </span>
        </span>
      ),
    },
    {
      key: 'actions',
      header: t('inventory.columns.actions'),
      render: (b) =>
        readOnly ? null : (
          <Button variant="secondary" size="sm" onClick={() => setAdjusting(b)}>
            {t('inventory.adjust')}
            <span className="tc-visually-hidden"> {b.skuCode}</span>
          </Button>
        ),
    },
  ];

  return (
    <div className="tc-stack tc-stack--lg">
      <div className="dash-section-head">
        <p className="app-muted">{t('inventory.text')}</p>
        <Link
          className="tc-button tc-button--secondary tc-button--sm"
          to={`/stores/${store.storeId}/inventory/history`}
        >
          <History size={16} aria-hidden="true" />
          {t('inventory.historyLink')}
        </Link>
      </div>
      {notice ? (
        <p role="status" className="app-muted">
          {notice}
        </p>
      ) : null}
      <Toolbar role="search">
        <TextField
          label={t('inventory.search')}
          type="search"
          leadingIcon={Search}
          value={search}
          maxLength={100}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Select
          label={t('inventory.filter')}
          value={query.availability}
          onChange={(e) => {
            setCursors([]);
            setQuery({ ...query, availability: e.target.value });
          }}
          options={[
            { value: '', label: t('catalog.all') },
            ...(['IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK'] as const).map((s) => ({
              value: s,
              label: t(`catalog.availability.${s}`),
            })),
          ]}
        />
      </Toolbar>
      {error ? <ErrorMessage title={catalogError(t, error)} /> : null}
      {!page && !error ? <LoadingIndicator label={t('auth.common.loading')} /> : null}
      {page ? (
        <DataTable
          caption={t('inventory.caption')}
          columns={columns}
          rows={page.items}
          rowKey={(b) => b.skuId}
          empty={
            <EmptyState
              icon={Boxes}
              title={query.q || query.availability ? t('inventory.noMatch') : t('inventory.empty')}
            >
              {!query.q && !query.availability ? (
                <p className="app-muted">{t('inventory.emptyText')}</p>
              ) : null}
            </EmptyState>
          }
        />
      ) : null}
      {page && (cursors.length > 0 || page.nextCursor) ? (
        <Pagination
          label={t('inventory.caption')}
          pageLabel={t('catalog.page', { page: cursors.length + 1 })}
          previousLabel={t('catalog.previous')}
          nextLabel={t('catalog.next')}
          hasPrevious={cursors.length > 0}
          hasNext={!!page.nextCursor}
          onPrevious={() => setCursors(cursors.slice(0, -1))}
          onNext={() => page.nextCursor && setCursors([...cursors, page.nextCursor])}
        />
      ) : null}
      {!readOnly ? <SettingsCard store={store} /> : null}
      {adjusting ? (
        <AdjustDialog
          store={store}
          balance={adjusting}
          onClose={() => setAdjusting(null)}
          onSaved={async () => {
            setAdjusting(null);
            setNotice(t('inventory.saved'));
            setRevision((r) => r + 1);
          }}
        />
      ) : null}
    </div>
  );
}

function AdjustDialog({
  store,
  balance,
  onClose,
  onSaved,
}: {
  store: Store;
  balance: InventoryBalance;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const action = useAction();
  const [type, setType] = useState<AdjustmentType>(balance.onHand === 0 ? 'INITIAL_STOCK' : 'RESTOCK');
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState('');
  const rule = RULES[type];
  const raw = quantity.trim();
  const valid = /^[+-]?[0-9]{1,7}$/.test(raw) && Number(raw) !== 0 && !(rule.sign > 0 && Number(raw) < 0);
  const delta = !valid ? 0 : rule.sign === 0 ? Number(raw) : rule.sign * Math.abs(Number(raw));
  const after = balance.onHand + delta;
  const possible = after >= balance.reserved && after >= 0;
  const reasonMissing = rule.reason && !reason.trim();

  async function submit(event?: FormEvent) {
    event?.preventDefault();
    if (!valid || !possible || reasonMissing) return;
    await action.run('save', async () => {
      await api.seller.adjustStock(store.storeId, {
        skuId: balance.skuId,
        type,
        quantityDelta: String(delta),
        ...(reason.trim() ? { reasonNote: reason.trim() } : {}),
        expectedVersion: balance.version,
      });
      await onSaved();
    });
  }

  return (
    <Dialog
      title={t('inventory.adjustTitle', { sku: balance.skuCode })}
      description={t('inventory.adjustText')}
      closeLabel={t('catalog.close')}
      onClose={onClose}
      footer={
        <>
          <Button
            loading={action.busy === 'save'}
            disabled={!valid || !possible || reasonMissing}
            onClick={() => void submit()}
          >
            {t('inventory.save')}
          </Button>
          <Button variant="secondary" onClick={onClose}>
            {t('catalog.cancel')}
          </Button>
        </>
      }
    >
      <form className="tc-stack" onSubmit={(e) => void submit(e)} noValidate>
        <CatalogFeedback action={action} />
        <Select
          label={t('inventory.type')}
          value={type}
          onChange={(e) => setType(e.target.value as AdjustmentType)}
          options={TYPES.map((x) => ({ value: x, label: t(`inventory.types.${x}`) }))}
        />
        <TextField
          label={t('inventory.quantity')}
          inputMode="numeric"
          value={quantity}
          maxLength={8}
          required
          hint={t(`inventory.quantityHint.${rule.sign > 0 ? 'add' : rule.sign < 0 ? 'remove' : 'signed'}`)}
          error={fieldError(t, action.error, 'quantityDelta')}
          onChange={(e) => setQuantity(e.target.value)}
        />
        <TextArea
          label={t('inventory.reason')}
          value={reason}
          maxLength={500}
          rows={2}
          required={rule.reason}
          optionalLabel={rule.reason ? undefined : t('form.optional')}
          error={fieldError(t, action.error, 'reasonNote')}
          onChange={(e) => setReason(e.target.value)}
        />
        {valid ? (
          <p className="app-muted" role="status">
            {possible
              ? t('inventory.result', { onHand: after, available: after - balance.reserved })
              : t('inventory.resultInvalid', { reserved: balance.reserved })}
          </p>
        ) : null}
      </form>
    </Dialog>
  );
}

function SettingsCard({ store }: { store: Store }) {
  const { t } = useTranslation();
  const action = useAction();
  const [settings, setSettings] = useState<LowStockSettings | null>(null);
  const [form, setForm] = useState({
    defaultThreshold: '5',
    quantityDisplay: 'STATE',
    soldOutDisplay: 'SHOW',
  });

  useEffect(() => {
    api.seller
      .lowStockSettings(store.storeId)
      .then((s) => {
        setSettings(s);
        setForm({
          defaultThreshold: String(s.defaultThreshold),
          quantityDisplay: s.quantityDisplay ?? 'STATE',
          soldOutDisplay: s.soldOutDisplay ?? 'SHOW',
        });
      })
      .catch(() => setSettings(null));
  }, [store.storeId]);

  if (!settings) return null;
  const thresholdInvalid = !/^[0-9]{1,6}$/.test(form.defaultThreshold.trim());

  async function save(event: FormEvent) {
    event.preventDefault();
    if (thresholdInvalid || !settings) return;
    await action.run(
      'save',
      async () =>
        setSettings(
          await api.seller.updateLowStockSettings(store.storeId, settings.version ?? 0, {
            defaultThreshold: Number(form.defaultThreshold),
            quantityDisplay: form.quantityDisplay as 'STATE' | 'EXACT',
            soldOutDisplay: form.soldOutDisplay as 'SHOW' | 'HIDE',
          }),
        ),
      t('inventory.settingsSaved'),
    );
  }

  return (
    <Card
      title={t('inventory.settingsTitle')}
      icon={SlidersHorizontal}
      subtitle={t('inventory.settingsText')}
    >
      <form className="tc-stack" onSubmit={(e) => void save(e)} noValidate>
        <CatalogFeedback action={action} />
        <FormGrid>
          <TextField
            label={t('inventory.defaultThreshold')}
            inputMode="numeric"
            value={form.defaultThreshold}
            maxLength={6}
            error={
              thresholdInvalid
                ? t('auth.errors.VALIDATION_FAILED')
                : fieldError(t, action.error, 'defaultThreshold')
            }
            onChange={(e) => setForm({ ...form, defaultThreshold: e.target.value })}
          />
          <Select
            label={t('inventory.quantityDisplay')}
            value={form.quantityDisplay}
            onChange={(e) => setForm({ ...form, quantityDisplay: e.target.value })}
            options={(['STATE', 'EXACT'] as const).map((v) => ({
              value: v,
              label: t(`inventory.quantityDisplays.${v}`),
            }))}
          />
          <Select
            label={t('inventory.soldOutDisplay')}
            value={form.soldOutDisplay}
            onChange={(e) => setForm({ ...form, soldOutDisplay: e.target.value })}
            options={(['SHOW', 'HIDE'] as const).map((v) => ({
              value: v,
              label: t(`inventory.soldOutDisplays.${v}`),
            }))}
          />
        </FormGrid>
        <FormActions>
          <Button type="submit" loading={action.busy === 'save'}>
            {t('inventory.saveSettings')}
          </Button>
        </FormActions>
      </form>
    </Card>
  );
}

/** SCR-SEL-024 inventory history: the append-only ledger, newest first. */
export function HistoryTab({ store }: { store: Store }) {
  const { t, i18n } = useTranslation();
  const { handleAuthError } = useAuth();
  const [params] = useSearchParams();
  const skuId = params.get('skuId') ?? undefined;
  const [cursors, setCursors] = useState<string[]>([]);
  type MovementPage = Awaited<ReturnType<typeof api.seller.movements>>;
  const [result, setResult] = useState<{ key: string; page?: MovementPage; error?: unknown } | null>(null);
  const cursor = cursors[cursors.length - 1];
  const key = JSON.stringify({ skuId, cursor });
  const current = result?.key === key ? result : null;
  const page = current?.page ?? null;
  const error = current?.error ?? null;

  useEffect(() => {
    let active = true;
    api.seller
      .movements(store.storeId, skuId, cursor)
      .then((p) => active && setResult({ key, page: p }))
      .catch((e: unknown) => {
        if (active && !handleAuthError(e)) setResult({ key, error: e });
      });
    return () => {
      active = false;
    };
  }, [store.storeId, skuId, cursor, key, handleAuthError]);

  const time = new Intl.DateTimeFormat(i18n.language === 'km' ? 'km-KH' : 'en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Phnom_Penh',
  });
  type Movement = NonNullable<typeof page>['items'][number];
  const columns: DataColumn<Movement>[] = [
    {
      key: 'when',
      header: t('inventory.historyColumns.when'),
      render: (m) => time.format(new Date(m.occurredAt)),
    },
    { key: 'sku', header: t('inventory.historyColumns.sku'), render: (m) => m.skuCode ?? m.skuId },
    {
      key: 'type',
      header: t('inventory.historyColumns.type'),
      render: (m) => t(`inventory.types.${m.type}`, { defaultValue: m.type }),
    },
    {
      key: 'change',
      header: t('inventory.historyColumns.change'),
      numeric: true,
      render: (m) => m.onHandDelta,
    },
    {
      key: 'after',
      header: t('inventory.historyColumns.after'),
      numeric: true,
      render: (m) => m.onHandAfter ?? '—',
    },
    { key: 'reason', header: t('inventory.historyColumns.reason'), render: (m) => m.reason ?? '—' },
    {
      key: 'by',
      header: t('inventory.historyColumns.by'),
      render: (m) => t(`inventory.actors.${m.actorType}`, { defaultValue: m.actorType }),
    },
  ];

  return (
    <Card title={t('inventory.historyTitle')} icon={History} subtitle={t('inventory.historyText')}>
      {error ? <ErrorMessage title={catalogError(t, error)} /> : null}
      {!page && !error ? <LoadingIndicator label={t('auth.common.loading')} /> : null}
      {page ? (
        <DataTable
          caption={t('inventory.historyCaption')}
          columns={columns}
          rows={page.items}
          rowKey={(m) => m.movementId}
          empty={<EmptyState icon={History} title={t('inventory.historyEmpty')} />}
        />
      ) : null}
      {page && (cursors.length > 0 || page.nextCursor) ? (
        <Pagination
          label={t('inventory.historyCaption')}
          pageLabel={t('catalog.page', { page: cursors.length + 1 })}
          previousLabel={t('catalog.previous')}
          nextLabel={t('catalog.next')}
          hasPrevious={cursors.length > 0}
          hasNext={!!page.nextCursor}
          onPrevious={() => setCursors(cursors.slice(0, -1))}
          onNext={() => page.nextCursor && setCursors([...cursors, page.nextCursor])}
        />
      ) : null}
    </Card>
  );
}
