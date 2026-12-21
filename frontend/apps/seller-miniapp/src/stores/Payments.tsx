import { useState, type FormEvent } from 'react';
import { CreditCard } from 'lucide-react';
import { Alert, Button, Checkbox, LoadingIndicator, StatusBadge, TextField } from '@telecart/ui';
import { useTranslation } from '@telecart/i18n';
import type { PaymentSettings } from '@telecart/api-client';
import { api } from '../api';
import { usePasswordConfirmation } from '../reauthContext';
import { ActionResult, LoadFailed } from '../shared';
import { useAction, useLoad, useUnsavedChanges } from '../lib';
import { StoreGate } from './StoreGate';

type Method = PaymentSettings['methods'][number];
const CASH = ['CASH_ON_DELIVERY', 'CASH_ON_PICKUP'] as const;

const statusTone = (status: Method['status']) =>
  status === 'ACTIVE'
    ? 'success'
    : status === 'PENDING_REVIEW'
      ? 'warning'
      : status === 'TEMPORARILY_DISABLED'
        ? 'danger'
        : 'neutral';

function find(settings: PaymentSettings, method: string): Method {
  return (
    settings.methods.find((m) => m.method === method) ?? {
      method: method as Method['method'],
      enabled: false,
      status: 'DISABLED',
      version: 0,
    }
  );
}

function MethodStatus({ method }: { method: Method }) {
  const { t } = useTranslation();
  return <StatusBadge tone={statusTone(method.status)}>{t(`payments.status.${method.status}`)}</StatusBadge>;
}

/**
 * Payment settings (PROMPT-014B batch F; FR-PAY-001..005, RD-J01..J08). Every change needs a recent
 * password confirmation on the server. Online methods stay unavailable to customers until TeleCart
 * has verified ownership of exactly the details reviewed (S-1); entering details never activates
 * them. KHQR images and ownership evidence are uploaded on the seller website (RD-N01).
 */
function PaymentsFor({ storeId }: { storeId: string }) {
  const { t } = useTranslation();
  const confirm = usePasswordConfirmation();
  const settings = useLoad(() => api.seller.payments(storeId), `payments:${storeId}`);
  const cash = useAction();
  const bank = useAction();
  const khqr = useAction();
  const [details, setDetails] = useState({ accountName: '', bankName: '', accountNumber: '' });
  const [editing, setEditing] = useState(false);
  useUnsavedChanges(editing && (details.accountName !== '' || details.accountNumber !== ''));

  if (settings.failed) return <LoadFailed onRetry={settings.reload} />;
  if (!settings.data) return <LoadingIndicator label={t('dashboard.loading')} />;
  const data = settings.data;
  const transfer = find(data, 'BANK_TRANSFER');
  const qr = find(data, 'KHQR');

  const toggleCash = (method: string, enabled: boolean) => {
    const current = find(data, method);
    void cash
      .run(
        method,
        () => confirm(() => api.seller.updatePayment(storeId, method, current.version, { enabled })),
        t('common.saved'),
      )
      .then((s) => s && settings.replace(s));
  };

  const saveBank = async (event: FormEvent) => {
    event.preventDefault();
    const saved = await bank.run(
      'bank',
      () =>
        confirm(() =>
          api.seller.updatePayment(storeId, 'BANK_TRANSFER', transfer.version, {
            enabled: true,
            accountName: details.accountName.trim(),
            bankName: details.bankName.trim(),
            accountNumber: details.accountNumber.replace(/\s+/g, ''),
          }),
        ),
      t('payments.bankSaved'),
    );
    if (saved) {
      settings.replace(saved);
      setEditing(false);
      setDetails({ accountName: '', bankName: '', accountNumber: '' });
    }
  };

  const disable = (method: Method, action: typeof bank) =>
    void action
      .run(
        method.method,
        () =>
          confirm(() => api.seller.updatePayment(storeId, method.method, method.version, { enabled: false })),
        t('common.saved'),
      )
      .then((s) => s && settings.replace(s));

  return (
    <div className="mini-stack">
      <section className="mini-intro">
        <span className="mini-intro__icon" aria-hidden="true">
          <CreditCard size={24} />
        </span>
        <h1>{t('nav.payments')}</h1>
        <p>{t('payments.intro')}</p>
      </section>

      <section className="mini-card mini-form" aria-labelledby="cash-title">
        <h2 id="cash-title" className="mini-section-title">
          {t('payments.cashTitle')}
        </h2>
        <ActionResult action={cash} />
        {CASH.map((method) => {
          const current = find(data, method);
          return (
            <div key={method} className="mini-toggle-row">
              <Checkbox
                label={t(`payments.method.${method}`)}
                checked={current.enabled}
                disabled={cash.running}
                onChange={(e) => toggleCash(method, e.currentTarget.checked)}
              />
              <MethodStatus method={current} />
            </div>
          );
        })}
        <p className="mini-muted">{t('payments.cashNote')}</p>
      </section>

      <section className="mini-card mini-form" aria-labelledby="bank-title">
        <div className="mini-toggle-row">
          <h2 id="bank-title" className="mini-section-title">
            {t('payments.method.BANK_TRANSFER')}
          </h2>
          <MethodStatus method={transfer} />
        </div>
        <ActionResult action={bank} />
        {transfer.accountNumberMasked ? (
          <dl className="mini-facts">
            <div>
              <dt>{t('payments.accountName')}</dt>
              <dd>{transfer.accountName}</dd>
            </div>
            <div>
              <dt>{t('payments.bankName')}</dt>
              <dd>{transfer.bankName}</dd>
            </div>
            <div>
              <dt>{t('payments.accountNumber')}</dt>
              <dd>{transfer.accountNumberMasked}</dd>
            </div>
          </dl>
        ) : null}
        {transfer.status === 'PENDING_REVIEW' ? (
          <Alert tone="info" title={t('payments.reviewTitle')}>
            <p>{t('payments.reviewText')}</p>
          </Alert>
        ) : null}
        {editing ? (
          <form className="mini-form" onSubmit={(e) => void saveBank(e)} noValidate>
            <TextField
              label={t('payments.accountName')}
              required
              maxLength={120}
              autoComplete="off"
              value={details.accountName}
              error={bank.fields.accountName}
              onChange={(e) => {
                const value = e.currentTarget.value;
                setDetails((d) => ({ ...d, accountName: value }));
              }}
            />
            <TextField
              label={t('payments.bankName')}
              required
              maxLength={120}
              autoComplete="off"
              value={details.bankName}
              error={bank.fields.bankName}
              onChange={(e) => {
                const value = e.currentTarget.value;
                setDetails((d) => ({ ...d, bankName: value }));
              }}
            />
            <TextField
              label={t('payments.accountNumber')}
              required
              inputMode="numeric"
              autoComplete="off"
              maxLength={32}
              value={details.accountNumber}
              error={bank.fields.accountNumber}
              onChange={(e) => {
                const value = e.currentTarget.value;
                setDetails((d) => ({ ...d, accountNumber: value }));
              }}
            />
            <p className="mini-muted">{t('payments.bankNote')}</p>
            <Button type="submit" block loading={bank.busy === 'bank'}>
              {t('payments.saveBank')}
            </Button>
            <Button variant="ghost" onClick={() => setEditing(false)}>
              {t('reauth.cancel')}
            </Button>
          </form>
        ) : (
          <div className="mini-actions mini-actions--start">
            <Button variant="secondary" onClick={() => setEditing(true)}>
              {transfer.accountNumberMasked ? t('payments.changeBank') : t('payments.addBank')}
            </Button>
            {transfer.enabled ? (
              <Button
                variant="ghost"
                loading={bank.busy === 'BANK_TRANSFER'}
                onClick={() => disable(transfer, bank)}
              >
                {t('payments.turnOff')}
              </Button>
            ) : null}
          </div>
        )}
        <p className="mini-muted">{t('payments.evidenceOnWebsite')}</p>
      </section>

      <section className="mini-card mini-form" aria-labelledby="khqr-title">
        <div className="mini-toggle-row">
          <h2 id="khqr-title" className="mini-section-title">
            {t('payments.method.KHQR')}
          </h2>
          <MethodStatus method={qr} />
        </div>
        <ActionResult action={khqr} />
        <p>{qr.khqrImageId ? t('payments.khqrSet') : t('payments.khqrMissing')}</p>
        {qr.enabled ? (
          <Button variant="ghost" loading={khqr.busy === 'KHQR'} onClick={() => disable(qr, khqr)}>
            {t('payments.turnOff')}
          </Button>
        ) : null}
      </section>
    </div>
  );
}

export function Payments() {
  return <StoreGate>{(storeId) => <PaymentsFor storeId={storeId} />}</StoreGate>;
}
