// Seller Mini App strings. Khmer is PROVISIONAL and not linguistically reviewed (TOD-16, OI-055, RD-K07).
import { storeResources } from './locales-014b';
import { simplificationResources } from './locales-014b1';
import { catalogResources } from './locales-014c';
import { ordersResources } from './locales-016a';
import { orderActionsResources } from './locales-016b';
import { paymentFulfillmentResources } from './locales-016c';
import { aftersalesResources } from './locales-017';
import { exchangeResources } from './locales-0171';

const base = {
  en: {
    appName: 'TeleCart Seller',
    start: {
      checking: 'Checking your Telegram account…',
      outsideTitle: 'Open this app from Telegram',
      outsideText: 'The seller app signs you in with your Telegram account. Open it from the TeleCart bot.',
      reopen: 'Close and reopen',
      retry: 'Try again',
    },
    welcome: {
      title: 'Sell with TeleCart',
      text: 'Your Telegram account is not connected to a seller account yet.',
      newTitle: 'I am new to TeleCart',
      newText: 'Create a seller account with this Telegram account. You can add a password and email later.',
      terms: 'I accept the TeleCart seller terms (development version {{version}}).',
      create: 'Create my seller account',
      existingTitle: 'I already have a seller account',
      existingText: 'Sign in once with your username and password to connect this Telegram account.',
      username: 'Username',
      password: 'Password',
      showPassword: 'Show password',
      hidePassword: 'Hide password',
      connect: 'Connect my account',
      useExisting: 'I already have an account',
      useNew: 'I am new to TeleCart',
    },
    home: {
      greeting: 'Your seller account',
      storesTitle: 'Your stores',
      storesEmpty: 'You have no store yet.',
      storesError: 'Your stores could not be loaded.',
      securityTitle: 'Account security',
      password: 'Password',
      passwordSet: 'Set',
      passwordMissing: 'Not set yet',
      email: 'Recovery email',
      emailVerified: 'Confirmed',
      emailMissing: 'Not confirmed yet',
      emailNeeded: 'A confirmed recovery email is needed before a store can go live.',
      account: 'Account',
    },
    account: {
      title: 'Account',
      signOut: 'Sign out of the seller app',
      signedOutTitle: 'You signed out',
      signedOutText: 'Close the app. Open it again from Telegram to sign in.',
      back: 'Back to home',
    },
    status: {
      ACTIVE: 'Active',
      DRAFT: 'Draft',
      PUBLISHED: 'Live',
      PAUSED: 'Paused',
      SUSPENDED: 'Suspended',
      CLOSING: 'Closing',
      CLOSED: 'Closed',
    },
    errors: {
      expiredTitle: 'Your session has ended',
      expiredText: 'For your security, close the app and open it again from Telegram.',
      networkTitle: 'No connection',
      networkText: 'Check your connection and try again.',
      genericTitle: 'Something went wrong',
      genericText: 'Close the app and open it again from Telegram.',
      lockedTitle: 'This account is locked',
      lockedText: 'This account is locked for security review. Contact TeleCart support.',
      AUTHENTICATION_FAILED: 'The username or password is incorrect.',
      SELLER_ALREADY_LINKED:
        'This seller account is already connected to another Telegram account. Disconnect it on the website first.',
      TELEGRAM_ALREADY_LINKED:
        'This Telegram account is already connected to a seller account. Close and reopen the app.',
      TERMS: 'Accept the terms to continue.',
      RATE_LIMITED: 'Too many attempts. Wait a few minutes and try again.',
    },
    footer: 'TeleCart is an independent service and is not affiliated with Telegram.',
  },
  km: {
    appName: 'TeleCart អ្នកលក់',
    start: {
      checking: 'កំពុងពិនិត្យគណនី Telegram របស់អ្នក…',
      outsideTitle: 'សូមបើកកម្មវិធីនេះពី Telegram',
      outsideText: 'កម្មវិធីអ្នកលក់ចូលគណនីអ្នកដោយប្រើគណនី Telegram។ សូមបើកវាពីបូត TeleCart។',
      reopen: 'បិទ ហើយបើកម្តងទៀត',
      retry: 'ព្យាយាមម្តងទៀត',
    },
    welcome: {
      title: 'លក់ជាមួយ TeleCart',
      text: 'គណនី Telegram របស់អ្នកមិនទាន់ភ្ជាប់ជាមួយគណនីអ្នកលក់នៅឡើយទេ។',
      newTitle: 'ខ្ញុំថ្មីនៅ TeleCart',
      newText: 'បង្កើតគណនីអ្នកលក់ជាមួយគណនី Telegram នេះ។ អ្នកអាចបន្ថែមពាក្យសម្ងាត់ និងអ៊ីមែលនៅពេលក្រោយ។',
      terms: 'ខ្ញុំទទួលយកលក្ខខណ្ឌអ្នកលក់ TeleCart (កំណែអភិវឌ្ឍន៍ {{version}})។',
      create: 'បង្កើតគណនីអ្នកលក់របស់ខ្ញុំ',
      existingTitle: 'ខ្ញុំមានគណនីអ្នកលក់រួចហើយ',
      existingText: 'ចូលម្តងដោយប្រើឈ្មោះអ្នកប្រើ និងពាក្យសម្ងាត់ ដើម្បីភ្ជាប់គណនី Telegram នេះ។',
      username: 'ឈ្មោះអ្នកប្រើ',
      password: 'ពាក្យសម្ងាត់',
      showPassword: 'បង្ហាញពាក្យសម្ងាត់',
      hidePassword: 'លាក់ពាក្យសម្ងាត់',
      connect: 'ភ្ជាប់គណនីរបស់ខ្ញុំ',
      useExisting: 'ខ្ញុំមានគណនីរួចហើយ',
      useNew: 'ខ្ញុំថ្មីនៅ TeleCart',
    },
    home: {
      greeting: 'គណនីអ្នកលក់របស់អ្នក',
      storesTitle: 'ហាងរបស់អ្នក',
      storesEmpty: 'អ្នកមិនទាន់មានហាងនៅឡើយទេ។',
      storesError: 'មិនអាចផ្ទុកហាងរបស់អ្នកបានទេ។',
      securityTitle: 'សុវត្ថិភាពគណនី',
      password: 'ពាក្យសម្ងាត់',
      passwordSet: 'បានកំណត់',
      passwordMissing: 'មិនទាន់កំណត់',
      email: 'អ៊ីមែលសង្គ្រោះ',
      emailVerified: 'បានបញ្ជាក់',
      emailMissing: 'មិនទាន់បញ្ជាក់',
      emailNeeded: 'ត្រូវការអ៊ីមែលសង្គ្រោះដែលបានបញ្ជាក់ មុនពេលហាងអាចដាក់ឱ្យដំណើរការ។',
      account: 'គណនី',
    },
    account: {
      title: 'គណនី',
      signOut: 'ចាកចេញពីកម្មវិធីអ្នកលក់',
      signedOutTitle: 'អ្នកបានចាកចេញ',
      signedOutText: 'សូមបិទកម្មវិធី។ បើកវាម្តងទៀតពី Telegram ដើម្បីចូល។',
      back: 'ត្រឡប់ទៅទំព័រដើម',
    },
    status: {
      ACTIVE: 'សកម្ម',
      DRAFT: 'សេចក្តីព្រាង',
      PUBLISHED: 'កំពុងដំណើរការ',
      PAUSED: 'បានផ្អាក',
      SUSPENDED: 'បានព្យួរ',
      CLOSING: 'កំពុងបិទ',
      CLOSED: 'បានបិទ',
    },
    errors: {
      expiredTitle: 'វគ្គរបស់អ្នកបានបញ្ចប់',
      expiredText: 'ដើម្បីសុវត្ថិភាព សូមបិទកម្មវិធី ហើយបើកម្តងទៀតពី Telegram។',
      networkTitle: 'គ្មានការតភ្ជាប់',
      networkText: 'សូមពិនិត្យការតភ្ជាប់ ហើយព្យាយាមម្តងទៀត។',
      genericTitle: 'មានបញ្ហាកើតឡើង',
      genericText: 'សូមបិទកម្មវិធី ហើយបើកម្តងទៀតពី Telegram។',
      lockedTitle: 'គណនីនេះត្រូវបានចាក់សោ',
      lockedText: 'គណនីនេះត្រូវបានចាក់សោសម្រាប់ការត្រួតពិនិត្យសុវត្ថិភាព។ សូមទាក់ទងជំនួយ TeleCart។',
      AUTHENTICATION_FAILED: 'ឈ្មោះអ្នកប្រើ ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវ។',
      SELLER_ALREADY_LINKED: 'គណនីអ្នកលក់នេះបានភ្ជាប់ជាមួយគណនី Telegram ផ្សេងរួចហើយ។ សូមផ្តាច់វានៅលើគេហទំព័រជាមុនសិន។',
      TELEGRAM_ALREADY_LINKED: 'គណនី Telegram នេះបានភ្ជាប់ជាមួយគណនីអ្នកលក់រួចហើយ។ សូមបិទ ហើយបើកកម្មវិធីម្តងទៀត។',
      TERMS: 'សូមទទួលយកលក្ខខណ្ឌដើម្បីបន្ត។',
      RATE_LIMITED: 'ការព្យាយាមច្រើនពេក។ សូមរង់ចាំបន្តិច ហើយព្យាយាមម្តងទៀត។',
    },
    footer: 'TeleCart គឺជាសេវាឯករាជ្យ ហើយមិនពាក់ព័ន្ធនឹង Telegram ទេ។',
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
            merge(
              merge(
                merge(base.en as Tree, storeResources.en as unknown as Tree),
                simplificationResources.en as unknown as Tree,
              ),
              catalogResources.en as unknown as Tree,
            ),
            ordersResources.en as unknown as Tree,
          ),
          orderActionsResources.en as unknown as Tree,
        ),
        paymentFulfillmentResources.en as unknown as Tree,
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
            merge(
              merge(
                merge(base.km as Tree, storeResources.km as unknown as Tree),
                simplificationResources.km as unknown as Tree,
              ),
              catalogResources.km as unknown as Tree,
            ),
            ordersResources.km as unknown as Tree,
          ),
          orderActionsResources.km as unknown as Tree,
        ),
        paymentFulfillmentResources.km as unknown as Tree,
      ),
      aftersalesResources.km as unknown as Tree,
    ),
    exchangeResources.km as unknown as Tree,
  ),
};
