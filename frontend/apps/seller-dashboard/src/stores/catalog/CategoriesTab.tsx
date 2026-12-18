import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { FolderTree, Pencil, Plus, Trash2 } from 'lucide-react';
import type { Category, Store } from '@telecart/api-client';
import { useTranslation } from '@telecart/i18n';
import {
  Button,
  Card,
  Dialog,
  EmptyState,
  ErrorMessage,
  FormActions,
  LoadingIndicator,
  Select,
} from '@telecart/ui';
import { api } from '../../api';
import { useAuth } from '../../auth/useAuth';
import { fieldError } from '../../auth/errors';
import { localized, useAction } from '../actions';
import { CatalogFeedback, LocalizedInputs } from './common';
import { catalogError, compact, type Text } from './format';

/** SCR-SEL-021 categories (FR-CAT-001): one level of subcategories, deletion only when empty. */
export function CategoriesTab({ store }: { store: Store }) {
  const { t, i18n } = useTranslation();
  const { handleAuthError } = useAuth();
  const action = useAction();
  const [items, setItems] = useState<Category[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [form, setForm] = useState<{ name: Text; parentId: string }>({ name: {}, parentId: '' });
  const [renaming, setRenaming] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState<Category | null>(null);

  const load = useCallback(async () => {
    setItems((await api.seller.categories(store.storeId)).items);
  }, [store.storeId]);

  useEffect(() => {
    let active = true;
    api.seller
      .categories(store.storeId)
      .then((c) => active && setItems(c.items))
      .catch((e: unknown) => {
        if (active && !handleAuthError(e)) setError(e);
      });
    return () => {
      active = false;
    };
  }, [store.storeId, handleAuthError]);

  if (error) return <ErrorMessage title={catalogError(t, error)} />;
  if (!items) return <LoadingIndicator label={t('auth.common.loading')} />;
  const readOnly = store.status === 'CLOSED';
  const top = items.filter((c) => !c.parentId);
  const label = (c: Category) => localized(c.name, i18n.language);

  async function create(event: FormEvent) {
    event.preventDefault();
    await action.run(
      'create',
      async () => {
        await api.seller.createCategory(store.storeId, {
          name: compact(form.name) ?? {},
          ...(form.parentId ? { parentId: form.parentId } : {}),
        });
        setForm({ name: {}, parentId: '' });
        await load();
      },
      t('catalog.categoryCreated'),
    );
  }

  const row = (c: Category) => (
    <li key={c.categoryId}>
      <div className="dash-list__main">
        <span className="dash-list__title">
          {c.parentId ? '— ' : ''}
          {label(c)}
        </span>
        <span className="dash-list__meta">{t('catalog.productCount', { count: c.productCount ?? 0 })}</span>
      </div>
      {!readOnly ? (
        <span className="tc-gallery__actions">
          <Button variant="secondary" size="sm" icon={Pencil} onClick={() => setRenaming(c)}>
            {t('catalog.rename')}
            <span className="tc-visually-hidden"> {label(c)}</span>
          </Button>
          <Button variant="ghost" size="sm" icon={Trash2} onClick={() => setDeleting(c)}>
            {t('catalog.deleteCategory')}
            <span className="tc-visually-hidden"> {label(c)}</span>
          </Button>
        </span>
      ) : null}
    </li>
  );

  return (
    <div className="tc-stack tc-stack--lg">
      <CatalogFeedback action={action} />
      <Card title={t('catalog.categoriesTitle')} icon={FolderTree} subtitle={t('catalog.categoriesText')}>
        {items.length === 0 ? (
          <EmptyState icon={FolderTree} title={t('catalog.noCategories')} />
        ) : (
          <ul className="dash-list">
            {top.flatMap((c) => [row(c), ...items.filter((s) => s.parentId === c.categoryId).map(row)])}
          </ul>
        )}
      </Card>
      {!readOnly ? (
        <Card title={t('catalog.addCategory')} icon={Plus}>
          <form className="tc-stack" onSubmit={(e) => void create(e)} noValidate>
            <LocalizedInputs
              label={t('catalog.categoryName')}
              value={form.name}
              maxLength={80}
              error={fieldError(t, action.error, 'name')}
              onChange={(name) => setForm({ ...form, name })}
            />
            <Select
              label={t('catalog.parent')}
              value={form.parentId}
              onChange={(e) => setForm({ ...form, parentId: e.target.value })}
              options={[
                { value: '', label: t('catalog.topLevel') },
                ...top.map((c) => ({ value: c.categoryId, label: label(c) })),
              ]}
            />
            <FormActions>
              <Button type="submit" icon={Plus} loading={action.busy === 'create'}>
                {t('catalog.addCategory')}
              </Button>
            </FormActions>
          </form>
        </Card>
      ) : null}
      {renaming ? (
        <RenameDialog
          store={store}
          category={renaming}
          onClose={() => setRenaming(null)}
          onSaved={async () => {
            await load();
            setRenaming(null);
          }}
        />
      ) : null}
      {deleting ? (
        <Dialog
          title={t('catalog.deleteCategoryTitle', { name: label(deleting) })}
          description={t('catalog.deleteCategoryText')}
          closeLabel={t('catalog.close')}
          onClose={() => setDeleting(null)}
          footer={
            <>
              <Button
                variant="danger"
                loading={action.busy === 'delete'}
                onClick={() =>
                  void action.run(
                    'delete',
                    async () => {
                      await api.seller.deleteCategory(store.storeId, deleting.categoryId);
                      await load();
                      setDeleting(null);
                    },
                    t('catalog.categoryDeleted'),
                  )
                }
              >
                {t('catalog.deleteCategory')}
              </Button>
              <Button variant="secondary" onClick={() => setDeleting(null)}>
                {t('catalog.cancel')}
              </Button>
            </>
          }
        >
          {action.error ? <ErrorMessage title={catalogError(t, action.error)} /> : null}
        </Dialog>
      ) : null}
    </div>
  );
}

function RenameDialog({
  store,
  category,
  onClose,
  onSaved,
}: {
  store: Store;
  category: Category;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const action = useAction();
  const [name, setName] = useState<Text>(category.name);
  return (
    <Dialog
      title={t('catalog.renameTitle')}
      closeLabel={t('catalog.close')}
      onClose={onClose}
      footer={
        <>
          <Button
            loading={action.busy === 'save'}
            onClick={() =>
              void action.run('save', async () => {
                await api.seller.updateCategory(store.storeId, category.categoryId, category.version ?? 0, {
                  name: compact(name) ?? {},
                  ...(category.parentId ? { parentId: category.parentId } : {}),
                });
                await onSaved();
              })
            }
          >
            {t('catalog.save')}
          </Button>
          <Button variant="secondary" onClick={onClose}>
            {t('catalog.cancel')}
          </Button>
        </>
      }
    >
      <CatalogFeedback action={action} />
      <LocalizedInputs
        label={t('catalog.categoryName')}
        value={name}
        maxLength={80}
        error={fieldError(t, action.error, 'name')}
        onChange={setName}
      />
    </Dialog>
  );
}
