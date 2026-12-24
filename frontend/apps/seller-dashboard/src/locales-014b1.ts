// Seller website strings for PROMPT-014B.1 (simplified fulfillment and policies), in their own namespace
// because the website merges string files one level deep. Khmer is PROVISIONAL and not linguistically
// reviewed (TOD-16, OI-055, RD-K07).
export const simpleEn = {
  simple: {
    methodsTitle: 'How customers get orders',
    methodsText: 'Choose every way you offer. Delivery fees are agreed with each customer per order.',
    pickup: 'Store pickup',
    pickupText: 'Customers collect the order from your place.',
    byApp: 'Delivery by app',
    byAppText:
      'You book a delivery app, such as Grab or PassApp, for each order. TeleCart does not book it for you.',
    byStore: 'Delivery by store',
    byStoreText: 'You or your staff deliver the order.',
    feeNote:
      'You confirm the delivery fee for each order. The customer accepts the final amount before paying.',
    legacyZones_one: '{{count}} delivery area from earlier setup is kept but no longer used.',
    legacyZones_other: '{{count}} delivery areas from earlier setup are kept but no longer used.',
    returnsTitle: 'Returns',
    returnsText:
      'Choose what you accept. Faulty, wrong or not-as-described items are always covered by TeleCart standard rules.',
    RETURNS_7_DAYS: 'Returns within 7 days',
    RETURNS_7_DAYSText: 'Customers can return items within 7 days after the order is completed.',
    EXCHANGES_7_DAYS: 'Exchanges within 7 days',
    EXCHANGES_7_DAYSText: 'Customers can exchange items within 7 days after the order is completed.',
    STANDARD_ONLY: 'Standard rules only',
    STANDARD_ONLYText: 'Only TeleCart standard rules: faulty, wrong or not-as-described items.',
    legacyPolicy: 'Your earlier written return policy stays in force until you choose one of these.',
    newOrders: 'A change applies to new orders only. Existing orders keep the rules they were placed under.',
    saveReturns: 'Save return choice',
    savedReturns: 'Return choice saved.',
    written: 'Written policy ({{days}} days)',
    platformTitle: 'TeleCart policies',
    platformText:
      'TeleCart provides the terms, privacy notice and standard rules for every store. Accept them once per store.',
    version: 'Version {{number}}',
    accept: 'I have read these policies and accept them for this store.',
    submit: 'Accept policies',
    accepted: 'Accepted on {{date}}',
    acceptedDone: 'Policies accepted.',
    changed: 'TeleCart updated its policies. Read and accept the new versions.',
    unavailable: 'TeleCart has not published its policies yet. You can accept them once they are available.',
    testText: 'This is test text, not legal wording. Stores cannot go live with it.',
    status: {
      UNAVAILABLE: 'Not published yet',
      TEST_CONTENT: 'Test text',
      PENDING_LEGAL_APPROVAL: 'Waiting for legal approval',
      APPROVED: 'Approved',
    },
    code: {
      PLATFORM_TERMS: 'Terms',
      PRIVACY_NOTICE: 'Privacy notice',
      COMMERCE_STANDARDS: 'Standard shopping rules',
    },
    legacyTexts:
      'A privacy notice or terms you wrote earlier are kept, but customers now see TeleCart’s versions.',
  },
};

export const simpleKm = {
  simple: {
    methodsTitle: 'របៀបអតិថិជនទទួលការបញ្ជាទិញ',
    methodsText: 'ជ្រើសរើសគ្រប់វិធីដែលអ្នកផ្តល់។ ថ្លៃដឹកជញ្ជូនត្រូវបានព្រមព្រៀងជាមួយអតិថិជនម្នាក់ៗ តាមការបញ្ជាទិញនីមួយៗ។',
    pickup: 'មកយកនៅហាង',
    pickupText: 'អតិថិជនមកយកការបញ្ជាទិញពីកន្លែងរបស់អ្នក។',
    byApp: 'ដឹកជញ្ជូនតាមកម្មវិធី',
    byAppText: 'អ្នកកក់កម្មវិធីដឹកជញ្ជូន ដូចជា Grab ឬ PassApp សម្រាប់ការបញ្ជាទិញនីមួយៗ។ TeleCart មិនកក់ជំនួសអ្នកទេ។',
    byStore: 'ដឹកជញ្ជូនដោយហាង',
    byStoreText: 'អ្នក ឬបុគ្គលិករបស់អ្នក ដឹកជញ្ជូនការបញ្ជាទិញ។',
    feeNote: 'អ្នកបញ្ជាក់ថ្លៃដឹកជញ្ជូនសម្រាប់ការបញ្ជាទិញនីមួយៗ។ អតិថិជនទទួលយកចំនួនទឹកប្រាក់ចុងក្រោយ មុនពេលបង់ប្រាក់។',
    legacyZones_one: 'តំបន់ដឹកជញ្ជូន {{count}} ពីការរៀបចំមុន ត្រូវបានរក្សាទុក ប៉ុន្តែលែងប្រើទៀតហើយ។',
    legacyZones_other: 'តំបន់ដឹកជញ្ជូន {{count}} ពីការរៀបចំមុន ត្រូវបានរក្សាទុក ប៉ុន្តែលែងប្រើទៀតហើយ។',
    returnsTitle: 'ការប្រគល់វិញ',
    returnsText: 'ជ្រើសរើសអ្វីដែលអ្នកទទួលយក។ ទំនិញខូច ខុស ឬមិនដូចការពិពណ៌នា តែងតែត្រូវបានគ្របដណ្តប់ដោយច្បាប់ស្តង់ដាររបស់ TeleCart។',
    RETURNS_7_DAYS: 'ប្រគល់វិញក្នុងរយៈពេល ៧ ថ្ងៃ',
    RETURNS_7_DAYSText: 'អតិថិជនអាចប្រគល់ទំនិញវិញក្នុងរយៈពេល ៧ ថ្ងៃ បន្ទាប់ពីការបញ្ជាទិញបានបញ្ចប់។',
    EXCHANGES_7_DAYS: 'ប្តូរទំនិញក្នុងរយៈពេល ៧ ថ្ងៃ',
    EXCHANGES_7_DAYSText: 'អតិថិជនអាចប្តូរទំនិញក្នុងរយៈពេល ៧ ថ្ងៃ បន្ទាប់ពីការបញ្ជាទិញបានបញ្ចប់។',
    STANDARD_ONLY: 'តែច្បាប់ស្តង់ដារប៉ុណ្ណោះ',
    STANDARD_ONLYText: 'តែច្បាប់ស្តង់ដាររបស់ TeleCart៖ ទំនិញខូច ខុស ឬមិនដូចការពិពណ៌នា។',
    legacyPolicy: 'គោលការណ៍ប្រគល់វិញដែលអ្នកបានសរសេរពីមុន នៅតែមានសុពលភាព រហូតដល់អ្នកជ្រើសរើសមួយក្នុងចំណោមទាំងនេះ។',
    newOrders: 'ការផ្លាស់ប្តូរអនុវត្តចំពោះការបញ្ជាទិញថ្មីប៉ុណ្ណោះ។ ការបញ្ជាទិញដែលមានស្រាប់ រក្សាច្បាប់ដែលបានប្រើពេលបញ្ជាទិញ។',
    saveReturns: 'រក្សាទុកជម្រើសការប្រគល់វិញ',
    savedReturns: 'បានរក្សាទុកជម្រើសការប្រគល់វិញ។',
    written: 'គោលការណ៍ដែលបានសរសេរ ({{days}} ថ្ងៃ)',
    platformTitle: 'គោលការណ៍ TeleCart',
    platformText: 'TeleCart ផ្តល់លក្ខខណ្ឌ សេចក្តីជូនដំណឹងអំពីឯកជនភាព និងច្បាប់ស្តង់ដារ សម្រាប់ហាងទាំងអស់។ ទទួលយកម្តងសម្រាប់ហាងនីមួយៗ។',
    version: 'កំណែ {{number}}',
    accept: 'ខ្ញុំបានអានគោលការណ៍ទាំងនេះ ហើយទទួលយកសម្រាប់ហាងនេះ។',
    submit: 'ទទួលយកគោលការណ៍',
    accepted: 'បានទទួលយកនៅ {{date}}',
    acceptedDone: 'បានទទួលយកគោលការណ៍។',
    changed: 'TeleCart បានធ្វើបច្ចុប្បន្នភាពគោលការណ៍។ សូមអាន និងទទួលយកកំណែថ្មី។',
    unavailable: 'TeleCart មិនទាន់បានផ្សព្វផ្សាយគោលការណ៍របស់ខ្លួននៅឡើយទេ។ អ្នកអាចទទួលយកវា នៅពេលវាមាន។',
    testText: 'នេះជាអត្ថបទសាកល្បង មិនមែនជាពាក្យពេចន៍ផ្លូវច្បាប់ទេ។ ហាងមិនអាចដំណើរការជាមួយវាបានទេ។',
    status: {
      UNAVAILABLE: 'មិនទាន់ផ្សព្វផ្សាយ',
      TEST_CONTENT: 'អត្ថបទសាកល្បង',
      PENDING_LEGAL_APPROVAL: 'កំពុងរង់ចាំការអនុម័តផ្លូវច្បាប់',
      APPROVED: 'បានអនុម័ត',
    },
    code: {
      PLATFORM_TERMS: 'លក្ខខណ្ឌ',
      PRIVACY_NOTICE: 'សេចក្តីជូនដំណឹងអំពីឯកជនភាព',
      COMMERCE_STANDARDS: 'ច្បាប់ទិញទំនិញស្តង់ដារ',
    },
    legacyTexts: 'សេចក្តីជូនដំណឹងអំពីឯកជនភាព ឬលក្ខខណ្ឌដែលអ្នកបានសរសេរពីមុន ត្រូវបានរក្សាទុក ប៉ុន្តែឥឡូវអតិថិជនឃើញកំណែរបស់ TeleCart។',
  },
};

export const simpleErrorsEn = {
  POLICY_VERSION_CHANGED:
    'TeleCart updated its policies while you were reading. Read the new versions and try again.',
  PLATFORM_POLICIES_UNAVAILABLE: 'TeleCart has not published its policies yet.',
};
export const simpleErrorsKm = {
  POLICY_VERSION_CHANGED: 'TeleCart បានធ្វើបច្ចុប្បន្នភាពគោលការណ៍ ខណៈពេលអ្នកកំពុងអាន។ សូមអានកំណែថ្មី ហើយព្យាយាមម្តងទៀត។',
  PLATFORM_POLICIES_UNAVAILABLE: 'TeleCart មិនទាន់បានផ្សព្វផ្សាយគោលការណ៍របស់ខ្លួននៅឡើយទេ។',
};
