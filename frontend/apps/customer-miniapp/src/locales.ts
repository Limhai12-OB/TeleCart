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
    customer: {
      guest: 'Browsing as a guest. Open the shop from Telegram to sign in.',
      signingIn: 'Signing in with Telegram…',
      signedIn: 'Signed in with Telegram as {{name}}',
      failedTitle: 'Telegram sign-in did not work',
      errors: {
        TELEGRAM_INIT_DATA_EXPIRED:
          'The sign-in data from Telegram has expired. Close the shop and open it again from Telegram.',
        TELEGRAM_INIT_DATA_REPLAYED:
          'This sign-in was already used. Close the shop and open it again from Telegram.',
        TELEGRAM_INIT_DATA_INVALID:
          'The sign-in data could not be verified. Close the shop and open it again from Telegram.',
        RATE_LIMITED: 'Too many attempts. Please wait a moment and open the shop again.',
        GENERIC: 'Please close the shop and open it again from Telegram. You can still browse as a guest.',
      },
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
    customer: {
      guest: 'កំពុងមើលជាភ្ញៀវ។ បើកហាងពី Telegram ដើម្បីចូល។',
      signingIn: 'កំពុងចូលជាមួយ Telegram…',
      signedIn: 'បានចូលជាមួយ Telegram ជា {{name}}',
      failedTitle: 'ការចូលជាមួយ Telegram មិនដំណើរការ',
      errors: {
        TELEGRAM_INIT_DATA_EXPIRED: 'ទិន្នន័យចូលពី Telegram ផុតកំណត់។ សូមបិទហាង ហើយបើកម្តងទៀតពី Telegram។',
        TELEGRAM_INIT_DATA_REPLAYED: 'ការចូលនេះត្រូវបានប្រើរួចហើយ។ សូមបិទហាង ហើយបើកម្តងទៀតពី Telegram។',
        TELEGRAM_INIT_DATA_INVALID: 'មិនអាចផ្ទៀងផ្ទាត់ទិន្នន័យចូលបានទេ។ សូមបិទហាង ហើយបើកម្តងទៀតពី Telegram។',
        RATE_LIMITED: 'ការព្យាយាមច្រើនពេក។ សូមរង់ចាំបន្តិច ហើយបើកហាងម្តងទៀត។',
        GENERIC: 'សូមបិទហាង ហើយបើកម្តងទៀតពី Telegram។ អ្នកនៅតែអាចមើលជាភ្ញៀវបាន។',
      },
    },
  },
};
