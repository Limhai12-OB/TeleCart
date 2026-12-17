// App strings. Khmer is PROVISIONAL and not linguistically reviewed (TOD-16).
export const resources = {
  en: {
    appName: 'TeleCart',
    nav: { home: 'Home', store: 'Store' },
    home: {
      title: 'Welcome to TeleCart',
      outsideTelegram:
        'You are viewing the storefront outside Telegram. Store links normally open inside the Telegram app.',
      insideTelegram: 'Opened inside Telegram ({{platform}}).',
    },
    store: {
      title: 'Store',
      notAvailable: 'Storefronts are not available yet in this foundation build.',
      slug: 'Store link: {{slug}}',
    },
  },
  km: {
    appName: 'TeleCart',
    nav: { home: 'ទំព័រដើម', store: 'ហាង' },
    home: {
      title: 'សូមស្វាគមន៍មកកាន់ TeleCart',
      outsideTelegram: 'អ្នកកំពុងមើលហាងនៅក្រៅ Telegram។ តំណហាងជាធម្មតាបើកក្នុងកម្មវិធី Telegram។',
      insideTelegram: 'បានបើកក្នុង Telegram ({{platform}})។',
    },
    store: { title: 'ហាង', notAvailable: 'ហាងមិនទាន់មាននៅក្នុងកំណែមូលដ្ឋាននេះទេ។', slug: 'តំណហាង៖ {{slug}}' },
  },
};
