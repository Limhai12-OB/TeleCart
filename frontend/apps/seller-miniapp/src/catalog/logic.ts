import { useEffect, useState } from 'react';
import { formatMoney, useTranslation } from '@telecart/i18n';
import type { StatusTone } from '@telecart/ui';
import type { InventoryBalance, LocalizedText, Money, SellerProduct, Variant } from '@telecart/api-client';
import { api, fetchMedia } from '../api';
import { useLoad } from '../lib';

/** Catalog and stock helpers of the Seller Mini App (PROMPT-014C); no components here. */
export type Lang = 'km' | 'en';

export const MAX_QUANTITY = 1_000_000;

export type Notice = { tone: 'success' | 'warning'; key: string };

export function useLang(): Lang {
  const { i18n } = useTranslation();
  return i18n.language === 'en' ? 'en' : 'km';
}

/** The text in the app's language, or the other language when only that one is written. */
export function localized(value: LocalizedText | undefined | null, lang: Lang): string {
  if (!value) return '';
  const other: Lang = lang === 'en' ? 'km' : 'en';
  return (value[lang] ?? '').trim() || (value[other] ?? '').trim();
}

/** "S / Black" for an option. */
export function optionName(values: LocalizedText[] | undefined, lang: Lang): string {
  return (values ?? []).map((v) => localized(v, lang)).join(' / ');
}

/** Name and description in the app's language; the other language only when the seller writes it. */
export function bilingual(lang: Lang, value: string, other = ''): LocalizedText | undefined {
  const own = value.trim();
  const second = other.trim();
  if (!own && !second) return undefined;
  const otherLang: Lang = lang === 'en' ? 'km' : 'en';
  return { ...(own ? { [lang]: own } : {}), ...(second ? { [otherLang]: second } : {}) };
}

/** Writes the edited language and keeps what was written in the other one. */
export function merged(
  current: LocalizedText | undefined,
  lang: Lang,
  value: string,
): LocalizedText | undefined {
  const v = value.trim();
  const km = lang === 'km' ? v || undefined : current?.km;
  const en = lang === 'en' ? v || undefined : current?.en;
  if (!km && !en) return undefined;
  return { ...(km ? { km } : {}), ...(en ? { en } : {}) };
}

const PRICE = { USD: /^[0-9]{1,12}(\.[0-9]{1,2})?$/, KHR: /^[0-9]{1,12}$/ } as const;

/** The server's precision rule, never rounded: USD up to 2 decimals, KHR whole riel. */
export function validAmount(amount: string, currency: string): boolean {
  const rule = PRICE[currency as keyof typeof PRICE];
  return !!rule && rule.test(amount.trim());
}

export function money(m: Money | undefined | null): string {
  return m ? formatMoney(m) : '';
}

function variantPrice(p: SellerProduct, v: Variant): Money | undefined {
  return v.price ?? p.basePrice;
}

/** One price, or the lowest and highest price of the active options. */
export function priceText(p: SellerProduct): string {
  if (p.type !== 'VARIABLE') return money(p.basePrice);
  const prices = (p.variants ?? [])
    .filter((v) => v.active)
    .map((v) => variantPrice(p, v))
    .filter((m): m is Money => !!m);
  if (prices.length === 0) return money(p.basePrice);
  const sorted = [...prices].sort((a, b) => Number(a.amount) - Number(b.amount));
  const low = sorted[0] as Money;
  const high = sorted[sorted.length - 1] as Money;
  return low.amount === high.amount ? money(low) : `${money(low)} – ${money(high)}`;
}

export const STATUS_TONE: Record<string, StatusTone> = {
  DRAFT: 'neutral',
  ACTIVE: 'success',
  HIDDEN: 'warning',
  ARCHIVED: 'neutral',
};

/** An existing photo loaded with the seller credential; null while loading or without a photo. */
export function useMediaUrl(path: string | null | undefined): string | null {
  const [state, setState] = useState<{ path: string; url: string } | null>(null);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    let url: string | null = null;
    void fetchMedia(path, controller.signal).then((blob) => {
      if (!blob || controller.signal.aborted) return;
      url = URL.createObjectURL(blob);
      setState({ path, url });
    });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [path]);
  return path && state?.path === path ? state.url : null;
}

/** The store's currency (prices are in it); undefined while loading. */
export function useStoreCurrency(storeId: string): string | undefined {
  const store = useLoad(() => api.seller.store(storeId), `currency:${storeId}`);
  return store.data?.primaryCurrency;
}

/** Parents first, each followed by its subcategories (one subcategory level, as the server allows). */
export function ordered<C extends { categoryId: string; parentId?: string }>(items: C[]): C[] {
  const tops = items.filter((c) => !c.parentId);
  return tops.flatMap((top) => [top, ...items.filter((c) => c.parentId === top.categoryId)]);
}

/** What happened, in the seller's words; COUNT is a correction to the counted quantity. */
export type Change = 'RESTOCK' | 'EXTERNAL_SALE' | 'DAMAGED' | 'LOST' | 'COUNT';

export function balanceName(b: InventoryBalance, lang: Lang) {
  const values = optionName(b.attributeValues, lang);
  return `${localized(b.productName, lang)}${values ? ` — ${values}` : ''}`;
}

/**
 * The movement to send for a change (FR-INV-010, -012, -013): additions positive, removals as the
 * quantity removed, and a count as the signed difference at the balance version that was shown, so a
 * count made on an outdated number is refused instead of applied.
 */
export function adjustmentFor(change: Change, quantity: number, b: InventoryBalance, reason: string) {
  if (change === 'COUNT') {
    return {
      skuId: b.skuId,
      type: 'MANUAL_CORRECTION',
      quantityDelta: String(quantity - b.onHand),
      reasonNote: reason,
      expectedVersion: b.version,
    };
  }
  return {
    skuId: b.skuId,
    type: change,
    quantityDelta: String(quantity),
    ...(reason ? { reasonNote: reason } : {}),
  };
}

/** On hand after the change, before the server confirms it. */
export function onHandAfter(change: Change, quantity: number, b: InventoryBalance) {
  if (change === 'COUNT') return quantity;
  return change === 'RESTOCK' ? b.onHand + quantity : b.onHand - quantity;
}

/** "+5" or "−3" (a real minus sign, read correctly by screen readers). */
export function signed(delta: string) {
  const n = Number(delta);
  return n > 0 ? `+${n}` : `−${Math.abs(n)}`;
}
