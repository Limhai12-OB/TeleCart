import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { createI18n, I18nextProvider } from '@telecart/i18n';
import { App } from './App';
import { setAccessToken } from './api';
import { resources } from './locales';
import { SellerSessionProvider } from './session';

// PROMPT-014B.1: three fulfillment methods, return preference, TeleCart policies and seller details in the
// Seller Mini App. All data is synthetic.

const environment = {
  insideTelegram: true,
  platform: 'ios',
  version: '8.0',
  colorScheme: 'light',
  languageCode: 'en',
  startParam: null,
} as const;

type Call = { method: string; path: string; body: unknown };
type Handler = (method: string, path: string, body: unknown) => [number, unknown?] | undefined;

const STORE = '0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f4b01';
const BASE = `/seller/stores/${STORE}`;
const json = (status: number, body?: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json' },
  });

const policy = (code: string, n: number, acknowledged = false) => ({
  policyVersionId: `0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f4c${n}${code.length}`,
  code,
  versionNumber: n,
  title: { en: `Synthetic ${code}`, km: 'សាកល្បង' },
  body: { en: 'Synthetic test text only.', km: 'អត្ថបទសាកល្បង' },
  effectiveFrom: '2000-01-01T00:00:00Z',
  acknowledgmentRequired: true,
  synthetic: true,
  acknowledged,
  ...(acknowledged ? { acknowledgedAt: '2026-12-22T08:00:00Z' } : {}),
});
const CODES = ['PLATFORM_TERMS', 'PRIVACY_NOTICE', 'COMMERCE_STANDARDS'];

function server(handler: Handler) {
  const calls: Call[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
      const path = String(input).replace(/^.*\/api\/v1/, '');
      const method = init.method ?? 'GET';
      const body = typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
      calls.push({ method, path, body });
      const own = handler(method, path, body);
      if (own) return json(own[0], own[1]);
      if (path === '/seller/telegram-auth/sessions')
        return json(201, {
          state: 'SIGNED_IN',
          accessToken: 'synthetic-access-token-0000000000000000000000',
          expiresAt: '2026-12-22T12:00:00Z',
          idleTimeoutSeconds: 1800,
          sellerId: '00000000-0000-4000-8000-000000000001',
        });
      if (path === '/seller/stores' && method === 'GET')
        return json(200, {
          items: [
            {
              storeId: STORE,
              name: 'Dara Shop',
              slug: 'dara-shop',
              status: 'DRAFT',
              primaryCurrency: 'USD',
              version: 1,
            },
          ],
        });
      if (path === '/seller/quotas')
        return json(200, { stores: { counted: 1, limit: 3, overrideApplied: false } });
      if (path === '/seller/account/identity')
        return json(200, { passwordSet: true, recoveryEmailVerified: true, restriction: 'ACTIVE' });
      return json(404, { status: 404, code: 'NOT_FOUND' });
    }),
  );
  return calls;
}

let launch = 0;
async function renderApp(path: string) {
  const i18n = await createI18n('en', resources);
  render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter initialEntries={[path]}>
        <SellerSessionProvider initData={`query_id=simplify-${++launch}&hash=00`}>
          <App telegram={environment} />
        </SellerSessionProvider>
      </MemoryRouter>
    </I18nextProvider>,
  );
}

describe('seller mini app simplified setup', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    setAccessToken(null);
    localStorage.clear();
  });

  it('offers three delivery methods, asks for a pickup location only for pickup, and never sends zones', async () => {
    const user = userEvent.setup();
    const calls = server((method, path, body) => {
      if (path === `${BASE}/fulfillment-settings` && method === 'GET')
        return [
          200,
          {
            deliveryEnabled: false,
            pickupEnabled: false,
            deliveryByAppEnabled: false,
            deliveryByStoreEnabled: false,
            zones: [
              {
                zoneId: 'z1',
                name: { en: 'Old area' },
                fee: { amount: '1.50', currency: 'USD' },
                active: true,
              },
            ],
            version: 4,
          },
        ];
      if (path === `${BASE}/fulfillment-settings` && method === 'PUT')
        return [200, { ...(body as object), version: 5 }];
      return undefined;
    });
    await renderApp('/store/delivery');
    expect(
      await screen.findByText('1 delivery area from earlier setup is kept but no longer used.'),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText(/Pickup location/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Delivery fee \(/)).not.toBeInTheDocument();

    await user.click(screen.getByRole('checkbox', { name: /Delivery by app/ }));
    expect(screen.getByText(/You confirm the delivery fee for each order/)).toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: /Store pickup/ }));
    await user.type(screen.getByLabelText(/Pickup location/), 'Synthetic market stall 7');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(calls.some((c) => c.method === 'PUT')).toBe(true));
    const put = calls.find((c) => c.method === 'PUT');
    expect(put?.body).toMatchObject({
      pickupEnabled: true,
      deliveryByAppEnabled: true,
      deliveryByStoreEnabled: false,
      pickup: { enabled: true, location: 'Synthetic market stall 7' },
    });
    expect(put?.body).not.toHaveProperty('zones');
  });

  it('saves a return choice as a new version with the preference only', async () => {
    const user = userEvent.setup();
    const calls = server((method, path) => {
      if (path === `${BASE}/policies` && method === 'GET')
        return [
          200,
          {
            items: [
              {
                policyVersionId: 'p1',
                versionNumber: 1,
                effectiveFrom: '2026-12-01T00:00:00Z',
                returnWindowDays: 7,
                deliveryFeeRefundable: 'CONDITIONAL',
                policyModel: 'STANDARD',
                returnPreference: 'RETURNS_7_DAYS',
              },
            ],
          },
        ];
      if (path === `${BASE}/policies` && method === 'POST') return [200, { versionNumber: 2 }];
      if (path === `${BASE}/platform-policies`)
        return [200, { items: [], allAcknowledged: false, status: 'UNAVAILABLE' }];
      if (path === `${BASE}/disclosures`)
        return [
          200,
          { showRegistration: false, sections: [], complete: false, legalStatus: 'INCOMPLETE', version: 0 },
        ];
      return undefined;
    });
    await renderApp('/store/policies');
    const current = await screen.findByRole('radio', { name: /Returns within 7 days/ });
    expect(current).toBeChecked();
    const save = screen.getByRole('button', { name: 'Save return choice' });
    expect(save).toBeDisabled();
    expect(screen.queryByLabelText(/Return period/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: /Exchanges within 7 days/ }));
    await user.click(save);
    await waitFor(() =>
      expect(calls.some((c) => c.method === 'POST' && c.path === `${BASE}/policies`)).toBe(true),
    );
    expect(calls.find((c) => c.method === 'POST' && c.path === `${BASE}/policies`)?.body).toEqual({
      returnPreference: 'EXCHANGES_7_DAYS',
    });
    expect(
      screen.getByText(
        'TeleCart has not published its policies yet. You can accept them once they are available.',
      ),
    ).toBeInTheDocument();
  });

  it('labels synthetic policies as test text and accepts exactly the versions shown', async () => {
    const user = userEvent.setup();
    let accepted = false;
    const calls = server((method, path) => {
      if (path === `${BASE}/platform-policies` && method === 'GET')
        return [
          200,
          {
            items: CODES.map((c) => policy(c, 1, accepted)),
            allAcknowledged: accepted,
            status: 'TEST_CONTENT',
          },
        ];
      if (path === `${BASE}/platform-policies/acknowledgment`) {
        accepted = true;
        return [
          200,
          { items: CODES.map((c) => policy(c, 1, true)), allAcknowledged: true, status: 'TEST_CONTENT' },
        ];
      }
      if (path === `${BASE}/policies`) return [200, { items: [] }];
      if (path === `${BASE}/disclosures`)
        return [
          200,
          { showRegistration: false, sections: [], complete: false, legalStatus: 'INCOMPLETE', version: 0 },
        ];
      return undefined;
    });
    await renderApp('/store/policies');
    expect(
      await screen.findByText('This is test text, not legal wording. Stores cannot go live with it.'),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Test text').length).toBeGreaterThan(0);
    const submit = screen.getByRole('button', { name: 'Accept policies' });
    expect(submit).toBeDisabled();
    await user.click(screen.getByRole('checkbox', { name: /I have read these policies/ }));
    await user.click(submit);
    expect(await screen.findByText('Policies accepted.')).toBeInTheDocument();
    const post = calls.find((c) => c.path === `${BASE}/platform-policies/acknowledgment`);
    expect((post?.body as { policyVersionIds: string[] }).policyVersionIds).toHaveLength(3);
    expect(screen.queryByRole('button', { name: 'Accept policies' })).not.toBeInTheDocument();
  });

  it('explains a policy update during reading and saves seller details without privacy or terms text', async () => {
    const user = userEvent.setup();
    const calls = server((method, path) => {
      if (path === `${BASE}/platform-policies` && method === 'GET')
        return [
          200,
          { items: CODES.map((c) => policy(c, 2)), allAcknowledged: false, status: 'PENDING_LEGAL_APPROVAL' },
        ];
      if (path === `${BASE}/platform-policies/acknowledgment`)
        return [409, { status: 409, code: 'POLICY_VERSION_CHANGED' }];
      if (path === `${BASE}/policies`) return [200, { items: [] }];
      if (path === `${BASE}/disclosures` && method === 'GET')
        return [
          200,
          {
            publicSellerName: 'Dara',
            privacyNotice: { en: 'Earlier text' },
            showRegistration: false,
            sections: [{ code: 'BUSINESS_REGISTRATION', state: 'NOT_APPLICABLE', blockedBy: 'OI-019' }],
            complete: false,
            legalStatus: 'INCOMPLETE',
            version: 3,
          },
        ];
      if (path === `${BASE}/disclosures` && method === 'PUT')
        return [
          200,
          {
            publicSellerName: 'Dara Seller',
            showRegistration: false,
            sections: [],
            complete: false,
            legalStatus: 'INCOMPLETE',
            version: 4,
          },
        ];
      return undefined;
    });
    await renderApp('/store/policies');
    await user.click(await screen.findByRole('checkbox', { name: /I have read these policies/ }));
    await user.click(screen.getByRole('button', { name: 'Accept policies' }));
    expect(
      await screen.findByText(
        'TeleCart updated its policies while you were reading. Read the new versions and try again.',
      ),
    ).toBeInTheDocument();

    // No privacy notice or terms fields any more; registration is hidden where it does not apply.
    expect(screen.queryByLabelText(/Privacy notice in/)).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: /registration number/ })).not.toBeInTheDocument();
    const name = screen.getByLabelText('Seller name shown to customers');
    await user.clear(name);
    await user.type(name, 'Dara Seller');
    const saves = screen.getAllByRole('button', { name: 'Save' });
    await user.click(saves[saves.length - 1] as HTMLElement);
    await waitFor(() => expect(calls.some((c) => c.method === 'PUT')).toBe(true));
    expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({
      publicSellerName: 'Dara Seller',
      showRegistration: false,
    });
  });
});
