import { useEffect, useState } from 'react';
import { MapPin, MessageCircle, RotateCcw, Truck } from 'lucide-react';
import type { PublicPlatformPolicies } from '@telecart/api-client';
import { useTranslation } from '@telecart/i18n';
import { Alert, Button, Disclosure, ErrorMessage } from '@telecart/ui';
import { api } from '../api';
import { pick, useShop } from './logic';

/**
 * CM-13 (FR-SHOP-016, PROMPT-014B.1): how the store delivers, its return choice, contact and required
 * disclosures, and TeleCart's standard rules. Synthetic or not-yet-approved platform text is labelled
 * as such; it is never presented as approved legal content (OI-019).
 */
export function StoreInfo() {
  const { t, i18n } = useTranslation();
  const { store, policies, policiesFailed, retryPolicies } = useShop();
  const [platform, setPlatform] = useState<PublicPlatformPolicies | null>(null);

  useEffect(() => {
    let active = true;
    api.public
      .platformPolicies()
      .then((p) => active && setPlatform(p))
      .catch(() => active && setPlatform(null));
    return () => {
      active = false;
    };
  }, []);

  const contact = policies?.contact;
  // How the order reaches the customer (RD-O02). Delivery fees are agreed per order (RD-O04), never listed here.
  const delivery = [
    policies?.fulfillment?.deliveryByApp ? t('shop.deliveryByApp') : null,
    policies?.fulfillment?.deliveryByStore ? t('shop.deliveryByStore') : null,
  ].filter((m): m is string => m !== null);

  return (
    <>
      <h1 className="mini-page-title">{t('shop015.info.title', { name: store.name })}</h1>
      {policiesFailed && !policies ? (
        <ErrorMessage
          title={t('shop.policiesError')}
          action={
            <Button variant="secondary" size="sm" onClick={retryPolicies}>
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

      {platform && platform.items.length ? (
        <section className="mini-card mini-rules" aria-labelledby="rules-title">
          <h2 id="rules-title" className="mini-section-title">
            {t('shop015.info.rules')}
          </h2>
          {platform.status !== 'APPROVED' ? (
            <Alert tone="info" title={t('shop015.info.notApproved')}>
              {t('shop015.info.notApprovedText')}
            </Alert>
          ) : null}
          {platform.items.map((p) => (
            <Disclosure key={p.policyVersionId} label={pick(p.title, i18n.language)}>
              <p className="mini-policy-text">{pick(p.body, i18n.language)}</p>
            </Disclosure>
          ))}
        </section>
      ) : null}
    </>
  );
}
