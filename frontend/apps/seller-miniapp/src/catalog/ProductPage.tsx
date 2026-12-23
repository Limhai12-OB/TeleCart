import { useState, type FormEvent } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { Archive, Eye, EyeOff, Image as ImageIcon, Layers, PackageCheck } from 'lucide-react';
import {
  Alert,
  Button,
  Dialog,
  Disclosure,
  List,
  ListRow,
  LoadingIndicator,
  Select,
  StatusBadge,
  TextArea,
  TextField,
} from '@telecart/ui';
import { useTranslation } from '@telecart/i18n';
import type { SellerProduct, Variant } from '@telecart/api-client';
import { api } from '../api';
import { ActionResult, LoadFailed } from '../shared';
import { useAction, useLoad, useUnsavedChanges } from '../lib';
import { StoreGate } from '../stores/StoreGate';
import { useStores } from '../stores/storeState';
import { ProductStatusBadge, ProductThumb } from './common';
import { localized, merged, money, optionName, useLang, validAmount, type Lang, type Notice } from './logic';

type Draft = {
  name: string;
  otherName: string;
  description: string;
  categoryId: string;
  price: string;
  cost: string;
};

function draftOf(p: SellerProduct, lang: Lang): Draft {
  const other: Lang = lang === 'en' ? 'km' : 'en';
  return {
    name: p.name?.[lang] ?? '',
    otherName: p.name?.[other] ?? '',
    description: p.description?.[lang] ?? '',
    categoryId: p.categoryId ?? '',
    price: p.basePrice?.amount ?? '',
    cost: p.costPrice?.amount ?? '',
  };
}

/** Price, SKU code and availability of one option (or of a simple product's only SKU). */
function VariantDialog({
  storeId,
  product,
  variant,
  onClose,
  onSaved,
}: {
  storeId: string;
  product: SellerProduct;
  variant: Variant;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useTranslation();
  const lang = useLang();
  const action = useAction();
  const currency = product.basePrice?.currency ?? 'USD';
  const simple = product.type !== 'VARIABLE';
  const [price, setPrice] = useState(variant.price?.amount ?? '');
  const [sku, setSku] = useState(variant.skuCode ?? '');
  const [active, setActive] = useState(variant.active);
  const [error, setError] = useState<string | null>(null);
  const save = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!simple && price.trim() !== '' && !validAmount(price, currency)) {
      setError(currency === 'KHR' ? t('catalog.add.priceKhr') : t('catalog.add.priceUsd'));
      return;
    }
    setError(null);
    const body: Record<string, unknown> = { skuCode: sku.trim() || undefined };
    if (!simple) {
      body.price = price.trim() === '' ? null : { amount: price.trim(), currency };
      body.active = active;
    }
    const saved = await action.run('save', () =>
      api.seller.updateVariant(storeId, product.productId, variant.variantId, variant.version, body as never),
    );
    if (saved) onSaved();
  };
  return (
    <Dialog
      title={simple ? t('catalog.product.skuTitle') : optionName(variant.attributeValues, lang)}
      closeLabel={t('common.close')}
      onClose={onClose}
      footer={
        <Button block loading={action.busy === 'save'} onClick={() => void save()}>
          {t('common.save')}
        </Button>
      }
    >
      <form className="mini-form" noValidate onSubmit={(e) => void save(e)}>
        <ActionResult action={action} />
        {simple ? null : (
          <TextField
            label={t('catalog.product.optionPrice', { currency })}
            optionalLabel={t('common.optional')}
            hint={t('catalog.product.optionPriceHint', { price: money(product.basePrice) })}
            inputMode="decimal"
            value={price}
            error={error ?? action.fields['price.amount']}
            onChange={(e) => setPrice(e.currentTarget.value.replace(/[^0-9.]/g, ''))}
          />
        )}
        <TextField
          label={t('catalog.product.sku')}
          optionalLabel={t('common.optional')}
          hint={t('catalog.product.skuHint')}
          autoCapitalize="characters"
          maxLength={64}
          value={sku}
          error={action.fields.skuCode}
          onChange={(e) => setSku(e.currentTarget.value.toUpperCase())}
        />
        {simple ? null : (
          <label className="tc-checkbox mini-option">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.currentTarget.checked)} />
            <strong>{t('catalog.product.optionActive')}</strong>
            <small>{t('catalog.product.optionActiveHint')}</small>
          </label>
        )}
      </form>
    </Dialog>
  );
}

function Visibility({
  storeId,
  product,
  onChange,
}: {
  storeId: string;
  product: SellerProduct;
  onChange: (p: SellerProduct) => void;
}) {
  const { t } = useTranslation();
  const action = useAction();
  const { current } = useStores();
  const [confirm, setConfirm] = useState(false);
  const go = async (a: 'ACTIVATE' | 'HIDE' | 'UNHIDE' | 'ARCHIVE', done: string) => {
    const p = await action.run(a, () => api.seller.transitionProduct(storeId, product.productId, a), done);
    if (p) onChange(p);
    setConfirm(false);
  };
  const storeLive = current?.status === 'PUBLISHED';
  const notSellable = action.fields.variants;
  return (
    <section className="mini-card mini-form" aria-labelledby="visibility-title">
      <h2 id="visibility-title" className="mini-section-title">
        {t('catalog.product.visibility')}
      </h2>
      <p>{t(`catalog.product.visibilityText.${product.status}`)}</p>
      {product.status !== 'ARCHIVED' && !storeLive ? (
        <p className="mini-muted">{t('catalog.product.storeNotLive')}</p>
      ) : null}
      <ActionResult action={action} />
      {notSellable ? <p className="mini-muted">{t('catalog.product.notSellable')}</p> : null}
      <div className="mini-actions mini-actions--stack">
        {product.status === 'DRAFT' ? (
          <Button
            loading={action.busy === 'ACTIVATE'}
            onClick={() => void go('ACTIVATE', t('catalog.notice.added'))}
          >
            <PackageCheck size={18} aria-hidden="true" /> {t('catalog.product.addToStore')}
          </Button>
        ) : null}
        {product.status === 'ACTIVE' ? (
          <Button
            variant="secondary"
            loading={action.busy === 'HIDE'}
            onClick={() => void go('HIDE', t('catalog.notice.hidden'))}
          >
            <EyeOff size={18} aria-hidden="true" /> {t('catalog.product.hide')}
          </Button>
        ) : null}
        {product.status === 'HIDDEN' ? (
          <Button
            variant="secondary"
            loading={action.busy === 'UNHIDE'}
            disabled={product.moderationHidden}
            onClick={() => void go('UNHIDE', t('catalog.notice.shown'))}
          >
            <Eye size={18} aria-hidden="true" /> {t('catalog.product.show')}
          </Button>
        ) : null}
        {product.status !== 'ARCHIVED' ? (
          <Button variant="ghost" onClick={() => setConfirm(true)}>
            <Archive size={18} aria-hidden="true" /> {t('catalog.product.archive')}
          </Button>
        ) : null}
      </div>
      {confirm ? (
        <Dialog
          title={t('catalog.product.archiveTitle')}
          description={t('catalog.product.archiveText')}
          closeLabel={t('common.close')}
          onClose={() => setConfirm(false)}
          footer={
            <>
              <Button variant="secondary" onClick={() => setConfirm(false)}>
                {t('common.cancel')}
              </Button>
              <Button
                variant="danger"
                loading={action.busy === 'ARCHIVE'}
                onClick={() => void go('ARCHIVE', t('catalog.notice.archived'))}
              >
                {t('catalog.product.archiveConfirm')}
              </Button>
            </>
          }
        >
          <p>{t('catalog.product.archiveKeeps')}</p>
        </Dialog>
      ) : null}
    </section>
  );
}

function ProductFor({ storeId, productId }: { storeId: string; productId: string }) {
  const { t } = useTranslation();
  const lang = useLang();
  const location = useLocation();
  const notice = (location.state as { notice?: Notice } | null)?.notice;
  const loaded = useLoad(() => api.seller.product(storeId, productId), `product:${storeId}:${productId}`);
  const categories = useLoad(() => api.seller.categories(storeId), `categories:${storeId}`);
  const action = useAction();
  const [editing, setEditing] = useState<Variant | null>(null);
  const [source, setSource] = useState<SellerProduct | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  if (loaded.data !== source) {
    setSource(loaded.data);
    setDraft(loaded.data ? draftOf(loaded.data, lang) : null);
  }
  const product = loaded.data;
  const dirty = !!product && !!draft && JSON.stringify(draft) !== JSON.stringify(draftOf(product, lang));
  useUnsavedChanges(dirty);

  if (loaded.failed) {
    return <LoadFailed onRetry={loaded.reload} />;
  }
  if (!product || !draft) return <LoadingIndicator label={t('dashboard.loading')} />;
  const currency = product.basePrice?.currency ?? 'USD';
  const archived = product.status === 'ARCHIVED';
  const set = (patch: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...patch } : d));
  const other: Lang = lang === 'en' ? 'km' : 'en';

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!draft.name.trim() && !draft.otherName.trim()) return;
    if (draft.price.trim() !== '' && !validAmount(draft.price, currency)) return;
    if (draft.cost.trim() !== '' && !validAmount(draft.cost, currency)) return;
    const name = merged(merged(product.name, lang, draft.name), other, draft.otherName);
    const body: Record<string, unknown> = {
      name,
      description: merged(product.description, lang, draft.description) ?? null,
      categoryId: draft.categoryId || null,
      basePrice: draft.price.trim() === '' ? undefined : { amount: draft.price.trim(), currency },
      costPrice: draft.cost.trim() === '' ? null : { amount: draft.cost.trim(), currency },
    };
    if (body.description === null) delete body.description;
    const saved = await action.run(
      'save',
      () => api.seller.updateProduct(storeId, productId, product.version, body as never),
      t('common.saved'),
    );
    if (saved) loaded.replace(saved);
  };
  const stale = action.error === t('errors.VERSION_CONFLICT');
  const priceError =
    draft.price.trim() !== '' && !validAmount(draft.price, currency)
      ? currency === 'KHR'
        ? t('catalog.add.priceKhr')
        : t('catalog.add.priceUsd')
      : (action.fields['basePrice.amount'] ?? action.fields.basePrice);
  const variants = product.variants ?? [];

  return (
    <div className="mini-stack">
      <div className="mini-page-head">
        <ProductThumb path={product.images?.[0]?.thumbnailUrl ?? product.images?.[0]?.url} size={56} />
        <div>
          <h1>{localized(product.name, lang) || t('catalog.products.unnamed')}</h1>
          <ProductStatusBadge product={product} />
        </div>
      </div>
      {notice ? (
        <Alert tone={notice.tone} title={t(notice.key)}>
          {notice.key === 'catalog.notice.keptDraft' ? <p>{t('catalog.notice.keptDraftText')}</p> : null}
        </Alert>
      ) : null}
      {product.moderationHidden ? (
        <Alert tone="danger" title={t('catalog.product.moderationTitle')}>
          <p>{product.moderationReason ?? t('catalog.product.moderationText')}</p>
        </Alert>
      ) : null}

      <Visibility storeId={storeId} product={product} onChange={(p) => loaded.replace(p)} />

      <form
        className="mini-card mini-form"
        noValidate
        onSubmit={(e) => void save(e)}
        aria-labelledby="details-title"
      >
        <h2 id="details-title" className="mini-section-title">
          {t('catalog.product.details')}
        </h2>
        <ActionResult action={action} />
        {stale ? (
          <Button variant="secondary" onClick={loaded.reload}>
            {t('catalog.product.reload')}
          </Button>
        ) : null}
        <TextField
          label={t('catalog.add.name')}
          required
          maxLength={200}
          disabled={archived}
          value={draft.name}
          error={
            !draft.name.trim() && !draft.otherName.trim() ? t('catalog.add.nameRequired') : action.fields.name
          }
          onChange={(e) => set({ name: e.currentTarget.value })}
        />
        <TextField
          label={t('catalog.add.price', { currency })}
          inputMode="decimal"
          disabled={archived}
          hint={product.type === 'VARIABLE' ? t('catalog.product.basePriceHint') : undefined}
          value={draft.price}
          error={priceError}
          onChange={(e) => set({ price: e.currentTarget.value.replace(/[^0-9.]/g, '') })}
        />
        <Select
          label={t('catalog.add.category')}
          optionalLabel={t('common.optional')}
          disabled={archived}
          value={draft.categoryId}
          onChange={(e) => set({ categoryId: e.currentTarget.value })}
          options={[
            { value: '', label: t('catalog.add.noCategory') },
            ...(categories.data?.items ?? []).map((c) => ({
              value: c.categoryId,
              label: c.parentId ? `— ${localized(c.name, lang)}` : localized(c.name, lang),
            })),
          ]}
        />
        <Disclosure label={t('catalog.add.more')}>
          <TextArea
            label={t('catalog.add.description')}
            optionalLabel={t('common.optional')}
            maxLength={5000}
            rows={3}
            disabled={archived}
            value={draft.description}
            onChange={(e) => set({ description: e.currentTarget.value })}
          />
          <TextField
            label={t(`catalog.add.nameIn.${other}`)}
            optionalLabel={t('common.optional')}
            maxLength={200}
            disabled={archived}
            value={draft.otherName}
            onChange={(e) => set({ otherName: e.currentTarget.value })}
          />
          <TextField
            label={t('catalog.product.cost', { currency })}
            optionalLabel={t('common.optional')}
            hint={t('catalog.product.costHint')}
            inputMode="decimal"
            disabled={archived}
            value={draft.cost}
            error={action.fields['costPrice.amount']}
            onChange={(e) => set({ cost: e.currentTarget.value.replace(/[^0-9.]/g, '') })}
          />
        </Disclosure>
        {archived ? null : (
          <Button type="submit" block disabled={!dirty} loading={action.busy === 'save'}>
            {t('catalog.product.saveChanges')}
          </Button>
        )}
      </form>

      <section className="mini-card" aria-labelledby="options-title">
        <h2 id="options-title" className="mini-section-title">
          <Layers size={20} aria-hidden="true" />{' '}
          {product.type === 'VARIABLE' ? t('catalog.product.options') : t('catalog.product.stockAndSku')}
        </h2>
        {product.type === 'VARIABLE' && variants.length === 0 ? (
          <p className="mini-muted">{t('catalog.product.noOptions')}</p>
        ) : null}
        <List label={t('catalog.product.options')}>
          {variants.map((v) => (
            <ListRow
              key={v.variantId}
              title={product.type === 'VARIABLE' ? optionName(v.attributeValues, lang) : v.skuCode}
              meta={
                <>
                  <span>{money(v.price ?? product.basePrice)}</span>
                  <span>
                    {' · '}
                    {t('catalog.stock.available', { count: v.available ?? 0 })}
                  </span>
                  {product.type === 'VARIABLE' ? <span>{` · ${v.skuCode}`}</span> : null}
                </>
              }
              trailing={
                <>
                  {v.active ? null : (
                    <StatusBadge tone="neutral">{t('catalog.product.optionOff')}</StatusBadge>
                  )}
                  {archived ? null : (
                    <Button variant="ghost" size="sm" onClick={() => setEditing(v)}>
                      {t('catalog.product.edit')}
                    </Button>
                  )}
                </>
              }
            />
          ))}
        </List>
        <div className="mini-actions">
          {product.type === 'VARIABLE' && !archived ? (
            <Link className="tc-button tc-button--secondary" to={`/products/${productId}/options`}>
              {t('catalog.product.addOptions')}
            </Link>
          ) : null}
          <Link className="tc-button tc-button--ghost" to={`/stock?product=${productId}`}>
            {t('catalog.product.changeStock')}
          </Link>
        </div>
      </section>

      <section className="mini-card" aria-labelledby="photos-title">
        <h2 id="photos-title" className="mini-section-title">
          <ImageIcon size={20} aria-hidden="true" /> {t('catalog.product.photos')}
        </h2>
        {(product.images ?? []).length > 0 ? (
          <div className="mini-photos">
            {(product.images ?? []).map((i) => (
              <ProductThumb key={i.mediaId} path={i.thumbnailUrl ?? i.url} size={72} />
            ))}
          </div>
        ) : null}
        <p className="mini-muted">{t('catalog.product.photosLater')}</p>
      </section>

      {editing ? (
        <VariantDialog
          storeId={storeId}
          product={product}
          variant={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            loaded.reload();
          }}
        />
      ) : null}
    </div>
  );
}

export function ProductPage() {
  const { productId = '' } = useParams();
  return (
    <StoreGate>
      {(storeId) => <ProductFor key={productId} storeId={storeId} productId={productId} />}
    </StoreGate>
  );
}
