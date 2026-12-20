import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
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
  Disclosure,
  ErrorMessage,
  FileUpload,
  FormActions,
  FormGrid,
  List,
  ListRow,
  LoadingIndicator,
  Select,
  StatusBadge,
  TextArea,
  TextField,
  toneFor,
  type DataColumn,
  SegmentedControl,
} from '@telecart/ui';
import { api } from '../../api';
import { useAuth } from '../../auth/useAuth';
import { fieldError } from '../../auth/errors';
import { localized, useAction } from '../actions';
import { LoadError } from '../LoadError';
import { UnsavedChanges } from '../UnsavedChanges';
import { UnsavedContext, useFormGuard, useUnsavedChanges, type ReportUnsaved } from '../unsaved';
import { CatalogFeedback, LocalizedInputs } from './common';
import { catalogError, compact, moneyText, validAmount, type Text } from './format';
import { VARIANT_LIMIT, missingCombinations, parseValues, skuFor, valueKey } from './variants';

const IMAGE_LIMIT = 10;

/** SCR-SEL-019 product editor and SCR-SEL-020 media (FR-CAT-002 to FR-CAT-016, SM-03). */
export function ProductEditor({ store }: { store: Store }) {
  const { productId = 'new' } = useParams();
  const { t, i18n } = useTranslation();
  const { handleAuthError } = useAuth();
  const [loaded, setProduct] = useState<SellerProduct | null>(null);
  const [attempt, setAttempt] = useState(0);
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

  // Parts with unsaved typing. The ref is read when the seller leaves, the state drives the notice.
  const unsaved = useRef(new Set<string>());
  const [dirty, setDirty] = useState(false);
  const report = useCallback<ReportUnsaved>((part, value) => {
    if (value) unsaved.current.add(part);
    else unsaved.current.delete(part);
    setDirty(unsaved.current.size > 0);
  }, []);
  const guard = <UnsavedChanges dirty={dirty} isDirty={() => unsaved.current.size > 0} />;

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
  }, [store.storeId, productId, handleAuthError, attempt]);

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
      <div className="tc-stack tc-stack--lg seller-form">
        {back}
        <DetailsForm key="new" store={store} categories={categories} report={report} />
        {guard}
      </div>
    );
  }
  if (error) {
    return (
      <div className="tc-stack tc-stack--lg">
        {back}
        <LoadError
          message={catalogError(t, error)}
          onRetry={() => {
            setFailure(null);
            setAttempt((n) => n + 1);
          }}
        />
      </div>
    );
  }
  if (!product) return <LoadingIndicator label={t('auth.common.loading')} />;
  const readOnly = product.status === 'ARCHIVED' || store.status === 'CLOSED';
  return (
    // The dialogs of this page report their typing to the same single question.
    <UnsavedContext.Provider value={report}>
      <div className="tc-stack tc-stack--lg">
        {back}
        <h2 className="seller-product-title">{localized(product.name, i18n.language)}</h2>
        {/* SW-03: what the seller writes on the left; status and photos on the right. */}
        <div className="seller-editor">
          <div className="tc-stack tc-stack--lg">
            <DetailsForm
              key={product.productId}
              store={store}
              categories={categories}
              product={product}
              onChange={setProduct}
              readOnly={readOnly}
              report={report}
            />
            {product.type === 'VARIABLE' ? (
              <VariantsCard
                key={`options-${product.productId}`}
                store={store}
                product={product}
                reload={reload}
                readOnly={readOnly}
                report={report}
              />
            ) : (
              <SimpleSkuCard store={store} product={product} reload={reload} readOnly={readOnly} />
            )}
          </div>
          <div className="tc-stack tc-stack--lg">
            <StatusCard
              store={store}
              product={product}
              onChange={setProduct}
              onDeleted={() => {
                unsaved.current.clear();
              }}
            />
            <ImagesCard store={store} product={product} reload={reload} readOnly={readOnly} />
          </div>
        </div>
        {guard}
      </div>
    </UnsavedContext.Provider>
  );
}

function formOf(product?: SellerProduct) {
  return {
    type: product?.type ?? 'SIMPLE',
    name: (product?.name ?? {}) as Text,
    description: (product?.description ?? {}) as Text,
    categoryId: product?.categoryId ?? '',
    basePrice: product?.basePrice.amount ?? '',
    costPrice: product?.costPrice?.amount ?? '',
  };
}

/** Two forms are the same when the server would receive the same values. */
function snapshot(form: ReturnType<typeof formOf>) {
  return JSON.stringify([
    form.type,
    compact(form.name) ?? {},
    compact(form.description) ?? {},
    form.categoryId,
    form.basePrice.trim(),
    form.costPrice.trim(),
  ]);
}

function DetailsForm({
  store,
  categories,
  product,
  onChange,
  readOnly,
  report,
}: {
  store: Store;
  categories: CategoryList['items'];
  product?: SellerProduct;
  onChange?: (p: SellerProduct) => void;
  readOnly?: boolean;
  report: ReportUnsaved;
}) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const action = useAction();
  const currency = store.primaryCurrency;
  const [form, setForm] = useState(() => formOf(product));
  const dirty = snapshot(form) !== snapshot(formOf(product));
  useEffect(() => {
    report('details', dirty);
    return () => report('details', false);
  }, [report, dirty]);
  // Locked while sent: the answer replaces the form, so newer typing would be lost.
  const disabled = readOnly || action.locked;
  const detailsFilled = !!(product?.description || product?.categoryId || product?.costPrice);
  const priceError =
    form.basePrice && !validAmount(form.basePrice, currency)
      ? t(`catalog.priceInvalid.${currency}`)
      : undefined;
  const costError =
    form.costPrice && !validAmount(form.costPrice, currency)
      ? t(`catalog.priceInvalid.${currency}`)
      : undefined;

  const costServerError = fieldError(t, action.error, 'costPrice');
  const descriptionError = fieldError(t, action.error, 'description');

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
      await action.run('save', async (isCurrent) => {
        const created = await api.seller.createProduct(store.storeId, { ...body, type: form.type });
        // The seller may have left meanwhile: a late answer never moves them to another page.
        if (!isCurrent()) return;
        report('details', false);
        void navigate(`/stores/${store.storeId}/products/${created.productId}`);
      });
      return;
    }
    await action.run(
      'save',
      async () => {
        const updated = await api.seller.updateProduct(
          store.storeId,
          product.productId,
          product.version,
          body,
        );
        onChange?.(updated);
        setForm(formOf(updated));
      },
      { success: t('catalog.saved') },
    );
  }

  return (
    <Card
      title={product ? t('catalog.detailsTitle') : t('catalog.createTitle')}
      icon={Tag}
      subtitle={product ? t('catalog.detailsText') : t('catalog.createText')}
    >
      <form className="tc-stack" onSubmit={(e) => void submit(e)} noValidate>
        {/* A plain question with Yes/No instead of a truncated select (UX-11, PRV-014). */}
        <div role="group" className="tc-field" aria-describedby="product-type-hint">
          <SegmentedControl
            label={t('catalog.typeQuestion')}
            value={form.type}
            disabled={!!product || action.locked}
            onChange={(type) => setForm({ ...form, type })}
            options={(['SIMPLE', 'VARIABLE'] as const).map((v) => ({
              value: v,
              label: t(`catalog.types.${v}`),
            }))}
          />
          <p id="product-type-hint" className="tc-field__hint">
            {product ? t('catalog.typeFixed') : t('catalog.variantsText')}
          </p>
        </div>
        <LocalizedInputs
          label={t('catalog.name')}
          value={form.name}
          maxLength={120}
          disabled={disabled}
          error={fieldError(t, action.error, 'name')}
          onChange={(name) => setForm({ ...form, name })}
        />
        <TextField
          label={t('catalog.basePrice', { currency })}
          inputMode="decimal"
          value={form.basePrice}
          hint={t(`catalog.priceHint.${currency}`)}
          error={priceError ?? fieldError(t, action.error, 'basePrice')}
          disabled={disabled}
          required
          onChange={(e) => setForm({ ...form, basePrice: e.target.value })}
        />
        <Disclosure
          label={t('catalog.moreDetails')}
          preview={[t('catalog.description'), t('catalog.category'), t('catalog.costPrice', { currency })]}
          defaultOpen={detailsFilled}
          forceOpen={!!(costError ?? costServerError ?? descriptionError)}
        >
          <LocalizedInputs
            label={t('catalog.description')}
            value={form.description}
            maxLength={4000}
            multiline
            disabled={disabled}
            error={descriptionError}
            onChange={(description) => setForm({ ...form, description })}
          />
          <FormGrid>
            <Select
              label={t('catalog.category')}
              value={form.categoryId}
              disabled={disabled}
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
              label={t('catalog.costPrice', { currency })}
              inputMode="decimal"
              value={form.costPrice}
              hint={t('catalog.costHint')}
              optionalLabel={t('form.optional')}
              error={costError ?? costServerError}
              disabled={disabled}
              onChange={(e) => setForm({ ...form, costPrice: e.target.value })}
            />
          </FormGrid>
        </Disclosure>
        <CatalogFeedback action={action} />
        {!readOnly ? (
          <FormActions sticky={dirty} note={dirty ? t('catalog.unsaved') : ''}>
            {product && dirty ? (
              <Button variant="secondary" onClick={() => setForm(formOf(product))}>
                {t('catalog.discard')}
              </Button>
            ) : null}
            <Button
              type="submit"
              disabled={action.running}
              loading={action.busy === 'save'}
              icon={product ? undefined : Plus}
            >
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
  onDeleted,
}: {
  store: Store;
  product: SellerProduct;
  onChange: (p: SellerProduct) => void;
  onDeleted: () => void;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const action = useAction();
  const [confirm, setConfirm] = useState<null | 'ARCHIVE' | 'DELETE'>(null);
  const transition = (a: 'ACTIVATE' | 'HIDE' | 'UNHIDE' | 'ARCHIVE') =>
    action.run(
      a,
      async () => onChange(await api.seller.transitionProduct(store.storeId, product.productId, a)),
      { success: t('catalog.transitioned') },
    );
  const closed = store.status === 'CLOSED';
  // The server names the missing part in `variants` (a price, or something for sale).
  const blocked = !!fieldError(t, action.error, 'variants');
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
      {blocked ? <ErrorMessage title={t('catalog.activateBlocked')} /> : <CatalogFeedback action={action} />}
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
              disabled={action.running}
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
              disabled={action.running}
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
              disabled={action.running}
              loading={action.busy === 'UNHIDE'}
              onClick={() => void transition('UNHIDE')}
            >
              {t('catalog.unhide')}
            </Button>
          ) : null}
          <Button variant="ghost" icon={Archive} onClick={() => setConfirm('ARCHIVE')}>
            {t('catalog.archive')}
          </Button>
          {product.status === 'DRAFT' ? (
            <Button variant="ghost" icon={Trash2} onClick={() => setConfirm('DELETE')}>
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
                variant="destructive"
                disabled={action.running}
                loading={action.busy === confirm}
                onClick={() =>
                  void action
                    .run(confirm, async (isCurrent) => {
                      if (confirm === 'ARCHIVE') {
                        onChange(
                          await api.seller.transitionProduct(store.storeId, product.productId, 'ARCHIVE'),
                        );
                      } else {
                        await api.seller.deleteProduct(store.storeId, product.productId);
                        if (!isCurrent()) return;
                        onDeleted();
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
      <div className="dash-section-head">
        <p>
          {t('inventory.columns.available')}: <strong>{sku.available ?? 0}</strong>
        </p>
        <Link
          className="tc-button tc-button--secondary"
          to={`/stores/${store.storeId}/inventory?productId=${product.productId}`}
        >
          {t('inventory.adjust')}
        </Link>
      </div>
      <Disclosure label={t('catalog.skuCode')}>
        <div className="dash-section-head">
          <span className="seller-code">{sku.skuCode}</span>
          {!readOnly ? (
            <Button variant="secondary" onClick={() => setEditing(true)}>
              {t('catalog.edit')}
              <span className="tc-visually-hidden"> {t('catalog.skuCode')}</span>
            </Button>
          ) : null}
        </div>
      </Disclosure>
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
  const { t, i18n } = useTranslation();
  const action = useAction();
  const currency = store.primaryCurrency;
  const [form, setForm] = useState({
    skuCode: variant.skuCode,
    price: variant.price?.amount ?? '',
    active: variant.active,
  });
  useFormGuard(form);
  const priceError =
    form.price && !validAmount(form.price, currency) ? t(`catalog.priceInvalid.${currency}`) : undefined;
  return (
    <Dialog
      title={t('catalog.editVariant', {
        name: variantLabel(variant, i18n.language) || localized(product.name, i18n.language),
      })}
      closeLabel={t('catalog.close')}
      onClose={onClose}
      footer={
        <>
          <Button
            loading={action.busy === 'save'}
            disabled={action.running || !!priceError}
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

/** `known` are the values already stored, or of the chosen template, with both of their languages. */
type OptionType = { name: Text; values: string; known: Text[] };

function optionType(name: Text, values: Text[]): OptionType {
  return { name, values: values.map((v) => localized(v, 'en')).join(', '), known: values };
}

const optionTypes = (attributes: ProductAttribute[]) => attributes.map((a) => optionType(a.name, a.values));

function optionSnapshot(types: OptionType[]) {
  const texts = (v: Text) => [v.km?.trim() ?? '', v.en?.trim() ?? ''];
  return JSON.stringify(
    types
      .filter((a) => valueKey(a.name))
      .map((a) => [texts(a.name), parseValues(a.values, a.known).map(texts)]),
  );
}

function VariantsCard({
  store,
  product,
  reload,
  readOnly,
  report,
}: {
  store: Store;
  product: SellerProduct;
  reload: () => Promise<void>;
  readOnly: boolean;
  report: ReportUnsaved;
}) {
  const { t, i18n } = useTranslation();
  const action = useAction();
  const [templates, setTemplates] = useState<AttributeTemplate[]>([]);
  const saved: ProductAttribute[] = product.attributes ?? [];
  const [attributes, setAttributes] = useState(() => optionTypes(saved));
  const dirty = optionSnapshot(attributes) !== optionSnapshot(optionTypes(saved));
  useEffect(() => {
    report('options', dirty);
    return () => report('options', false);
  }, [report, dirty]);
  const [preview, setPreview] = useState(false);
  const [prefix, setPrefix] = useState('');
  useUnsavedChanges(preview && prefix.trim() !== '');
  const [editing, setEditing] = useState<Variant | null>(null);

  useEffect(() => {
    api.seller
      .attributeTemplates()
      .then((r) => setTemplates(r.items))
      .catch(() => setTemplates([]));
  }, []);

  const missing = missingCombinations(
    saved,
    product.variants.map((v) => v.attributeValues ?? []),
  );
  const room = VARIANT_LIMIT - product.variants.length;
  const toCreate = missing.slice(0, Math.max(0, room));

  async function saveAttributes() {
    const body = attributes
      .filter((a) => valueKey(a.name))
      .map((a) => ({ name: compact(a.name) ?? {}, values: parseValues(a.values, a.known) }));
    await action.run(
      'attributes',
      async () => {
        await api.seller.updateProduct(store.storeId, product.productId, product.version, {
          attributes: body,
        });
        await reload();
      },
      { success: t('catalog.attributesSaved') },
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
      { success: t('catalog.generated', { count: toCreate.length }) },
    );
  }

  const columns: DataColumn<Variant>[] = [
    {
      key: 'variant',
      header: t('catalog.variant'),
      render: (v) => (
        <span className="tc-cell-product__text">
          <span className="seller-option-name">{variantLabel(v, i18n.language)}</span>
          <span className="tc-cell-product__meta seller-code">{v.skuCode}</span>
        </span>
      ),
    },
    {
      key: 'price',
      header: t('catalog.columns.price'),
      numeric: true,
      compact: 'inline',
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
      compact: 'inline',
      render: (v) => (
        <StatusBadge tone={v.active ? 'success' : 'neutral'}>
          {v.active ? t('catalog.active') : t('catalog.inactive')}
        </StatusBadge>
      ),
    },
    {
      key: 'actions',
      header: t('catalog.columns.actions'),
      compact: 'actions',
      render: (v) =>
        readOnly ? null : (
          <Button variant="secondary" size="sm" onClick={() => setEditing(v)}>
            {t('catalog.edit')}
            <span className="tc-visually-hidden"> {variantLabel(v, i18n.language)}</span>
          </Button>
        ),
    },
  ];

  return (
    <>
      <Card title={t('catalog.attributesTitle')} icon={Layers} subtitle={t('catalog.attributesText')}>
        <CatalogFeedback action={action} limit="options" />
        {!readOnly ? (
          <Select
            label={t('catalog.template')}
            value=""
            disabled={attributes.length >= 5}
            onChange={(e) => {
              const template = templates.find((x) => x.templateId === e.target.value);
              if (!template) return;
              setAttributes([...attributes, optionType(template.name, template.values)]);
            }}
            options={[
              { value: '', label: t('catalog.templateNone') },
              ...templates.map((x) => ({ value: x.templateId, label: localized(x.name, i18n.language) })),
            ]}
          />
        ) : null}
        {attributes.map((a, i) => (
          <div key={i} className="dash-attribute">
            <LocalizedInputs
              label={t('catalog.attributeName')}
              value={a.name}
              maxLength={60}
              disabled={readOnly}
              onChange={(name) => setAttributes(attributes.map((x, j) => (j === i ? { ...x, name } : x)))}
            />
            <TextArea
              label={t('catalog.attributeValues')}
              rows={2}
              value={a.values}
              maxLength={2000}
              disabled={readOnly}
              onChange={(e) =>
                setAttributes(attributes.map((x, j) => (j === i ? { ...x, values: e.target.value } : x)))
              }
            />
            {!readOnly ? (
              <div>
                <Button
                  variant="ghost"
                  size="sm"
                  icon={Trash2}
                  onClick={() => setAttributes(attributes.filter((_, j) => j !== i))}
                >
                  {t('catalog.removeAttribute', { name: localized(a.name, i18n.language) })}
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
              onClick={() => setAttributes([...attributes, optionType({}, [])])}
            >
              {t('catalog.addAttribute')}
            </Button>
            <Button
              variant={dirty ? 'primary' : 'secondary'}
              disabled={action.running}
              loading={action.busy === 'attributes'}
              onClick={() => void saveAttributes()}
            >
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
            <Button variant="secondary" icon={Wand2} onClick={() => setPreview(true)}>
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
                disabled={action.running || toCreate.length === 0}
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
          {action.error ? <ErrorMessage title={catalogError(t, action.error, 'options')} /> : null}
          <TextField
            label={t('catalog.skuPrefix')}
            value={prefix}
            maxLength={20}
            hint={t('catalog.skuPrefixHint')}
            optionalLabel={t('form.optional')}
            onChange={(e) => setPrefix(e.target.value)}
          />
          <List label={t('catalog.variantsTitle')}>
            {toCreate.slice(0, 20).map((values) => (
              <ListRow
                key={values.map((v) => v.en ?? v.km).join('|')}
                title={values.map((v) => localized(v, i18n.language)).join(' / ')}
                trailing={
                  <span className="app-muted seller-code">
                    {skuFor(prefix, values) ?? t('catalog.automaticCode')}
                  </span>
                }
              />
            ))}
          </List>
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
      <CatalogFeedback action={action} limit="photos" />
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
                      disabled={action.running}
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
                    disabled={action.running}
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
                        { success: t('catalog.imageDeleted') },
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
          disabled={action.running}
          busy={action.busy === 'upload'}
          busyLabel={t('catalog.uploading')}
          fileName={fileName}
          onFile={(file) => {
            setFileName(file.name);
            void action.run(
              'upload',
              async () => {
                await api.seller.uploadProductImage(store.storeId, product.productId, file);
                await reload();
              },
              { success: t('catalog.imageUploaded') },
            );
          }}
        />
      ) : null}
    </Card>
  );
}
