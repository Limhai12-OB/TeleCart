// App strings. Khmer is PROVISIONAL and not linguistically reviewed (TOD-16).
export const resources = {
  en: {
    appName: 'TeleCart Administration',
    nav: {
      overview: 'Overview',
      verification: 'Seller verification',
      stores: 'Stores',
      audit: 'Audit log',
      security: 'Security',
    },
    page: {
      overviewTitle: 'Overview',
      notBuilt: 'This area is planned for a later milestone and is not available yet.',
      menu: 'Menu',
      navigation: 'Main navigation',
    },
    auth: {
      common: { loading: 'Loading…', retry: 'Try again', cancel: 'Cancel', signOut: 'Sign out' },
      fields: {
        username: 'Username',
        password: 'Password',
        code: 'Authenticator code or recovery code',
        totp: '6-digit code from your authenticator app',
      },
      errors: {
        AUTHENTICATION_FAILED: 'The sign-in details are incorrect.',
        RATE_LIMITED: 'Too many attempts. Please wait and try again.',
        RATE_LIMITED_WAIT: 'Too many attempts. Try again in about {{minutes}} minute(s).',
        SESSION_EXPIRED: 'Your session has ended. Sign in again.',
        SESSION_LOCKED: 'Your session timed out. Sign in again.',
        MFA_STEP_UP_REQUIRED: 'Confirm with your authenticator code to continue.',
        CSRF_TOKEN_INVALID: 'Your page is out of date. Reload the page and try again.',
        NETWORK: 'The TeleCart service cannot be reached right now.',
        GENERIC: 'Something went wrong. Please try again.',
      },
      login: {
        title: 'Administrator sign-in',
        submit: 'Continue',
        noRegistration: 'Administrator accounts are created only by the platform operator.',
      },
      mfa: {
        title: 'Two-step verification',
        intro: 'Enter the 6-digit code from your authenticator app, or one of your recovery codes.',
        hint: 'Each code works only once.',
        submit: 'Verify',
      },
      enrol: {
        title: 'Set up two-step verification',
        intro:
          'Two-step verification is required for every administrator. Scan the QR code with an authenticator app (for example Google Authenticator, Microsoft Authenticator or 1Password), then enter the code it shows.',
        qrAlt: 'QR code for your authenticator app',
        manual: 'Cannot scan? Enter this key manually (time-based, 6 digits, 30 seconds):',
        secretLabel: 'Setup key',
        submit: 'Confirm and continue',
      },
      codes: {
        title: 'Save your recovery codes',
        intro:
          'Each code can be used once if you lose access to your authenticator app. They are shown only now. Store them somewhere safe and offline.',
        saved: 'I have stored these recovery codes safely',
        continue: 'Continue',
      },
      security: {
        title: 'Security',
        recoveryCodes: 'Recovery codes',
        remaining: 'Unused recovery codes: {{count}}',
        regenerate: 'Create new recovery codes',
        stepUp: 'Confirm with your authenticator to create new codes',
      },
    },
  },
  km: {
    appName: 'TeleCart រដ្ឋបាល',
    nav: {
      overview: 'ទិដ្ឋភាពទូទៅ',
      verification: 'ការផ្ទៀងផ្ទាត់អ្នកលក់',
      stores: 'ហាង',
      audit: 'កំណត់ហេតុសវនកម្ម',
      security: 'សុវត្ថិភាព',
    },
    page: {
      overviewTitle: 'ទិដ្ឋភាពទូទៅ',
      notBuilt: 'ផ្នែកនេះនឹងបង្កើតនៅដំណាក់កាលក្រោយ ហើយមិនទាន់អាចប្រើបានទេ។',
      menu: 'ម៉ឺនុយ',
      navigation: 'ការរុករកចម្បង',
    },
    auth: {
      common: { loading: 'កំពុងផ្ទុក…', retry: 'ព្យាយាមម្តងទៀត', cancel: 'បោះបង់', signOut: 'ចាកចេញ' },
      fields: {
        username: 'ឈ្មោះអ្នកប្រើ',
        password: 'ពាក្យសម្ងាត់',
        code: 'លេខកូដកម្មវិធីផ្ទៀងផ្ទាត់ ឬលេខកូដសង្គ្រោះ',
        totp: 'លេខកូដ 6 ខ្ទង់ពីកម្មវិធីផ្ទៀងផ្ទាត់',
      },
      errors: {
        AUTHENTICATION_FAILED: 'ព័ត៌មានចូលមិនត្រឹមត្រូវ។',
        RATE_LIMITED: 'ការព្យាយាមច្រើនពេក។ សូមរង់ចាំ ហើយព្យាយាមម្តងទៀត។',
        RATE_LIMITED_WAIT: 'ការព្យាយាមច្រើនពេក។ សូមព្យាយាមម្តងទៀតក្នុងរយៈពេលប្រហែល {{minutes}} នាទី។',
        SESSION_EXPIRED: 'វគ្គរបស់អ្នកបានបញ្ចប់។ សូមចូលម្តងទៀត។',
        SESSION_LOCKED: 'វគ្គរបស់អ្នកអស់ពេល។ សូមចូលម្តងទៀត។',
        MFA_STEP_UP_REQUIRED: 'សូមបញ្ជាក់ដោយលេខកូដកម្មវិធីផ្ទៀងផ្ទាត់ដើម្បីបន្ត។',
        CSRF_TOKEN_INVALID: 'ទំព័ររបស់អ្នកហួសសម័យ។ សូមផ្ទុកទំព័រឡើងវិញ ហើយព្យាយាមម្តងទៀត។',
        NETWORK: 'មិនអាចភ្ជាប់ទៅសេវា TeleCart បានទេនៅពេលនេះ។',
        GENERIC: 'មានបញ្ហាកើតឡើង។ សូមព្យាយាមម្តងទៀត។',
      },
      login: {
        title: 'ការចូលរបស់អ្នកគ្រប់គ្រង',
        submit: 'បន្ត',
        noRegistration: 'គណនីអ្នកគ្រប់គ្រងត្រូវបានបង្កើតដោយប្រតិបត្តិករវេទិកាតែប៉ុណ្ណោះ។',
      },
      mfa: {
        title: 'ការផ្ទៀងផ្ទាត់ពីរជំហាន',
        intro: 'បញ្ចូលលេខកូដ 6 ខ្ទង់ពីកម្មវិធីផ្ទៀងផ្ទាត់ ឬលេខកូដសង្គ្រោះមួយ។',
        hint: 'លេខកូដនីមួយៗប្រើបានតែម្តង។',
        submit: 'ផ្ទៀងផ្ទាត់',
      },
      enrol: {
        title: 'រៀបចំការផ្ទៀងផ្ទាត់ពីរជំហាន',
        intro:
          'អ្នកគ្រប់គ្រងគ្រប់រូបត្រូវប្រើការផ្ទៀងផ្ទាត់ពីរជំហាន។ ស្កេនកូដ QR ដោយកម្មវិធីផ្ទៀងផ្ទាត់ បន្ទាប់មកបញ្ចូលលេខកូដដែលវាបង្ហាញ។',
        qrAlt: 'កូដ QR សម្រាប់កម្មវិធីផ្ទៀងផ្ទាត់',
        manual: 'មិនអាចស្កេនបាន? បញ្ចូលកូនសោនេះដោយដៃ (តាមពេលវេលា 6 ខ្ទង់ 30 វិនាទី)៖',
        secretLabel: 'កូនសោរៀបចំ',
        submit: 'បញ្ជាក់ ហើយបន្ត',
      },
      codes: {
        title: 'រក្សាទុកលេខកូដសង្គ្រោះ',
        intro:
          'លេខកូដនីមួយៗប្រើបានម្តង ប្រសិនបើអ្នកបាត់កម្មវិធីផ្ទៀងផ្ទាត់។ វាត្រូវបានបង្ហាញតែពេលនេះប៉ុណ្ណោះ។ សូមរក្សាទុកនៅកន្លែងសុវត្ថិភាព។',
        saved: 'ខ្ញុំបានរក្សាទុកលេខកូដសង្គ្រោះទាំងនេះដោយសុវត្ថិភាព',
        continue: 'បន្ត',
      },
      security: {
        title: 'សុវត្ថិភាព',
        recoveryCodes: 'លេខកូដសង្គ្រោះ',
        remaining: 'លេខកូដសង្គ្រោះមិនទាន់ប្រើ៖ {{count}}',
        regenerate: 'បង្កើតលេខកូដសង្គ្រោះថ្មី',
        stepUp: 'សូមបញ្ជាក់ដោយកម្មវិធីផ្ទៀងផ្ទាត់ដើម្បីបង្កើតលេខកូដថ្មី',
      },
    },
  },
};
