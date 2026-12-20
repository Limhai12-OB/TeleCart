import type { ReactNode } from 'react';
import { act, renderHook, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiError } from '@telecart/api-client';
import { AuthContext } from '../auth/useAuth';
import { backend, json, later, problem, renderAt, SESSION, settle, SID, STORE } from '../test-support';
import { useAction } from './actions';

const BASE = `/seller/stores/${SID}`;
const REAUTH = 'POST /seller/auth/reauthentication';
const refused = () => problem(403, 'REAUTHENTICATION_REQUIRED');

beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

async function typePassword() {
  const prompt = await screen.findByRole('dialog', { name: 'Confirm it is you' });
  await userEvent.type(within(prompt).getByLabelText(/^Password/), 'synthetic-pass-1');
  await userEvent.click(within(prompt).getByRole('button', { name: 'Confirm' }));
  return prompt;
}

describe('a password confirms only the command that is shown', () => {
  it('names the command, blocks the others while one runs and sends it once more', async () => {
    const slow = later();
    let attempts = 0;
    const { count } = backend({
      [`PATCH ${BASE}`]: () => (++attempts === 1 ? slow.answer : json(STORE)),
      [REAUTH]: () => json({ ...SESSION, state: 'REAUTHENTICATED' }),
    });
    await renderAt(`/stores/${SID}`);
    const slug = await screen.findByLabelText(/link name/i);
    await userEvent.type(slug, '-new');
    const change = screen.getByRole('button', { name: /change/i });
    expect(change).toBeEnabled();
    await userEvent.click(screen.getByRole('button', { name: 'Save profile' }));
    expect(change).toBeDisabled();
    slow.send(refused());
    expect(await screen.findByText('Save profile: Dara Shop')).toBeInTheDocument();
    const prompt = await typePassword();
    await waitFor(() => expect(count(`PATCH ${BASE}`)).toBe(2));
    expect(prompt).not.toBeInTheDocument();
  });

  it('locks the bank account form while the password is asked for (N-2)', async () => {
    const method = {
      method: 'BANK_TRANSFER',
      enabled: true,
      status: 'VERIFIED',
      version: 1,
      accountName: 'SOK DARA',
      bankName: 'Synthetic Bank',
    };
    const PUT = `PUT ${BASE}/payment-settings/methods/BANK_TRANSFER`;
    const { calls, count } = backend({
      [`GET ${BASE}/payment-settings`]: () => json({ methods: [method] }),
      [PUT]: refused,
    });
    await renderAt(`/stores/${SID}/payments`);
    const number = await screen.findByLabelText(/account number/i);
    await userEvent.type(number, '000111');
    await userEvent.click(screen.getByRole('button', { name: /^Save/ }));
    const prompt = await screen.findByRole('dialog', { name: 'Confirm it is you' });
    expect(calls.filter((c) => c.init.method === 'PUT').map((c) => c.key)).toEqual([PUT]);
    expect(number).toBeDisabled();
    await userEvent.click(within(prompt).getByRole('button', { name: 'Cancel' }));
    expect(number).toBeEnabled();
    expect(number).toHaveValue('000111');
    expect(count(PUT)).toBe(1);
  });

  it('locks the recovery email and password fields while the password is asked for (R-1)', async () => {
    const account = {
      sellerId: 's',
      username: 'dara.shop',
      recoveryEmailMasked: 'd***@example.test',
      recoveryEmailVerified: true,
      verification: 'APPROVED',
      restriction: 'ACTIVE',
    };
    const { count } = backend({
      'GET /seller/account': () => json(account),
      'GET /seller/auth/sessions': () => json({ items: [] }),
      'PUT /seller/account/recovery-email': refused,
      'POST /seller/account/password': refused,
    });
    await renderAt('/settings/security');
    const email = await screen.findByLabelText(/new recovery email/i);
    const current = screen.getByLabelText(/^current password/i);
    const next = screen.getByLabelText(/^new password/i);
    const cancelPrompt = async () => {
      const prompt = await screen.findByRole('dialog', { name: 'Confirm it is you' });
      for (const field of [email, current, next]) expect(field).toBeDisabled();
      await userEvent.click(within(prompt).getByRole('button', { name: 'Cancel' }));
      for (const field of [email, current, next]) expect(field).toBeEnabled();
    };

    await userEvent.type(email, 'old@example.test');
    await userEvent.click(screen.getByRole('button', { name: 'Change recovery email' }));
    await cancelPrompt();
    expect(email).toHaveValue('old@example.test');

    await userEvent.type(current, 'synthetic-current-1');
    await userEvent.type(next, 'synthetic-next-12');
    await userEvent.click(screen.getByRole('button', { name: 'Change password' }));
    await cancelPrompt();
    expect(next).toHaveValue('synthetic-next-12');
    expect(count(REAUTH)).toBe(0);
  });

  it('locks the close-store confirmation while the password is asked for (S-4)', async () => {
    backend({ [`POST ${BASE}/closure`]: refused });
    await renderAt(`/stores/${SID}/pause-or-close`);
    const slug = await screen.findByLabelText('Type dara-shop to confirm');
    const understood = screen.getByLabelText('I understand that this cannot be undone.');
    await userEvent.type(slug, 'dara-shop');
    await userEvent.click(understood);
    await userEvent.click(screen.getByRole('button', { name: 'Close store' }));
    const prompt = await screen.findByRole('dialog', { name: 'Confirm it is you' });
    for (const field of [slug, understood]) expect(field).toBeDisabled();
    await userEvent.click(within(prompt).getByRole('button', { name: 'Cancel' }));
    for (const field of [slug, understood]) expect(field).toBeEnabled();
  });

  it.each([
    [
      'delivery settings',
      `/stores/${SID}/delivery`,
      `${BASE}/fulfillment-settings`,
      'Save delivery settings',
    ],
    ['business profile', '/verification', '/seller/business-profile', 'Save business profile'],
  ])('the password prompt of the %s does not send the form again (S-8)', async (_n, path, url, save) => {
    const check = later();
    const { calls, count } = backend({
      [`GET ${url}`]: () => json({ version: 1, deliveryEnabled: false, pickupEnabled: false, zones: [] }),
      [`PUT ${url}`]: refused,
      [`PATCH ${url}`]: refused,
      [REAUTH]: () => check.answer,
    });
    await renderAt(path);
    await userEvent.click(await screen.findByRole('button', { name: save }));
    const prompt = await typePassword();
    await waitFor(() => expect(count(REAUTH)).toBe(1));
    await settle();
    expect(prompt.closest('form')).toBeNull();
    expect(calls.filter((c) => c.key.endsWith(url) && c.init.method !== 'GET' && c.init.method)).toHaveLength(
      1,
    );
  });

  it('gives keyboard focus back to the button after cancelling the prompt (R-2)', async () => {
    backend({ [`PATCH ${BASE}`]: refused });
    await renderAt(`/stores/${SID}`);
    const save = await screen.findByRole('button', { name: 'Save profile' });
    await userEvent.click(save);
    const prompt = await screen.findByRole('dialog', { name: 'Confirm it is you' });
    await userEvent.click(within(prompt).getByRole('button', { name: 'Cancel' }));
    expect(save).toHaveFocus();
  });

  it('a new command drops a prompt that still waits', async () => {
    const { calls, count } = backend({
      [`PATCH ${BASE}`]: refused,
      [`POST ${BASE}/slug`]: () => json({ ...STORE, slug: 'dara-shop-new' }),
      [`PUT ${BASE}/slug`]: () => json({ ...STORE, slug: 'dara-shop-new' }),
    });
    await renderAt(`/stores/${SID}`);
    await userEvent.click(await screen.findByRole('button', { name: 'Save profile' }));
    const prompt = await screen.findByRole('dialog', { name: 'Confirm it is you' });
    await userEvent.type(screen.getByLabelText(/link name/i), '-new');
    await userEvent.click(screen.getByRole('button', { name: /change/i }));
    await waitFor(() => expect(calls.some((c) => c.key.endsWith('/slug'))).toBe(true));
    await settle();
    expect(prompt).not.toBeInTheDocument();
    expect(count(`PATCH ${BASE}`)).toBe(1);
  });

  it('sends nothing when the prompt was cancelled while the password was checked', async () => {
    const check = later();
    const { count } = backend({ [`PATCH ${BASE}`]: refused, [REAUTH]: () => check.answer });
    await renderAt(`/stores/${SID}`);
    await userEvent.click(await screen.findByRole('button', { name: 'Save profile' }));
    const prompt = await typePassword();
    await waitFor(() => expect(count(REAUTH)).toBe(1));
    await userEvent.click(within(prompt).getByRole('button', { name: 'Cancel' }));
    check.send(json({ ...SESSION, state: 'REAUTHENTICATED' }));
    await settle();
    expect(count(`PATCH ${BASE}`)).toBe(1);
  });

  it('a late answer of an older command neither asks for a password nor changes messages', async () => {
    const auth = {
      status: 'active' as const,
      session: null,
      refresh: async () => undefined,
      apply: () => undefined,
      handleAuthError: () => false,
      signOut: async () => undefined,
    };
    const wrapper = ({ children }: { children: ReactNode }) => (
      <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>
    );
    const { result } = renderHook(() => useAction(), { wrapper });
    let fail: (e: unknown) => void = () => undefined;
    let older = Promise.resolve();
    act(() => {
      older = result.current.run('older', () => new Promise<void>((_, reject) => (fail = reject)));
    });
    await act(() => result.current.run('newer', async () => undefined, { success: 'Newer saved' }));
    await act(async () => {
      fail(new ApiError('problem', 403, 'REAUTHENTICATION_REQUIRED', null, 'x'));
      await older;
    });
    expect(result.current.pending).toBeNull();
    expect(result.current.notice).toBe('Newer saved');
    expect(result.current.running).toBe(false);
  });
});

describe('security page', () => {
  it('shows an error when logging out everywhere fails (L-4)', async () => {
    backend({
      'POST /seller/auth/sessions/revocation': () => problem(500, 'INTERNAL_ERROR'),
      'GET /seller/auth/sessions': () => json({ items: [] }),
    });
    await renderAt('/settings/security');
    const button = await screen.findByRole('button', { name: /everywhere/i });
    await userEvent.click(button);
    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong. Please try again.');
    expect(button).toBeEnabled();
  });

  it('clears a failed reload once the page loads again (S-7)', async () => {
    let failing = false;
    backend({
      'GET /seller/auth/sessions': () => (failing ? problem(500, 'INTERNAL_ERROR') : json({ items: [] })),
      'PUT /seller/account/recovery-email': () =>
        json({ username: 'dara.shop', recoveryEmailVerified: true }),
    });
    await renderAt('/settings/security');
    const email = await screen.findByLabelText(/new recovery email/i);
    const change = async () => {
      await userEvent.type(email, 'new@example.test');
      await userEvent.click(screen.getByRole('button', { name: 'Change recovery email' }));
    };
    failing = true;
    await change();
    expect(await screen.findByText('Something went wrong. Please try again.')).toBeInTheDocument();
    failing = false;
    await change();
    await waitFor(() =>
      expect(screen.queryByText('Something went wrong. Please try again.')).not.toBeInTheDocument(),
    );
  });

  it('logging out everywhere forgets the remembered store (S-8)', async () => {
    localStorage.setItem('telecart.seller.activeStore', SID);
    let out = false;
    backend({
      'GET /seller/auth/sessions': () => json({ items: [] }),
      'POST /seller/auth/sessions/revocation': () => {
        out = true;
        return new Response(null, { status: 204 });
      },
      'GET /seller/auth/session': () => json(out ? { state: 'ANONYMOUS', csrfToken: 'a' } : SESSION),
    });
    await renderAt('/settings/security');
    await userEvent.click(await screen.findByRole('button', { name: /everywhere/i }));
    await screen.findByRole('heading', { name: 'Sign in to your seller account' });
    expect(localStorage.getItem('telecart.seller.activeStore')).toBeNull();
  });
});
