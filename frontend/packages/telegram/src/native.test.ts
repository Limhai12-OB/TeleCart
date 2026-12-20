import {
  applyTelegramTheme,
  bindBackButton,
  bindMainButton,
  bindSecondaryButton,
  bindSettingsButton,
  closeTelegramApp,
  contrastRatio,
  hapticImpact,
  hapticNotify,
  hapticSelection,
  loadTelegramWebApp,
  onTelegramThemeChange,
  readTelegramViewport,
  telegramCapabilities,
  telegramSurfaces,
  watchTelegramViewport,
  type TelegramBottomButton,
  type TelegramWebApp,
} from './index';

/** Behaves like Telegram's button: a list of handlers, each called on a tap. */
function fakeButton() {
  const handlers: (() => void)[] = [];
  const state = { visible: false, busy: false, params: {} as Record<string, unknown> };
  const button: TelegramBottomButton = {
    setParams: (p) => Object.assign(state.params, p),
    show: () => void (state.visible = true),
    hide: () => void (state.visible = false),
    onClick: (h) => void handlers.push(h),
    offClick: (h) => {
      const i = handlers.indexOf(h);
      if (i >= 0) handlers.splice(i, 1);
    },
    showProgress: () => void (state.busy = true),
    hideProgress: () => void (state.busy = false),
  };
  return { button, state, handlers, tap: () => [...handlers].forEach((h) => h()) };
}

const version = (current: string) => (wanted: string) => {
  const [a = 0, b = 0] = current.split('.').map(Number);
  const [c = 0, d = 0] = wanted.split('.').map(Number);
  return a > c || (a === c && b >= d);
};

function client(v: string, extra: Partial<TelegramWebApp> = {}): TelegramWebApp {
  return { initData: 'auth_date=1&hash=x', version: v, isVersionAtLeast: version(v), ...extra };
}

describe('capabilities', () => {
  it('reports nothing in a browser', () => {
    expect(Object.values(telegramCapabilities(null)).every((v) => v === false)).toBe(true);
  });

  it('needs both the Bot API version and the member', () => {
    const { button } = fakeButton();
    const members = {
      MainButton: button,
      SecondaryButton: button,
      SettingsButton: button,
      BackButton: button,
    };
    expect(telegramCapabilities(client('6.0', members))).toMatchObject({
      insideTelegram: true,
      mainButton: true,
      backButton: false,
      settingsButton: false,
      secondaryButton: false,
    });
    // 7.10 is later than 7.9, although 7.1 as a number is not
    expect(telegramCapabilities(client('7.9', members)).secondaryButton).toBe(false);
    expect(telegramCapabilities(client('7.10', members))).toMatchObject({
      secondaryButton: true,
      settingsButton: true,
      backButton: true,
      haptics: false,
    });
    expect(telegramCapabilities(client('9.0')).secondaryButton).toBe(false);
  });
});

describe('native buttons', () => {
  it('main button shows the label and state, runs the action once and cleans up', () => {
    const { button, state, handlers, tap } = fakeButton();
    const onClick = vi.fn();
    const release = bindMainButton(client('8.0', { MainButton: button }), {
      text: 'Continue',
      onClick,
      color: '#1e5aa8',
      textColor: 'white',
    });
    expect(state).toMatchObject({ visible: true, busy: false });
    expect(state.params).toEqual({ text: 'Continue', is_active: true, color: '#1e5aa8' });
    tap();
    expect(onClick).toHaveBeenCalledTimes(1);
    release();
    release();
    expect(state.visible).toBe(false);
    expect(handlers).toHaveLength(0);
  });

  it('a second binding replaces the first one, and the old cleanup leaves the new one alone', () => {
    const { button, state, handlers, tap } = fakeButton();
    const webApp = client('8.0', { MainButton: button });
    const first = vi.fn();
    const second = vi.fn();
    const releaseFirst = bindMainButton(webApp, { text: 'A', onClick: first });
    const releaseSecond = bindMainButton(webApp, { text: 'B', onClick: second });
    expect(handlers).toHaveLength(1);
    releaseFirst();
    expect(state.visible).toBe(true);
    tap();
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
    releaseSecond();
    expect(state.visible).toBe(false);
  });

  it('ignores taps while loading or disabled and clears the progress on release', () => {
    const { button, state, tap } = fakeButton();
    const webApp = client('8.0', { MainButton: button });
    const onClick = vi.fn();
    const release = bindMainButton(webApp, { text: 'Save', onClick, loading: true });
    expect(state.busy).toBe(true);
    expect(state.params.is_active).toBe(false);
    tap();
    release();
    expect(state.busy).toBe(false);
    bindMainButton(webApp, { text: 'Save', onClick, enabled: false });
    tap();
    expect(onClick).not.toHaveBeenCalled();
    bindMainButton(webApp, null);
    expect(state.visible).toBe(false);
  });

  it('secondary button needs Bot API 7.10 and takes a position', () => {
    const old = fakeButton();
    bindSecondaryButton(client('7.9', { SecondaryButton: old.button }), { text: 'x', onClick: vi.fn() });
    expect(old.state.visible).toBe(false);
    const { button, state } = fakeButton();
    const release = bindSecondaryButton(client('7.10', { SecondaryButton: button }), {
      text: 'Save as draft',
      onClick: vi.fn(),
      position: 'left',
    });
    expect(state.params).toMatchObject({ text: 'Save as draft', position: 'left' });
    release();
    expect(state.visible).toBe(false);
  });

  it('settings button needs Bot API 7.0 and is hidden when not used', () => {
    const { button, state, tap } = fakeButton();
    const open = vi.fn();
    bindSettingsButton(client('6.9', { SettingsButton: button }), open);
    expect(state.visible).toBe(false);
    const webApp = client('7.0', { SettingsButton: button });
    bindSettingsButton(webApp, open);
    tap();
    expect(open).toHaveBeenCalledTimes(1);
    bindSettingsButton(webApp, null);
    tap();
    expect(state.visible).toBe(false);
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('rebinding the back button never leaves two handlers', () => {
    const { button, handlers } = fakeButton();
    const webApp = client('7.0', { BackButton: button });
    bindBackButton(webApp, vi.fn());
    bindBackButton(webApp, vi.fn());
    expect(handlers).toHaveLength(1);
  });

  it('does nothing in a browser and survives a client that throws', () => {
    const options = { text: 'x', onClick: vi.fn() };
    for (const release of [
      bindMainButton(null, options),
      bindSecondaryButton(null, options),
      bindSettingsButton(null, options.onClick),
      bindBackButton(null, options.onClick),
    ])
      expect(release()).toBeUndefined();
    const broken = fakeButton();
    broken.button.setParams = () => {
      throw new Error('WebAppBottomButtonParamInvalid');
    };
    expect(() => bindMainButton(client('8.0', { MainButton: broken.button }), options)()).not.toThrow();
  });
});

describe('theme (DD-06)', () => {
  const light = { bg_color: '#ffffff', secondary_bg_color: '#efeff4', text_color: '#000000' };
  const root = () => {
    const el = document.createElement('div');
    document.body.append(el);
    return el;
  };
  const custom = (el: HTMLElement) =>
    ['--tc-color-bg', '--tc-color-surface', '--tc-color-text'].map((p) => el.style.getPropertyValue(p));

  it('computes WCAG contrast', () => {
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 5);
    expect(contrastRatio('#999999', '#ffffff')).toBeCloseTo(2.85, 2);
  });

  it('takes only canvas, surface and text; never hint, link or button colours', () => {
    const el = root();
    applyTelegramTheme(
      client('8.0', {
        colorScheme: 'light',
        themeParams: { ...light, hint_color: '#999999', link_color: '#2481cc', button_color: '#2481cc' },
      }),
      el,
    );
    expect(custom(el)).toEqual(['#ffffff', '#efeff4', '#000000']);
    expect(el.getAttribute('style')).not.toMatch(/999999|2481cc/i);
  });

  it('keeps the TeleCart palette when Telegram colours are missing or unreadable', () => {
    expect(telegramSurfaces(client('8.0', { themeParams: {} }))).toBeNull();
    expect(telegramSurfaces(client('8.0', { themeParams: { ...light, text_color: 'red' } }))).toBeNull();
    expect(telegramSurfaces(client('8.0', { themeParams: { ...light, text_color: '#bbbbbb' } }))).toBeNull();
    // a custom mid-tone canvas on which TeleCart's muted text would be unreadable
    const teal = { bg_color: '#7fb0b0', text_color: '#000000' };
    expect(telegramSurfaces(client('8.0', { themeParams: teal }))).not.toBeNull();
    expect(telegramSurfaces(client('8.0', { themeParams: teal }), ['#5b5b63'])).toBeNull();
  });

  it('drops the old colours when the theme changes to one without readable colours', () => {
    const el = root();
    const webApp = client('8.0', { colorScheme: 'light', themeParams: light });
    applyTelegramTheme(webApp, el);
    webApp.colorScheme = 'dark';
    webApp.themeParams = {};
    applyTelegramTheme(webApp, el);
    expect(el.dataset.theme).toBe('dark');
    expect(custom(el)).toEqual(['', '', '']);
  });

  it('gives header, background and bottom bar the canvas colour where supported', () => {
    const calls = { setHeaderColor: vi.fn(), setBackgroundColor: vi.fn(), setBottomBarColor: vi.fn() };
    applyTelegramTheme(client('7.9', { themeParams: light, ...calls }), root());
    expect(calls.setHeaderColor).toHaveBeenCalledWith('bg_color');
    expect(calls.setBackgroundColor).toHaveBeenCalledWith('#ffffff');
    expect(calls.setBottomBarColor).not.toHaveBeenCalled();
    applyTelegramTheme(client('7.10', { themeParams: light, ...calls }), root());
    expect(calls.setBottomBarColor).toHaveBeenCalledWith('#ffffff');
  });
});

describe('events, viewport and haptics', () => {
  function emitter() {
    const handlers = new Map<string, Set<(...a: unknown[]) => void>>();
    return {
      handlers,
      emit: (e: string) => handlers.get(e)?.forEach((h) => h()),
      onEvent: (e: string, h: (...a: unknown[]) => void) =>
        void handlers.set(e, (handlers.get(e) ?? new Set()).add(h)),
      offEvent: (e: string, h: (...a: unknown[]) => void) => void handlers.get(e)?.delete(h),
    };
  }

  it('reports viewport and combined safe areas and stops after cleanup', () => {
    const events = emitter();
    const webApp = client('8.0', {
      viewportHeight: 500,
      viewportStableHeight: 640,
      isExpanded: false,
      safeAreaInset: { top: 20, bottom: 34 },
      contentSafeAreaInset: { top: 46 },
      onEvent: events.onEvent,
      offEvent: events.offEvent,
    });
    const onChange = vi.fn();
    const stop = watchTelegramViewport(webApp, onChange);
    events.emit('safeAreaChanged');
    expect(onChange).toHaveBeenLastCalledWith({
      height: 500,
      stableHeight: 640,
      expanded: false,
      insets: { top: 66, right: 0, bottom: 34, left: 0 },
    });
    stop();
    events.emit('viewportChanged');
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('falls back to the window in a browser', () => {
    expect(readTelegramViewport(null, { innerHeight: 700 })).toEqual({
      height: 700,
      stableHeight: 700,
      expanded: true,
      insets: { top: 0, right: 0, bottom: 0, left: 0 },
    });
    const onChange = vi.fn();
    const stop = watchTelegramViewport(null, onChange);
    window.dispatchEvent(new Event('resize'));
    stop();
    window.dispatchEvent(new Event('resize'));
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('subscribes to theme changes and unsubscribes', () => {
    const events = emitter();
    const onChange = vi.fn();
    const stop = onTelegramThemeChange(
      client('8.0', { onEvent: events.onEvent, offEvent: events.offEvent }),
      onChange,
    );
    events.emit('themeChanged');
    stop();
    events.emit('themeChanged');
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onTelegramThemeChange(null, onChange)()).toBeUndefined();
  });

  it('plays haptics only on supporting clients', () => {
    const HapticFeedback = {
      notificationOccurred: vi.fn(),
      selectionChanged: vi.fn(),
      impactOccurred: vi.fn(),
    };
    for (const webApp of [null, client('6.0', { HapticFeedback }), client('6.1', { HapticFeedback })]) {
      hapticNotify(webApp, 'success');
      hapticImpact(webApp);
      hapticSelection(webApp);
    }
    expect(HapticFeedback.notificationOccurred).toHaveBeenCalledTimes(1);
    expect(HapticFeedback.impactOccurred).toHaveBeenCalledExactlyOnceWith('light');
    expect(HapticFeedback.selectionChanged).toHaveBeenCalledTimes(1);
  });

  it('closes only where Telegram offers it', () => {
    const close = vi.fn();
    expect(closeTelegramApp(null)).toBe(false);
    expect(closeTelegramApp(client('6.0', { close }))).toBe(true);
    expect(close).toHaveBeenCalledTimes(1);
  });
});

describe('loading the Telegram script', () => {
  afterEach(() => {
    vi.useRealTimers();
    document.head.querySelectorAll('script').forEach((s) => s.remove());
    window.location.hash = '';
  });

  it('loads no third-party script in a browser', async () => {
    await loadTelegramWebApp();
    expect(document.head.querySelector('script')).toBeNull();
  });

  it('a stalled script does not block the app', async () => {
    vi.useFakeTimers();
    window.location.hash = '#tgWebAppData=x';
    const appended = vi.spyOn(document.head, 'appendChild').mockImplementation((node) => node);
    let ready = false;
    void loadTelegramWebApp(document, window.location, 3000).then(() => (ready = true));
    expect(appended).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(2999);
    expect(ready).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(ready).toBe(true);
    appended.mockRestore();
  });

  it('writes nothing to the console or to storage, in particular no initData', () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) => vi.spyOn(console, m));
    applyTelegramTheme(client('8.0', { colorScheme: 'dark' }), document.createElement('div'));
    for (const spy of spies) {
      expect(spy).not.toHaveBeenCalled();
      spy.mockRestore();
    }
    expect(localStorage).toHaveLength(0);
    expect(sessionStorage).toHaveLength(0);
  });
});
