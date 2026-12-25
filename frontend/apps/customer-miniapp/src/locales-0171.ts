// PROMPT-017.1 customer exchanges with linked replacement orders, late faulty-product claims and refund
// breakdowns (RD-V01..RD-V05). Khmer is PROVISIONAL and not linguistically reviewed (OI-055). Wording
// rules: the exchange credit is a credit, never cash; nothing is reserved until the customer accepts;
// times are Cambodia time from the server; claims are text only (OI-076).
const en = {
  order016c: {
    paymentStatus: { NOT_REQUIRED: 'Nothing to pay' },
  },
  order017: {
    return: {
      title: 'Returns, exchanges and claims',
      kindName: { FAULT_CLAIM: 'Faulty-product claim' },
      resolution: {
        EXCHANGED: 'Resolved: your replacement was handed over.',
      },
      notEligible: {
        REPLACEMENT_ORDER: 'This is a replacement order, so it cannot be returned or exchanged here.',
      },
    },
    refund: {
      reason: {
        EXCHANGE_DIFFERENCE: 'Your replacement is worth less than the items you sent back.',
        EXCHANGE_CANCELLED: 'Your exchange was cancelled.',
        CORRECTED: 'The refund amount was corrected after a TeleCart review.',
      },
    },
    problem: {
      PROPOSAL_EXPIRED:
        'This proposal expired before your answer. The seller can send a new one or refund you. The current status is shown now.',
      PROPOSAL_NOT_OPEN: 'This proposal was already answered or replaced. The current status is shown now.',
      REPLACEMENT_UNAVAILABLE:
        'The replacement is no longer in stock, so nothing was reserved and your request is unchanged. You can try again later; the seller can propose something else or refund you.',
    },
  },
  order0171: {
    kindText: {
      RETURN: 'Return: send the items back for a refund.',
      EXCHANGE: 'Exchange: send the items back for a replacement.',
      FAULT_CLAIM: 'Faulty-product claim: reported after the return period; the seller decides.',
    },
    proposal: {
      title: 'Seller’s replacement proposal {{number}}',
      expires: 'Answer by {{time}} (Cambodia time)',
      items: 'Replacement items',
      replacement: 'Replacement value',
      credit: 'Credit for your returned items',
      deliveryFee: 'Delivery fee',
      free: 'Free',
      youPay: 'You pay',
      nothingToPay: 'Nothing to pay',
      difference: 'The seller refunds you',
      method: 'How you receive it',
      creditNote: 'The credit is applied to the replacement only. It is not paid out in cash.',
      differenceNote: 'The replacement is worth less, so the seller owes you the difference as a refund.',
      sellerNote: 'Seller’s note: {{note}}',
      acceptTitle: 'Accept the proposal',
      acceptText:
        'Accepting creates a replacement order linked to this order. Nothing is reserved until you accept.',
      payWith: 'How will you pay {{amount}}?',
      chooseMethod: 'Choose how you will pay.',
      accept: 'Accept replacement',
      accepted: 'Proposal accepted. Your replacement order was created.',
      decline: 'Decline',
      declineTitle: 'Decline the proposal',
      declineText: 'The seller is told. They can propose something else or refund you.',
      declineConfirm: 'Decline proposal',
      declined: 'Proposal declined.',
      status: {
        OPEN: 'Waiting for your answer',
        ACCEPTED: 'Accepted',
        DECLINED: 'Declined',
        EXPIRED: 'Expired',
        WITHDRAWN: 'Withdrawn',
        CANCELLED: 'Cancelled',
        COMPLETED: 'Completed',
      },
      statusText: {
        ACCEPTED: 'You accepted. Follow the replacement order for payment and delivery.',
        COMPLETED: 'Your replacement was handed over.',
        DECLINED: 'You declined this proposal.',
        EXPIRED: 'This proposal expired without an answer.',
        CANCELLED: 'The replacement order ended before handover. The seller can propose again or refund you.',
      },
    },
    replacement: {
      title: 'Replacement orders',
      link: 'Replacement order {{reference}}',
      badge: 'Replacement',
      for: 'Replacement for {{reference}}',
      credit: 'Exchange credit (not cash)',
      creditNote: 'The exchange credit comes from the items you sent back. It is not cash.',
    },
    claim: {
      intro:
        'The return period has ended. If a product is faulty, wrong, not as described or missing parts, you can still report it to the seller.',
      action: 'Report a faulty product',
      formTitle: 'Faulty-product claim',
      formText:
        'Describe the problem. The seller decides; if they decline, a TeleCart administrator reviews the case. Claim rules are subject to legal review.',
      reason: 'What is wrong?',
      items: 'Affected items',
      description: 'Describe the fault',
      descriptionRequired: 'Describe the fault in a few words (up to 500 characters).',
      textOnly: 'Text only. Photos cannot be sent here yet.',
      send: 'Send claim',
      sent: 'Claim sent to the seller.',
      yourDescription: 'Your description: {{note}}',
      statusText: {
        REQUESTED: 'The seller will review your claim.',
        APPROVED: 'The seller accepted your claim. Send or bring the items back as agreed.',
        DECLINED: 'The seller declined your claim. A TeleCart administrator reviews the case.',
        GOODS_RECEIVED: 'The seller received the items and will check them.',
        INSPECTED: 'The seller checked the items. They will refund you or propose a replacement.',
        RESOLVED: 'This claim is resolved.',
      },
    },
    refund: {
      merchandise: 'Products',
      deliveryFee: 'Delivery fee',
    },
    payment: {
      notRequired: 'Nothing to pay: your exchange credit covers this replacement.',
      excessOwed: 'The seller still owes you {{amount}} of extra cash you paid.',
    },
  },
};

const km: typeof en = {
  order016c: {
    paymentStatus: { NOT_REQUIRED: 'មិនចាំបាច់បង់' },
  },
  order017: {
    return: {
      title: 'ការប្រគល់វិញ ការប្តូរ និងការទាមទារ',
      kindName: { FAULT_CLAIM: 'ការទាមទារផលិតផលខូច' },
      resolution: {
        EXCHANGED: 'បានដោះស្រាយ៖ ទំនិញជំនួសរបស់អ្នកត្រូវបានប្រគល់។',
      },
      notEligible: {
        REPLACEMENT_ORDER: 'នេះជាការបញ្ជាទិញជំនួស ដូច្នេះមិនអាចប្រគល់វិញ ឬប្តូរនៅទីនេះបានទេ។',
      },
    },
    refund: {
      reason: {
        EXCHANGE_DIFFERENCE: 'ទំនិញជំនួសរបស់អ្នកមានតម្លៃតិចជាងទំនិញដែលអ្នកបានផ្ញើត្រឡប់មកវិញ។',
        EXCHANGE_CANCELLED: 'ការប្តូររបស់អ្នកត្រូវបានបោះបង់។',
        CORRECTED: 'ចំនួនការសងប្រាក់វិញត្រូវបានកែតម្រូវ បន្ទាប់ពីការពិនិត្យរបស់ TeleCart។',
      },
    },
    problem: {
      PROPOSAL_EXPIRED:
        'សំណើនេះបានផុតកំណត់មុនពេលអ្នកឆ្លើយតប។ អ្នកលក់អាចផ្ញើសំណើថ្មី ឬសងប្រាក់អ្នកវិញ។ ស្ថានភាពបច្ចុប្បន្នត្រូវបានបង្ហាញឥឡូវនេះ។',
      PROPOSAL_NOT_OPEN: 'សំណើនេះត្រូវបានឆ្លើយតប ឬជំនួសរួចហើយ។ ស្ថានភាពបច្ចុប្បន្នត្រូវបានបង្ហាញឥឡូវនេះ។',
      REPLACEMENT_UNAVAILABLE:
        'ទំនិញជំនួសលែងមានក្នុងស្តុក ដូច្នេះគ្មានអ្វីត្រូវបានកក់ទុក ហើយសំណើរបស់អ្នកនៅដដែល។ អ្នកអាចព្យាយាមម្តងទៀតពេលក្រោយ អ្នកលក់អាចស្នើអ្វីផ្សេង ឬសងប្រាក់អ្នកវិញ។',
    },
  },
  order0171: {
    kindText: {
      RETURN: 'ការប្រគល់វិញ៖ ផ្ញើទំនិញត្រឡប់មកវិញ ដើម្បីទទួលការសងប្រាក់វិញ។',
      EXCHANGE: 'ការប្តូរ៖ ផ្ញើទំនិញត្រឡប់មកវិញ ដើម្បីទទួលទំនិញជំនួស។',
      FAULT_CLAIM: 'ការទាមទារផលិតផលខូច៖ រាយការណ៍បន្ទាប់ពីរយៈពេលប្រគល់វិញ អ្នកលក់ជាអ្នកសម្រេច។',
    },
    proposal: {
      title: 'សំណើទំនិញជំនួសរបស់អ្នកលក់ទី {{number}}',
      expires: 'ឆ្លើយតបមុន {{time}} (ម៉ោងកម្ពុជា)',
      items: 'ទំនិញជំនួស',
      replacement: 'តម្លៃទំនិញជំនួស',
      credit: 'ឥណទានសម្រាប់ទំនិញដែលអ្នកបានប្រគល់វិញ',
      deliveryFee: 'ថ្លៃដឹកជញ្ជូន',
      free: 'ឥតគិតថ្លៃ',
      youPay: 'អ្នកបង់',
      nothingToPay: 'មិនចាំបាច់បង់',
      difference: 'អ្នកលក់សងប្រាក់អ្នកវិញ',
      method: 'របៀបដែលអ្នកទទួល',
      creditNote: 'ឥណទានត្រូវបានអនុវត្តចំពោះទំនិញជំនួសតែប៉ុណ្ណោះ។ វាមិនត្រូវបានបង់ជាសាច់ប្រាក់ទេ។',
      differenceNote: 'ទំនិញជំនួសមានតម្លៃតិចជាង ដូច្នេះអ្នកលក់ជំពាក់អ្នកនូវភាពខុសគ្នាជាការសងប្រាក់វិញ។',
      sellerNote: 'កំណត់ចំណាំរបស់អ្នកលក់៖ {{note}}',
      acceptTitle: 'ទទួលយកសំណើ',
      acceptText: 'ការទទួលយកបង្កើតការបញ្ជាទិញជំនួសដែលភ្ជាប់ទៅនឹងការបញ្ជាទិញនេះ។ គ្មានអ្វីត្រូវបានកក់ទុករហូតដល់អ្នកទទួលយកទេ។',
      payWith: 'តើអ្នកនឹងបង់ {{amount}} ដោយរបៀបណា?',
      chooseMethod: 'សូមជ្រើសរើសរបៀបបង់ប្រាក់។',
      accept: 'ទទួលយកទំនិញជំនួស',
      accepted: 'សំណើត្រូវបានទទួលយក។ ការបញ្ជាទិញជំនួសរបស់អ្នកត្រូវបានបង្កើត។',
      decline: 'បដិសេធ',
      declineTitle: 'បដិសេធសំណើ',
      declineText: 'អ្នកលក់ត្រូវបានជូនដំណឹង។ ពួកគេអាចស្នើអ្វីផ្សេង ឬសងប្រាក់អ្នកវិញ។',
      declineConfirm: 'បដិសេធសំណើ',
      declined: 'សំណើត្រូវបានបដិសេធ។',
      status: {
        OPEN: 'កំពុងរង់ចាំចម្លើយរបស់អ្នក',
        ACCEPTED: 'បានទទួលយក',
        DECLINED: 'បានបដិសេធ',
        EXPIRED: 'ផុតកំណត់',
        WITHDRAWN: 'បានដកចេញ',
        CANCELLED: 'បានបោះបង់',
        COMPLETED: 'បានបញ្ចប់',
      },
      statusText: {
        ACCEPTED: 'អ្នកបានទទួលយក។ សូមតាមដានការបញ្ជាទិញជំនួសសម្រាប់ការបង់ប្រាក់ និងការដឹកជញ្ជូន។',
        COMPLETED: 'ទំនិញជំនួសរបស់អ្នកត្រូវបានប្រគល់។',
        DECLINED: 'អ្នកបានបដិសេធសំណើនេះ។',
        EXPIRED: 'សំណើនេះបានផុតកំណត់ដោយគ្មានចម្លើយ។',
        CANCELLED: 'ការបញ្ជាទិញជំនួសបានបញ្ចប់មុនការប្រគល់។ អ្នកលក់អាចស្នើម្តងទៀត ឬសងប្រាក់អ្នកវិញ។',
      },
    },
    replacement: {
      title: 'ការបញ្ជាទិញជំនួស',
      link: 'ការបញ្ជាទិញជំនួស {{reference}}',
      badge: 'ជំនួស',
      for: 'ជំនួសឱ្យ {{reference}}',
      credit: 'ឥណទានប្តូរ (មិនមែនសាច់ប្រាក់)',
      creditNote: 'ឥណទានប្តូរមកពីទំនិញដែលអ្នកបានផ្ញើត្រឡប់មកវិញ។ វាមិនមែនជាសាច់ប្រាក់ទេ។',
    },
    claim: {
      intro: 'រយៈពេលប្រគល់វិញបានបញ្ចប់។ ប្រសិនបើផលិតផលខូច ខុស មិនដូចការពិពណ៌នា ឬខ្វះគ្រឿង អ្នកនៅតែអាចរាយការណ៍ទៅអ្នកលក់បាន។',
      action: 'រាយការណ៍ផលិតផលខូច',
      formTitle: 'ការទាមទារផលិតផលខូច',
      formText:
        'សូមពិពណ៌នាបញ្ហា។ អ្នកលក់ជាអ្នកសម្រេច ប្រសិនបើពួកគេបដិសេធ អ្នកគ្រប់គ្រង TeleCart នឹងពិនិត្យករណីនេះ។ ច្បាប់ទាមទារស្ថិតក្រោមការពិនិត្យផ្លូវច្បាប់។',
      reason: 'តើមានបញ្ហាអ្វី?',
      items: 'ទំនិញដែលរងផលប៉ះពាល់',
      description: 'ពិពណ៌នាការខូច',
      descriptionRequired: 'សូមពិពណ៌នាការខូចដោយពាក្យពីរបី (រហូតដល់ 500 តួអក្សរ)។',
      textOnly: 'អត្ថបទតែប៉ុណ្ណោះ។ មិនទាន់អាចផ្ញើរូបថតនៅទីនេះបានទេ។',
      send: 'ផ្ញើការទាមទារ',
      sent: 'ការទាមទារត្រូវបានផ្ញើទៅអ្នកលក់។',
      yourDescription: 'ការពិពណ៌នារបស់អ្នក៖ {{note}}',
      statusText: {
        REQUESTED: 'អ្នកលក់នឹងពិនិត្យការទាមទាររបស់អ្នក។',
        APPROVED: 'អ្នកលក់បានទទួលយកការទាមទាររបស់អ្នក។ សូមផ្ញើ ឬយកទំនិញមកវិញតាមការព្រមព្រៀង។',
        DECLINED: 'អ្នកលក់បានបដិសេធការទាមទាររបស់អ្នក។ អ្នកគ្រប់គ្រង TeleCart នឹងពិនិត្យករណីនេះ។',
        GOODS_RECEIVED: 'អ្នកលក់បានទទួលទំនិញ ហើយនឹងពិនិត្យវា។',
        INSPECTED: 'អ្នកលក់បានពិនិត្យទំនិញ។ ពួកគេនឹងសងប្រាក់អ្នកវិញ ឬស្នើទំនិញជំនួស។',
        RESOLVED: 'ការទាមទារនេះត្រូវបានដោះស្រាយ។',
      },
    },
    refund: {
      merchandise: 'ផលិតផល',
      deliveryFee: 'ថ្លៃដឹកជញ្ជូន',
    },
    payment: {
      notRequired: 'មិនចាំបាច់បង់៖ ឥណទានប្តូររបស់អ្នកគ្របដណ្តប់ទំនិញជំនួសនេះ។',
      excessOwed: 'អ្នកលក់នៅជំពាក់អ្នក {{amount}} នៃសាច់ប្រាក់លើសដែលអ្នកបានបង់។',
    },
  },
};

export const exchangeResources = { en, km };
