// PROMPT-016B order confirmation, rejection and delivery quote strings, and the Orders tab (OI-091).
// Khmer is PROVISIONAL and not linguistically reviewed (OI-055). No string offers payment or
// dispatch: those come with PROMPT-016C, so a confirmed order only says that the total is fixed.
const en = {
  nav: {
    orders: 'Orders',
    backOrders: 'Back to order requests',
  },
  orders016: {
    text: 'Requests customers sent to this store, newest first. Confirm, quote the delivery fee or reject each one.',
    status: {
      PENDING_CONFIRMATION: 'Waiting for you',
      AWAITING_ACCEPTANCE: 'Waiting for customer',
      CONFIRMED: 'Confirmed',
      REJECTED: 'Rejected',
      EXPIRED: 'Expired',
      CANCELLED: 'Cancelled',
      COMPLETED: 'Completed',
    },
    ended: {
      SELLER_REJECTED:
        'You rejected this request. The customer was told and the reserved items were released.',
      QUOTE_DECLINED:
        'The customer declined the delivery fee, so this request ended. The reserved items were released.',
      QUOTE_EXPIRED:
        'The customer did not accept the delivery fee in time, so this request ended. The reserved items were released.',
      REJECTED: 'This request was rejected. The reserved items were released.',
    },
  },
  orders016b: {
    filter: {
      label: 'Show order requests',
      ALL: 'All',
      PENDING_CONFIRMATION: 'Waiting for you',
      AWAITING_ACCEPTANCE: 'Waiting for customer',
      CONFIRMED: 'Confirmed',
    },
    noneWaiting: 'Nothing is waiting for you right now.',
    emptyFiltered: 'No order requests here',
    emptyFilteredText: 'Choose another filter to see other order requests.',
    confirmBy: 'Answer by {{time}}',
    answerBy: 'Customer answers by {{time}}',
    cambodiaTime: 'Times are Cambodia time.',
    state: {
      pending:
        'Waiting for you. Confirm or reject it by {{time}} (Cambodia time); otherwise the request ends and the reserved items are released.',
      pendingDelivery:
        'Waiting for you. Send the delivery fee or reject it by {{time}} (Cambodia time); otherwise the request ends and the reserved items are released.',
      awaiting:
        'Waiting for the customer to accept the delivery fee. They can answer until {{time}} (Cambodia time); otherwise the request ends and the reserved items are released.',
      confirmed: 'Confirmed. The total is fixed at {{total}}.',
      confirmedAt: 'Confirmed on {{time}} (Cambodia time).',
      confirmedNext:
        'Payment and delivery or pickup are not handled in TeleCart yet. Arrange them with the customer directly.',
      rejectedReason: 'Reason: {{reason}}',
    },
    actionsTitle: 'What to do',
    total: 'Total',
    updatedTitle: 'Order updated',
    problemTitle: 'The order was not changed',
    confirm: {
      action: 'Confirm order',
      title: 'Confirm this order?',
      text: 'The customer sees that the order is confirmed. The total is {{total}} (pickup, no delivery fee), and the items stay reserved.',
      keep: 'Not now',
      submit: 'Confirm order',
      done: 'Order confirmed.',
    },
    quote: {
      action: 'Send delivery fee',
      revise: 'Change delivery fee',
      title: 'Send the delivery fee',
      reviseTitle: 'Change the delivery fee',
      fee: 'Delivery fee ({{currency}})',
      feeHint_USD: 'In US dollars, up to 2 decimals, for example 1.50.',
      feeHint_KHR: 'In riel, whole riel only, for example 5000.',
      feeInvalid_USD: 'Enter an amount in US dollars with up to 2 decimals, for example 1.50.',
      feeInvalid_KHR: 'Enter a whole number of riel without separators, for example 5000.',
      estimate: 'Delivery estimate',
      estimateHint: 'For example: today before 6 pm. Up to 120 characters.',
      optional: 'optional',
      preview: 'Products {{products}} + delivery {{fee}} = total {{total}}',
      previewEmpty: 'Enter the delivery fee to see the total for the customer.',
      expiry:
        'The customer has 2 hours to accept (at most 4 hours after the first fee). If they do not answer, the request ends.',
      firstNote: 'You can change the fee up to 2 times while the customer has not answered.',
      reviseNote_one:
        'The new fee replaces fee version {{version}}, and the customer must accept it again. After this change you can change it {{count}} more time.',
      reviseNote_other:
        'The new fee replaces fee version {{version}}, and the customer must accept it again. After this change you can change it {{count}} more times.',
      reviseLast:
        'The new fee replaces fee version {{version}}, and the customer must accept it again. This is your last change.',
      submit: 'Send to customer',
      cancel: 'Cancel',
      done: 'Delivery fee sent. Waiting for the customer to accept it.',
      revised: 'New delivery fee sent. Waiting for the customer to accept it.',
    },
    reject: {
      action: 'Reject order',
      title: 'Reject this order?',
      text: 'The customer is told, and the reserved items go back on sale. This cannot be undone.',
      reason: 'Reason',
      OUT_OF_STOCK: 'Out of stock',
      CANNOT_DELIVER_TO_AREA: 'Cannot deliver to this area',
      OTHER: 'Other',
      note: 'Note for your records (not shown to the customer)',
      noteHint: 'Up to 500 characters.',
      noteRequired:
        'Write a short note for your records (up to 500 characters). The customer does not see it.',
      chooseReason: 'Choose a reason.',
      keep: 'Keep order',
      submit: 'Reject order',
      done: 'Order rejected. The reserved items were released.',
    },
    quotes: {
      title: 'Delivery fees sent',
      version: 'Fee version {{version}}',
      fee: 'Delivery fee',
      total: 'Total',
      estimate: 'Estimate',
      issued: 'Sent',
      expires: 'Answer by',
      status: {
        OPEN: 'Open',
        SUPERSEDED: 'Replaced',
        ACCEPTED: 'Accepted',
        DECLINED: 'Declined',
        EXPIRED: 'Expired',
        WITHDRAWN: 'Withdrawn',
      },
    },
    history: {
      title: 'History',
      created: 'Request received',
    },
    error: {
      ORDER_CHANGED:
        'This order changed while you were looking at it. The current version is shown now; check it and try again.',
      INVALID_STATE_TRANSITION: 'This is no longer possible for this order. Its current status is shown now.',
      QUOTE_EXPIRED:
        'The delivery fee has expired. The request closes automatically in a moment; its current status is shown now.',
      QUOTE_REVISION_LIMIT: 'You have already changed the delivery fee twice. It cannot be changed again.',
      CONFIRMATION_DEADLINE_PASSED:
        'The time to answer this request has passed. It closes automatically in a moment.',
      QUOTE_REQUIRED: 'Delivery orders need a delivery fee: send the fee instead of confirming.',
      QUOTE_NOT_APPLICABLE: 'Pickup orders have no delivery fee: confirm the order instead.',
      NETWORK:
        'No connection. We could not tell whether this was saved. Press the button again: it is applied only once.',
    },
  },
};

const km: typeof en = {
  nav: {
    orders: 'ការបញ្ជាទិញ',
    backOrders: 'ត្រឡប់ទៅសំណើបញ្ជាទិញ',
  },
  orders016: {
    text: 'សំណើដែលអតិថិជនបានផ្ញើមកហាងនេះ ថ្មីបំផុតមុនគេ។ បញ្ជាក់ កំណត់ថ្លៃដឹកជញ្ជូន ឬបដិសេធសំណើនីមួយៗ។',
    status: {
      PENDING_CONFIRMATION: 'កំពុងរង់ចាំអ្នក',
      AWAITING_ACCEPTANCE: 'កំពុងរង់ចាំអតិថិជន',
      CONFIRMED: 'បានបញ្ជាក់',
      REJECTED: 'បានបដិសេធ',
      EXPIRED: 'ផុតកំណត់',
      CANCELLED: 'បានបោះបង់',
      COMPLETED: 'បានបញ្ចប់',
    },
    ended: {
      SELLER_REJECTED: 'អ្នកបានបដិសេធសំណើនេះ។ អតិថិជនត្រូវបានជូនដំណឹង ហើយទំនិញដែលបានកក់ត្រូវបានដោះលែង។',
      QUOTE_DECLINED: 'អតិថិជនបានបដិសេធថ្លៃដឹកជញ្ជូន ដូច្នេះសំណើនេះបានបញ្ចប់។ ទំនិញដែលបានកក់ត្រូវបានដោះលែង។',
      QUOTE_EXPIRED: 'អតិថិជនមិនបានទទួលយកថ្លៃដឹកជញ្ជូនទាន់ពេល ដូច្នេះសំណើនេះបានបញ្ចប់។ ទំនិញដែលបានកក់ត្រូវបានដោះលែង។',
      REJECTED: 'សំណើនេះត្រូវបានបដិសេធ។ ទំនិញដែលបានកក់ត្រូវបានដោះលែង។',
    },
  },
  orders016b: {
    filter: {
      label: 'បង្ហាញសំណើបញ្ជាទិញ',
      ALL: 'ទាំងអស់',
      PENDING_CONFIRMATION: 'កំពុងរង់ចាំអ្នក',
      AWAITING_ACCEPTANCE: 'កំពុងរង់ចាំអតិថិជន',
      CONFIRMED: 'បានបញ្ជាក់',
    },
    noneWaiting: 'ពេលនេះគ្មានអ្វីកំពុងរង់ចាំអ្នកទេ។',
    emptyFiltered: 'គ្មានសំណើបញ្ជាទិញនៅទីនេះទេ',
    emptyFilteredText: 'ជ្រើសរើសតម្រងផ្សេង ដើម្បីមើលសំណើបញ្ជាទិញផ្សេងទៀត។',
    confirmBy: 'ឆ្លើយតបមុន {{time}}',
    answerBy: 'អតិថិជនឆ្លើយតបមុន {{time}}',
    cambodiaTime: 'ម៉ោងទាំងអស់ជាម៉ោងកម្ពុជា។',
    state: {
      pending:
        'កំពុងរង់ចាំអ្នក។ សូមបញ្ជាក់ ឬបដិសេធមុន {{time}} (ម៉ោងកម្ពុជា); បើមិនដូច្នោះទេ សំណើនឹងបញ្ចប់ ហើយទំនិញដែលបានកក់នឹងត្រូវដោះលែង។',
      pendingDelivery:
        'កំពុងរង់ចាំអ្នក។ សូមផ្ញើថ្លៃដឹកជញ្ជូន ឬបដិសេធមុន {{time}} (ម៉ោងកម្ពុជា); បើមិនដូច្នោះទេ សំណើនឹងបញ្ចប់ ហើយទំនិញដែលបានកក់នឹងត្រូវដោះលែង។',
      awaiting:
        'កំពុងរង់ចាំអតិថិជនទទួលយកថ្លៃដឹកជញ្ជូន។ ពួកគេអាចឆ្លើយតបរហូតដល់ {{time}} (ម៉ោងកម្ពុជា); បើមិនដូច្នោះទេ សំណើនឹងបញ្ចប់ ហើយទំនិញដែលបានកក់នឹងត្រូវដោះលែង។',
      confirmed: 'បានបញ្ជាក់។ តម្លៃសរុបត្រូវបានកំណត់ត្រឹម {{total}}។',
      confirmedAt: 'បានបញ្ជាក់នៅ {{time}} (ម៉ោងកម្ពុជា)។',
      confirmedNext:
        'ការបង់ប្រាក់ និងការដឹកជញ្ជូន ឬការមកយក មិនទាន់ដំណើរការក្នុង TeleCart នៅឡើយទេ។ សូមរៀបចំជាមួយអតិថិជនដោយផ្ទាល់។',
      rejectedReason: 'មូលហេតុ៖ {{reason}}',
    },
    actionsTitle: 'អ្វីដែលត្រូវធ្វើ',
    total: 'សរុប',
    updatedTitle: 'ការបញ្ជាទិញត្រូវបានធ្វើបច្ចុប្បន្នភាព',
    problemTitle: 'ការបញ្ជាទិញមិនត្រូវបានផ្លាស់ប្តូរទេ',
    confirm: {
      action: 'បញ្ជាក់ការបញ្ជាទិញ',
      title: 'បញ្ជាក់ការបញ្ជាទិញនេះ?',
      text: 'អតិថិជនឃើញថាការបញ្ជាទិញត្រូវបានបញ្ជាក់។ តម្លៃសរុបគឺ {{total}} (មកយកផ្ទាល់ គ្មានថ្លៃដឹកជញ្ជូន) ហើយទំនិញនៅតែកក់ទុក។',
      keep: 'មិនមែនឥឡូវទេ',
      submit: 'បញ្ជាក់ការបញ្ជាទិញ',
      done: 'ការបញ្ជាទិញត្រូវបានបញ្ជាក់។',
    },
    quote: {
      action: 'ផ្ញើថ្លៃដឹកជញ្ជូន',
      revise: 'ប្តូរថ្លៃដឹកជញ្ជូន',
      title: 'ផ្ញើថ្លៃដឹកជញ្ជូន',
      reviseTitle: 'ប្តូរថ្លៃដឹកជញ្ជូន',
      fee: 'ថ្លៃដឹកជញ្ជូន ({{currency}})',
      feeHint_USD: 'ជាដុល្លារអាមេរិក រហូតដល់ ២ ខ្ទង់ទសភាគ ឧទាហរណ៍ 1.50។',
      feeHint_KHR: 'ជារៀល ចំនួនគត់ប៉ុណ្ណោះ ឧទាហរណ៍ 5000។',
      feeInvalid_USD: 'បញ្ចូលចំនួនជាដុល្លារអាមេរិក រហូតដល់ ២ ខ្ទង់ទសភាគ ឧទាហរណ៍ 1.50។',
      feeInvalid_KHR: 'បញ្ចូលចំនួនរៀលជាចំនួនគត់ ដោយគ្មានសញ្ញាបំបែក ឧទាហរណ៍ 5000។',
      estimate: 'ការប៉ាន់ស្មានការដឹកជញ្ជូន',
      estimateHint: 'ឧទាហរណ៍៖ ថ្ងៃនេះមុនម៉ោង ៦ ល្ងាច។ រហូតដល់ ១២០ តួអក្សរ។',
      optional: 'ស្រេចចិត្ត',
      preview: 'ទំនិញ {{products}} + ដឹកជញ្ជូន {{fee}} = សរុប {{total}}',
      previewEmpty: 'បញ្ចូលថ្លៃដឹកជញ្ជូន ដើម្បីមើលតម្លៃសរុបសម្រាប់អតិថិជន។',
      expiry: 'អតិថិជនមានពេល ២ ម៉ោង ដើម្បីទទួលយក (យូរបំផុត ៤ ម៉ោង បន្ទាប់ពីថ្លៃដំបូង)។ បើពួកគេមិនឆ្លើយតបទេ សំណើនឹងបញ្ចប់។',
      firstNote: 'អ្នកអាចប្តូរថ្លៃបានរហូតដល់ ២ ដង ខណៈពេលអតិថិជនមិនទាន់ឆ្លើយតប។',
      reviseNote_one:
        'ថ្លៃថ្មីជំនួសថ្លៃកំណែទី {{version}} ហើយអតិថិជនត្រូវទទួលយកម្តងទៀត។ បន្ទាប់ពីការប្តូរនេះ អ្នកអាចប្តូរបាន {{count}} ដងទៀត។',
      reviseNote_other:
        'ថ្លៃថ្មីជំនួសថ្លៃកំណែទី {{version}} ហើយអតិថិជនត្រូវទទួលយកម្តងទៀត។ បន្ទាប់ពីការប្តូរនេះ អ្នកអាចប្តូរបាន {{count}} ដងទៀត។',
      reviseLast: 'ថ្លៃថ្មីជំនួសថ្លៃកំណែទី {{version}} ហើយអតិថិជនត្រូវទទួលយកម្តងទៀត។ នេះជាការប្តូរចុងក្រោយរបស់អ្នក។',
      submit: 'ផ្ញើទៅអតិថិជន',
      cancel: 'បោះបង់',
      done: 'ថ្លៃដឹកជញ្ជូនត្រូវបានផ្ញើ។ កំពុងរង់ចាំអតិថិជនទទួលយក។',
      revised: 'ថ្លៃដឹកជញ្ជូនថ្មីត្រូវបានផ្ញើ។ កំពុងរង់ចាំអតិថិជនទទួលយក។',
    },
    reject: {
      action: 'បដិសេធការបញ្ជាទិញ',
      title: 'បដិសេធការបញ្ជាទិញនេះ?',
      text: 'អតិថិជននឹងត្រូវបានជូនដំណឹង ហើយទំនិញដែលបានកក់នឹងត្រឡប់មកលក់វិញ។ សកម្មភាពនេះមិនអាចត្រឡប់វិញបានទេ។',
      reason: 'មូលហេតុ',
      OUT_OF_STOCK: 'អស់ស្តុក',
      CANNOT_DELIVER_TO_AREA: 'មិនអាចដឹកជញ្ជូនទៅតំបន់នេះបានទេ',
      OTHER: 'ផ្សេងទៀត',
      note: 'កំណត់ចំណាំសម្រាប់កំណត់ត្រារបស់អ្នក (អតិថិជនមិនឃើញទេ)',
      noteHint: 'រហូតដល់ ៥០០ តួអក្សរ។',
      noteRequired: 'សរសេរកំណត់ចំណាំខ្លីសម្រាប់កំណត់ត្រារបស់អ្នក (រហូតដល់ ៥០០ តួអក្សរ)។ អតិថិជនមិនឃើញវាទេ។',
      chooseReason: 'ជ្រើសរើសមូលហេតុ។',
      keep: 'រក្សាការបញ្ជាទិញ',
      submit: 'បដិសេធការបញ្ជាទិញ',
      done: 'ការបញ្ជាទិញត្រូវបានបដិសេធ។ ទំនិញដែលបានកក់ត្រូវបានដោះលែង។',
    },
    quotes: {
      title: 'ថ្លៃដឹកជញ្ជូនដែលបានផ្ញើ',
      version: 'ថ្លៃកំណែទី {{version}}',
      fee: 'ថ្លៃដឹកជញ្ជូន',
      total: 'សរុប',
      estimate: 'ការប៉ាន់ស្មាន',
      issued: 'បានផ្ញើ',
      expires: 'ឆ្លើយតបមុន',
      status: {
        OPEN: 'កំពុងបើក',
        SUPERSEDED: 'ត្រូវបានជំនួស',
        ACCEPTED: 'បានទទួលយក',
        DECLINED: 'បានបដិសេធ',
        EXPIRED: 'ផុតកំណត់',
        WITHDRAWN: 'បានដកវិញ',
      },
    },
    history: {
      title: 'ប្រវត្តិ',
      created: 'បានទទួលសំណើ',
    },
    error: {
      ORDER_CHANGED:
        'ការបញ្ជាទិញនេះបានផ្លាស់ប្តូរ ខណៈពេលអ្នកកំពុងមើល។ កំណែបច្ចុប្បន្នត្រូវបានបង្ហាញឥឡូវនេះ សូមពិនិត្យ ហើយព្យាយាមម្តងទៀត។',
      INVALID_STATE_TRANSITION:
        'សកម្មភាពនេះមិនអាចធ្វើបានទៀតទេសម្រាប់ការបញ្ជាទិញនេះ។ ស្ថានភាពបច្ចុប្បន្នត្រូវបានបង្ហាញឥឡូវនេះ។',
      QUOTE_EXPIRED:
        'ថ្លៃដឹកជញ្ជូនបានផុតកំណត់។ សំណើនេះនឹងបិទដោយស្វ័យប្រវត្តិក្នុងពេលបន្តិចទៀត។ ស្ថានភាពបច្ចុប្បន្នត្រូវបានបង្ហាញឥឡូវនេះ។',
      QUOTE_REVISION_LIMIT: 'អ្នកបានប្តូរថ្លៃដឹកជញ្ជូនពីរដងរួចហើយ។ មិនអាចប្តូរម្តងទៀតបានទេ។',
      CONFIRMATION_DEADLINE_PASSED: 'ពេលវេលាឆ្លើយតបសំណើនេះបានកន្លងផុត។ វានឹងបិទដោយស្វ័យប្រវត្តិក្នុងពេលបន្តិចទៀត។',
      QUOTE_REQUIRED: 'ការបញ្ជាទិញដឹកជញ្ជូនត្រូវការថ្លៃដឹកជញ្ជូន៖ សូមផ្ញើថ្លៃជំនួសឱ្យការបញ្ជាក់។',
      QUOTE_NOT_APPLICABLE: 'ការបញ្ជាទិញមកយកផ្ទាល់គ្មានថ្លៃដឹកជញ្ជូនទេ៖ សូមបញ្ជាក់ការបញ្ជាទិញជំនួសវិញ។',
      NETWORK: 'គ្មានការតភ្ជាប់។ យើងមិនដឹងថាវាត្រូវបានរក្សាទុកឬអត់។ សូមចុចប៊ូតុងម្តងទៀត៖ វាត្រូវបានអនុវត្តតែម្តងប៉ុណ្ណោះ។',
    },
  },
};

export const orderActionsResources = { en, km };
