import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { backend, json, later, problem, renderAt, SESSION, settle, SID } from './test-support';

const LOGOUT = 'POST /seller/auth/logout';
const SESSION_KEY = 'GET /seller/auth/session';
const anonymous = () => json({ state: 'ANONYMOUS', csrfToken: 'a' });
const lost = () => Promise.reject(new TypeError('connection lost'));
const unconfirmed = () => screen.findByRole('heading', { name: 'Sign-out not confirmed' });

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function signOut() {
  await renderAt('/');
  await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }));
}

describe('signing out (B2)', () => {
  it('says that the person may still be signed in, hides the account and can try again', async () => {
    let online = false;
    const { count } = backend({
      [LOGOUT]: () => (online ? new Response(null, { status: 204 }) : lost()),
      [SESSION_KEY]: (_body, calls) =>
        calls.filter((c) => c.key === SESSION_KEY).length === 1
          ? json(SESSION)
          : online
            ? anonymous()
            : lost(),
    });
    await signOut();
    await unconfirmed();
    expect(screen.getByText('You may still be signed in on this device.')).toBeInTheDocument();
    expect(screen.queryByText(/dara\.shop/)).not.toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Main navigation' })).not.toBeInTheDocument();
    const again = screen.getByRole('button', { name: 'Sign out again' });
    await userEvent.click(again);
    await waitFor(() => expect(count(LOGOUT)).toBe(2));
    await waitFor(() => expect(again).toBeEnabled());
    await unconfirmed();
    online = true;
    await userEvent.click(again);
    expect(
      await screen.findByRole('heading', { name: 'Sign in to your seller account' }),
    ).toBeInTheDocument();
  });

  it('a refused sign-out with a session that still exists is not shown as signed out', async () => {
    backend({ [LOGOUT]: () => problem(403, 'CSRF_TOKEN_INVALID') });
    await signOut();
    await unconfirmed();
    await userEvent.click(screen.getByRole('button', { name: 'Stay signed in' }));
    await waitFor(() => expect(screen.getByRole('heading', { name: /Welcome/ })).toBeInTheDocument());
  });

  it.each([
    ['the session had already ended (401)', () => problem(401, 'SESSION_EXPIRED')],
    ['only the answer was lost', lost],
  ])('is complete when %s', async (_name, answer) => {
    let out = false;
    backend({
      [LOGOUT]: () => {
        out = true;
        return answer();
      },
      [SESSION_KEY]: () => (out ? anonymous() : json(SESSION)),
    });
    await signOut();
    expect(
      await screen.findByRole('heading', { name: 'Sign in to your seller account' }),
    ).toBeInTheDocument();
  });
});

describe('connection', () => {
  it('shows the browser hint while offline and loads a failed page again afterwards (PAT-23)', async () => {
    const onLine = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    let down = true;
    backend({
      [`GET /seller/stores/${SID}/products`]: () => (down ? lost() : json({ items: [], total: 0 })),
    });
    await renderAt(`/stores/${SID}/products`);
    expect(await screen.findByText('You seem to be offline')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument();
    down = false;
    onLine.mockReturnValue(true);
    act(() => void window.dispatchEvent(new Event('online')));
    expect(await screen.findByText('No products yet')).toBeInTheDocument();
    expect(screen.queryByText('You seem to be offline')).not.toBeInTheDocument();
  });

  it.each([
    ['business profile', '/verification', 'GET /seller/business-profile', 'Business profile'],
    [
      'stock settings',
      `/stores/${SID}/inventory`,
      `GET /seller/stores/${SID}/inventory/low-stock-settings`,
      'Low-stock alerts and what customers see',
    ],
  ])('the %s that did not load says so and can be retried', async (_n, path, key, title) => {
    const { calls } = backend({
      'GET /seller/verification': () => json({}),
      [`GET /seller/stores/${SID}/inventory`]: () => json({ items: [] }),
      [key]: () => problem(500, 'INTERNAL_ERROR'),
    });
    await renderAt(path);
    expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument();
    const before = calls.filter((c) => c.key === key).length;
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(calls.filter((c) => c.key === key).length).toBe(before + 1));
  });
});

describe('an answer to the password prompt', () => {
  const PATCH = `PATCH /seller/stores/${SID}`;
  const REAUTH = 'POST /seller/auth/reauthentication';
  async function ask() {
    await renderAt(`/stores/${SID}`);
    await userEvent.click(await screen.findByRole('button', { name: 'Save profile' }));
    await userEvent.type(await screen.findByLabelText(/^Password/), 'synthetic-pass-1');
    await userEvent.click(screen.getByRole('button', { name: 'Confirm' }));
  }

  it('that arrives after signing out does not show the account again (S-5)', async () => {
    const check = later();
    let out = false;
    const { count } = backend({
      [PATCH]: () => problem(403, 'REAUTHENTICATION_REQUIRED'),
      [REAUTH]: () => check.answer,
      [LOGOUT]: () => {
        out = true;
        return new Response(null, { status: 204 });
      },
      [SESSION_KEY]: () => (out ? anonymous() : json(SESSION)),
    });
    await ask();
    await waitFor(() => expect(count(REAUTH)).toBe(1));
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    await screen.findByRole('heading', { name: 'Sign in to your seller account' });
    check.send(json({ ...SESSION, state: 'REAUTHENTICATED' }));
    await act(settle);
    expect(screen.getByRole('heading', { name: 'Sign in to your seller account' })).toBeInTheDocument();
  });

  it('that the session is locked shows the lock screen (S-6)', async () => {
    let locked = false;
    backend({
      [PATCH]: () => problem(403, 'REAUTHENTICATION_REQUIRED'),
      [REAUTH]: () => {
        locked = true;
        return problem(401, 'SESSION_LOCKED');
      },
      [SESSION_KEY]: () =>
        json(locked ? { state: 'LOCKED', username: 'dara.shop', csrfToken: 'l' } : SESSION),
    });
    await ask();
    expect(await screen.findByRole('button', { name: /^Unlock/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save profile' })).not.toBeInTheDocument();
  });
});
