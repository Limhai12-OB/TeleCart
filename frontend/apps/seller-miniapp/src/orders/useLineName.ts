import type { LocalizedText, SellerOrderRequest } from '@telecart/api-client';
import { localized, useLang } from '../catalog/logic';

/** The product name of an order line, in the seller's language. */
export function useLineName(order: SellerOrderRequest) {
  const lang = useLang();
  return (lineId: string, fallback?: { productName?: LocalizedText; variantLabel?: LocalizedText }) => {
    const line = order.lines.find((l) => l.lineId === lineId);
    const product = localized(fallback?.productName ?? line?.productName, lang);
    const variant = localized(fallback?.variantLabel ?? line?.variantLabel, lang);
    return variant ? `${product} — ${variant}` : product;
  };
}
