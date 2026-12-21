import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Lock, Share2 } from 'lucide-react';
import { Alert, Button, CopyField, LoadingIndicator } from '@telecart/ui';
import { useTranslation } from '@telecart/i18n';
import { shareTelegramLink } from '@telecart/telegram';
import { api } from '../api';
import { useSellerSession } from '../sessionContext';
import { LoadFailed } from '../shared';
import { useLoad } from '../lib';
import { StoreGate } from './StoreGate';
import { shareableLink } from './rules';

function QrImage({ url, label }: { url: string; label: string }) {
  const [image, setImage] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    // Made on the device; the link is not sent to any QR service.
    QRCode.toDataURL(url, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 512,
      color: { dark: '#000000', light: '#ffffff' },
    })
      .then((data) => active && setImage(data))
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [url]);
  if (failed) return null;
  if (!image) return <LoadingIndicator label={label} />;
  return <img className="mini-qr" src={image} alt={label} width={256} height={256} />;
}

function ShareFor({ storeId }: { storeId: string }) {
  const { t } = useTranslation();
  const { webApp } = useSellerSession();
  const store = useLoad(() => api.seller.store(storeId), `store:${storeId}`);
  const [shareFailed, setShareFailed] = useState(false);
  if (store.failed) return <LoadFailed onRetry={store.reload} />;
  if (!store.data) return <LoadingIndicator label={t('dashboard.loading')} />;
  const link = shareableLink(store.data);

  return (
    <div className="mini-stack">
      <section className="mini-intro">
        <span className="mini-intro__icon" aria-hidden="true">
          <Share2 size={24} />
        </span>
        <h1>{t('nav.share')}</h1>
        <p>{store.data.name}</p>
      </section>
      {link ? (
        <section className="mini-card mini-form" aria-labelledby="share-title">
          <h2 id="share-title" className="mini-section-title">
            {t('share.liveTitle')}
          </h2>
          <CopyField
            label={t('share.link')}
            value={link}
            copyLabel={t('share.copy')}
            copiedLabel={t('share.copied')}
          />
          <Button
            icon={Share2}
            onClick={() =>
              void shareTelegramLink(webApp, link, t('share.message', { name: store.data?.name ?? '' })).then(
                (ok) => setShareFailed(!ok),
              )
            }
          >
            {t('share.share')}
          </Button>
          {shareFailed ? <p role="status">{t('share.shareUnavailable')}</p> : null}
          <div className="mini-qr-wrap">
            <QrImage url={link} label={t('share.qr', { name: store.data.name })} />
          </div>
          <p className="mini-muted">{t('share.qrNote')}</p>
        </section>
      ) : (
        <section className="mini-card mini-form" aria-labelledby="share-off-title">
          <h2 id="share-off-title" className="mini-section-title">
            <Lock size={20} aria-hidden="true" /> {t('share.offTitle')}
          </h2>
          <p>
            {store.data.status === 'PUBLISHED'
              ? t('share.noCustomerBot')
              : t(`share.off.${store.data.status}`, { defaultValue: t('share.off.DRAFT') })}
          </p>
          <dl className="mini-facts">
            <div>
              <dt>{t('share.futureLink')}</dt>
              <dd className="mini-code">{store.data.slug}</dd>
            </div>
          </dl>
          <Alert tone="info" title={t('share.privateTitle')}>
            <p>{t('share.privateText')}</p>
          </Alert>
        </section>
      )}
    </div>
  );
}

export function Share() {
  return <StoreGate>{(storeId) => <ShareFor storeId={storeId} />}</StoreGate>;
}
