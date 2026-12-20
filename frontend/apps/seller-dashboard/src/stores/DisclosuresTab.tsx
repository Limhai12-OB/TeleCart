import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { ScrollText } from 'lucide-react';
import type { Store, StoreDisclosures } from '@telecart/api-client';
import { useTranslation } from '@telecart/i18n';
import {
  Alert,
  Button,
  Card,
  Checkbox,
  FormActions,
  List,
  ListRow,
  LoadingIndicator,
  StatusBadge,
  TextField,
  toneFor,
} from '@telecart/ui';
import { api } from '../api';
import { useAuth } from '../auth/useAuth';
import { errorText, fieldError } from '../auth/errors';
import { useAction } from './actions';
import { ActionFeedback } from './hooks';
import { LoadError } from './LoadError';
import { useFormGuard } from './unsaved';
import { useRetry } from './useRetry';
import { LocalizedInputs } from './catalog/common';
import { compact, type Text } from './catalog/format';

/**
 * Store disclosures (RD-K04): completeness is computed by the server from existing settings plus
 * these fields; legal approval is a separate TeleCart gate that the seller cannot set.
 */
export function DisclosuresTab({ store }: { store: Store }) {
  const { t } = useTranslation();
  const { handleAuthError } = useAuth();
  const action = useAction();
  const [view, setView] = useState<StoreDisclosures | null>(null);
  const [error, setError] = useState<unknown>(null);
  const { attempt, retry } = useRetry(setError);
  const [form, setForm] = useState({
    publicSellerName: '',
    privacyNotice: {} as Text,
    terms: {} as Text,
    showRegistration: false,
  });
  const saved = useFormGuard(form);

  useEffect(() => {
    let active = true;
    api.seller
      .disclosures(store.storeId)
      .then((d) => {
        if (!active) return;
        setView(d);
        const loaded = {
          publicSellerName: d.publicSellerName ?? '',
          privacyNotice: d.privacyNotice ?? {},
          terms: d.terms ?? {},
          showRegistration: d.showRegistration,
        };
        setForm(loaded);
        saved(loaded);
      })
      .catch((e: unknown) => {
        if (active && !handleAuthError(e)) setError(e);
      });
    return () => {
      active = false;
    };
  }, [store.storeId, handleAuthError, attempt, saved]);

  if (error) return <LoadError message={errorText(t, error)} onRetry={retry} />;
  if (!view) return <LoadingIndicator label={t('auth.common.loading')} />;
  const readOnly = store.status === 'CLOSED';
  const registration = view.sections.find((s) => s.code === 'BUSINESS_REGISTRATION');
  const identityMissing = view.sections.some((s) => s.code === 'SELLER_IDENTITY' && s.state === 'INCOMPLETE');

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!view) return;
    await action.run(
      'save',
      async () => {
        setView(
          await api.seller.updateDisclosures(store.storeId, view.version, {
            ...(form.publicSellerName.trim() ? { publicSellerName: form.publicSellerName.trim() } : {}),
            privacyNotice: compact(form.privacyNotice),
            terms: compact(form.terms),
            showRegistration: form.showRegistration,
          }),
        );
        saved(form);
      },
      { success: t('disclosure.saved'), label: `${t('disclosure.save')}: ${store.name}` },
    );
  }

  return (
    <div className="tc-stack tc-stack--lg">
      <ActionFeedback action={action} />
      <Card
        title={t('disclosure.sectionsTitle')}
        icon={ScrollText}
        subtitle={t('disclosure.text')}
        actions={
          <StatusBadge tone={toneFor(view.legalStatus)}>
            {t(`disclosure.legalStates.${view.legalStatus}`)}
          </StatusBadge>
        }
      >
        <List label={t('disclosure.sectionsTitle')}>
          {view.sections.map((s) => (
            <ListRow
              key={s.code}
              title={t(`disclosure.sections.${s.code}`)}
              trailing={
                <StatusBadge tone={toneFor(s.state)}>{t(`disclosure.states.${s.state}`)}</StatusBadge>
              }
            />
          ))}
        </List>
        <Alert
          tone={
            view.legalStatus === 'APPROVED'
              ? 'success'
              : view.legalStatus === 'INCOMPLETE'
                ? 'warning'
                : 'info'
          }
          title={t(`disclosure.legal.${view.legalStatus}`)}
        />
        {identityMissing ? (
          <p className="app-muted">
            <Link to="/verification">{t('disclosure.profileMissing')}</Link>
          </p>
        ) : null}
      </Card>
      <Card title={t('disclosure.title')} icon={ScrollText}>
        <form className="tc-stack" onSubmit={(e) => void save(e)} noValidate>
          <TextField
            label={t('disclosure.publicName')}
            hint={t('disclosure.publicNameHint')}
            value={form.publicSellerName}
            maxLength={160}
            disabled={readOnly}
            error={fieldError(t, action.error, 'publicSellerName')}
            onChange={(e) => setForm({ ...form, publicSellerName: e.target.value })}
          />
          <LocalizedInputs
            label={t('disclosure.privacy')}
            value={form.privacyNotice}
            multiline
            maxLength={4000}
            disabled={readOnly}
            onChange={(privacyNotice) => setForm({ ...form, privacyNotice })}
          />
          <LocalizedInputs
            label={t('disclosure.terms')}
            value={form.terms}
            multiline
            maxLength={4000}
            disabled={readOnly}
            onChange={(terms) => setForm({ ...form, terms })}
          />
          {registration && registration.state !== 'NOT_APPLICABLE' ? (
            <Checkbox
              label={t('disclosure.showRegistration')}
              checked={form.showRegistration}
              disabled={readOnly}
              onChange={(e) => setForm({ ...form, showRegistration: e.target.checked })}
            />
          ) : null}
          {!readOnly ? (
            <FormActions>
              <Button type="submit" disabled={action.running} loading={action.busy === 'save'}>
                {t('disclosure.save')}
              </Button>
            </FormActions>
          ) : null}
        </form>
      </Card>
    </div>
  );
}
