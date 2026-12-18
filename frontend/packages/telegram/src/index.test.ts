import { readTelegramEnvironment, readTelegramInitData } from './index';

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
