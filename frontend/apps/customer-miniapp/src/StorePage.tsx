import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Info, MapPin, MessageCircle, RefreshCw, RotateCcw, Store, Truck } from 'lucide-react';
import { ApiError, type PublicStore, type PublicStorePolicies } from '@telecart/api-client';
import { useTranslation } from '@telecart/i18n';
import { Button, EmptyState, ErrorMessage, LoadingIndicator, useReconnect } from '@telecart/ui';
import { api } from './api';

function pick(value: { km?: string; en?: string } | undefined, language: string) {
  if (!value) return '';
  const first = language === 'en' ? value.en : value.km;
  return first?.trim() ? first : ((language === 'en' ? value.km : value.en) ?? '');
}

/** SCR-CUS-001/002/020: public store page opened from a store link (FR-SHOP-001, FR-SHOP-016, FR-STORE-020). */
export function StorePage() {
  const { t, i18n } = useTranslation();
  const { slug = '' } = useParams();
  const navigate = useNavigate();
  const [store, setStore] = useState<PublicStore | null>(null);
  const [policies, setPolicies] = useState<PublicStorePolicies | null>(null);
  const [policiesFailed, setPoliciesFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');

  useEffect(() => {
    let active = true;
    api.public
      .store(slug)
      .then(async (s) => {
        if (!active) return;
        if (s.canonicalSlug && s.canonicalSlug !== slug) {
          void navigate(`/s/${s.canonicalSlug}`, { replace: true });
          return;
        }
        setStore(s);
        setState('ready');
        try {
          const p = await api.public.policies(s.slug);
          if (!active) return;
          setPolicies(p);
          setPoliciesFailed(false);
        } catch (e) {
          // 404: a store without a published policy simply shows no policy section.
          if (active) setPoliciesFailed(!(e instanceof ApiError && e.status === 404));
        }
      })
      .catch((e: unknown) => {
        if (active) setState(e instanceof ApiError && e.status === 404 ? 'missing' : 'error');
      });
    return () => {
      active = false;
    };
  }, [slug, navigate, i18n.language, attempt]);

  const failed = state === 'error' || (state === 'ready' && policiesFailed);
  const retry = () => {
    if (state === 'error') setState('loading');
    setAttempt((n) => n + 1);
  };
  useReconnect(() => {
    if (failed) retry();
  });

  if (state === 'loading') return <LoadingIndicator label={t('shop.loading')} />;
  if (state !== 'ready' || !store) {
    const missing = state === 'missing';
    return (
      <div className="mini-card" role={missing ? undefined : 'alert'}>
        <EmptyState
          headingLevel={1}
          icon={Store}
          title={missing ? t('store.title') : t('shop.error')}
          action={
            <div className="mini-actions">
              {missing ? null : (
                <Button icon={RefreshCw} onClick={retry}>
                  {t('shop.retry')}
                </Button>
              )}
              <Link className="tc-button tc-button--secondary" to="/">
                {t('store.home')}
              </Link>
            </div>
          }
        >
          <p>{missing ? t('shop.missing') : t('shop.errorText')}</p>
        </EmptyState>
      </div>
    );
  }

  const contact = policies?.contact;
  // How the order reaches the customer (RD-O02). Delivery fees are agreed per order (RD-O04), never listed here.
  const delivery = [
    policies?.fulfillment?.deliveryByApp ? t('shop.deliveryByApp') : null,
    policies?.fulfillment?.deliveryByStore ? t('shop.deliveryByStore') : null,
  ].filter((m): m is string => m !== null);
  return (
    <div className="mini-stack">
      <section
        className="mini-card mini-shop"
        style={store.themeColor ? { boxShadow: `inset 0 4px 0 ${store.themeColor}` } : undefined}
        aria-labelledby="shop-title"
      >
        {store.bannerUrl ? <img className="mini-shop__banner" src={store.bannerUrl} alt="" /> : null}
        <div className="mini-shop__head">
          {store.logoUrl ? (
            <img className="mini-shop__logo" src={store.logoUrl} alt={t('shop.logo', { name: store.name })} />
          ) : null}
          <div>
            <h1 id="shop-title" className="mini-section-title">
              {store.name}
            </h1>
            <p className="mini-muted">{store.attribution}</p>
          </div>
        </div>
        {store.description ? <p>{store.description}</p> : null}
      </section>
      <section className="mini-note" aria-live="polite">
        <Info size={20} aria-hidden="true" />
        <div>
          <h2 className="mini-note__title">
            {store.status === 'PAUSED' ? t('shop.pausedTitle') : t('shop.notOrderingTitle')}
          </h2>
          <p>{store.status === 'PAUSED' ? t('shop.pausedText') : t('shop.notOrderingText')}</p>
        </div>
      </section>
      {policiesFailed && !policies ? (
        <ErrorMessage
          title={t('shop.policiesError')}
          action={
            <Button variant="secondary" size="sm" onClick={retry}>
              {t('shop.retry')}
            </Button>
          }
        />
      ) : null}
      {policies ? (
        <section className="mini-card" aria-labelledby="policy-title">
          <h2 id="policy-title" className="mini-section-title">
            {t('shop.policiesTitle')}
          </h2>
          <ul className="mini-steps">
            {policies.returnPreference ? (
              <li>
                <span className="mini-steps__icon" aria-hidden="true">
                  <RotateCcw size={20} />
                </span>
                <span>{t(`shop.returnPreference.${policies.returnPreference}`)}</span>
              </li>
            ) : policies.returnWindowDays !== undefined ? (
              <li>
                <span className="mini-steps__icon" aria-hidden="true">
                  <RotateCcw size={20} />
                </span>
                <span>
                  {t('shop.returns', { days: policies.returnWindowDays })}{' '}
                  {pick(policies.returnConditions, i18n.language)}
                </span>
              </li>
            ) : null}
            {delivery.length ? (
              <li>
                <span className="mini-steps__icon" aria-hidden="true">
                  <Truck size={20} />
                </span>
                <span>
                  {delivery.join(' · ')}. {t('shop.deliveryFee')}
                </span>
              </li>
            ) : null}
            {policies.pickup?.enabled ? (
              <li>
                <span className="mini-steps__icon" aria-hidden="true">
                  <MapPin size={20} />
                </span>
                <span>{t('shop.pickup', { location: policies.pickup.location ?? '' })}</span>
              </li>
            ) : null}
            {contact?.telegramUsername ? (
              <li>
                <span className="mini-steps__icon" aria-hidden="true">
                  <MessageCircle size={20} />
                </span>
                <a
                  href={`https://t.me/${contact.telegramUsername}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  @{contact.telegramUsername}
                </a>
              </li>
            ) : null}
          </ul>
          {policies.disclosures ? (
            <p className="mini-muted">{pick(policies.disclosures, i18n.language)}</p>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
