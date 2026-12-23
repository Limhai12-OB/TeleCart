import { Package } from 'lucide-react';
import { StatusBadge } from '@telecart/ui';
import { useTranslation } from '@telecart/i18n';
import type { SellerProduct } from '@telecart/api-client';
import { STATUS_TONE, useMediaUrl } from './logic';

export function ProductStatusBadge({
  product,
}: {
  product: Pick<SellerProduct, 'status' | 'moderationHidden'>;
}) {
  const { t } = useTranslation();
  if (product.moderationHidden)
    return <StatusBadge tone="danger">{t('catalog.status.MODERATION')}</StatusBadge>;
  return (
    <StatusBadge tone={STATUS_TONE[product.status] ?? 'neutral'}>
      {t(`catalog.status.${product.status}`)}
    </StatusBadge>
  );
}

/** Product picture or the branded placeholder (no new uploads from Telegram yet, OI-076). */
export function ProductThumb({ path, size = 44 }: { path?: string | null; size?: number }) {
  const url = useMediaUrl(path);
  return (
    <span className="mini-thumb" style={{ width: size, height: size }} aria-hidden="true">
      {url ? <img src={url} alt="" /> : <Package size={Math.round(size / 2)} />}
    </span>
  );
}
