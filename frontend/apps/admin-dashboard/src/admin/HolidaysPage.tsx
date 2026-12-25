import { useCallback, useEffect, useRef, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { ApiError } from '@telecart/api-client';
import { formatDate, formatDateTime, useTranslation } from '@telecart/i18n';
import {
  Alert,
  Button,
  DataTable,
  EmptyState,
  ErrorMessage,
  LoadingIndicator,
  PageHeader,
  Select,
  StatusBadge,
  TextField,
} from '@telecart/ui';
import { adminRequest } from '../api';
import { errorText } from '../auth/errors';
import { useAdminAuth } from '../auth/useAdminAuth';
import { AdminFeedback } from './hooks';
import { RowTitle } from './review';
import { useAdminAction } from './useAdminAction';
import {
  NAME_MAX,
  SOURCE_MAX,
  cambodiaYear,
  checkHoliday,
  yearNotConfigured,
  yearOptions,
  type PublicHolidayCalendar,
} from './holidayLogic';

const LIST = '/admin/public-holidays';

/** One Idempotency-Key per input; the same input sent again after no answer is applied once. */
function useKeys() {
  const keys = useRef(new Map<string, string>());
  return {
    keyFor: (fingerprint: string) => {
      const saved = keys.current.get(fingerprint);
      if (saved) return saved;
      const key = crypto.randomUUID();
      keys.current.set(fingerprint, key);
      return key;
    },
    answered: (fingerprint: string, e?: unknown) => {
      if (e === undefined || (e instanceof ApiError && e.kind === 'problem' && (e.status ?? 0) < 500))
        keys.current.delete(fingerprint);
    },
  };
}

/**
 * PROMPT-017.1 official public holidays (RD-V06, OI-101): refund initiation targets count Monday to
 * Friday in Cambodia, excluding the holidays configured here. A change makes a new calendar version
 * and never moves deadlines already set. Every change asks for a recent authenticator confirmation.
 */
export function HolidaysPage() {
  const { t, i18n } = useTranslation();
  const { handleAuthError } = useAdminAuth();
  const action = useAdminAction();
  const keys = useKeys();
  const [year, setYear] = useState(() => cambodiaYear());
  const [attempt, setAttempt] = useState(0);
  // One result per year and attempt: a late answer for another year is never shown.
  const loadKey = `${year}:${attempt}`;
  const [result, setResult] = useState<{ key: string; calendar?: PublicHolidayCalendar; error?: unknown }>({
    key: '',
  });
  const current = result.key === loadKey ? result : null;
  const calendar = current?.calendar ?? null;
  const loadError = current?.error ?? null;
  const setCalendar = (c: PublicHolidayCalendar) => setResult({ key: loadKey, calendar: c });
  const [form, setForm] = useState({ date: '', nameEn: '', nameKm: '', sourceReference: '' });
  const [submitted, setSubmitted] = useState(false);
  const check = checkHoliday(form, year);

  useEffect(() => {
    let active = true;
    const key = `${year}:${attempt}`;
    adminRequest<PublicHolidayCalendar>('GET', `${LIST}?year=${year}`)
      .then((c) => active && setResult({ key, calendar: c }))
      .catch((e: unknown) => {
        if (active && !handleAuthError(e)) setResult({ key, error: e });
      });
    return () => {
      active = false;
    };
  }, [year, attempt, handleAuthError]);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  /** Sends one change; a stale answer of another year is ignored. */
  const mutate = (
    name: string,
    fingerprint: string,
    send: (key: string) => Promise<PublicHolidayCalendar>,
    success: string,
    label: string,
    after?: () => void,
  ) =>
    void action.run(
      name,
      async (isCurrent) => {
        try {
          const updated = await send(keys.keyFor(fingerprint));
          keys.answered(fingerprint);
          if (isCurrent() && updated.year === year) {
            setCalendar(updated);
            after?.();
          }
        } catch (e) {
          keys.answered(fingerprint, e);
          if (e instanceof ApiError && e.code === 'VERSION_CONFLICT') retry();
          throw e;
        }
      },
      { success, label },
    );

  const add = () => {
    setSubmitted(true);
    if (!check.body) return;
    const body = check.body;
    mutate(
      'add',
      `add:${JSON.stringify(body)}`,
      (key) => adminRequest<PublicHolidayCalendar>('POST', LIST, body, key),
      t('holiday.added'),
      `${t('holiday.add')}: ${body.date} ${body.nameEn}`,
      () => {
        setForm({ date: '', nameEn: '', nameKm: '', sourceReference: '' });
        setSubmitted(false);
      },
    );
  };

  const remove = (holidayId: string, label: string) =>
    mutate(
      `remove:${holidayId}`,
      `remove:${holidayId}`,
      (key) =>
        adminRequest<PublicHolidayCalendar>(
          'POST',
          `${LIST}/${encodeURIComponent(holidayId)}/removal`,
          {},
          key,
        ),
      t('holiday.removed'),
      `${t('holiday.remove')}: ${label}`,
    );

  const configure = (configured: boolean) => {
    if (!calendar) return;
    const body = { configured, expectedVersion: calendar.version };
    mutate(
      'configure',
      `configure:${year}:${JSON.stringify(body)}`,
      (key) => adminRequest<PublicHolidayCalendar>('PUT', `/admin/public-holiday-years/${year}`, body, key),
      t(configured ? 'holiday.markedConfigured' : 'holiday.markedNotConfigured'),
      `${t(configured ? 'holiday.markConfigured' : 'holiday.markNotConfigured')}: ${year}`,
    );
  };

  const field = (name: keyof typeof form) => ({
    value: form[name],
    disabled: action.locked,
    onChange: (e: { target: { value: string } }) => setForm((f) => ({ ...f, [name]: e.target.value })),
  });
  const err = (name: keyof typeof check.errors, max?: number) => {
    const code = submitted ? check.errors[name] : undefined;
    return code ? t(`holiday.error.${name}_${code}`, { year, max }) : undefined;
  };

  return (
    <div className="tc-stack tc-stack--lg">
      <PageHeader title={t('holiday.title')} description={t('holiday.text')} />
      <Select
        label={t('holiday.year')}
        value={String(year)}
        disabled={action.locked}
        onChange={(e) => {
          action.reset();
          setYear(Number(e.target.value));
          setSubmitted(false);
        }}
        options={yearOptions(cambodiaYear()).map((y) => ({ value: String(y), label: String(y) }))}
      />
      <AdminFeedback action={action} />
      {loadError ? (
        <ErrorMessage
          title={errorText(t, loadError)}
          action={
            <Button variant="secondary" size="sm" onClick={retry}>
              {t('auth.common.retry')}
            </Button>
          }
        />
      ) : !calendar ? (
        <LoadingIndicator label={t('auth.common.loading')} />
      ) : (
        <section className="tc-stack" aria-labelledby="holiday-year-title" data-testid="holiday-calendar">
          <div className="admin-detail__header">
            <h2 id="holiday-year-title">{t('holiday.yearTitle', { year: calendar.year })}</h2>
            <StatusBadge tone={calendar.configured ? 'success' : 'warning'}>
              {t(calendar.configured ? 'holiday.configured' : 'holiday.notConfigured')}
            </StatusBadge>
          </div>
          {yearNotConfigured(calendar) ? (
            <Alert tone="warning" title={t('holiday.warningTitle', { year: calendar.year })}>
              <p data-testid="holiday-year-warning">{t('holiday.warningText')}</p>
            </Alert>
          ) : (
            <p className="app-muted">
              {calendar.configuredAt
                ? t('holiday.configuredAt', { time: formatDateTime(calendar.configuredAt, i18n.language) })
                : null}
            </p>
          )}
          <p className="app-muted">
            {t('holiday.version', { version: calendar.calendarVersion })} {t('holiday.deadlinesKept')}
          </p>
          {calendar.holidays.length === 0 ? (
            <div className="admin-empty">
              <EmptyState title={t('holiday.empty')} icon={CalendarDays} />
            </div>
          ) : (
            <DataTable
              caption={t('holiday.listCaption', { year: calendar.year })}
              rows={[...calendar.holidays].sort((a, b) => a.date.localeCompare(b.date))}
              rowKey={(h) => h.holidayId}
              columns={[
                {
                  key: 'date',
                  header: t('holiday.date'),
                  render: (h) => formatDate(`${h.date}T05:00:00Z`, i18n.language),
                },
                {
                  key: 'name',
                  header: t('holiday.name'),
                  render: (h) => <RowTitle title={h.nameEn} meta={h.nameKm} />,
                },
                { key: 'source', header: t('holiday.source'), render: (h) => h.sourceReference },
                {
                  key: 'remove',
                  header: t('holiday.actions'),
                  render: (h) => (
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={action.deciding && action.busy !== `remove:${h.holidayId}`}
                      loading={action.busy === `remove:${h.holidayId}`}
                      aria-label={t('holiday.removeNamed', { name: h.nameEn, date: h.date })}
                      onClick={() => remove(h.holidayId, `${h.date} ${h.nameEn}`)}
                    >
                      {t('holiday.remove')}
                    </Button>
                  ),
                },
              ]}
            />
          )}
          <form
            className="admin-decision tc-stack"
            aria-labelledby="holiday-add-title"
            noValidate
            data-testid="holiday-form"
            onSubmit={(e) => {
              e.preventDefault();
              add();
            }}
          >
            <h3 id="holiday-add-title">{t('holiday.addTitle')}</h3>
            <TextField
              label={t('holiday.date')}
              type="date"
              min={`${year}-01-01`}
              max={`${year}-12-31`}
              required
              error={err('date')}
              {...field('date')}
            />
            <TextField
              label={t('holiday.nameEn')}
              required
              maxLength={NAME_MAX}
              error={err('nameEn', NAME_MAX)}
              {...field('nameEn')}
            />
            <TextField
              label={t('holiday.nameKm')}
              optionalLabel={t('holiday.optional')}
              lang="km"
              maxLength={NAME_MAX}
              error={err('nameKm', NAME_MAX)}
              {...field('nameKm')}
            />
            <TextField
              label={t('holiday.sourceReference')}
              hint={t('holiday.sourceHint')}
              required
              maxLength={SOURCE_MAX}
              error={err('sourceReference', SOURCE_MAX)}
              {...field('sourceReference')}
            />
            <div className="admin-actions admin-actions--start">
              <Button
                type="submit"
                loading={action.busy === 'add'}
                disabled={action.deciding && action.busy !== 'add'}
                data-testid="holiday-add"
              >
                {t('holiday.add')}
              </Button>
            </div>
          </form>
          <div className="admin-actions admin-actions--start">
            {calendar.configured ? (
              <Button
                variant="secondary"
                loading={action.busy === 'configure'}
                disabled={action.deciding && action.busy !== 'configure'}
                onClick={() => configure(false)}
              >
                {t('holiday.markNotConfigured')}
              </Button>
            ) : (
              <Button
                loading={action.busy === 'configure'}
                disabled={action.deciding && action.busy !== 'configure'}
                onClick={() => configure(true)}
                data-testid="holiday-mark-configured"
              >
                {t('holiday.markConfigured')}
              </Button>
            )}
          </div>
          <p className="app-muted">{t('holiday.mfaNote')}</p>
        </section>
      )}
    </div>
  );
}
