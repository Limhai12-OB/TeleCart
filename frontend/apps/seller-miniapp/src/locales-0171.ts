// PROMPT-017.1 exchanges with linked replacement orders, late faulty-product claims, financial
// corrections with administrator approval, missing-stock feedback, excess cash still owed and the
// refund business-day calendar (RD-V01..RD-V07). Khmer is PROVISIONAL and not linguistically reviewed
// (OI-055). Wording rules: TeleCart never moves money; nothing is reserved until the customer accepts;
// a correction changes nothing until an administrator approves it.
const en = {
  orders016c: {
    paymentStatus: { NOT_REQUIRED: 'Nothing to pay' },
    payment: {
      refundReason: {
        EXCHANGE_DIFFERENCE: 'The replacement is worth less than the goods sent back.',
        EXCHANGE_CANCELLED: 'The exchange was cancelled.',
        CORRECTED: 'The refund was corrected with administrator approval.',
      },
    },
  },
  orders017: {
    return: {
      title_FAULT_CLAIM: 'Faulty-product claim',
      kindName: { FAULT_CLAIM: 'Faulty-product claim' },
      resolutionName: { EXCHANGED: 'Exchanged — replacement handed over' },
    },
    refund: {
      reason: {
        EXCHANGE_DIFFERENCE: 'Exchange: replacement worth less.',
        EXCHANGE_CANCELLED: 'Exchange cancelled.',
        CORRECTED: 'Corrected refund (administrator approved).',
      },
    },
  },
  orders0171: {
    error: {
      CURRENCY_MISMATCH: 'The replacement must be priced in the order’s currency. Choose other products.',
      REPLACEMENT_UNAVAILABLE:
        'A replacement product does not have enough stock now. Change the quantities or products.',
      EXCHANGE_QUANTITY_EXCEEDED:
        'The replacement has more units than you received back. Lower the quantities.',
      CORRECTION_PENDING:
        'A correction is waiting for administrator approval. This action is possible again once it is decided.',
      EXCHANGE_IN_PROGRESS:
        'An exchange proposal is open or accepted for this request, so it cannot be resolved as a refund now. The current status is shown now.',
    },
    claim: {
      sellerNote:
        'A late faulty-product claim. Approve it to receive and inspect the goods, then refund or propose a replacement. If you decline, a TeleCart administrator reviews the case.',
    },
    propose: {
      action: 'Propose a replacement',
      title: 'Propose a replacement',
      text_one: 'Choose up to {{count}} unit (the units you received back). Prices are the current prices.',
      text_other:
        'Choose up to {{count}} units (the units you received back). Prices are the current prices.',
      window:
        'The customer has 2 hours to accept. Nothing is reserved until they accept; stock shown here may change.',
      pick: 'Replacement products',
      search: 'Search your products',
      searchSubmit: 'Search',
      loading: 'Loading your products…',
      noProducts: 'No active product found.',
      catalog: 'Products you can offer',
      available_one: '{{count}} available',
      available_other: '{{count}} available',
      add: 'Add {{name}}',
      chosen: 'Chosen replacement',
      quantity: 'Quantity of {{name}}',
      remove: 'Remove {{name}}',
      line_INVALID: 'Enter a whole number of at least 1.',
      line_UNAVAILABLE_one: 'Only {{count}} available now.',
      line_UNAVAILABLE_other: 'Only {{count}} available now.',
      items_NONE: 'Add at least one replacement product.',
      items_TOO_MANY_LINES: 'Choose at most {{max}} products.',
      items_TOO_MANY_UNITS_one: 'The replacement can have at most {{count}} unit in total.',
      items_TOO_MANY_UNITS_other: 'The replacement can have at most {{count}} units in total.',
      method: 'How the customer receives the replacement',
      chooseMethod: 'Choose pickup or delivery.',
      fee: 'Delivery fee ({{currency}})',
      feeHelp:
        'Change-of-mind exchange: you may charge a delivery fee. The customer sees it and accepts it explicitly. Leave empty for free delivery.',
      freeDelivery:
        'Faulty-product claims and exchanges under the standard rules are delivered free of charge.',
      noteHint: 'Optional. The customer sees this note. Up to 500 characters.',
      submit: 'Send proposal',
      done: 'Proposal sent. The customer has 2 hours to accept.',
    },
    proposal: {
      list: 'Replacement proposals',
      number: 'Proposal {{number}}',
      items: 'Replacement items',
      method: 'Receiving',
      issued: 'Sent',
      expires: 'Answer by',
      decided: 'Answered',
      waiting: 'Waiting for the customer. Nothing is reserved until they accept.',
      cancelledText:
        'The replacement order ended before handover. Propose again or resolve the request as a refund.',
      credit: 'Credit for goods sent back',
      replacement: 'Replacement value',
      deliveryFee: 'Delivery fee',
      additional: 'Customer pays',
      difference: 'Refund of the difference',
      status: {
        OPEN: 'Waiting for the customer',
        ACCEPTED: 'Accepted',
        DECLINED: 'Declined',
        EXPIRED: 'Expired',
        WITHDRAWN: 'Withdrawn',
        CANCELLED: 'Cancelled',
        COMPLETED: 'Completed',
      },
    },
    replacement: {
      title: 'Replacement orders',
      list: 'Replacement orders',
      link: 'Replacement order {{reference}}',
      badge: 'Replacement',
      for: 'Replacement for {{reference}}',
      credit: 'Exchange credit (not cash)',
    },
    resolve: {
      asRefund: 'Resolve as refund',
      textExchange:
        'No replacement will be sent. The refund is the value of the units received back, minus any difference already owed for this exchange. No delivery fee is refunded for an exchange.',
      textClaim:
        'The refund is the value of the units received back plus the matching share of the delivery fee. TeleCart computes it.',
    },
    correction: {
      action: 'Propose a correction',
      title: 'Correct this refund',
      text: 'Refund owed now: {{amount}}. Enter the lower amount you believe is owed and explain why.',
      approval:
        'A TeleCart administrator must approve the correction. Until then the refund stays as it is and cannot be started or recorded as paid.',
      amount: 'Corrected amount ({{currency}})',
      notLower: 'Enter an amount lower than {{amount}} (0 removes the refund).',
      reason: 'Reason',
      reasonHint: 'Required. The administrator sees it. Up to 500 characters.',
      submit: 'Send for approval',
      sent: 'Correction sent. It waits for administrator approval.',
      pendingTitle: 'Waiting for administrator approval',
      requestedAt: 'Asked on',
      decisionNote: 'Administrator’s note',
      kind: { CASH_AMOUNT: 'Cash received', REFUND_OBLIGATION: 'Refund owed' },
      status: {
        PENDING: 'Waiting for approval',
        APPROVED: 'Approved',
        REJECTED: 'Rejected',
        STALE: 'Out of date',
      },
      blocked: 'The order cannot be completed until the administrator decides.',
      refundBlocked: 'This refund cannot be started or recorded as paid until the administrator decides.',
    },
    cash: {
      pendingDone: 'Correction sent. It waits for administrator approval; the cash record is unchanged.',
      approvalTitle: 'This correction needs administrator approval',
      directTitle: 'This correction is recorded directly',
      approvalRule:
        'A correction that reduces the cash difference, or any correction on a completed order, waits for a TeleCart administrator. Until then the cash record stays as it is and the order cannot be completed.',
      excessOwedLabel: 'Excess cash still owed',
      excessOwed: 'Excess cash still owed: {{amount}}. Give it back to the customer and record it.',
    },
    payment: {
      notRequired: 'Nothing to pay: the exchange credit covers this replacement.',
    },
    missing: {
      list: 'Stock taken out',
      row: '{{requested}} missing · {{applied}} taken out · {{unapplied}} not taken out',
      reason: { RESERVED_BY_OTHER_ORDERS: 'reserved by other orders' },
      partialTitle_one: '{{count}} unit could not be taken out of stock',
      partialTitle_other: '{{count}} units could not be taken out of stock',
      partialText:
        'These units are reserved by other orders, so your stock still counts them. Check the products and correct the stock once those orders are settled.',
      allApplied: 'All missing units were taken out of stock.',
      donePartial: 'Order cancelled. Some missing units could not be taken out of stock — see the details.',
    },
    refund: {
      calendarNote:
        'Public holidays for {{year}} are not configured yet, so this target counts weekends only.',
    },
  },
};

const km: typeof en = {
  orders016c: {
    paymentStatus: { NOT_REQUIRED: 'មិនចាំបាច់បង់' },
    payment: {
      refundReason: {
        EXCHANGE_DIFFERENCE: 'ទំនិញជំនួសមានតម្លៃតិចជាងទំនិញដែលបានផ្ញើត្រឡប់មកវិញ។',
        EXCHANGE_CANCELLED: 'ការប្តូរត្រូវបានបោះបង់។',
        CORRECTED: 'ការសងប្រាក់វិញត្រូវបានកែតម្រូវ ដោយមានការយល់ព្រមពីអ្នកគ្រប់គ្រង។',
      },
    },
  },
  orders017: {
    return: {
      title_FAULT_CLAIM: 'ការទាមទារផលិតផលខូច',
      kindName: { FAULT_CLAIM: 'ការទាមទារផលិតផលខូច' },
      resolutionName: { EXCHANGED: 'បានប្តូរ — ទំនិញជំនួសត្រូវបានប្រគល់' },
    },
    refund: {
      reason: {
        EXCHANGE_DIFFERENCE: 'ការប្តូរ៖ ទំនិញជំនួសមានតម្លៃតិចជាង។',
        EXCHANGE_CANCELLED: 'ការប្តូរត្រូវបានបោះបង់។',
        CORRECTED: 'ការសងប្រាក់វិញដែលបានកែតម្រូវ (អ្នកគ្រប់គ្រងបានយល់ព្រម)។',
      },
    },
  },
  orders0171: {
    error: {
      CURRENCY_MISMATCH: 'ទំនិញជំនួសត្រូវកំណត់តម្លៃជារូបិយប័ណ្ណរបស់ការបញ្ជាទិញ។ សូមជ្រើសរើសផលិតផលផ្សេង។',
      REPLACEMENT_UNAVAILABLE: 'ផលិតផលជំនួសមួយមិនមានស្តុកគ្រប់គ្រាន់ឥឡូវនេះទេ។ សូមប្តូរចំនួន ឬផលិតផល។',
      EXCHANGE_QUANTITY_EXCEEDED: 'ទំនិញជំនួសមានចំនួនច្រើនជាងចំនួនដែលអ្នកបានទទួលត្រឡប់មកវិញ។ សូមបន្ថយចំនួន។',
      CORRECTION_PENDING: 'ការកែតម្រូវមួយកំពុងរង់ចាំការយល់ព្រមពីអ្នកគ្រប់គ្រង។ សកម្មភាពនេះអាចធ្វើបានវិញ នៅពេលវាត្រូវបានសម្រេច។',
      EXCHANGE_IN_PROGRESS:
        'សំណើប្តូរមួយកំពុងបើក ឬត្រូវបានទទួលយកសម្រាប់សំណើនេះ ដូច្នេះមិនអាចដោះស្រាយជាការសងប្រាក់វិញឥឡូវនេះបានទេ។ ស្ថានភាពបច្ចុប្បន្នត្រូវបានបង្ហាញឥឡូវនេះ។',
    },
    claim: {
      sellerNote:
        'ការទាមទារផលិតផលខូចយឺត។ យល់ព្រមដើម្បីទទួល និងត្រួតពិនិត្យទំនិញ បន្ទាប់មកសងប្រាក់វិញ ឬស្នើទំនិញជំនួស។ ប្រសិនបើអ្នកបដិសេធ អ្នកគ្រប់គ្រង TeleCart នឹងពិនិត្យករណីនេះ។',
    },
    propose: {
      action: 'ស្នើទំនិញជំនួស',
      title: 'ស្នើទំនិញជំនួស',
      text_one: 'ជ្រើសរើសរហូតដល់ {{count}} ឯកតា (ឯកតាដែលអ្នកបានទទួលត្រឡប់មកវិញ)។ តម្លៃគឺជាតម្លៃបច្ចុប្បន្ន។',
      text_other: 'ជ្រើសរើសរហូតដល់ {{count}} ឯកតា (ឯកតាដែលអ្នកបានទទួលត្រឡប់មកវិញ)។ តម្លៃគឺជាតម្លៃបច្ចុប្បន្ន។',
      window: 'អតិថិជនមានពេល 2 ម៉ោងដើម្បីទទួលយក។ គ្មានអ្វីត្រូវបានកក់ទុករហូតដល់ពួកគេទទួលយកទេ។ ស្តុកដែលបង្ហាញនៅទីនេះអាចផ្លាស់ប្តូរ។',
      pick: 'ផលិតផលជំនួស',
      search: 'ស្វែងរកផលិតផលរបស់អ្នក',
      searchSubmit: 'ស្វែងរក',
      loading: 'កំពុងផ្ទុកផលិតផលរបស់អ្នក…',
      noProducts: 'រកមិនឃើញផលិតផលសកម្មទេ។',
      catalog: 'ផលិតផលដែលអ្នកអាចផ្តល់ជូន',
      available_one: 'មាន {{count}}',
      available_other: 'មាន {{count}}',
      add: 'បន្ថែម {{name}}',
      chosen: 'ទំនិញជំនួសដែលបានជ្រើសរើស',
      quantity: 'ចំនួន {{name}}',
      remove: 'ដក {{name}} ចេញ',
      line_INVALID: 'សូមបញ្ចូលចំនួនគត់យ៉ាងហោចណាស់ 1។',
      line_UNAVAILABLE_one: 'មានតែ {{count}} ប៉ុណ្ណោះឥឡូវនេះ។',
      line_UNAVAILABLE_other: 'មានតែ {{count}} ប៉ុណ្ណោះឥឡូវនេះ។',
      items_NONE: 'សូមបន្ថែមផលិតផលជំនួសយ៉ាងហោចណាស់មួយ។',
      items_TOO_MANY_LINES: 'ជ្រើសរើសបានច្រើនបំផុត {{max}} ផលិតផល។',
      items_TOO_MANY_UNITS_one: 'ទំនិញជំនួសអាចមានច្រើនបំផុត {{count}} ឯកតាសរុប។',
      items_TOO_MANY_UNITS_other: 'ទំនិញជំនួសអាចមានច្រើនបំផុត {{count}} ឯកតាសរុប។',
      method: 'របៀបដែលអតិថិជនទទួលទំនិញជំនួស',
      chooseMethod: 'សូមជ្រើសរើសការមកយក ឬការដឹកជញ្ជូន។',
      fee: 'ថ្លៃដឹកជញ្ជូន ({{currency}})',
      feeHelp:
        'ការប្តូរដោយសារប្តូរចិត្ត៖ អ្នកអាចគិតថ្លៃដឹកជញ្ជូន។ អតិថិជនឃើញវា ហើយទទួលយកវាយ៉ាងច្បាស់។ ទុកទទេសម្រាប់ការដឹកជញ្ជូនឥតគិតថ្លៃ។',
      freeDelivery: 'ការទាមទារផលិតផលខូច និងការប្តូរតាមច្បាប់ស្តង់ដារ ត្រូវបានដឹកជញ្ជូនដោយឥតគិតថ្លៃ។',
      noteHint: 'ស្រេចចិត្ត។ អតិថិជនឃើញកំណត់ចំណាំនេះ។ រហូតដល់ 500 តួអក្សរ។',
      submit: 'ផ្ញើសំណើ',
      done: 'សំណើត្រូវបានផ្ញើ។ អតិថិជនមានពេល 2 ម៉ោងដើម្បីទទួលយក។',
    },
    proposal: {
      list: 'សំណើទំនិញជំនួស',
      number: 'សំណើទី {{number}}',
      items: 'ទំនិញជំនួស',
      method: 'ការទទួល',
      issued: 'បានផ្ញើ',
      expires: 'ឆ្លើយតបមុន',
      decided: 'បានឆ្លើយតប',
      waiting: 'កំពុងរង់ចាំអតិថិជន។ គ្មានអ្វីត្រូវបានកក់ទុករហូតដល់ពួកគេទទួលយកទេ។',
      cancelledText: 'ការបញ្ជាទិញជំនួសបានបញ្ចប់មុនការប្រគល់។ សូមស្នើម្តងទៀត ឬដោះស្រាយសំណើជាការសងប្រាក់វិញ។',
      credit: 'ឥណទានសម្រាប់ទំនិញដែលបានផ្ញើត្រឡប់មកវិញ',
      replacement: 'តម្លៃទំនិញជំនួស',
      deliveryFee: 'ថ្លៃដឹកជញ្ជូន',
      additional: 'អតិថិជនបង់',
      difference: 'ការសងប្រាក់វិញនូវភាពខុសគ្នា',
      status: {
        OPEN: 'កំពុងរង់ចាំអតិថិជន',
        ACCEPTED: 'បានទទួលយក',
        DECLINED: 'បានបដិសេធ',
        EXPIRED: 'ផុតកំណត់',
        WITHDRAWN: 'បានដកចេញ',
        CANCELLED: 'បានបោះបង់',
        COMPLETED: 'បានបញ្ចប់',
      },
    },
    replacement: {
      title: 'ការបញ្ជាទិញជំនួស',
      list: 'ការបញ្ជាទិញជំនួស',
      link: 'ការបញ្ជាទិញជំនួស {{reference}}',
      badge: 'ជំនួស',
      for: 'ជំនួសឱ្យ {{reference}}',
      credit: 'ឥណទានប្តូរ (មិនមែនសាច់ប្រាក់)',
    },
    resolve: {
      asRefund: 'ដោះស្រាយជាការសងប្រាក់វិញ',
      textExchange:
        'គ្មានទំនិញជំនួសនឹងត្រូវផ្ញើទេ។ ការសងប្រាក់វិញគឺជាតម្លៃនៃឯកតាដែលបានទទួលត្រឡប់មកវិញ ដកភាពខុសគ្នាដែលបានជំពាក់រួចសម្រាប់ការប្តូរនេះ។ គ្មានថ្លៃដឹកជញ្ជូនត្រូវបានសងវិញសម្រាប់ការប្តូរទេ។',
      textClaim: 'ការសងប្រាក់វិញគឺជាតម្លៃនៃឯកតាដែលបានទទួលត្រឡប់មកវិញ បូកនឹងចំណែកដែលត្រូវគ្នានៃថ្លៃដឹកជញ្ជូន។ TeleCart គណនាវា។',
    },
    correction: {
      action: 'ស្នើការកែតម្រូវ',
      title: 'កែតម្រូវការសងប្រាក់វិញនេះ',
      text: 'ការសងប្រាក់វិញដែលជំពាក់ឥឡូវនេះ៖ {{amount}}។ សូមបញ្ចូលចំនួនទាបជាងដែលអ្នកគិតថាជំពាក់ ហើយពន្យល់មូលហេតុ។',
      approval:
        'អ្នកគ្រប់គ្រង TeleCart ត្រូវយល់ព្រមលើការកែតម្រូវ។ រហូតដល់ពេលនោះ ការសងប្រាក់វិញនៅដដែល ហើយមិនអាចចាប់ផ្តើម ឬកត់ត្រាថាបានបង់បានទេ។',
      amount: 'ចំនួនដែលបានកែតម្រូវ ({{currency}})',
      notLower: 'សូមបញ្ចូលចំនួនទាបជាង {{amount}} (0 លុបការសងប្រាក់វិញ)។',
      reason: 'មូលហេតុ',
      reasonHint: 'ចាំបាច់។ អ្នកគ្រប់គ្រងឃើញវា។ រហូតដល់ 500 តួអក្សរ។',
      submit: 'ផ្ញើដើម្បីយល់ព្រម',
      sent: 'ការកែតម្រូវត្រូវបានផ្ញើ។ វារង់ចាំការយល់ព្រមពីអ្នកគ្រប់គ្រង។',
      pendingTitle: 'កំពុងរង់ចាំការយល់ព្រមពីអ្នកគ្រប់គ្រង',
      requestedAt: 'បានស្នើនៅ',
      decisionNote: 'កំណត់ចំណាំរបស់អ្នកគ្រប់គ្រង',
      kind: { CASH_AMOUNT: 'សាច់ប្រាក់បានទទួល', REFUND_OBLIGATION: 'ការសងប្រាក់វិញដែលជំពាក់' },
      status: {
        PENDING: 'កំពុងរង់ចាំការយល់ព្រម',
        APPROVED: 'បានយល់ព្រម',
        REJECTED: 'បានបដិសេធ',
        STALE: 'ហួសសម័យ',
      },
      blocked: 'ការបញ្ជាទិញមិនអាចបញ្ចប់បានទេ រហូតដល់អ្នកគ្រប់គ្រងសម្រេច។',
      refundBlocked: 'ការសងប្រាក់វិញនេះមិនអាចចាប់ផ្តើម ឬកត់ត្រាថាបានបង់បានទេ រហូតដល់អ្នកគ្រប់គ្រងសម្រេច។',
    },
    cash: {
      pendingDone: 'ការកែតម្រូវត្រូវបានផ្ញើ។ វារង់ចាំការយល់ព្រមពីអ្នកគ្រប់គ្រង កំណត់ត្រាសាច់ប្រាក់មិនផ្លាស់ប្តូរទេ។',
      approvalTitle: 'ការកែតម្រូវនេះត្រូវការការយល់ព្រមពីអ្នកគ្រប់គ្រង',
      directTitle: 'ការកែតម្រូវនេះត្រូវបានកត់ត្រាដោយផ្ទាល់',
      approvalRule:
        'ការកែតម្រូវដែលកាត់បន្ថយភាពខុសគ្នានៃសាច់ប្រាក់ ឬការកែតម្រូវណាមួយលើការបញ្ជាទិញដែលបានបញ្ចប់ រង់ចាំអ្នកគ្រប់គ្រង TeleCart។ រហូតដល់ពេលនោះ កំណត់ត្រាសាច់ប្រាក់នៅដដែល ហើយការបញ្ជាទិញមិនអាចបញ្ចប់បានទេ។',
      excessOwedLabel: 'សាច់ប្រាក់លើសដែលនៅជំពាក់',
      excessOwed: 'សាច់ប្រាក់លើសដែលនៅជំពាក់៖ {{amount}}។ សូមប្រគល់វាជូនអតិថិជនវិញ ហើយកត់ត្រាវា។',
    },
    payment: {
      notRequired: 'មិនចាំបាច់បង់៖ ឥណទានប្តូរគ្របដណ្តប់ទំនិញជំនួសនេះ។',
    },
    missing: {
      list: 'ស្តុកដែលបានដកចេញ',
      row: 'ខ្វះ {{requested}} · បានដកចេញ {{applied}} · មិនបានដកចេញ {{unapplied}}',
      reason: { RESERVED_BY_OTHER_ORDERS: 'ត្រូវបានកក់ទុកដោយការបញ្ជាទិញផ្សេង' },
      partialTitle_one: '{{count}} ឯកតាមិនអាចដកចេញពីស្តុកបានទេ',
      partialTitle_other: '{{count}} ឯកតាមិនអាចដកចេញពីស្តុកបានទេ',
      partialText:
        'ឯកតាទាំងនេះត្រូវបានកក់ទុកដោយការបញ្ជាទិញផ្សេង ដូច្នេះស្តុករបស់អ្នកនៅតែរាប់វា។ សូមពិនិត្យផលិតផល ហើយកែតម្រូវស្តុក នៅពេលការបញ្ជាទិញទាំងនោះត្រូវបានដោះស្រាយ។',
      allApplied: 'ឯកតាដែលខ្វះទាំងអស់ត្រូវបានដកចេញពីស្តុក។',
      donePartial: 'ការបញ្ជាទិញត្រូវបានបោះបង់។ ឯកតាខ្វះខ្លះមិនអាចដកចេញពីស្តុកបានទេ — សូមមើលព័ត៌មានលម្អិត។',
    },
    refund: {
      calendarNote: 'ថ្ងៃឈប់សម្រាកសាធារណៈសម្រាប់ឆ្នាំ {{year}} មិនទាន់ត្រូវបានកំណត់ទេ ដូច្នេះគោលដៅនេះរាប់តែចុងសប្តាហ៍ប៉ុណ្ណោះ។',
    },
  },
};

export const exchangeResources = { en, km };
