import { useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Layers, Plus, Trash2 } from 'lucide-react';
import { Alert, Button, IconButton, LoadingIndicator, Select, TextField } from '@telecart/ui';
import { useTranslation } from '@telecart/i18n';
import {
  combinationKey,
  missingCombinations,
  parseValues,
  VARIANT_LIMIT,
  type LocalizedText,
  type ProductAttribute,
  type SellerProduct,
  type Text,
} from '@telecart/api-client';
import { api } from '../api';
import { ActionResult, LoadFailed } from '../shared';
import { useAction, useLoad, useUnsavedChanges } from '../lib';
import { StoreGate } from '../stores/StoreGate';
import {
  bilingual,
  localized,
  MAX_QUANTITY,
  optionName,
  useLang,
  validAmount,
  type Lang,
  type Notice,
} from './logic';

type Row = { name: string; values: string; known?: ProductAttribute };
type Extra = { price: string; stock: string };

function rowsOf(p: SellerProduct, lang: Lang): Row[] {
  const attrs = p.attributes ?? [];
  if (attrs.length === 0) return [{ name: '', values: '' }];
  return attrs.map((a) => ({
    name: localized(a.name, lang),
    values: a.values.map((v) => localized(v, lang)).join(', '),
    known: a,
  }));
}

/** The attribute as the server stores it: a known name keeps its other language. */
function attributeOf(row: Row, lang: Lang): ProductAttribute | null {
  const name = row.name.trim();
  const values = parseValues(row.values, (row.known?.values ?? []) as Text[]);
  if (!name || values.length === 0) return null;
  const knownName = row.known?.name;
  const sameName = knownName && localized(knownName, lang).toLowerCase() === name.toLowerCase();
  return {
    name: (sameName ? knownName : bilingual(lang, name)) as LocalizedText,
    values: values as LocalizedText[],
  };
}

/**
 * SM-09 options (PROMPT-014C, D-15): option types such as Size or Colour, their values, and a price and
 * first stock for each new combination, saved all or nothing at the product's current version. Existing
 * options and their stock are never touched here; values in use stay protected by the server.
 */
function OptionsFor({ storeId, productId }: { storeId: string; productId: string }) {
  const { t } = useTranslation();
  const lang = useLang();
  const navigate = useNavigate();
  const loaded = useLoad(() => api.seller.product(storeId, productId), `product:${storeId}:${productId}`);
  const templates = useLoad(() => api.seller.attributeTemplates(), 'attribute-templates');
  const action = useAction();
  const [source, setSource] = useState<SellerProduct | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [extras, setExtras] = useState<Record<string, Extra>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  if (loaded.data !== source) {
    setSource(loaded.data);
    setRows(loaded.data ? rowsOf(loaded.data, lang) : []);
  }
  const product = loaded.data;
  const attributes = rows.map((r) => attributeOf(r, lang));
  const complete = attributes.filter((a): a is ProductAttribute => a !== null);
  const existing = (product?.variants ?? []).map((v) => (v.attributeValues ?? []) as Text[]);
  const fresh =
    complete.length === rows.length && complete.length > 0
      ? missingCombinations(
          complete.map((a) => ({ name: a.name as Text, values: a.values as Text[] })),
          existing,
        )
      : [];
  const overLimit = existing.length + fresh.length > VARIANT_LIMIT;
  const dirty =
    !!product && (fresh.length > 0 || JSON.stringify(rows) !== JSON.stringify(rowsOf(product, lang)));
  useUnsavedChanges(dirty && !action.running);

  if (loaded.failed) return <LoadFailed onRetry={loaded.reload} />;
  if (!product || !templates.data) return <LoadingIndicator label={t('dashboard.loading')} />;
  const currency = product.basePrice?.currency ?? 'USD';
  const setRow = (i: number, patch: Partial<Row>) =>
    setRows((rs) => rs.map((r, n) => (n === i ? { ...r, ...patch } : r)));
  const extra = (key: string): Extra => extras[key] ?? { price: '', stock: '' };
  const setExtra = (key: string, patch: Partial<Extra>) =>
    setExtras((x) => ({ ...x, [key]: { ...extra(key), ...patch } }));

  const save = async (event?: FormEvent) => {
    event?.preventDefault();
    if (action.running || fresh.length === 0 || overLimit) return;
    const e: Record<string, string> = {};
    for (const combo of fresh) {
      const k = combinationKey(combo);
      const x = extra(k);
      if (x.price.trim() !== '' && !validAmount(x.price, currency)) {
        e[`${k}:price`] = currency === 'KHR' ? t('catalog.add.priceKhr') : t('catalog.add.priceUsd');
      }
      if (x.stock !== '' && Number(x.stock) > MAX_QUANTITY) e[`${k}:stock`] = t('catalog.add.quantityRange');
    }
    setErrors(e);
    if (Object.keys(e).length > 0) return;
    const saved = await action.run(
      'save',
      () =>
        api.seller.configureVariants(storeId, productId, product.version, {
          attributes: complete,
          variants: fresh.map((combo) => {
            const x = extra(combinationKey(combo));
            return {
              attributeValues: combo as LocalizedText[],
              ...(x.price.trim() ? { price: { amount: x.price.trim(), currency } } : {}),
              ...(x.stock !== '' ? { initialStock: Number(x.stock) } : {}),
            };
          }),
        } as never),
      undefined,
      { QUOTA_EXCEEDED: 'catalog.errors.optionLimit' },
    );
    if (saved) {
      const notice: Notice = { tone: 'success', key: 'catalog.notice.optionsSaved' };
      void navigate(`/products/${productId}`, { replace: true, state: { notice } });
    }
  };

  return (
    <form className="mini-stack" noValidate onSubmit={(e) => void save(e)} aria-labelledby="options-title">
      <section className="mini-intro">
        <span className="mini-intro__icon" aria-hidden="true">
          <Layers size={24} />
        </span>
        <h1 id="options-title">{t('catalog.options.title')}</h1>
        <p>{t('catalog.options.text', { name: localized(product.name, lang) })}</p>
      </section>
      <ActionResult action={action} />
      <div className="mini-card mini-form">
        <Select
          label={t('catalog.options.template')}
          optionalLabel={t('common.optional')}
          value=""
          onChange={(e) => {
            const tpl = templates.data?.items.find((x) => x.templateId === e.currentTarget.value);
            if (!tpl) return;
            const row: Row = {
              name: localized(tpl.name, lang),
              values: tpl.values.map((v) => localized(v, lang)).join(', '),
              known: { name: tpl.name, values: tpl.values },
            };
            setRows((rs) => [...rs.filter((r) => r.name.trim() || r.values.trim()), row]);
          }}
          options={[
            { value: '', label: t('catalog.options.chooseTemplate') },
            ...templates.data.items.map((x) => ({ value: x.templateId, label: localized(x.name, lang) })),
          ]}
        />
        {rows.map((r, i) => (
          <fieldset key={i} className="mini-attribute">
            <legend className="tc-visually-hidden">{t('catalog.options.type', { n: i + 1 })}</legend>
            <TextField
              label={t('catalog.options.name')}
              hint={t('catalog.options.nameHint')}
              maxLength={60}
              value={r.name}
              onChange={(e) => setRow(i, { name: e.currentTarget.value })}
            />
            <TextField
              label={t('catalog.options.values')}
              hint={t('catalog.options.valuesHint')}
              maxLength={500}
              value={r.values}
              onChange={(e) => setRow(i, { values: e.currentTarget.value })}
            />
            {rows.length > 1 && !r.known ? (
              <IconButton
                icon={Trash2}
                label={t('catalog.options.remove')}
                onClick={() => setRows((rs) => rs.filter((_, n) => n !== i))}
              />
            ) : null}
          </fieldset>
        ))}
        {rows.length < 3 ? (
          <Button variant="ghost" onClick={() => setRows((rs) => [...rs, { name: '', values: '' }])}>
            <Plus size={16} aria-hidden="true" /> {t('catalog.options.addType')}
          </Button>
        ) : null}
        <p className="mini-muted">{t('catalog.options.protected')}</p>
      </div>

      <section className="mini-card mini-form" aria-labelledby="new-options-title" aria-live="polite">
        <h2 id="new-options-title" className="mini-section-title">
          {t('catalog.options.newTitle', { count: fresh.length })}
        </h2>
        {overLimit ? (
          <Alert tone="warning" title={t('catalog.options.limit', { limit: VARIANT_LIMIT })} />
        ) : null}
        {fresh.length === 0 ? <p className="mini-muted">{t('catalog.options.none')}</p> : null}
        {fresh.slice(0, VARIANT_LIMIT).map((combo) => {
          const k = combinationKey(combo);
          const x = extra(k);
          const label = optionName(combo as LocalizedText[], lang);
          return (
            <div key={k} className="mini-variant-row">
              <strong>{label}</strong>
              <div className="mini-filter-row">
                <TextField
                  label={t('catalog.options.price', { currency })}
                  optionalLabel={t('common.optional')}
                  inputMode="decimal"
                  value={x.price}
                  error={errors[`${k}:price`]}
                  onChange={(e) => setExtra(k, { price: e.currentTarget.value.replace(/[^0-9.]/g, '') })}
                />
                <TextField
                  label={t('catalog.options.stock')}
                  optionalLabel={t('common.optional')}
                  inputMode="numeric"
                  value={x.stock}
                  error={errors[`${k}:stock`]}
                  onChange={(e) =>
                    setExtra(k, { stock: e.currentTarget.value.replace(/[^0-9]/g, '').slice(0, 7) })
                  }
                />
              </div>
            </div>
          );
        })}
        {existing.length > 0 ? (
          <p className="mini-muted">{t('catalog.options.existing', { count: existing.length })}</p>
        ) : null}
      </section>
      <Button type="submit" block disabled={fresh.length === 0 || overLimit} loading={action.busy === 'save'}>
        {t('catalog.options.save')}
      </Button>
    </form>
  );
}

export function Options() {
  const { productId = '' } = useParams();
  return (
    <StoreGate>
      {(storeId) => <OptionsFor key={productId} storeId={storeId} productId={productId} />}
    </StoreGate>
  );
}
