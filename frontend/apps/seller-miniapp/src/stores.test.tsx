import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { createI18n, I18nextProvider } from '@telecart/i18n';
import { App } from './App';
import { setAccessToken } from './api';
import { resources } from './locales';
import { SellerSessionProvider } from './session';

vi.mock('qrcode', () => ({ default: { toDataURL: vi.fn(async () => 'data:image/png;base64,AAAA') } }));

// PROMPT-014B: store creation, readiness, switching, password confirmation, sharing and account
// security in the Seller Mini App. All data is synthetic.

const environment = {
  insideTelegram: true,
  platform: 'tdesktop',
  version: '8.0',
  colorScheme: 'light',
  languageCode: 'en',
  startParam: null,
} as const;

type Call = { method: string; path: string; init: RequestInit; body: unknown };
type Answer = [number, unknown?] | Promise<[number, unknown?]>;
type Handler = (method: string, path: string, body: unknown) => Answer | undefined;

const json = (status: number, body?: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json' },
  });

const STORE_A = '0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f4a01';
const STORE_B = '0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f4a02';
const signedIn = {
  state: 'SIGNED_IN',
  accessToken: 'synthetic-access-token-0000000000000000000000',
  expiresAt: '2026-12-21T12:00:00Z',
  idleTimeoutSeconds: 1800,
  sellerId: '00000000-0000-4000-8000-000000000001',
};
const identity = {
  sellerId: signedIn.sellerId,
  username: 'synthetic_seller',
  passwordSet: true,
  recoveryEmailMasked: 's•••@example.test',
  recoveryEmailVerified: true,
  restriction: 'ACTIVE',
  verificationStatus: 'PENDING_REVIEW',
  telegramVerified: true,
  phoneVerified: true,
};
const store = (id: string, name: string, status = 'DRAFT', extra: object = {}) => ({
  storeId: id,
  name,
  slug: name.toLowerCase().replace(/\s+/g, '-'),
  status,
  primaryCurrency: 'USD',
  defaultLanguage: 'en',
  version: 1,
  ...extra,
});
const checklist = {
  ready: false,
  items: [
    { code: 'SELLER_VERIFIED', satisfied: false },
    { code: 'RECOVERY_EMAIL', satisfied: true },
    { code: 'PAYMENT_METHOD', satisfied: false },
    { code: 'LEGAL_APPROVAL', satisfied: false, blockedBy: 'OI-019' },
  ],
};

function server(handler: Handler, base: { stores?: unknown[]; identity?: object } = {}) {
  const calls: Call[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
      const path = String(input).replace(/^.*\/api\/v1/, '');
      const method = init.method ?? 'GET';
      const body = typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
      calls.push({ method, path, init, body });
      const own = handler(method, path, body);
      if (own) {
        const [status, payload] = await own;
        if (status === 0) throw new TypeError('Failed to fetch');
        return json(status, payload);
      }
      if (path === '/seller/telegram-auth/sessions') return json(201, signedIn);
      if (path === '/seller/stores' && method === 'GET') return json(200, { items: base.stores ?? [] });
      if (path === '/seller/quotas')
        return json(200, {
          stores: { counted: (base.stores ?? []).length, limit: 3, overrideApplied: false },
        });
      if (path === '/seller/account/identity') return json(200, base.identity ?? identity);
      if (path === '/seller/account/telegram-sign-in')
        return json(200, { linked: true, passwordSet: true, recoveryEmailVerified: true, canUnlink: true });
      if (/^\/seller\/stores\/[^/]+\/publication-checklist$/.test(path)) return json(200, checklist);
      return json(404, { status: 404, code: 'NOT_FOUND' });
    }),
  );
  return calls;
}

let launch = 0;
async function renderApp(path = '/') {
  const i18n = await createI18n('en', resources);
  render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter initialEntries={[path]}>
        <SellerSessionProvider initData={`query_id=stores-${++launch}&hash=00`}>
          <App telegram={environment} />
        </SellerSessionProvider>
      </MemoryRouter>
    </I18nextProvider>,
  );
}

describe('seller mini app stores', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    setAccessToken(null);
    localStorage.clear();
  });

  it('creates a draft store once, checks the link, and reuses the key after a lost answer', async () => {
    const user = userEvent.setup();
    let attempts = 0;
    let loseFirst: (v: [number, unknown?]) => void = () => undefined;
    const first = new Promise<[number, unknown?]>((resolve) => (loseFirst = resolve));
    const calls = server((method, path) => {
      if (path.startsWith('/seller/store-slug-availability')) {
        const slug = new URLSearchParams(path.split('?')[1]).get('slug');
        return [
          200,
          slug === 'taken-shop'
            ? { available: false, reason: 'SLUG_UNAVAILABLE', slug }
            : { available: true, slug },
        ];
      }
      if (path === '/seller/stores' && method === 'POST') {
        attempts++;
        return attempts === 1 ? first : [201, store(STORE_A, 'Dara Shop')];
      }
      return undefined;
    });
    await renderApp('/stores/new');
    await user.type(await screen.findByLabelText('Store name'), 'Taken Shop');
    expect(await screen.findByText('This link is already taken. Choose another one.')).toBeInTheDocument();
    const create = screen.getByRole('button', { name: 'Create store' });
    expect(create).toBeDisabled();

    const slug = screen.getByLabelText('Store link');
    await user.clear(slug);
    await user.type(slug, 'dara-shop');
    expect(await screen.findByText('This link is available.')).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Riel (KHR)' }));
    await user.dblClick(create); // the second tap arrives while the first request is still open
    expect(attempts).toBe(1);
    loseFirst([0]); // the answer is lost (network)
    expect(await screen.findByText('Check your connection and try again.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Create store' }));

    const posts = calls.filter((c) => c.method === 'POST' && c.path === '/seller/stores');
    expect(posts).toHaveLength(2); // the double tap sent one request; the retry one more
    const keys = posts.map((c) => new Headers(c.init.headers).get('Idempotency-Key'));
    expect(keys[0]).toBeTruthy();
    expect(keys[1]).toBe(keys[0]);
    expect(posts[1]?.body).toEqual({
      name: 'Taken Shop',
      slug: 'dara-shop',
      primaryCurrency: 'KHR',
      defaultLanguage: 'en',
    });
  });

  it('shows readiness from the server: done, to do, under review and waiting for TeleCart', async () => {
    server(
      (method, path) =>
        path === `/seller/stores/${STORE_A}` ? [200, store(STORE_A, 'Dara Shop')] : undefined,
      {
        stores: [{ storeId: STORE_A, name: 'Dara Shop', slug: 'dara-shop', status: 'DRAFT', counted: true }],
      },
    );
    await renderApp();
    expect(await screen.findByRole('heading', { level: 1, name: 'Dara Shop' })).toBeInTheDocument();
    expect(await screen.findByText('1 of 4 requirements met')).toBeInTheDocument();
    expect(screen.getByText('Waiting for TeleCart review')).toBeInTheDocument();
    expect(screen.getByText('Waiting for TeleCart: nothing for you to do yet')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /A payment method customers can use/ })).toHaveAttribute(
      'href',
      '/store/payments',
    );
    expect(screen.queryByRole('link', { name: /TeleCart legal approval/ })).not.toBeInTheDocument();
    expect(
      screen.getByText('Your store can be published when every requirement above is met.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Publish store' })).not.toBeInTheDocument();
    // No invented figures.
    expect(document.body.textContent).not.toMatch(/revenue|\$\s?\d/i);
  });

  it('switches stores without showing the previous store and remembers only the store id', async () => {
    const user = userEvent.setup();
    let releaseA: (v: [number, unknown?]) => void = () => undefined;
    const slowA = new Promise<[number, unknown?]>((resolve) => (releaseA = resolve));
    server(
      (method, path) => {
        if (path === `/seller/stores/${STORE_A}`) return slowA;
        if (path === `/seller/stores/${STORE_B}`) return [200, store(STORE_B, 'Bopha Shop')];
        return undefined;
      },
      {
        stores: [
          { storeId: STORE_A, name: 'Dara Shop', slug: 'dara-shop', status: 'DRAFT', counted: true },
          { storeId: STORE_B, name: 'Bopha Shop', slug: 'bopha-shop', status: 'DRAFT', counted: true },
        ],
      },
    );
    await renderApp();
    await user.selectOptions(await screen.findByLabelText('Store'), STORE_B);
    expect(await screen.findByRole('heading', { level: 1, name: 'Bopha Shop' })).toBeInTheDocument();
    releaseA([200, store(STORE_A, 'Dara Shop')]); // a late answer for the previous store
    await screen.findByText('1 of 4 requirements met');
    expect(screen.queryByRole('heading', { level: 1, name: 'Dara Shop' })).not.toBeInTheDocument();
    expect(localStorage.getItem('telecart.sellerApp.activeStore')).toBe(STORE_B);
    expect(JSON.stringify({ ...localStorage })).not.toContain(signedIn.accessToken);
  });

  it('shows only working destinations: no Store tab without a store, no tab bar on task screens', async () => {
    server(() => undefined);
    await renderApp();
    const nav = await screen.findByRole('navigation', { name: 'Main' });
    expect(
      within(nav)
        .getAllByRole('link')
        .map((a) => a.textContent),
    ).toEqual(['Home', 'Account']);
  });

  it('hides the tab bar on the create screen so nothing covers its button', async () => {
    server(() => undefined);
    await renderApp('/stores/new');
    expect(await screen.findByLabelText('Store name')).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Main' })).not.toBeInTheDocument();
  });

  it('forgets the last opened store on sign-out', async () => {
    const user = userEvent.setup();
    localStorage.setItem('telecart.sellerApp.activeStore', STORE_A);
    server(
      (method, path) => (method === 'DELETE' && path === '/seller/telegram-auth/session' ? [204] : undefined),
      {
        stores: [{ storeId: STORE_A, name: 'Dara Shop', slug: 'dara-shop', status: 'DRAFT', counted: true }],
      },
    );
    await renderApp('/account');
    await user.click(await screen.findByRole('button', { name: 'Sign out of the seller app' }));
    await waitFor(() => expect(localStorage.getItem('telecart.sellerApp.activeStore')).toBeNull());
  });

  it('asks for the password before a payment change, repeats the change once and keeps it under review', async () => {
    const user = userEvent.setup();
    let confirmed = false;
    const calls = server(
      (method, path, body) => {
        if (path === `/seller/stores/${STORE_A}/payment-settings` && method === 'GET')
          return [200, { methods: [] }];
        if (path === `/seller/stores/${STORE_A}/payment-settings/methods/BANK_TRANSFER`) {
          if (!confirmed) return [403, { status: 403, code: 'REAUTHENTICATION_REQUIRED' }];
          return [
            200,
            {
              methods: [
                {
                  method: 'BANK_TRANSFER',
                  enabled: true,
                  status: 'PENDING_REVIEW',
                  accountName: 'SOK DARA',
                  bankName: 'Synthetic Bank',
                  accountNumberMasked: '•••• 2333',
                  version: 1,
                },
              ],
            },
          ];
        }
        if (path === '/seller/auth/reauthentication') {
          if ((body as { password: string }).password !== 'right password 2026')
            return [401, { status: 401, code: 'AUTHENTICATION_FAILED' }];
          confirmed = true;
          return [204];
        }
        return undefined;
      },
      {
        stores: [{ storeId: STORE_A, name: 'Dara Shop', slug: 'dara-shop', status: 'DRAFT', counted: true }],
      },
    );
    await renderApp('/store/payments');
    await user.click(await screen.findByRole('button', { name: 'Add bank details' }));
    await user.type(screen.getByLabelText('Account holder name'), 'SOK DARA');
    await user.type(screen.getByLabelText('Bank'), 'Synthetic Bank');
    await user.type(screen.getByLabelText('Account number'), '000 111 222 333');
    await user.click(screen.getByRole('button', { name: 'Save for review' }));

    const dialog = await screen.findByRole('dialog', { name: 'Confirm with your password' });
    await user.type(within(dialog).getByLabelText('Password'), 'wrong password 2026');
    await user.click(within(dialog).getByRole('button', { name: 'Confirm' }));
    expect(await within(dialog).findByText('The username or password is incorrect.')).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText('Password'), 'right password 2026');
    await user.click(within(dialog).getByRole('button', { name: 'Confirm' }));

    expect(
      await screen.findByText('Saved. TeleCart reviews the details before customers can use them.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Customers cannot use this method until TeleCart has checked that the account is yours.',
      ),
    ).toBeInTheDocument();
    const puts = calls.filter((c) => c.method === 'PUT');
    expect(puts).toHaveLength(2);
    expect(puts[1]?.body).toEqual({
      enabled: true,
      accountName: 'SOK DARA',
      bankName: 'Synthetic Bank',
      accountNumber: '000111222333',
    });
    expect(new Headers(puts[1]?.init.headers).get('If-Match')).toBe('"0"');
  });

  it('sends a seller without a password to set one instead of confirming', async () => {
    const user = userEvent.setup();
    server(
      (method, path) => {
        if (path === `/seller/stores/${STORE_A}/payment-settings` && method === 'GET')
          return [200, { methods: [] }];
        if (path.endsWith('/payment-settings/methods/CASH_ON_DELIVERY'))
          return [403, { status: 403, code: 'REAUTHENTICATION_REQUIRED' }];
        if (path === '/seller/auth/reauthentication') return [409, { status: 409, code: 'PASSWORD_NOT_SET' }];
        return undefined;
      },
      {
        stores: [{ storeId: STORE_A, name: 'Dara Shop', slug: 'dara-shop', status: 'DRAFT', counted: true }],
      },
    );
    await renderApp('/store/payments');
    await user.click(await screen.findByRole('checkbox', { name: 'Cash on delivery' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText('Password'), 'anything at all 2026');
    await user.click(within(dialog).getByRole('button', { name: 'Confirm' }));
    expect(await within(dialog).findByText('Set a password first')).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: 'Set password' })).toHaveAttribute(
      'href',
      '/account#password',
    );
  });

  it('keeps sharing off for a draft store and shares a published store with a local QR code', async () => {
    const draft = store(STORE_A, 'Dara Shop', 'DRAFT', {
      telegramLink: 'https://t.me/TeleCartBot?startapp=dara-shop',
    });
    const summary = [
      { storeId: STORE_A, name: 'Dara Shop', slug: 'dara-shop', status: 'DRAFT', counted: true },
    ];
    server((m, path) => (path === `/seller/stores/${STORE_A}` ? [200, draft] : undefined), {
      stores: summary,
    });
    await renderApp('/store/share');
    expect(
      await screen.findByText('Your store is a draft. You can share it after it is published.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Share in Telegram' })).not.toBeInTheDocument();
  });

  it('shows the customer link, copy and QR for a published store only', async () => {
    const live = store(STORE_A, 'Dara Shop', 'PUBLISHED', {
      telegramLink: 'https://t.me/TeleCartBot?startapp=dara-shop',
    });
    server((m, path) => (path === `/seller/stores/${STORE_A}` ? [200, live] : undefined), {
      stores: [
        { storeId: STORE_A, name: 'Dara Shop', slug: 'dara-shop', status: 'PUBLISHED', counted: true },
      ],
    });
    await renderApp('/store/share');
    expect(
      await screen.findByDisplayValue('https://t.me/TeleCartBot?startapp=dara-shop'),
    ).toBeInTheDocument();
    expect(await screen.findByRole('img', { name: 'QR code for Dara Shop' })).toHaveAttribute(
      'src',
      'data:image/png;base64,AAAA',
    );
    expect(screen.getByRole('button', { name: 'Share in Telegram' })).toBeInTheDocument();
  });

  it('explains a different verified Telegram account and keeps password fields matched', async () => {
    const user = userEvent.setup();
    const calls = server(
      (method, path) => {
        if (path === '/seller/account/telegram-sign-in')
          return [
            200,
            {
              linked: true,
              passwordSet: false,
              recoveryEmailVerified: false,
              canUnlink: false,
              verifiedTelegram: 'DIFFERENT_FROM_SIGN_IN',
            },
          ];
        return undefined;
      },
      {
        identity: {
          ...identity,
          passwordSet: false,
          recoveryEmailMasked: undefined,
          recoveryEmailVerified: false,
          verificationStatus: 'NOT_SUBMITTED',
          phoneVerified: false,
        },
      },
    );
    await renderApp('/account');
    expect(await screen.findByText('Two Telegram accounts')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Username'), 'dara_shop');
    await user.type(screen.getByLabelText('Password'), 'a long synthetic passphrase');
    await user.type(screen.getByLabelText('Repeat password'), 'a different passphrase');
    expect(screen.getByText('The passwords do not match.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Set password' })).toBeDisabled();
    await waitFor(() =>
      expect(calls.some((c) => c.path === '/seller/account/password-enrolment')).toBe(false),
    );
  });

  it('offers connecting the existing account when this Telegram account is already verified for one', async () => {
    const user = userEvent.setup();
    server((method, path) => {
      if (path === '/seller/telegram-auth/sessions')
        return [
          201,
          {
            state: 'NOT_LINKED',
            enrolmentTicket: 'synthetic-ticket-000000000000000000000000000',
            enrolmentTicketExpiresAt: '2026-12-21T12:10:00Z',
          },
        ];
      if (path === '/seller/telegram-auth/registrations')
        return [409, { status: 409, code: 'TELEGRAM_IDENTITY_HAS_ACCOUNT' }];
      return undefined;
    });
    await renderApp();
    await user.click(await screen.findByRole('checkbox', { name: /I accept the TeleCart seller terms/ }));
    await user.click(screen.getByRole('button', { name: 'Create my seller account' }));
    expect(await screen.findByText(/already verified for a seller account/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /I already have a seller account/ })).toBeInTheDocument();
  });
});
