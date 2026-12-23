import { useState, type FormEvent } from 'react';
import { FolderTree, Pencil, Trash2 } from 'lucide-react';
import {
  Button,
  Dialog,
  EmptyState,
  IconButton,
  List,
  ListRow,
  ListSkeleton,
  Select,
  TextField,
} from '@telecart/ui';
import { useTranslation } from '@telecart/i18n';
import type { Category } from '@telecart/api-client';
import { api } from '../api';
import { ActionResult, LoadFailed } from '../shared';
import { useAction, useLoad } from '../lib';
import { StoreGate } from '../stores/StoreGate';
import { bilingual, localized, ordered, useLang, type Lang } from './logic';

function RenameDialog({
  storeId,
  category,
  onClose,
  onSaved,
}: {
  storeId: string;
  category: Category;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useTranslation();
  const lang = useLang();
  const other: Lang = lang === 'en' ? 'km' : 'en';
  const action = useAction();
  const [name, setName] = useState(category.name?.[lang] ?? '');
  const [otherName, setOtherName] = useState(category.name?.[other] ?? '');
  const save = async (event?: FormEvent) => {
    event?.preventDefault();
    const value = bilingual(lang, name, otherName);
    if (!value) return;
    const saved = await action.run('save', () =>
      api.seller.updateCategory(storeId, category.categoryId, category.version ?? 0, {
        name: value,
      } as never),
    );
    if (saved) onSaved();
  };
  return (
    <Dialog
      title={t('catalog.categories.rename')}
      closeLabel={t('common.close')}
      onClose={onClose}
      footer={
        <Button block loading={action.busy === 'save'} onClick={() => void save()}>
          {t('common.save')}
        </Button>
      }
    >
      <form className="mini-form" noValidate onSubmit={(e) => void save(e)}>
        <ActionResult action={action} />
        <TextField
          label={t('catalog.categories.name')}
          required
          maxLength={100}
          value={name}
          error={!name.trim() && !otherName.trim() ? t('catalog.add.nameRequired') : action.fields.name}
          onChange={(e) => setName(e.currentTarget.value)}
        />
        <TextField
          label={t(`catalog.add.nameIn.${other}`)}
          optionalLabel={t('common.optional')}
          maxLength={100}
          value={otherName}
          onChange={(e) => setOtherName(e.currentTarget.value)}
        />
      </form>
    </Dialog>
  );
}

/**
 * Categories (PROMPT-014C, SM-16): create, rename, add one level of subcategories, and remove an empty
 * one. A category that still holds products or subcategories cannot be removed (the server refuses it),
 * so no product loses its place silently.
 */
function CategoriesFor({ storeId }: { storeId: string }) {
  const { t } = useTranslation();
  const lang = useLang();
  const list = useLoad(() => api.seller.categories(storeId), `categories:${storeId}`);
  const action = useAction();
  const [name, setName] = useState('');
  const [parent, setParent] = useState('');
  const [renaming, setRenaming] = useState<Category | null>(null);
  const [removing, setRemoving] = useState<Category | null>(null);

  if (list.failed) return <LoadFailed onRetry={list.reload} />;
  const items = list.data ? ordered(list.data.items) : null;
  const tops = (list.data?.items ?? []).filter((c) => !c.parentId);

  const create = async (event: FormEvent) => {
    event.preventDefault();
    const value = bilingual(lang, name);
    if (!value) return;
    const created = await action.run(
      'create',
      () =>
        api.seller.createCategory(storeId, { name: value, ...(parent ? { parentId: parent } : {}) } as never),
      t('catalog.categories.created'),
    );
    if (created) {
      setName('');
      list.reload();
    }
  };
  const remove = async () => {
    if (!removing) return;
    const done = await action.run(
      'remove',
      () => api.seller.deleteCategory(storeId, removing.categoryId).then(() => true),
      t('catalog.categories.removed'),
    );
    setRemoving(null);
    if (done) list.reload();
  };

  return (
    <div className="mini-stack">
      <section className="mini-intro">
        <span className="mini-intro__icon" aria-hidden="true">
          <FolderTree size={24} />
        </span>
        <h1>{t('catalog.categories.title')}</h1>
        <p>{t('catalog.categories.text')}</p>
      </section>
      <ActionResult action={action} />
      <form
        className="mini-card mini-form"
        noValidate
        onSubmit={(e) => void create(e)}
        aria-labelledby="new-category"
      >
        <h2 id="new-category" className="mini-section-title">
          {t('catalog.categories.add')}
        </h2>
        <TextField
          label={t('catalog.categories.name')}
          required
          maxLength={100}
          value={name}
          error={action.fields.name}
          onChange={(e) => setName(e.currentTarget.value)}
        />
        {tops.length > 0 ? (
          <Select
            label={t('catalog.categories.parent')}
            optionalLabel={t('common.optional')}
            value={parent}
            onChange={(e) => setParent(e.currentTarget.value)}
            options={[
              { value: '', label: t('catalog.categories.noParent') },
              ...tops.map((c) => ({ value: c.categoryId, label: localized(c.name, lang) })),
            ]}
          />
        ) : null}
        <Button type="submit" block disabled={!name.trim()} loading={action.busy === 'create'}>
          {t('catalog.categories.addButton')}
        </Button>
      </form>
      {!items ? (
        <ListSkeleton label={t('dashboard.loading')} rows={3} />
      ) : items.length === 0 ? (
        <EmptyState icon={FolderTree} title={t('catalog.categories.empty')}>
          <p>{t('catalog.categories.emptyText')}</p>
        </EmptyState>
      ) : (
        <List label={t('catalog.categories.title')}>
          {items.map((c) => (
            <ListRow
              key={c.categoryId}
              title={c.parentId ? `— ${localized(c.name, lang)}` : localized(c.name, lang)}
              meta={t('catalog.categories.count', { count: c.productCount ?? 0 })}
              trailing={
                <>
                  <IconButton
                    icon={Pencil}
                    label={t('catalog.categories.renameNamed', { name: localized(c.name, lang) })}
                    onClick={() => setRenaming(c)}
                  />
                  <IconButton
                    icon={Trash2}
                    label={t('catalog.categories.removeNamed', { name: localized(c.name, lang) })}
                    onClick={() => setRemoving(c)}
                  />
                </>
              }
            />
          ))}
        </List>
      )}
      {renaming ? (
        <RenameDialog
          storeId={storeId}
          category={renaming}
          onClose={() => setRenaming(null)}
          onSaved={() => {
            setRenaming(null);
            list.reload();
          }}
        />
      ) : null}
      {removing ? (
        <Dialog
          title={t('catalog.categories.removeTitle', { name: localized(removing.name, lang) })}
          description={t('catalog.categories.removeText')}
          closeLabel={t('common.close')}
          onClose={() => setRemoving(null)}
          footer={
            <>
              <Button variant="secondary" onClick={() => setRemoving(null)}>
                {t('common.cancel')}
              </Button>
              <Button variant="danger" loading={action.busy === 'remove'} onClick={() => void remove()}>
                {t('catalog.categories.removeConfirm')}
              </Button>
            </>
          }
        >
          <p>{t('catalog.categories.removeRule')}</p>
        </Dialog>
      ) : null}
    </div>
  );
}

export function Categories() {
  return <StoreGate>{(storeId) => <CategoriesFor storeId={storeId} />}</StoreGate>;
}
