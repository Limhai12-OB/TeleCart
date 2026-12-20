import {
  bindBackButton,
  getTelegramWebApp,
  hapticNotify,
  readTelegramEnvironment,
  readTelegramInitData,
  startTelegramApp,
  supportsVersion,
  type TelegramWebApp,
} from './index';

describe('readTelegramEnvironment', () => {
  it('is safe outside Telegram', () => {
    expect(readTelegramEnvironment({})).toMatchObject({ insideTelegram: false, startParam: null });
    expect(readTelegramEnvironment(undefined).insideTelegram).toBe(false);
  });

  it('reads presentation hints inside Telegram', () => {
    const env = readTelegramEnvironment({
      Telegram: {
        WebApp: {
          initData: 'query_id=x&hash=y',
          platform: 'android',
          version: '10.1',
          colorScheme: 'dark',
          initDataUnsafe: { user: { language_code: 'km' }, start_param: 'demo-store' },
        },
      },
    });
    expect(env).toEqual({
      insideTelegram: true,
      platform: 'android',
      version: '10.1',
      colorScheme: 'dark',
      languageCode: 'km',
      startParam: 'demo-store',
    });
  });

  it('rejects start parameters that are not valid store slugs', () => {
    const env = readTelegramEnvironment({
      Telegram: { WebApp: { initData: 'x', initDataUnsafe: { start_param: '../admin' } } },
    });
    expect(env.startParam).toBeNull();
  });
});

describe('readTelegramInitData', () => {
  it('returns the raw signed string only inside Telegram', () => {
    expect(readTelegramInitData({})).toBeNull();
    expect(readTelegramInitData({ Telegram: { WebApp: { initData: '' } } })).toBeNull();
    expect(readTelegramInitData({ Telegram: { WebApp: { initData: 'auth_date=1&hash=ab' } } })).toBe(
      'auth_date=1&hash=ab',
    );
    expect(readTelegramInitData({ Telegram: { WebApp: { initData: 'x'.repeat(4001) } } })).toBeNull();
  });
});

describe('Telegram-native helpers', () => {
  function fakeWebApp(version: string, extra: Partial<TelegramWebApp> = {}) {
    const handlers = new Map<string, (...a: unknown[]) => void>();
    const webApp: TelegramWebApp = {
      initData: 'auth_date=1&hash=x',
      version,
      colorScheme: 'dark',
      isExpanded: false,
      themeParams: { bg_color: '#17212b', secondary_bg_color: '#232e3c', text_color: '#f5f5f5' },
      ready: vi.fn(),
      expand: vi.fn(),
      isVersionAtLeast: (v: string) => Number(version) >= Number(v),
      setHeaderColor: vi.fn(),
      setBackgroundColor: vi.fn(),
      onEvent: (e, h) => handlers.set(e, h),
      offEvent: (e) => handlers.delete(e),
      BackButton: { show: vi.fn(), hide: vi.fn(), onClick: vi.fn(), offClick: vi.fn() },
      HapticFeedback: { notificationOccurred: vi.fn(), selectionChanged: vi.fn() },
      ...extra,
    };
    return { webApp, handlers };
  }

  it('applies the Telegram color scheme, expands, follows theme changes and cleans up', () => {
    const root = document.createElement('div');
    const { webApp, handlers } = fakeWebApp('8.0');
    const app = startTelegramApp(webApp, root);
    expect(root.dataset.theme).toBe('dark');
    expect(webApp.expand).toHaveBeenCalled();
    expect(webApp.setHeaderColor).toHaveBeenCalledWith('bg_color');
    expect(webApp.setBackgroundColor).toHaveBeenCalledWith('#17212b');
    webApp.colorScheme = 'light';
    handlers.get('themeChanged')?.();
    expect(root.dataset.theme).toBe('light');
    app.ready();
    expect(webApp.ready).toHaveBeenCalled();
    app.cleanup();
    expect(handlers.has('themeChanged')).toBe(false);
  });

  it('skips features the client version does not support', () => {
    const { webApp } = fakeWebApp('6.0');
    const root = document.createElement('div');
    startTelegramApp(webApp, root);
    expect(webApp.setHeaderColor).not.toHaveBeenCalled();
    hapticNotify(webApp, 'success');
    expect(webApp.HapticFeedback?.notificationOccurred).not.toHaveBeenCalled();
    expect(bindBackButton(webApp, () => undefined)).toBeTypeOf('function');
    expect(webApp.BackButton?.show).not.toHaveBeenCalled();
    // a client without isVersionAtLeast at all
    const { webApp: ancient } = fakeWebApp('5.0', { isVersionAtLeast: undefined });
    expect(supportsVersion(ancient, '6.1')).toBe(false);
  });

  it('binds and releases the native back button and haptics on supported clients', () => {
    const { webApp } = fakeWebApp('7.0');
    const onBack = () => undefined;
    const release = bindBackButton(webApp, onBack);
    expect(webApp.BackButton?.onClick).toHaveBeenCalledWith(onBack);
    expect(webApp.BackButton?.show).toHaveBeenCalled();
    release();
    expect(webApp.BackButton?.offClick).toHaveBeenCalledWith(onBack);
    expect(webApp.BackButton?.hide).toHaveBeenCalled();
    hapticNotify(webApp, 'error');
    expect(webApp.HapticFeedback?.notificationOccurred).toHaveBeenCalledWith('error');
    expect(startTelegramApp(null).ready()).toBeUndefined();
    expect(getTelegramWebApp({})).toBeNull();
  });
});
