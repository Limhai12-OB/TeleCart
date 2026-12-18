// App strings. Khmer is PROVISIONAL and not linguistically reviewed (TOD-16, OI-055).
export const resources = {
  en: {
    appName: 'TeleCart',
    nav: { home: 'Home', store: 'Store' },
    home: {
      title: 'Shop your favourite stores on Telegram',
      subtitleInside: 'A simple way to shop from sellers you trust, right inside Telegram.',
      subtitleOutside:
        'TeleCart works best inside Telegram. Open a store from its Telegram bot to get started.',
      howTitle: 'How TeleCart works',
      step1: 'Open a store from its Telegram bot or link.',
      step2: 'Browse the shop and choose what you like.',
      step3: 'Your account is verified securely with Telegram.',
      soonTitle: 'Stores are on their way',
      soonText:
        'Shops will appear here as soon as sellers open them on TeleCart. There is nothing to buy yet.',
      footer: 'TeleCart is an independent service and is not affiliated with Telegram.',
      diagnostics: 'Developer diagnostics',
    },
    store: {
      title: 'This store is not open yet',
      notAvailable: 'Store pages are not available in this early version of TeleCart.',
      slug: 'Store link: {{slug}}',
      home: 'Back to home',
    },
    customer: {
      guestTitle: 'Browsing as a guest',
      guest: 'Open TeleCart from Telegram to sign in automatically.',
      signingIn: 'Signing in with Telegram…',
      greeting: 'Hi, {{name}}',
      greetingNoName: 'Welcome back',
      verified: 'Verified with Telegram',
      retry: 'Try again',
      close: 'Close TeleCart',
      failedTitle: {
        NETWORK: 'No connection to TeleCart',
        SESSION_EXPIRED: 'Your session has ended',
        TELEGRAM_INIT_DATA_EXPIRED: 'Sign-in timed out',
        TELEGRAM_INIT_DATA_REPLAYED: 'Please reopen TeleCart',
        GENERIC: 'Telegram sign-in did not work',
      },
      errors: {
        NETWORK: 'Check your internet connection and try again. You can keep browsing as a guest.',
        SESSION_EXPIRED:
          'For your security, sessions end after a while. Close TeleCart and open it again from Telegram.',
        TELEGRAM_INIT_DATA_EXPIRED:
          'The sign-in data from Telegram has expired. Close TeleCart and open it again from Telegram.',
        TELEGRAM_INIT_DATA_REPLAYED:
          'This sign-in was already used (for example after reloading). Close TeleCart and open it again from Telegram.',
        TELEGRAM_INIT_DATA_INVALID:
          'The sign-in data could not be verified. Close TeleCart and open it again from Telegram.',
        RATE_LIMITED: 'Too many attempts. Please wait a moment and try again.',
        GENERIC: 'Please close TeleCart and open it again from Telegram. You can still browse as a guest.',
      },
    },
  },
  km: {
    appName: 'TeleCart',
    nav: { home: 'ទំព័រដើម', store: 'ហាង' },
    home: {
      title: 'ទិញពីហាងដែលអ្នកចូលចិត្តនៅលើ Telegram',
      subtitleInside: 'វិធីងាយស្រួលក្នុងការទិញពីអ្នកលក់ដែលអ្នកទុកចិត្ត នៅក្នុង Telegram ផ្ទាល់។',
      subtitleOutside: 'TeleCart ដំណើរការល្អបំផុតនៅក្នុង Telegram។ សូមបើកហាងពី bot Telegram របស់ហាងដើម្បីចាប់ផ្តើម។',
      howTitle: 'របៀបដែល TeleCart ដំណើរការ',
      step1: 'បើកហាងពី bot ឬតំណ Telegram របស់ហាង។',
      step2: 'មើលហាង ហើយជ្រើសរើសអ្វីដែលអ្នកចូលចិត្ត។',
      step3: 'គណនីរបស់អ្នកត្រូវបានផ្ទៀងផ្ទាត់ដោយសុវត្ថិភាពជាមួយ Telegram។',
      soonTitle: 'ហាងនឹងមកដល់ឆាប់ៗ',
      soonText: 'ហាងនឹងបង្ហាញនៅទីនេះ នៅពេលអ្នកលក់បើកហាងនៅលើ TeleCart។ មិនទាន់មានអ្វីសម្រាប់ទិញនៅឡើយទេ។',
      footer: 'TeleCart គឺជាសេវាឯករាជ្យ ហើយមិនពាក់ព័ន្ធជាមួយ Telegram ទេ។',
      diagnostics: 'ព័ត៌មានសម្រាប់អ្នកអភិវឌ្ឍ',
    },
    store: {
      title: 'ហាងនេះមិនទាន់បើកនៅឡើយទេ',
      notAvailable: 'ទំព័រហាងមិនទាន់មាននៅក្នុងកំណែដំបូងនេះនៃ TeleCart ទេ។',
      slug: 'តំណហាង៖ {{slug}}',
      home: 'ត្រឡប់ទៅទំព័រដើម',
    },
    customer: {
      guestTitle: 'កំពុងមើលជាភ្ញៀវ',
      guest: 'បើក TeleCart ពី Telegram ដើម្បីចូលដោយស្វ័យប្រវត្តិ។',
      signingIn: 'កំពុងចូលជាមួយ Telegram…',
      greeting: 'សួស្តី {{name}}',
      greetingNoName: 'សូមស្វាគមន៍ការត្រឡប់មកវិញ',
      verified: 'បានផ្ទៀងផ្ទាត់ជាមួយ Telegram',
      retry: 'ព្យាយាមម្តងទៀត',
      close: 'បិទ TeleCart',
      failedTitle: {
        NETWORK: 'មិនអាចភ្ជាប់ទៅ TeleCart',
        SESSION_EXPIRED: 'វគ្គរបស់អ្នកបានបញ្ចប់',
        TELEGRAM_INIT_DATA_EXPIRED: 'ការចូលអស់ពេល',
        TELEGRAM_INIT_DATA_REPLAYED: 'សូមបើក TeleCart ម្តងទៀត',
        GENERIC: 'ការចូលជាមួយ Telegram មិនដំណើរការ',
      },
      errors: {
        NETWORK: 'សូមពិនិត្យការតភ្ជាប់អ៊ីនធឺណិត ហើយព្យាយាមម្តងទៀត។ អ្នកនៅតែអាចមើលជាភ្ញៀវបាន។',
        SESSION_EXPIRED: 'ដើម្បីសុវត្ថិភាព វគ្គនឹងបញ្ចប់ក្រោយពេលមួយ។ សូមបិទ TeleCart ហើយបើកម្តងទៀតពី Telegram។',
        TELEGRAM_INIT_DATA_EXPIRED: 'ទិន្នន័យចូលពី Telegram ផុតកំណត់។ សូមបិទ TeleCart ហើយបើកម្តងទៀតពី Telegram។',
        TELEGRAM_INIT_DATA_REPLAYED:
          'ការចូលនេះត្រូវបានប្រើរួចហើយ (ឧទាហរណ៍ ក្រោយពេលផ្ទុកឡើងវិញ)។ សូមបិទ TeleCart ហើយបើកម្តងទៀតពី Telegram។',
        TELEGRAM_INIT_DATA_INVALID: 'មិនអាចផ្ទៀងផ្ទាត់ទិន្នន័យចូលបានទេ។ សូមបិទ TeleCart ហើយបើកម្តងទៀតពី Telegram។',
        RATE_LIMITED: 'ការព្យាយាមច្រើនពេក។ សូមរង់ចាំបន្តិច ហើយព្យាយាមម្តងទៀត។',
        GENERIC: 'សូមបិទ TeleCart ហើយបើកម្តងទៀតពី Telegram។ អ្នកនៅតែអាចមើលជាភ្ញៀវបាន។',
      },
    },
  },
};
