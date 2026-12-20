import { ApiError, type InventoryBalance, type Money } from '@telecart/api-client';
import type { useTranslation } from '@telecart/i18n';
import { errorText } from '../../auth/errors';
import { localized } from '../actions';

type TFunction = ReturnType<typeof useTranslation>['t'];
export type Text = { km?: string; en?: string };

export type Limit = 'products' | 'options' | 'photos';

/** Catalog errors; a reached limit is named by the page (the server's English detail is not shown). */
export function catalogError(t: TFunction, error: unknown, limit: Limit = 'products'): string {
  if (error instanceof ApiError && error.code === 'QUOTA_EXCEEDED') {
    return t(`catalog.errors.QUOTA_EXCEEDED.${limit}`);
  }
  return errorText(t, error);
}

const PRICE = { USD: /^[0-9]{1,12}(\.[0-9]{1,2})?$/, KHR: /^[0-9]{1,12}$/ } as const;

/** Same precision rule as the server (never rounded): USD up to 2 decimals, KHR whole riel. */
export function validAmount(amount: string, currency: string): boolean {
  const rule = PRICE[currency as keyof typeof PRICE];
  return !!rule && rule.test(amount.trim());
}

/** Display only (the amount string is exact): $12.50 or 4,000 ៛. */
export function moneyText(money: Money | undefined | null): string {
  if (!money) return '—';
  const [whole = '0', fraction] = money.amount.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return money.currency === 'KHR' ? `${grouped} ៛` : `$${grouped}${fraction ? `.${fraction}` : ''}`;
}

/** Drops empty languages so the server gets only real content. */
export function compact(value: Text): Text | undefined {
  const km = value.km?.trim();
  const en = value.en?.trim();
  if (!km && !en) return undefined;
  return { ...(km ? { km } : {}), ...(en ? { en } : {}) };
}

/** "Product — Size / Color" for a SKU row. */
export function skuName(b: InventoryBalance, language: string) {
  const values = (b.attributeValues ?? []).map((v) => localized(v, language)).join(' / ');
  return `${localized(b.productName, language)}${values ? ` — ${values}` : ''}`;
}
