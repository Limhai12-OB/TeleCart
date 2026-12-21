import { sellerStartRoute, telecartButtonColors } from './seller';

describe('sellerStartRoute', () => {
  it('opens only allowlisted screens', () => {
    expect(sellerStartRoute('home')).toBe('/');
    expect(sellerStartRoute('account')).toBe('/account');
  });

  it('opens the home screen for unknown, long, foreign or malformed values', () => {
    for (const value of [
      null,
      undefined,
      '',
      'admin',
      'orders',
      'demo-store', // a customer store link is not a seller screen
      'constructor',
      '__proto__',
      'toString',
      'ACCOUNT',
      'account/../admin',
      '../account',
      'https://example.test',
      'a'.repeat(33),
      'account ',
    ]) {
      expect(sellerStartRoute(value)).toBe('/');
    }
  });
});

describe('telecartButtonColors', () => {
  it('uses the TeleCart primary tokens when they are valid colours', () => {
    const root = document.createElement('div');
    root.style.setProperty('--tc-color-primary', '#1e5aa8');
    root.style.setProperty('--tc-color-on-primary', '#ffffff');
    document.body.append(root);
    expect(telecartButtonColors(root)).toEqual({ color: '#1e5aa8', textColor: '#ffffff' });
    root.remove();
  });

  it('keeps Telegram colours when the tokens are missing or not plain hex', () => {
    const root = document.createElement('div');
    root.style.setProperty('--tc-color-primary', 'var(--x)');
    document.body.append(root);
    expect(telecartButtonColors(root)).toEqual({});
    root.remove();
  });
});
