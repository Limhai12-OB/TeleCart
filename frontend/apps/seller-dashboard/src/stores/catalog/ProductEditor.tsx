import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import {
  Archive,
  ArrowLeft,
  Boxes,
  Eye,
  EyeOff,
  ImageUp,
  Layers,
  Plus,
  Rocket,
  Star,
  Tag,
  Trash2,
  Wand2,
} from 'lucide-react';
import type {
  AttributeTemplate,
  CategoryList,
  ProductAttribute,
  SellerProduct,
  Store,
  Variant,
} from '@telecart/api-client';
import { useTranslation } from '@telecart/i18n';
import {
  Alert,
  Button,
  Card,
  Checkbox,
  DataTable,
  Dialog,
  ErrorMessage,
  FileUpload,
  FormActions,
  FormGrid,
  LoadingIndicator,
  Select,
  StatusBadge,
  TextField,
  toneFor,
  type DataColumn,
  SegmentedControl,
} from '@telecart/ui';
import { api } from '../../api';
import { useAuth } from '../../auth/useAuth';
import { fieldError } from '../../auth/errors';
import { localized, useAction } from '../actions';
import { CatalogFeedback, LocalizedInputs } from './common';
import { catalogError, compact, moneyText, validAmount, type Text } from './format';
import { VARIANT_LIMIT, missingCombinations, parseValues, skuFor } from './variants';

const IMAGE_LIMIT = 10;

/** SCR-SEL-019 product editor and SCR-SEL-020 media (FR-CAT-002 to FR-CAT-016, SM-03). */
export function ProductEditor({ store }: { store: Store }) {
  const { productId = 'new' } = useParams();
  const { t } = useTranslation();
  const { handleAuthError } = useAuth();
  const [loaded, setProduct] = useState<SellerProduct | null>(null);
  const [failure, setFailure] = useState<{ id: string; error: unknown } | null>(null);
  const [categories, setCategories] = useState<CategoryList['items']>([]);
  // Keyed by product id: another product's data is never shown while the next one loads.
  const product = loaded?.productId === productId ? loaded : null;
  const error = failure?.id === productId ? failure.error : null;

  useEffect(() => {
    api.seller
      .categories(store.storeId)
      .then((c) => setCategories(c.items))
      .catch(() => setCategories([]));
  }, [store.storeId]);

  const reload = useCallback(async () => {
    setProduct(await api.seller.product(store.storeId, productId));
  }, [store.storeId, productId]);

  useEffect(() => {
    if (productId === 'new') return;
    let active = true;
    api.seller
      .product(store.storeId, productId)
      .then((p) => active && setProduct(p))
      .catch((e: unknown) => {
        if (active && !handleAuthError(e)) setFailure({ id: productId, error: e });
      });
    return () => {
      active = false;
    };
  }, [store.storeId, productId, handleAuthError]);

  const back = (
    <div>
      <Link className="tc-button tc-button--ghost tc-button--sm" to={`/stores/${store.storeId}/products`}>
        <ArrowLeft size={16} aria-hidden="true" />
        {t('catalog.back')}
      </Link>
    </div>
  );
  if (productId === 'new') {
    return (
      <div className="tc-stack tc-stack--lg">
        {back}
        <DetailsForm store={store} categories={categories} />
      </div>
    );
  }
  if (error) return <ErrorMessage title={catalogError(t, error)} />;
  if (!product) return <LoadingIndicator label={t('auth.common.loading')} />;
  const readOnly = product.status === 'ARCHIVED' || store.status === 'CLOSED';
  return (
    <div className="tc-stack tc-stack--lg">
      {back}
      <StatusCard store={store} product={product} onChange={setProduct} />
      <DetailsForm
        store={store}
        categories={categories}
        product={product}
        onChange={setProduct}
        readOnly={readOnly}
      />
      {product.type === 'VARIABLE' ? (
        <VariantsCard store={store} product={product} reload={reload} readOnly={readOnly} />
      ) : (
        <SimpleSkuCard store={store} product={product} reload={reload} readOnly={readOnly} />
      )}
      <ImagesCard store={store} product={product} reload={reload} readOnly={readOnly} />
    </div>
  );
}

function DetailsForm({
  store,
  categories,
  product,
  onChange,
  readOnly,
}: {
  store: Store;
  categories: CategoryList['items'];
  product?: SellerProduct;
  onChange?: (p: SellerProduct) => void;
  readOnly?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const action = useAction();
  const currency = store.primaryCurrency;
  const [form, setForm] = useState({
    type: (product?.type ?? 'SIMPLE') as 'SIMPLE' | 'VARIABLE',
    name: (product?.name ?? {}) as Text,
    description: (product?.description ?? {}) as Text,
    categoryId: product?.categoryId ?? '',
    basePrice: product?.basePrice.amount ?? '',
    costPrice: product?.costPrice?.amount ?? '',
  });
  const priceError =
    form.basePrice && !validAmount(form.basePrice, currency)
      ? t(`catalog.priceInvalid.${currency}`)
      : undefined;
  const costError =
    form.costPrice && !validAmount(form.costPrice, currency)
      ? t(`catalog.priceInvalid.${currency}`)
      : undefined;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (priceError || costError) return;
    const body = {
      name: compact(form.name) ?? {},
      description: compact(form.description),
      // PATCH: an emptied category or cost price is removed with an explicit null.
      ...(form.categoryId
        ? { categoryId: form.categoryId }
        : product?.categoryId
          ? { categoryId: null }
          : {}),
      basePrice: { amount: form.basePrice.trim(), currency },
      ...(form.costPrice.trim()
        ? { costPrice: { amount: form.costPrice.trim(), currency } }
        : product?.costPrice
          ? { costPrice: null }
          : {}),
    };
    if (!product) {
      await action.run('save', async () => {
        const created = await api.seller.createProduct(store.storeId, { ...body, type: form.type });
        void navigate(`/stores/${store.storeId}/products/${created.productId}`);
      });
      return;
    }
    await action.run(
      'save',
      async () =>
        onChange?.(await api.seller.updateProduct(store.storeId, product.productId, product.version, body)),
      t('catalog.saved'),
    );
  }

  return (
    <Card
      title={product ? t('catalog.detailsTitle') : t('catalog.createTitle')}
      icon={Tag}
      subtitle={product ? t('catalog.detailsText') : t('catalog.createText')}
    >
      <form className="tc-stack" onSubmit={(e) => void submit(e)} noValidate>
        <CatalogFeedback action={action} />
        {/* A plain question with Yes/No instead of a truncated select (UX-11, PRV-014). */}
        <div className="tc-field">
          <SegmentedControl
            label={t('catalog.typeQuestion')}
            value={form.type}
            disabled={!!product}
            onChange={(type) => setForm({ ...form, type })}
            options={(['SIMPLE', 'VARIABLE'] as const).map((v) => ({
              value: v,
              label: t(`catalog.types.${v}`),
            }))}
          />
          <p className="tc-field__hint">{product ? t('catalog.typeFixed') : t('catalog.variantsText')}</p>
        </div>
        <LocalizedInputs
          label={t('catalog.name')}
          value={form.name}
          maxLength={120}
          disabled={readOnly}
          error={fieldError(t, action.error, 'name')}
          onChange={(name) => setForm({ ...form, name })}
        />
        <LocalizedInputs
          label={t('catalog.description')}
          value={form.description}
          maxLength={4000}
          multiline
          disabled={readOnly}
          onChange={(description) => setForm({ ...form, description })}
        />
        <FormGrid>
          <Select
            label={t('catalog.category')}
            value={form.categoryId}
            disabled={readOnly}
            onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
            options={[
              { value: '', label: t('catalog.noCategory') },
              ...categories.map((c) => ({
                value: c.categoryId,
                label: `${c.parentId ? '— ' : ''}${localized(c.name, i18n.language)}`,
              })),
            ]}
          />
          <TextField
            label={t('catalog.basePrice', { currency })}
            inputMode="decimal"
            value={form.basePrice}
            hint={t(`catalog.priceHint.${currency}`)}
            error={priceError ?? fieldError(t, action.error, 'basePrice')}
            disabled={readOnly}
            required
            onChange={(e) => setForm({ ...form, basePrice: e.target.value })}
          />
          <TextField
            label={t('catalog.costPrice', { currency })}
            inputMode="decimal"
            value={form.costPrice}
            hint={t('catalog.costHint')}
            optionalLabel={t('form.optional')}
            error={costError ?? fieldError(t, action.error, 'costPrice')}
            disabled={readOnly}
            onChange={(e) => setForm({ ...form, costPrice: e.target.value })}
          />
        </FormGrid>
        {!readOnly ? (
          <FormActions>
            <Button type="submit" loading={action.busy === 'save'} icon={product ? undefined : Plus}>
              {product ? t('catalog.save') : t('catalog.create')}
            </Button>
          </FormActions>
        ) : null}
      </form>
    </Card>
  );
}

function StatusCard({
  store,
  product,
  onChange,
}: {
  store: Store;
  product: SellerProduct;
  onChange: (p: SellerProduct) => void;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const action = useAction();
  const [confirm, setConfirm] = useState<null | 'ARCHIVE' | 'DELETE'>(null);
  const transition = (a: 'ACTIVATE' | 'HIDE' | 'UNHIDE' | 'ARCHIVE') =>
    action.run(
      a,
      async () => onChange(await api.seller.transitionProduct(store.storeId, product.productId, a)),
      t('catalog.transitioned'),
    );
  const closed = store.status === 'CLOSED';
  return (
    <Card
      title={t('catalog.lifecycleTitle')}
      icon={Rocket}
      subtitle={t(`catalog.lifecycleText.${product.status}`)}
      actions={
        <StatusBadge tone={toneFor(product.status)}>
          {product.moderationHidden ? t('catalog.moderated') : t(`catalog.status.${product.status}`)}
        </StatusBadge>
      }
    >
      <CatalogFeedback action={action} />
      {product.moderationHidden ? (
        <Alert tone="warning" title={t('catalog.moderated')}>
          {t('catalog.moderatedText', { reason: product.moderationReason ?? '—' })}
        </Alert>
      ) : null}
      {!closed && product.status !== 'ARCHIVED' ? (
        <FormActions>
          {product.status === 'DRAFT' ? (
            <Button
              icon={Rocket}
              loading={action.busy === 'ACTIVATE'}
              onClick={() => void transition('ACTIVATE')}
            >
              {t('catalog.activate')}
            </Button>
          ) : null}
          {product.status === 'ACTIVE' ? (
            <Button
              variant="secondary"
              icon={EyeOff}
              loading={action.busy === 'HIDE'}
              onClick={() => void transition('HIDE')}
            >
              {t('catalog.hide')}
            </Button>
          ) : null}
          {product.status === 'HIDDEN' && !product.moderationHidden ? (
            <Button
              variant="secondary"
              icon={Eye}
              loading={action.busy === 'UNHIDE'}
              onClick={() => void transition('UNHIDE')}
            >
              {t('catalog.unhide')}
            </Button>
          ) : null}
          <Button variant="secondary" icon={Archive} onClick={() => setConfirm('ARCHIVE')}>
            {t('catalog.archive')}
          </Button>
          {product.status === 'DRAFT' ? (
            <Button variant="danger" icon={Trash2} onClick={() => setConfirm('DELETE')}>
              {t('catalog.deleteDraft')}
            </Button>
          ) : null}
        </FormActions>
      ) : null}
      {confirm ? (
        <Dialog
          title={confirm === 'ARCHIVE' ? t('catalog.archiveTitle') : t('catalog.deleteTitle')}
          description={confirm === 'ARCHIVE' ? t('catalog.archiveText') : t('catalog.deleteText')}
          closeLabel={t('catalog.close')}
          onClose={() => setConfirm(null)}
          footer={
            <>
              <Button
                variant="danger"
                loading={action.busy === confirm}
                onClick={() =>
                  void action
                    .run(confirm, async () => {
                      if (confirm === 'ARCHIVE') {
                        onChange(
                          await api.seller.transitionProduct(store.storeId, product.productId, 'ARCHIVE'),
                        );
                      } else {
                        await api.seller.deleteProduct(store.storeId, product.productId);
                        void navigate(`/stores/${store.storeId}/products`);
                      }
                    })
                    .then(() => setConfirm(null))
                }
              >
                {confirm === 'ARCHIVE' ? t('catalog.confirmArchive') : t('catalog.confirmDelete')}
              </Button>
              <Button variant="secondary" onClick={() => setConfirm(null)}>
                {t('catalog.cancel')}
              </Button>
            </>
          }
        >
          {action.error ? <ErrorMessage title={catalogError(t, action.error)} /> : null}
        </Dialog>
      ) : null}
    </Card>
  );
}

function variantLabel(v: Variant, language: string) {
  return (v.attributeValues ?? []).map((value) => localized(value, language)).join(' / ');
}

function SimpleSkuCard({
  store,
  product,
  reload,
  readOnly,
}: {
  store: Store;
  product: SellerProduct;
  reload: () => Promise<void>;
  readOnly: boolean;
}) {
  const { t } = useTranslation();
  const sku = product.variants[0];
  const [editing, setEditing] = useState(false);
  if (!sku) return null;
  return (
    <Card title={t('catalog.simpleSku')} icon={Boxes} subtitle={t('catalog.simpleSkuText')}>
      <dl className="tc-facts">
        <dt>{t('catalog.skuCode')}</dt>
        <dd>{sku.skuCode}</dd>
        <dt>{t('inventory.columns.available')}</dt>
        <dd>
          {sku.available ?? 0} ·{' '}
          <Link to={`/stores/${store.storeId}/inventory?productId=${product.productId}`}>
            {t('inventory.adjust')}
          </Link>
        </dd>
      </dl>
      {!readOnly ? (
        <FormActions>
          <Button variant="secondary" onClick={() => setEditing(true)}>
            {t('catalog.edit')}
          </Button>
        </FormActions>
      ) : null}
      {editing ? (
        <VariantDialog
          store={store}
          product={product}
          variant={sku}
          onClose={() => setEditing(false)}
          onSaved={reload}
        />
      ) : null}
    </Card>
  );
}

function VariantDialog({
  store,
  product,
  variant,
  onClose,
  onSaved,
}: {
  store: Store;
  product: SellerProduct;
  variant: Variant;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const action = useAction();
  const currency = store.primaryCurrency;
  const [form, setForm] = useState({
    skuCode: variant.skuCode,
    price: variant.price?.amount ?? '',
    active: variant.active,
  });
  const priceError =
    form.price && !validAmount(form.price, currency) ? t(`catalog.priceInvalid.${currency}`) : undefined;
  return (
    <Dialog
      title={t('catalog.editVariant', { sku: variant.skuCode })}
      closeLabel={t('catalog.close')}
      onClose={onClose}
      footer={
        <>
          <Button
            loading={action.busy === 'save'}
            disabled={!!priceError}
            onClick={() =>
              void action.run('save', async () => {
                await api.seller.updateVariant(
                  store.storeId,
                  product.productId,
                  variant.variantId,
                  variant.version,
                  {
                    skuCode: form.skuCode.trim(),
                    active: form.active,
                    // An emptied price removes the override (explicit null, FR-PRICE-002).
                    ...(form.price.trim()
                      ? { price: { amount: form.price.trim(), currency } }
                      : variant.price
                        ? { price: null }
                        : {}),
                  },
                );
                await onSaved();
                onClose();
              })
            }
          >
            {t('catalog.saveVariant')}
          </Button>
          <Button variant="secondary" onClick={onClose}>
            {t('catalog.cancel')}
          </Button>
        </>
      }
    >
      <CatalogFeedback action={action} />
      <TextField
        label={t('catalog.skuCode')}
        value={form.skuCode}
        maxLength={64}
        hint={t('catalog.skuHint')}
        error={fieldError(t, action.error, 'skuCode')}
        onChange={(e) => setForm({ ...form, skuCode: e.target.value })}
      />
      {product.type === 'VARIABLE' ? (
        <TextField
          label={t('catalog.variantPrice', { currency })}
          inputMode="decimal"
          value={form.price}
          hint={t('catalog.variantPriceHint')}
          optionalLabel={t('form.optional')}
          error={priceError ?? fieldError(t, action.error, 'price')}
          onChange={(e) => setForm({ ...form, price: e.target.value })}
        />
      ) : null}
      <Checkbox
        label={t('catalog.active')}
        checked={form.active}
        onChange={(e) => setForm({ ...form, active: e.target.checked })}
      />
    </Dialog>
  );
}

function VariantsCard({
  store,
  product,
  reload,
  readOnly,
}: {
  store: Store;
  product: SellerProduct;
  reload: () => Promise<void>;
  readOnly: boolean;
}) {
  const { t, i18n } = useTranslation();
  const action = useAction();
  const [templates, setTemplates] = useState<AttributeTemplate[]>([]);
  const [attributes, setAttributes] = useState<{ name: string; values: string }[]>(
    (product.attributes ?? []).map((a) => ({
      name: localized(a.name, 'en') || localized(a.name, 'km'),
      values: a.values.map((v) => localized(v, 'en') || localized(v, 'km')).join(', '),
    })),
  );
  const [preview, setPreview] = useState(false);
  const [prefix, setPrefix] = useState('');
  const [editing, setEditing] = useState<Variant | null>(null);

  useEffect(() => {
    api.seller
      .attributeTemplates()
      .then((r) => setTemplates(r.items))
      .catch(() => setTemplates([]));
  }, []);

  const saved: ProductAttribute[] = product.attributes ?? [];
  const missing = missingCombinations(
    saved,
    product.variants.map((v) => v.attributeValues ?? []),
  );
  const room = VARIANT_LIMIT - product.variants.length;
  const toCreate = missing.slice(0, Math.max(0, room));

  async function saveAttributes() {
    const body = attributes
      .filter((a) => a.name.trim())
      .map((a) => ({ name: { en: a.name.trim() }, values: parseValues(a.values) }));
    await action.run(
      'attributes',
      async () => {
        await api.seller.updateProduct(store.storeId, product.productId, product.version, {
          attributes: body,
        });
        await reload();
      },
      t('catalog.attributesSaved'),
    );
  }

  async function generate() {
    await action.run(
      'generate',
      async () => {
        for (const values of toCreate) {
          const skuCode = skuFor(prefix, values);
          await api.seller.createVariant(store.storeId, product.productId, {
            attributeValues: values,
            ...(skuCode ? { skuCode } : {}),
          });
        }
        await reload();
        setPreview(false);
      },
      t('catalog.generated', { count: toCreate.length }),
    );
  }

  const columns: DataColumn<Variant>[] = [
    { key: 'variant', header: t('catalog.variant'), render: (v) => variantLabel(v, i18n.language) },
    { key: 'sku', header: t('catalog.skuCode'), render: (v) => v.skuCode },
    {
      key: 'price',
      header: t('catalog.columns.price'),
      numeric: true,
      render: (v) =>
        v.price ? moneyText(v.price) : `${moneyText(product.basePrice)} · ${t('catalog.usesBasePrice')}`,
    },
    {
      key: 'stock',
      header: t('inventory.columns.available'),
      numeric: true,
      render: (v) => v.available ?? 0,
    },
    {
      key: 'state',
      header: t('catalog.columns.status'),
      render: (v) => (
        <StatusBadge tone={v.active ? 'success' : 'neutral'}>
          {v.active ? t('catalog.active') : t('catalog.inactive')}
        </StatusBadge>
      ),
    },
    {
      key: 'actions',
      header: t('catalog.columns.actions'),
      render: (v) =>
        readOnly ? null : (
          <Button variant="secondary" size="sm" onClick={() => setEditing(v)}>
            {t('catalog.edit')}
            <span className="tc-visually-hidden"> {v.skuCode}</span>
          </Button>
        ),
    },
  ];

  return (
    <>
      <Card title={t('catalog.attributesTitle')} icon={Layers} subtitle={t('catalog.attributesText')}>
        <CatalogFeedback action={action} />
        {!readOnly ? (
          <Select
            label={t('catalog.template')}
            value=""
            disabled={attributes.length >= 5}
            onChange={(e) => {
              const template = templates.find((x) => x.templateId === e.target.value);
              if (!template) return;
              setAttributes([
                ...attributes,
                {
                  name: localized(template.name, 'en'),
                  values: template.values.map((v) => localized(v, 'en')).join(', '),
                },
              ]);
            }}
            options={[
              { value: '', label: t('catalog.templateNone') },
              ...templates.map((x) => ({ value: x.templateId, label: localized(x.name, i18n.language) })),
            ]}
          />
        ) : null}
        {attributes.map((a, i) => (
          <div key={i} className="dash-attribute">
            <FormGrid>
              <TextField
                label={t('catalog.attributeName')}
                value={a.name}
                maxLength={60}
                disabled={readOnly}
                onChange={(e) =>
                  setAttributes(attributes.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))
                }
              />
              <TextField
                label={t('catalog.attributeValues')}
                value={a.values}
                maxLength={2000}
                disabled={readOnly}
                onChange={(e) =>
                  setAttributes(attributes.map((x, j) => (j === i ? { ...x, values: e.target.value } : x)))
                }
              />
            </FormGrid>
            {!readOnly ? (
              <div>
                <Button
                  variant="ghost"
                  size="sm"
                  icon={Trash2}
                  onClick={() => setAttributes(attributes.filter((_, j) => j !== i))}
                >
                  {t('catalog.removeAttribute', { name: a.name })}
                </Button>
              </div>
            ) : null}
          </div>
        ))}
        {product.variants.length > 0 ? <p className="app-muted">{t('catalog.attributesLocked')}</p> : null}
        {!readOnly ? (
          <FormActions>
            <Button
              variant="secondary"
              icon={Plus}
              disabled={attributes.length >= 5}
              onClick={() => setAttributes([...attributes, { name: '', values: '' }])}
            >
              {t('catalog.addAttribute')}
            </Button>
            <Button loading={action.busy === 'attributes'} onClick={() => void saveAttributes()}>
              {t('catalog.saveAttributes')}
            </Button>
          </FormActions>
        ) : null}
      </Card>
      <Card
        title={t('catalog.variantsTitle')}
        icon={Boxes}
        subtitle={t('catalog.variantsText')}
        actions={
          !readOnly && saved.length > 0 ? (
            <Button size="sm" icon={Wand2} onClick={() => setPreview(true)}>
              {t('catalog.generate')}
            </Button>
          ) : null
        }
      >
        <DataTable
          caption={t('catalog.variantCaption')}
          columns={columns}
          rows={product.variants}
          rowKey={(v) => v.variantId}
          empty={<p className="app-muted">{t('catalog.noVariants')}</p>}
        />
      </Card>
      {preview ? (
        <Dialog
          title={t('catalog.generateTitle')}
          description={
            missing.length === 0
              ? t('catalog.generateNone')
              : t('catalog.generateText', { count: toCreate.length })
          }
          closeLabel={t('catalog.close')}
          onClose={() => setPreview(false)}
          footer={
            <>
              <Button
                icon={Wand2}
                disabled={toCreate.length === 0}
                loading={action.busy === 'generate'}
                onClick={() => void generate()}
              >
                {t('catalog.confirmGenerate', { count: toCreate.length })}
              </Button>
              <Button variant="secondary" onClick={() => setPreview(false)}>
                {t('catalog.cancel')}
              </Button>
            </>
          }
        >
          {missing.length > toCreate.length ? (
            <Alert tone="warning" title={t('catalog.generateLimit', { limit: VARIANT_LIMIT })} />
          ) : null}
          {action.error ? <ErrorMessage title={catalogError(t, action.error)} /> : null}
          <TextField
            label={t('catalog.skuPrefix')}
            value={prefix}
            maxLength={20}
            hint={t('catalog.skuPrefixHint')}
            optionalLabel={t('form.optional')}
            onChange={(e) => setPrefix(e.target.value)}
          />
          <ul className="dash-list">
            {toCreate.slice(0, 20).map((values) => (
              <li key={values.map((v) => v.en ?? v.km).join('|')}>
                <span>{values.map((v) => localized(v, i18n.language)).join(' / ')}</span>
                <span className="app-muted">{skuFor(prefix, values) ?? 'SKU-…'}</span>
              </li>
            ))}
          </ul>
          {toCreate.length > 20 ? <p className="app-muted">+{toCreate.length - 20}</p> : null}
        </Dialog>
      ) : null}
      {editing ? (
        <VariantDialog
          store={store}
          product={product}
          variant={editing}
          onClose={() => setEditing(null)}
          onSaved={reload}
        />
      ) : null}
    </>
  );
}

function ImagesCard({
  store,
  product,
  reload,
  readOnly,
}: {
  store: Store;
  product: SellerProduct;
  reload: () => Promise<void>;
  readOnly: boolean;
}) {
  const { t, i18n } = useTranslation();
  const action = useAction();
  const images = [...(product.images ?? [])].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  const name = localized(product.name, i18n.language);
  const [fileName, setFileName] = useState<string>();
  return (
    <Card
      title={t('catalog.imagesTitle')}
      icon={ImageUp}
      subtitle={t('catalog.imagesText', { count: images.length, limit: IMAGE_LIMIT })}
    >
      <CatalogFeedback action={action} />
      {images.length === 0 ? <p className="app-muted">{t('catalog.noImages')}</p> : null}
      {images.length > 0 ? (
        <ul className="tc-gallery">
          {images.map((image, index) => (
            <li key={image.mediaId}>
              <img
                className="tc-thumb tc-thumb--lg"
                src={image.thumbnailUrl ?? image.url}
                alt={localized(image.altText, i18n.language) || t('catalog.imageAlt', { n: index + 1, name })}
                loading="eager"
              />
              {index === 0 ? <StatusBadge tone="info">{t('catalog.primary')}</StatusBadge> : null}
              {!readOnly ? (
                <div className="tc-gallery__actions">
                  {index > 0 ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={Star}
                      loading={action.busy === `primary-${image.mediaId}`}
                      onClick={() =>
                        void action.run(`primary-${image.mediaId}`, async () => {
                          await api.seller.updateProductImage(
                            store.storeId,
                            product.productId,
                            image.mediaId,
                            {
                              position: 0,
                            },
                          );
                          await reload();
                        })
                      }
                    >
                      {t('catalog.makePrimary')}
                    </Button>
                  ) : null}
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={Trash2}
                    loading={action.busy === `delete-${image.mediaId}`}
                    onClick={() =>
                      void action.run(
                        `delete-${image.mediaId}`,
                        async () => {
                          await api.seller.deleteProductImage(
                            store.storeId,
                            product.productId,
                            image.mediaId,
                          );
                          await reload();
                        },
                        t('catalog.imageDeleted'),
                      )
                    }
                  >
                    {t('catalog.deleteImage')}
                    <span className="tc-visually-hidden"> {index + 1}</span>
                  </Button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {!readOnly && images.length < IMAGE_LIMIT ? (
        <FileUpload
          label={t('catalog.imageLabel')}
          accept="image/jpeg,image/png"
          buttonLabel={t('catalog.upload')}
          dropLabel={t('catalog.uploadDrop')}
          busy={action.busy === 'upload'}
          busyLabel={t('catalog.uploading')}
          fileName={fileName}
          error={action.error ? catalogError(t, action.error) : undefined}
          onFile={(file) => {
            setFileName(file.name);
            void action.run(
              'upload',
              async () => {
                await api.seller.uploadProductImage(store.storeId, product.productId, file);
                await reload();
              },
              t('catalog.imageUploaded'),
            );
          }}
        />
      ) : null}
    </Card>
  );
}
