import { useEffect, useState, type FormEvent } from 'react';
import { BellRing, CheckCircle2, MessageCircle, Phone, Send, ShieldCheck } from 'lucide-react';
import { ApiError, type BotLinkStatus, type SellerAccount } from '@telecart/api-client';
import { useTranslation } from '@telecart/i18n';
import {
  Alert,
  Button,
  Card,
  FormActions,
  LoadingIndicator,
  PageHeader,
  StatusBadge,
  TextField,
  type StatusTone,
} from '@telecart/ui';
import { api } from '../api';
import { useAuth } from '../auth/useAuth';
import { errorText, fieldError } from '../auth/errors';
import { ActionFeedback } from './hooks';
import { BusinessProfileCard } from './BusinessProfileCard';
import { useAction } from './actions';
import { LoadError } from './LoadError';
import { useRetry } from './useRetry';

const STATUS_TONE: Record<string, StatusTone> = {
  NOT_SUBMITTED: 'neutral',
  PENDING_REVIEW: 'info',
  APPROVED: 'success',
  REJECTED: 'danger',
  REVOKED: 'danger',
};

/** SCR-SEL-006 to SCR-SEL-008 and SCR-SEL-043: verification (FR-ONB-001 to FR-ONB-005) and bot notifications. */
export function VerificationPage() {
  const { t } = useTranslation();
  const { handleAuthError } = useAuth();
  const action = useAction();
  const [account, setAccount] = useState<SellerAccount | null>(null);
  const [bot, setBot] = useState<BotLinkStatus | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const { attempt, retry } = useRetry(setLoadError);
  const [phone, setPhone] = useState('');
  const [challenge, setChallenge] = useState<string | null>(null);
  const [phoneLink, setPhoneLink] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [phoneUnavailable, setPhoneUnavailable] = useState(false);
  const [linkOpened, setLinkOpened] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([api.seller.account(), api.seller.botLink()])
      .then(([a, b]) => {
        if (!active) return;
        setAccount(a);
        setBot(b);
      })
      .catch((e: unknown) => {
        if (active && !handleAuthError(e)) setLoadError(e);
      });
    return () => {
      active = false;
    };
  }, [handleAuthError, attempt]);

  async function reload() {
    const [a, b] = await Promise.all([api.seller.account(), api.seller.botLink()]);
    setAccount(a);
    setBot(b);
  }

  if (loadError) {
    return (
      <div className="tc-stack tc-stack--lg">
        <PageHeader title={t('verify.title')} />
        <LoadError message={errorText(t, loadError)} onRetry={retry} />
      </div>
    );
  }
  if (!account || !bot) return <LoadingIndicator label={t('auth.common.loading')} />;

  const locked = account.verification === 'PENDING_REVIEW' || account.verification === 'APPROVED';
  const canSubmit =
    account.telegramVerified &&
    account.phoneVerified &&
    (account.verification === 'NOT_SUBMITTED' ||
      account.verification === 'REJECTED' ||
      account.verification === 'REVOKED');

  function openDeepLink(kind: 'verify' | 'bot') {
    void action.run(
      kind,
      async () => {
        const link =
          kind === 'verify' ? await api.seller.telegramVerificationLink() : await api.seller.botLinkToken();
        window.open(link.url, '_blank', 'noopener,noreferrer');
        setLinkOpened(true);
      },
      { label: t(kind === 'verify' ? 'verify.telegramButton' : 'verify.botLink') },
    );
  }

  async function startPhone(event: FormEvent) {
    event.preventDefault();
    await action.run(
      'phone',
      async () => {
        try {
          const started = await api.seller.startPhoneVerification(phone);
          setCode('');
          if (started.telegramLink) {
            // RD-K01: the number is shared from the verified Telegram account in the bot.
            setPhoneLink(started.telegramLink);
            window.open(started.telegramLink, '_blank', 'noopener,noreferrer');
          } else {
            setChallenge(started.challengeId);
          }
        } catch (e) {
          if (e instanceof ApiError && e.code === 'PROVIDER_UNAVAILABLE') {
            setPhoneUnavailable(true);
            return;
          }
          throw e;
        }
      },
      { label: t('verify.sendCode') },
    );
  }

  async function confirmPhone(event: FormEvent) {
    event.preventDefault();
    if (!challenge) return;
    await action.run(
      'code',
      async () => {
        setAccount(await api.seller.confirmPhoneVerification(challenge, code.trim()));
        setChallenge(null);
      },
      { success: t('verify.phoneDone'), label: t('verify.confirm') },
    );
  }

  return (
    <div className="tc-stack tc-stack--lg">
      <PageHeader title={t('verify.title')} description={t('verify.description')} />
      <div className="dash-inline">
        <StatusBadge tone={STATUS_TONE[account.verification] ?? 'neutral'}>
          {t(`verify.status.${account.verification}`)}
        </StatusBadge>
      </div>
      {account.verification === 'REJECTED' && account.rejectionReason ? (
        <Alert tone="warning" title={t('verify.rejectedTitle')}>
          <p>{account.rejectionReason}</p>
        </Alert>
      ) : null}
      {account.verification === 'PENDING_REVIEW' ? (
        <Alert tone="info" title={t('verify.pendingText')} />
      ) : null}
      <ActionFeedback action={action} />

      <div className="dash-grid">
        <Card title={t('verify.telegramTitle')} icon={MessageCircle} subtitle={t('verify.telegramText')}>
          {account.telegramVerified ? (
            <div>
              <StatusBadge tone="success">{t('verify.telegramDone')}</StatusBadge>
            </div>
          ) : (
            <div className="tc-stack">
              <FormActions>
                <Button
                  icon={Send}
                  loading={action.busy === 'verify'}
                  disabled={action.running || locked}
                  onClick={() => openDeepLink('verify')}
                >
                  {t('verify.telegramButton')}
                </Button>
              </FormActions>
              {linkOpened ? (
                <FormActions>
                  <Button
                    variant="secondary"
                    disabled={action.running}
                    loading={action.busy === 'reload'}
                    onClick={() => void action.run('reload', reload, { label: t('verify.checkAgain') })}
                  >
                    {t('verify.checkAgain')}
                  </Button>
                </FormActions>
              ) : null}
              <p className="app-muted">{t('verify.telegramHint')}</p>
            </div>
          )}
        </Card>

        <Card title={t('verify.phoneTitle')} icon={Phone} subtitle={t('verify.phoneText')}>
          {account.phoneVerified ? (
            <div>
              <StatusBadge tone="success">{t('verify.phoneDone')}</StatusBadge>
            </div>
          ) : phoneLink ? (
            <div className="tc-stack">
              <Alert tone="info" title={t('verify.phoneShareTitle')}>
                <p>{t('verify.phoneShareText')}</p>
              </Alert>
              <FormActions>
                <Button icon={Send} onClick={() => window.open(phoneLink, '_blank', 'noopener,noreferrer')}>
                  {t('verify.phoneOpenTelegram')}
                </Button>
                <Button
                  variant="secondary"
                  disabled={action.running}
                  loading={action.busy === 'reload'}
                  onClick={() => void action.run('reload', reload, { label: t('verify.checkAgain') })}
                >
                  {t('verify.checkAgain')}
                </Button>
                <Button variant="ghost" onClick={() => setPhoneLink(null)}>
                  {t('auth.common.cancel')}
                </Button>
              </FormActions>
            </div>
          ) : phoneUnavailable ? (
            <Alert tone="info" title={t('verify.phoneUnavailable')} />
          ) : challenge ? (
            <form className="tc-stack" onSubmit={(e) => void confirmPhone(e)} noValidate>
              <TextField
                label={t('verify.code')}
                variant="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
              />
              <div className="auth-actions">
                <FormActions>
                  <Button type="submit" disabled={action.running} loading={action.busy === 'code'}>
                    {t('verify.confirm')}
                  </Button>
                </FormActions>
                <FormActions>
                  <Button variant="ghost" onClick={() => setChallenge(null)}>
                    {t('auth.common.cancel')}
                  </Button>
                </FormActions>
              </div>
            </form>
          ) : (
            <form className="tc-stack" onSubmit={(e) => void startPhone(e)} noValidate>
              <TextField
                label={t('verify.phone')}
                hint={t('verify.phoneHint')}
                type="tel"
                autoComplete="tel"
                value={phone}
                error={fieldError(t, action.error, 'phoneE164')}
                onChange={(e) => setPhone(e.target.value)}
                disabled={locked}
                required
              />
              <FormActions>
                <Button
                  type="submit"
                  loading={action.busy === 'phone'}
                  disabled={action.running || locked || !phone.trim()}
                >
                  {t('verify.sendCode')}
                </Button>
              </FormActions>
            </form>
          )}
        </Card>

        <Card
          title={account.verification === 'APPROVED' ? t('verify.approvedTitle') : t('verify.submitTitle')}
          icon={ShieldCheck}
          subtitle={account.verification === 'APPROVED' ? t('verify.approvedText') : t('verify.submitText')}
        >
          <ul className="dash-checklist">
            <li>
              {account.telegramVerified ? (
                <CheckCircle2 size={18} aria-hidden="true" className="dash-checklist__done" />
              ) : (
                <span className="dash-checklist__todo" aria-hidden="true" />
              )}
              <span>{t('verify.telegramTitle')}</span>
            </li>
            <li>
              {account.phoneVerified ? (
                <CheckCircle2 size={18} aria-hidden="true" className="dash-checklist__done" />
              ) : (
                <span className="dash-checklist__todo" aria-hidden="true" />
              )}
              <span>{t('verify.phoneTitle')}</span>
            </li>
          </ul>
          {account.verification === 'APPROVED' ? (
            <div>
              <StatusBadge tone="success">{t('verify.status.APPROVED')}</StatusBadge>
            </div>
          ) : (
            <FormActions>
              <Button
                disabled={action.running || !canSubmit}
                loading={action.busy === 'submit'}
                onClick={() =>
                  void action.run('submit', async () => setAccount(await api.seller.submitVerification()), {
                    success: t('verify.submitted'),
                    label: t('verify.submit'),
                  })
                }
              >
                {t('verify.submit')}
              </Button>
            </FormActions>
          )}
        </Card>

        <Card title={t('verify.botTitle')} icon={BellRing} subtitle={t('verify.botText')}>
          {bot.linked ? (
            <div className="tc-stack">
              <div>
                <StatusBadge tone="success">{t('verify.botLinked')}</StatusBadge>
              </div>
              <FormActions>
                <Button
                  variant="secondary"
                  disabled={action.running}
                  loading={action.busy === 'unlink'}
                  onClick={() =>
                    void action.run(
                      'unlink',
                      async () => {
                        await api.seller.unlinkBot();
                        setBot(await api.seller.botLink());
                      },
                      { label: t('verify.botUnlink') },
                    )
                  }
                >
                  {t('verify.botUnlink')}
                </Button>
              </FormActions>
            </div>
          ) : (
            <div className="tc-stack">
              <FormActions>
                <Button
                  icon={Send}
                  variant="secondary"
                  disabled={action.running || !account.telegramVerified}
                  loading={action.busy === 'bot'}
                  onClick={() => openDeepLink('bot')}
                >
                  {t('verify.botLink')}
                </Button>
              </FormActions>
              {!account.telegramVerified ? <p className="app-muted">{t('verify.botNeedsTelegram')}</p> : null}
            </div>
          )}
        </Card>
      </div>
      <BusinessProfileCard />
    </div>
  );
}
