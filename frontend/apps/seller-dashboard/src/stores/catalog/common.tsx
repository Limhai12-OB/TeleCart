import { useTranslation } from '@telecart/i18n';
import { Alert, ErrorMessage, FormGrid, TextArea, TextField } from '@telecart/ui';
import { catalogError, type Limit } from './format';
import type { Action } from '../actions';

export type { Text } from './format';
import type { Text } from './format';

export function CatalogFeedback({ action, limit }: { action: Action; limit?: Limit }) {
  const { t } = useTranslation();
  return (
    <>
      {action.error ? <ErrorMessage title={catalogError(t, action.error, limit)} /> : null}
      {action.notice ? <Alert tone="success" title={action.notice} /> : null}
    </>
  );
}

/** One field per language, Khmer first (FR-LOC). */
export function LocalizedInputs({
  label,
  value,
  onChange,
  multiline,
  maxLength,
  disabled,
  error,
}: {
  label: string;
  value: Text;
  onChange: (v: Text) => void;
  multiline?: boolean;
  maxLength: number;
  disabled?: boolean;
  error?: string;
}) {
  const { t } = useTranslation();
  return (
    <FormGrid>
      {(['km', 'en'] as const).map((lang, i) => {
        const fieldLabel = `${label} (${t(`lang.${lang}`)})`;
        const common = {
          label: fieldLabel,
          maxLength,
          value: value[lang] ?? '',
          disabled,
          error: i === 0 ? error : undefined,
        };
        return multiline ? (
          <TextArea
            key={lang}
            {...common}
            rows={4}
            onChange={(e) => onChange({ ...value, [lang]: e.target.value })}
          />
        ) : (
          <TextField
            key={lang}
            {...common}
            onChange={(e) => onChange({ ...value, [lang]: e.target.value })}
          />
        );
      })}
    </FormGrid>
  );
}
