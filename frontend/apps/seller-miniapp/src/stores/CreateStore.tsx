import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { Store as StoreIcon } from 'lucide-react';
import { Alert, Button, SegmentedControl, TextField } from '@telecart/ui';
import { useTranslation } from '@telecart/i18n';
import type { StoreSlugAvailability } from '@telecart/api-client';
import { bindMainButton, telecartButtonColors, telegramCapabilities } from '@telecart/telegram';
import { api } from '../api';
import { ActionResult } from '../shared';
import { useAction, useUnsavedChanges } from '../lib';
import { useSellerSession } from '../sessionContext';
import { useStores } from './storeState';
import { proposeSlug } from './slug';

type Check = { slug: string; result: StoreSlugAvailability | null; failed: boolean };

/**
 * Store creation in the seller app (PROMPT-014B batch C; FR-STORE-001, FR-STORE-004). Only the
 * fields the server requires: name, link, currency and the storefront's default language. The link
 * check is advisory; creation decides. A retry after a lost answer reuses its idempotency key.
 */
export function CreateStore() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { webApp } = useSellerSession();
  const { select, reload, canCreate, quota, stores } = useStores();
  const action = useAction();
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [currency, setCurrency] = useState<'USD' | 'KHR'>('USD');
  const [language, setLanguage] = useState<'km' | 'en'>(i18n.language === 'en' ? 'en' : 'km');
  const [check, setCheck] = useState<Check>({ slug: '', result: null, failed: false });
  const latest = useRef(0);
  const dirty = name !== '' || slug !== '';
  useUnsavedChanges(dirty && !action.done);

  const effectiveSlug = slugEdited ? slug : proposeSlug(name);

  // Debounced link check; only the answer for the latest value counts.
  const wanted = effectiveSlug.trim().toLowerCase();
  useEffect(() => {
    if (wanted.length < 3) return;
    const request = ++latest.current;
    const timer = setTimeout(() => {
      api.seller
        .slugAvailability(wanted)
        .then((result) => {
          if (request === latest.current) setCheck({ slug: wanted, result, failed: false });
        })
        .catch(() => {
          if (request === latest.current) setCheck({ slug: wanted, result: null, failed: true });
        });
    }, 400);
    return () => clearTimeout(timer);
  }, [wanted]);
  const answered = check.slug === wanted;

  const slugError =
    action.fields.slug ??
    (answered && check.result && !check.result.available
      ? t(`errors.${check.result.reason ?? 'SLUG_UNAVAILABLE'}`)
      : undefined);
  const slugHint =
    wanted.length < 3
      ? t('create.slugHint')
      : !answered
        ? t('create.slugChecking')
        : check.result?.available
          ? t('create.slugAvailable')
          : check.failed
            ? t('create.slugUnchecked')
            : t('create.slugHint');
  const ready = name.trim() !== '' && effectiveSlug.trim().length >= 3 && !slugError && canCreate;

  const submit = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!ready) return;
    const created = await action.run('create', () =>
      api.seller.createStore({
        name: name.trim(),
        slug: effectiveSlug.trim().toLowerCase(),
        primaryCurrency: currency,
        defaultLanguage: language,
      }),
    );
    if (created) {
      select(created.storeId);
      reload();
      void navigate('/', { replace: true });
    }
  };

  const nativeButton = telegramCapabilities(webApp).mainButton;
  useEffect(
    () =>
      bindMainButton(
        webApp,
        nativeButton
          ? {
              text: t('create.submit'),
              onClick: () => void submit(),
              enabled: ready && !action.running,
              loading: action.running,
              ...telecartButtonColors(),
            }
          : null,
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [webApp, nativeButton, ready, action.running, name, effectiveSlug, currency, language, t],
  );

  if (stores && !canCreate && quota) {
    return (
      <Alert tone="info" title={t('create.quotaTitle')}>
        <p>{t('create.quotaText', { limit: quota.stores.limit })}</p>
      </Alert>
    );
  }

  return (
    <form className="mini-stack" onSubmit={(e) => void submit(e)} aria-labelledby="create-title" noValidate>
      <section className="mini-intro">
        <span className="mini-intro__icon" aria-hidden="true">
          <StoreIcon size={24} />
        </span>
        <h1 id="create-title">{t('create.title')}</h1>
        <p>{t('create.text')}</p>
      </section>
      <ActionResult action={action} />
      <div className="mini-card mini-form">
        <TextField
          label={t('create.name')}
          required
          maxLength={80}
          autoComplete="organization"
          value={name}
          error={action.fields.name}
          onChange={(e) => setName(e.currentTarget.value)}
        />
        <TextField
          label={t('create.slug')}
          required
          maxLength={32}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          inputMode="url"
          hint={slugHint}
          error={slugError}
          value={effectiveSlug}
          onChange={(e) => {
            setSlugEdited(true);
            setSlug(e.currentTarget.value.toLowerCase());
          }}
        />
        <SegmentedControl
          label={t('create.currency')}
          value={currency}
          onChange={setCurrency}
          options={[
            { value: 'USD', label: t('create.usd') },
            { value: 'KHR', label: t('create.khr') },
          ]}
        />
        <p className="mini-muted">{t('create.currencyFixed')}</p>
        <SegmentedControl
          label={t('create.language')}
          value={language}
          onChange={setLanguage}
          options={[
            { value: 'km', label: 'ខ្មែរ' },
            { value: 'en', label: 'English' },
          ]}
        />
        {nativeButton ? null : (
          <Button type="submit" block loading={action.busy === 'create'} disabled={!ready}>
            {t('create.submit')}
          </Button>
        )}
        <p className="mini-muted">{t('create.draftNote')}</p>
      </div>
    </form>
  );
}
