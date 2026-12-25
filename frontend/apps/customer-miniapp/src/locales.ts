import { storefrontResources } from './locales-015';
import { orderResources } from './locales-016a';
import { quoteResources } from './locales-016b';
import { paymentResources } from './locales-016c';
import { aftersalesResources } from './locales-017';
import { exchangeResources } from './locales-0171';

// App strings. Khmer is PROVISIONAL and not linguistically reviewed (TOD-16, OI-055).
const base = {
  en: {
    appName: 'TeleCart',
    home: {
      title: 'Open a store link to start',
      subtitleInside: 'Use the link or bot your seller shared with you in Telegram.',
      subtitleOutside:
        'TeleCart works best inside Telegram. Use the link or bot your seller shared with you.',
      howTitle: 'How TeleCart works',
      step1: 'Open a store from its Telegram bot or link.',
      step2: 'See the store’s information, delivery areas and contact.',
      step3: 'Telegram confirms your account; there is no password.',
      scopeText: 'You can open a store and read its information, but there is nothing to buy yet.',
      language: 'Language',
      footer: 'TeleCart is an independent service and is not affiliated with Telegram.',
      diagnostics: 'Developer diagnostics',
    },
    store: {
      title: 'This store is not open yet',
      home: 'Back to home',
    },
    shop: {
      loading: 'Opening store…',
      missing: 'This store link is not open, or the store has closed.',
      error: 'The store could not be loaded',
      errorText: 'Check your connection and try again.',
      policiesError: 'Delivery and return information could not be loaded.',
      retry: 'Try again',
      logo: '{{name}} logo',
      pausedTitle: 'This store is taking a break',
      pausedText: 'The seller has paused the store for now. Please check back later.',
      notOrderingTitle: 'Ordering is not available yet',
      notOrderingText: 'You cannot place an order here. Contact the store if you have a question.',
      policiesTitle: 'Store information',
      returns: 'Returns within {{days}} days.',
      pickup: 'Pickup: {{location}}',
      deliveryByApp: 'Delivery by app',
      deliveryByStore: 'Delivery by the store',
      deliveryFee: 'The store confirms the delivery fee for your order before you pay.',
      returnPreference: {
        RETURNS_7_DAYS: 'Returns within 7 days after your order is completed.',
        EXCHANGES_7_DAYS: 'Exchanges within 7 days after your order is completed.',
        STANDARD_ONLY: 'Faulty, wrong or not-as-described items follow TeleCart standard rules.',
      },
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
    home: {
      title: 'បើកតំណហាងដើម្បីចាប់ផ្តើម',
      subtitleInside: 'ប្រើតំណ ឬ bot ដែលអ្នកលក់បានចែករំលែកជាមួយអ្នកនៅក្នុង Telegram។',
      subtitleOutside: 'TeleCart ដំណើរការល្អបំផុតនៅក្នុង Telegram។ សូមប្រើតំណ ឬ bot ដែលអ្នកលក់បានចែករំលែកជាមួយអ្នក។',
      howTitle: 'របៀបដែល TeleCart ដំណើរការ',
      step1: 'បើកហាងពី bot ឬតំណ Telegram របស់ហាង។',
      step2: 'មើលព័ត៌មានហាង តំបន់ដឹកជញ្ជូន និងទំនាក់ទំនង។',
      step3: 'Telegram បញ្ជាក់គណនីរបស់អ្នក។ មិនត្រូវការពាក្យសម្ងាត់ទេ។',
      scopeText: 'អ្នកអាចបើកហាង និងអានព័ត៌មានរបស់វា ប៉ុន្តែមិនទាន់មានអ្វីសម្រាប់ទិញនៅឡើយទេ។',
      language: 'ភាសា',
      footer: 'TeleCart គឺជាសេវាឯករាជ្យ ហើយមិនពាក់ព័ន្ធជាមួយ Telegram ទេ។',
      diagnostics: 'ព័ត៌មានសម្រាប់អ្នកអភិវឌ្ឍ',
    },
    store: {
      title: 'ហាងនេះមិនទាន់បើកនៅឡើយទេ',
      home: 'ត្រឡប់ទៅទំព័រដើម',
    },
    shop: {
      loading: 'កំពុងបើកហាង…',
      missing: 'តំណហាងនេះមិនទាន់បើក ឬហាងត្រូវបានបិទ។',
      error: 'មិនអាចផ្ទុកហាងបានទេ',
      errorText: 'សូមពិនិត្យការតភ្ជាប់ ហើយព្យាយាមម្តងទៀត។',
      policiesError: 'មិនអាចផ្ទុកព័ត៌មានអំពីការដឹកជញ្ជូន និងការប្តូរត្រឡប់បានទេ។',
      retry: 'ព្យាយាមម្តងទៀត',
      logo: 'ឡូហ្គោ {{name}}',
      pausedTitle: 'ហាងនេះកំពុងសម្រាក',
      pausedText: 'អ្នកលក់បានផ្អាកហាងបណ្តោះអាសន្ន។ សូមត្រឡប់មកវិញពេលក្រោយ។',
      notOrderingTitle: 'មិនទាន់អាចបញ្ជាទិញបាននៅឡើយទេ',
      notOrderingText: 'អ្នកមិនអាចបញ្ជាទិញនៅទីនេះបានទេ។ សូមទាក់ទងហាង ប្រសិនបើអ្នកមានសំណួរ។',
      policiesTitle: 'ព័ត៌មានហាង',
      returns: 'ប្តូរទំនិញបានក្នុងរយៈពេល {{days}} ថ្ងៃ។',
      pickup: 'មកយកផ្ទាល់៖ {{location}}',
      deliveryByApp: 'ដឹកជញ្ជូនតាមកម្មវិធី',
      deliveryByStore: 'ដឹកជញ្ជូនដោយហាង',
      deliveryFee: 'ហាងបញ្ជាក់ថ្លៃដឹកជញ្ជូនសម្រាប់ការបញ្ជាទិញរបស់អ្នក មុនពេលអ្នកបង់ប្រាក់។',
      returnPreference: {
        RETURNS_7_DAYS: 'ប្រគល់វិញបានក្នុងរយៈពេល ៧ ថ្ងៃ បន្ទាប់ពីការបញ្ជាទិញរបស់អ្នកបានបញ្ចប់។',
        EXCHANGES_7_DAYS: 'ប្តូរទំនិញបានក្នុងរយៈពេល ៧ ថ្ងៃ បន្ទាប់ពីការបញ្ជាទិញរបស់អ្នកបានបញ្ចប់។',
        STANDARD_ONLY: 'ទំនិញខូច ខុស ឬមិនដូចការពិពណ៌នា អនុវត្តតាមច្បាប់ស្តង់ដាររបស់ TeleCart។',
      },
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

type Tree = { [key: string]: string | Tree };

function merge(a: Tree, b: Tree): Tree {
  const out: Tree = { ...a };
  for (const [key, value] of Object.entries(b)) {
    const current = out[key];
    out[key] = typeof value === 'object' && typeof current === 'object' ? merge(current, value) : value;
  }
  return out;
}

export const resources = {
  en: merge(
    merge(
      merge(
        merge(
          merge(
            merge(base.en as Tree, storefrontResources.en as unknown as Tree),
            orderResources.en as unknown as Tree,
          ),
          quoteResources.en as unknown as Tree,
        ),
        paymentResources.en as unknown as Tree,
      ),
      aftersalesResources.en as unknown as Tree,
    ),
    exchangeResources.en as unknown as Tree,
  ),
  km: merge(
    merge(
      merge(
        merge(
          merge(
            merge(base.km as Tree, storefrontResources.km as unknown as Tree),
            orderResources.km as unknown as Tree,
          ),
          quoteResources.km as unknown as Tree,
        ),
        paymentResources.km as unknown as Tree,
      ),
      aftersalesResources.km as unknown as Tree,
    ),
    exchangeResources.km as unknown as Tree,
  ),
};
