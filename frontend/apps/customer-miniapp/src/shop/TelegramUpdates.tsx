import { useEffect, useState } from 'react';
import { BellRing } from 'lucide-react';
import type { CustomerNotificationPermission } from '@telecart/api-client';
import { useTranslation } from '@telecart/i18n';
import { Button } from '@telecart/ui';
import { api } from '../api';
import { useCustomer } from '../customer/useCustomer';
import { writeAccess } from './progressLogic';

/**
 * RD-T01 optional Telegram order updates. Asked once, after the customer's first order request, only
 * when the server says the app may ask (`mayPrompt`) and this Telegram client has its own write-access
 * prompt. "Not now" is recorded as a refusal and the app never asks again by itself. Nothing here
 * blocks ordering: a failure only shows an inline note.
 */
export function UpdatesPrompt() {
  const { t } = useTranslation();
  const { webApp } = useCustomer();
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<'allowed' | 'declined' | 'failed' | null>(null);

  useEffect(() => {
    if (!writeAccess(webApp)) return undefined;
    let active = true;
    api.customer
      .notificationPermission()
      .then((p) => {
        if (active && p?.mayPrompt === true) setVisible(true);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [webApp]);

  const save = (decision: 'ALLOWED' | 'DECLINED') =>
    api.customer
      .updateNotificationPermission(decision)
      .then(() => setResult(decision === 'ALLOWED' ? 'allowed' : 'declined'))
      .catch(() => setResult('failed'))
      .finally(() => setBusy(false));

  const allow = () => {
    const request = writeAccess(webApp);
    if (!request || busy) return;
    setBusy(true);
    try {
      request((allowed) => void save(allowed ? 'ALLOWED' : 'DECLINED'));
    } catch {
      setBusy(false);
      setResult('failed');
    }
  };

  const notNow = () => {
    if (busy) return;
    setBusy(true);
    void save('DECLINED');
  };

  if (result)
    return (
      <p className="mini-muted" role="status">
        {t(`order016c.notify.${result}`)}
      </p>
    );
  if (!visible) return null;
  return (
    <section className="mini-card mini-notify" aria-labelledby="notify-title" data-testid="updates-prompt">
      <h2 id="notify-title" className="mini-section-title">
        <BellRing size={18} aria-hidden="true" /> {t('order016c.notify.promptTitle')}
      </h2>
      <p>{t('order016c.notify.promptText')}</p>
      <div className="mini-actions-row">
        <Button loading={busy} onClick={allow}>
          {t('order016c.notify.allow')}
        </Button>
        <Button variant="secondary" disabled={busy} onClick={notNow}>
          {t('order016c.notify.notNow')}
        </Button>
      </div>
    </section>
  );
}

/** My orders: turn transactional Telegram updates on (Telegram's prompt first) or off. */
export function UpdatesToggle() {
  const { t } = useTranslation();
  const { webApp } = useCustomer();
  const [permission, setPermission] = useState<CustomerNotificationPermission | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api.customer
      .notificationPermission()
      .then((p) => {
        if (active && p && typeof p.status === 'string') setPermission(p);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  if (!permission) return null;
  const on = permission.status === 'ALLOWED';
  const request = writeAccess(webApp);
  const unavailable = !on && !request;

  const update = (decision: 'ALLOWED' | 'TURNED_OFF') =>
    api.customer
      .updateNotificationPermission(decision)
      .then((p) => setPermission(p))
      .catch(() => setProblem(t('order016c.notify.saveFailed')))
      .finally(() => setBusy(false));

  const toggle = () => {
    if (busy) return;
    setProblem(null);
    if (on) {
      setBusy(true);
      void update('TURNED_OFF');
      return;
    }
    if (!request) return;
    setBusy(true);
    try {
      // Telegram asks the customer; only a "yes" turns messages on.
      request((allowed) => {
        if (allowed) void update('ALLOWED');
        else setBusy(false);
      });
    } catch {
      setBusy(false);
      setProblem(t('order016c.notify.saveFailed'));
    }
  };

  return (
    <section className="mini-card mini-notify" aria-labelledby="updates-title" data-testid="updates-toggle">
      <h2 id="updates-title" className="mini-section-title">
        {t('order016c.notify.toggleTitle')}
      </h2>
      <label className="mini-switch">
        <input
          type="checkbox"
          role="switch"
          checked={on}
          disabled={busy || unavailable}
          aria-describedby="updates-text"
          onChange={toggle}
        />
        <span>{t('order016c.notify.toggle')}</span>
        <strong aria-hidden="true">{t(on ? 'order016c.notify.on' : 'order016c.notify.off')}</strong>
      </label>
      <p id="updates-text" className="mini-muted">
        {t('order016c.notify.toggleText')}
      </p>
      {permission.status === 'BLOCKED' ? <p role="status">{t('order016c.notify.blocked')}</p> : null}
      {unavailable ? <p className="mini-muted">{t('order016c.notify.unavailable')}</p> : null}
      {problem ? (
        <p className="tc-field__error" role="alert">
          {problem}
        </p>
      ) : null}
    </section>
  );
}
