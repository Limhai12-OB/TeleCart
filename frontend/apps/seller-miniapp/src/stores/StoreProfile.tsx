import { useState, type FormEvent } from 'react';
import { Store as StoreIcon } from 'lucide-react';
import { Alert, Button, LoadingIndicator, TextArea, TextField } from '@telecart/ui';
import { useTranslation } from '@telecart/i18n';
import type { Store } from '@telecart/api-client';
import { api } from '../api';
import { ActionResult, LoadFailed } from '../shared';
import { useAction, useLoad, useUnsavedChanges } from '../lib';
import { useStores } from './storeState';
import { StoreGate } from './StoreGate';

type Draft = {
  name: string;
  descriptionKm: string;
  descriptionEn: string;
  telegramUsername: string;
  phone: string;
  address: string;
};

const draftOf = (s: Store): Draft => ({
  name: s.name,
  descriptionKm: s.description?.km ?? '',
  descriptionEn: s.description?.en ?? '',
  telegramUsername: s.contact?.telegramUsername ?? '',
  phone: s.contact?.phone ?? '',
  address: s.contact?.address ?? '',
});

const optional = (value: string) => (value.trim() === '' ? undefined : value.trim());

/** Store identity (PROMPT-014B batch D): saved with the store's version; uploads are deferred (RD-N01). */
function ProfileForm({ store, onSaved }: { store: Store; onSaved: (s: Store) => void }) {
  const { t } = useTranslation();
  const action = useAction();
  const [draft, setDraft] = useState<Draft>(() => draftOf(store));
  // A newer store answer (saved here or elsewhere) replaces the form, as React recommends for derived state.
  const [source, setSource] = useState(store);
  if (source !== store) {
    setSource(store);
    setDraft(draftOf(store));
  }
  const dirty = JSON.stringify(draft) !== JSON.stringify(draftOf(store));
  useUnsavedChanges(dirty);
  const set = (key: keyof Draft) => (e: { currentTarget: { value: string } }) => {
    const value = e.currentTarget.value;
    setDraft((d) => ({ ...d, [key]: value }));
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const saved = await action.run(
      'save',
      () =>
        api.seller.updateStore(store.storeId, store.version, {
          name: draft.name.trim(),
          description: { km: optional(draft.descriptionKm), en: optional(draft.descriptionEn) },
          contact: {
            telegramUsername: optional(draft.telegramUsername.replace(/^@/, '')),
            phone: optional(draft.phone),
            address: optional(draft.address),
          },
        }),
      t('common.saved'),
    );
    if (saved) onSaved(saved);
  };
  return (
    <form
      className="mini-card mini-form"
      onSubmit={(e) => void submit(e)}
      aria-labelledby="profile-title"
      noValidate
    >
      <h2 id="profile-title" className="mini-section-title">
        {t('profile.identityTitle')}
      </h2>
      <ActionResult action={action} />
      <TextField
        label={t('create.name')}
        required
        maxLength={80}
        value={draft.name}
        error={action.fields.name}
        onChange={set('name')}
      />
      <TextArea
        label={t('profile.descriptionKm')}
        optionalLabel={t('common.optional')}
        maxLength={500}
        rows={3}
        value={draft.descriptionKm}
        error={action.fields.description}
        onChange={set('descriptionKm')}
      />
      <TextArea
        label={t('profile.descriptionEn')}
        optionalLabel={t('common.optional')}
        maxLength={500}
        rows={3}
        value={draft.descriptionEn}
        onChange={set('descriptionEn')}
      />
      <h3 className="mini-subtitle">{t('profile.contactTitle')}</h3>
      <TextField
        label={t('profile.telegramUsername')}
        hint={t('profile.telegramUsernameHint')}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        maxLength={33}
        value={draft.telegramUsername}
        error={action.fields['contact.telegramUsername']}
        onChange={set('telegramUsername')}
      />
      <TextField
        label={t('profile.phone')}
        optionalLabel={t('common.optional')}
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        maxLength={32}
        value={draft.phone}
        error={action.fields['contact.phone']}
        onChange={set('phone')}
      />
      <TextArea
        label={t('profile.address')}
        optionalLabel={t('common.optional')}
        maxLength={500}
        rows={2}
        value={draft.address}
        error={action.fields['contact.address']}
        onChange={set('address')}
      />
      <Button
        type="submit"
        block
        disabled={!dirty || draft.name.trim() === ''}
        loading={action.busy === 'save'}
      >
        {t('common.save')}
      </Button>
    </form>
  );
}

/** Link change: same rules as creation; the old link keeps redirecting for a while (server rule). */
function SlugForm({ store, onSaved }: { store: Store; onSaved: (s: Store) => void }) {
  const { t } = useTranslation();
  const action = useAction();
  const [slug, setSlug] = useState(store.slug);
  const [source, setSource] = useState(store.slug);
  if (source !== store.slug) {
    setSource(store.slug);
    setSlug(store.slug);
  }
  const changed = slug.trim().toLowerCase() !== store.slug;
  const editable = store.status === 'DRAFT' || store.status === 'PUBLISHED' || store.status === 'PAUSED';
  return (
    <form
      className="mini-card mini-form"
      aria-labelledby="slug-title"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void action
          .run(
            'slug',
            () => api.seller.changeSlug(store.storeId, slug.trim().toLowerCase()),
            t('common.saved'),
          )
          .then((s) => s && onSaved(s));
      }}
    >
      <h2 id="slug-title" className="mini-section-title">
        {t('profile.slugTitle')}
      </h2>
      <ActionResult action={action} />
      <TextField
        label={t('create.slug')}
        hint={t('profile.slugHint')}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        maxLength={32}
        disabled={!editable}
        value={slug}
        error={action.fields.slug}
        onChange={(e) => setSlug(e.currentTarget.value.toLowerCase())}
      />
      <Button
        type="submit"
        variant="secondary"
        disabled={!changed || !editable}
        loading={action.busy === 'slug'}
      >
        {t('profile.changeSlug')}
      </Button>
    </form>
  );
}

function Fixed({ store }: { store: Store }) {
  const { t } = useTranslation();
  return (
    <section className="mini-card mini-form" aria-labelledby="fixed-title">
      <h2 id="fixed-title" className="mini-section-title">
        {t('profile.fixedTitle')}
      </h2>
      <dl className="mini-facts">
        <div>
          <dt>{t('create.currency')}</dt>
          <dd>{store.primaryCurrency}</dd>
        </div>
        <div>
          <dt>{t('create.language')}</dt>
          <dd>{store.defaultLanguage === 'en' ? 'English' : 'ខ្មែរ'}</dd>
        </div>
      </dl>
      <p className="mini-muted">{t('profile.fixedText')}</p>
      <Alert tone="info" title={t('profile.imagesTitle')}>
        <p>{t('profile.imagesText')}</p>
      </Alert>
    </section>
  );
}

export function StoreProfile() {
  return <StoreGate>{(storeId) => <StoreProfileFor storeId={storeId} />}</StoreGate>;
}

function StoreProfileFor({ storeId }: { storeId: string }) {
  const { t } = useTranslation();
  const { reload } = useStores();
  const store = useLoad(() => api.seller.store(storeId), `store:${storeId}`);
  if (store.failed) return <LoadFailed onRetry={store.reload} />;
  if (!store.data) return <LoadingIndicator label={t('dashboard.loading')} />;
  const saved = (s: Store) => {
    store.replace(s);
    reload();
  };
  return (
    <div className="mini-stack">
      <section className="mini-intro">
        <span className="mini-intro__icon" aria-hidden="true">
          <StoreIcon size={24} />
        </span>
        <h1>{t('nav.profile')}</h1>
        <p>{store.data.name}</p>
      </section>
      <ProfileForm store={store.data} onSaved={saved} />
      <SlugForm store={store.data} onSaved={saved} />
      <Fixed store={store.data} />
    </div>
  );
}
