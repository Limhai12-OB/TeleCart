import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { PackagePlus } from 'lucide-react';
import { Button, Disclosure, LoadingIndicator, Select, TextArea, TextField } from '@telecart/ui';
import { useTranslation } from '@telecart/i18n';
import type { LocalizedText } from '@telecart/api-client';
import { bindMainButton, telecartButtonColors, telegramCapabilities } from '@telecart/telegram';
import { api } from '../api';
import { ActionResult } from '../shared';
import { useAction, useLoad, useUnsavedChanges } from '../lib';
import { useSellerSession } from '../sessionContext';
import { StoreGate } from '../stores/StoreGate';
import {
  bilingual,
  localized,
  MAX_QUANTITY,
  useLang,
  useStoreCurrency,
  validAmount,
  type Lang,
  type Notice,
} from './logic';

const PRODUCT_LIMIT = { QUOTA_EXCEEDED: 'catalog.errors.productLimit' };

type Draft = {
  name: string;
  otherName: string;
  price: string;
  quantity: string;
  categoryId: string;
  description: string;
  hasOptions: boolean;
};

const EMPTY: Draft = {
  name: '',
  otherName: '',
  price: '',
  quantity: '',
  categoryId: '',
  description: '',
  hasOptions: false,
};

/**
 * SM-07 add product (PROMPT-014C, FR-CAT-020): name, price and quantity first; category, description and
 * the other language under "More details". "Add to store" shows it only when the server finds it
 * sellable, otherwise it stays a draft and the product screen says why; "Save draft" never shows it.
 * A product with options is created as a draft and continues on the options screen (D-15).
 * No photo here: Telegram uploads wait for device testing (OI-076).
 */
function AddProductFor({ storeId }: { storeId: string }) {
  const { t } = useTranslation();
  const lang = useLang();
  const navigate = useNavigate();
  const { webApp } = useSellerSession();
  const currency = useStoreCurrency(storeId);
  const categories = useLoad(() => api.seller.categories(storeId), `categories:${storeId}`);
  const action = useAction();
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof Draft, string>>>({});
  const dirty = JSON.stringify(draft) !== JSON.stringify(EMPTY);
  useUnsavedChanges(dirty && !action.running);
  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));

  const validate = (): boolean => {
    const e: typeof errors = {};
    if (!draft.name.trim()) e.name = t('catalog.add.nameRequired');
    if (!currency || !validAmount(draft.price, currency)) {
      e.price = currency === 'KHR' ? t('catalog.add.priceKhr') : t('catalog.add.priceUsd');
    }
    if (!draft.hasOptions && draft.quantity !== '' && Number(draft.quantity) > MAX_QUANTITY) {
      e.quantity = t('catalog.add.quantityRange');
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (intent: 'ADD_TO_STORE' | 'DRAFT', event?: FormEvent) => {
    event?.preventDefault();
    if (action.running || !currency || !validate()) return;
    const name = bilingual(lang, draft.name, draft.otherName) as LocalizedText;
    const description = bilingual(lang, draft.description);
    const price = { amount: draft.price.trim(), currency } as const;
    const categoryId = draft.categoryId || undefined;
    if (draft.hasOptions) {
      const created = await action.run(
        'options',
        () =>
          api.seller.createProduct(storeId, {
            type: 'VARIABLE',
            name,
            description,
            categoryId,
            basePrice: price,
          } as never),
        undefined,
        PRODUCT_LIMIT,
      );
      if (created) {
        setDraft(EMPTY);
        void navigate(`/products/${created.productId}/options`, { replace: true });
      }
      return;
    }
    const result = await action.run(
      intent,
      () =>
        api.seller.quickProduct(storeId, {
          name,
          description,
          categoryId,
          price,
          initialStock: draft.quantity === '' ? undefined : Number(draft.quantity),
          intent,
        } as never),
      undefined,
      PRODUCT_LIMIT,
    );
    if (!result) return;
    setDraft(EMPTY);
    const notice: Notice =
      result.outcome === 'ADDED_TO_STORE'
        ? { tone: 'success', key: 'catalog.notice.added' }
        : intent === 'ADD_TO_STORE'
          ? { tone: 'warning', key: 'catalog.notice.keptDraft' }
          : { tone: 'success', key: 'catalog.notice.draft' };
    void navigate(`/products/${result.product.productId}`, { replace: true, state: { notice } });
  };

  // Telegram's bottom button carries the main action when the client has one (DD-07).
  const nativeButton = telegramCapabilities(webApp).mainButton;
  const mainText = draft.hasOptions ? t('catalog.add.continueOptions') : t('catalog.add.addToStore');
  useEffect(
    () =>
      bindMainButton(
        webApp,
        nativeButton
          ? {
              text: mainText,
              onClick: () => void submit('ADD_TO_STORE'),
              enabled: !!currency,
              loading: action.busy === 'ADD_TO_STORE' || action.busy === 'options',
              ...telecartButtonColors(),
            }
          : null,
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [webApp, nativeButton, mainText, currency, action.busy, draft],
  );

  if (!currency || !categories.data) return <LoadingIndicator label={t('dashboard.loading')} />;
  const otherLang: Lang = lang === 'en' ? 'km' : 'en';
  const fieldError = (k: keyof Draft, server?: string) =>
    errors[k] ?? (server ? action.fields[server] : undefined);

  return (
    <form
      className="mini-stack"
      noValidate
      onSubmit={(e) => void submit('ADD_TO_STORE', e)}
      aria-labelledby="add-product-title"
    >
      <section className="mini-intro">
        <span className="mini-intro__icon" aria-hidden="true">
          <PackagePlus size={24} />
        </span>
        <h1 id="add-product-title">{t('catalog.add.title')}</h1>
        <p>{t('catalog.add.text')}</p>
      </section>
      <ActionResult action={action} />
      <div className="mini-card mini-form">
        <TextField
          label={t('catalog.add.name')}
          required
          maxLength={200}
          value={draft.name}
          error={fieldError('name', 'name')}
          onChange={(e) => set({ name: e.currentTarget.value })}
        />
        <TextField
          label={t('catalog.add.price', { currency })}
          required
          inputMode="decimal"
          hint={currency === 'KHR' ? t('catalog.add.priceKhrHint') : t('catalog.add.priceUsdHint')}
          value={draft.price}
          error={fieldError('price', 'price.amount') ?? action.fields.basePrice}
          onChange={(e) => set({ price: e.currentTarget.value.replace(/[^0-9.]/g, '') })}
        />
        <label className="tc-checkbox mini-option">
          <input
            type="checkbox"
            checked={draft.hasOptions}
            onChange={(e) => set({ hasOptions: e.currentTarget.checked })}
          />
          <strong>{t('catalog.add.hasOptions')}</strong>
          <small>{t('catalog.add.hasOptionsHint')}</small>
        </label>
        {draft.hasOptions ? null : (
          <TextField
            label={t('catalog.add.quantity')}
            optionalLabel={t('common.optional')}
            hint={t('catalog.add.quantityHint')}
            inputMode="numeric"
            value={draft.quantity}
            error={fieldError('quantity', 'initialStock')}
            onChange={(e) => set({ quantity: e.currentTarget.value.replace(/[^0-9]/g, '').slice(0, 7) })}
          />
        )}
        <Disclosure label={t('catalog.add.more')} forceOpen={!!action.fields.description}>
          <Select
            label={t('catalog.add.category')}
            optionalLabel={t('common.optional')}
            value={draft.categoryId}
            onChange={(e) => set({ categoryId: e.currentTarget.value })}
            options={[
              { value: '', label: t('catalog.add.noCategory') },
              ...categories.data.items.map((c) => ({
                value: c.categoryId,
                label: c.parentId ? `— ${localized(c.name, lang)}` : localized(c.name, lang),
              })),
            ]}
          />
          <TextArea
            label={t('catalog.add.description')}
            optionalLabel={t('common.optional')}
            maxLength={5000}
            rows={3}
            value={draft.description}
            onChange={(e) => set({ description: e.currentTarget.value })}
          />
          <TextField
            label={t(`catalog.add.nameIn.${otherLang}`)}
            optionalLabel={t('common.optional')}
            maxLength={200}
            value={draft.otherName}
            onChange={(e) => set({ otherName: e.currentTarget.value })}
          />
        </Disclosure>
        <p className="mini-muted">{t('catalog.add.photoLater')}</p>
      </div>
      <div className="mini-actions">
        {nativeButton ? null : (
          <Button
            type="submit"
            block
            loading={action.busy === 'ADD_TO_STORE' || action.busy === 'options'}
            disabled={action.running}
          >
            {mainText}
          </Button>
        )}
        {draft.hasOptions ? null : (
          <Button
            variant="secondary"
            block
            loading={action.busy === 'DRAFT'}
            disabled={action.running}
            onClick={() => void submit('DRAFT')}
          >
            {t('catalog.add.saveDraft')}
          </Button>
        )}
      </div>
    </form>
  );
}

export function AddProduct() {
  return <StoreGate>{(storeId) => <AddProductFor storeId={storeId} />}</StoreGate>;
}
