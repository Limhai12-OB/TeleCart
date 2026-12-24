// PROMPT-016B order confirmation, rejection and delivery quote strings for customers.
// Khmer is PROVISIONAL and not linguistically reviewed (OI-055). Payment is not built yet
// (PROMPT-016C): a confirmed order says the store will contact the customer, never "pay now".
const en = {
  order016: {
    status: {
      PENDING_CONFIRMATION: 'Waiting for the store',
      AWAITING_ACCEPTANCE: 'Delivery fee to accept',
      CONFIRMED: 'Confirmed',
      REJECTED: 'Rejected by the store',
      EXPIRED: 'Expired',
      CANCELLED: 'Cancelled',
      COMPLETED: 'Completed',
    },
    problem: {
      PENDING_ORDER_LIMIT: 'You already have the maximum number of open order requests in this store',
      PENDING_ORDER_LIMITText:
        'Nothing was sent. Wait for the store to answer, or finish or cancel an open request, then try again. Your cart is kept.',
    },
  },
  order016b: {
    declinedByYou: 'Declined by you',
    toOrders: 'Go to My orders',
    state: {
      awaiting:
        'The store set the delivery fee. Check the total below and accept it by {{time}} (Cambodia time), or decline it.',
      confirmedPickup:
        'Your order is confirmed. The total is {{total}}. The store will contact you about payment and pickup.',
      confirmedDelivery:
        'Your order is confirmed. The total is {{total}}. The store will contact you about payment and delivery.',
      rejected: 'The store rejected this order request. Nothing is due.',
      rejectedReason: 'Reason: {{reason}}',
      QUOTE_DECLINED: 'You declined the delivery fee, so this request ended. Nothing is due.',
      QUOTE_EXPIRED: 'You did not accept the delivery fee in time, so this request ended. Nothing is due.',
      CONFIRMATION_DEADLINE_PASSED:
        'The store did not confirm in time, so this request ended. Nothing is due.',
    },
    reason: {
      OUT_OF_STOCK: 'An item is out of stock',
      CANNOT_DELIVER_TO_AREA: 'The store cannot deliver to your area',
      OTHER: 'Another reason',
    },
    quote: {
      title: 'Delivery fee from the store',
      revised: 'The store changed the delivery fee. This is the new amount.',
      products: 'Products',
      fee: 'Delivery fee',
      total: 'Total',
      estimate: 'Delivery estimate',
      expires:
        'Accept by {{time}} (Cambodia time). If you do not answer by then, the request ends and nothing is due.',
      explain:
        'If you accept, your order is confirmed with this total. If you decline, the request ends and nothing is due.',
      accept: 'Accept and confirm order',
      decline: 'Decline delivery fee',
      declineTitle: 'Decline this delivery fee?',
      declineText: 'Your order request ends and the items go back on sale. Nothing is due.',
      keep: 'Go back',
      declineConfirm: 'Decline delivery fee',
      earlier: 'Earlier delivery fees',
      replaced: 'Replaced',
      earlierRow: 'Delivery fee {{fee}} · total {{total}}',
      accepted: 'You accepted the delivery fee. Your order is confirmed.',
      declined: 'You declined the delivery fee. The request has ended.',
    },
    problem: {
      QUOTE_SUPERSEDED: 'The store changed the delivery fee — check the new amount.',
      QUOTE_EXPIRED: 'This quote has expired.',
      INVALID_STATE_TRANSITION: 'This order changed. The page shows its current status.',
      NETWORK: 'No connection. Please try again; your answer is counted only once.',
      GENERIC: 'Something went wrong. Please try again.',
      AUTHENTICATION_REQUIRED: 'Please open the store again from Telegram.',
    },
    orders: {
      acceptBy: 'Accept the delivery fee by {{time}}',
    },
  },
};

const km: typeof en = {
  order016: {
    status: {
      PENDING_CONFIRMATION: 'កំពុងរង់ចាំហាង',
      AWAITING_ACCEPTANCE: 'ថ្លៃដឹកជញ្ជូនត្រូវទទួលយក',
      CONFIRMED: 'បានបញ្ជាក់',
      REJECTED: 'ហាងបានបដិសេធ',
      EXPIRED: 'ផុតកំណត់',
      CANCELLED: 'បានបោះបង់',
      COMPLETED: 'បានបញ្ចប់',
    },
    problem: {
      PENDING_ORDER_LIMIT: 'អ្នកមានសំណើបញ្ជាទិញដែលកំពុងបើកចំនួនអតិបរមានៅហាងនេះរួចហើយ',
      PENDING_ORDER_LIMITText:
        'គ្មានអ្វីត្រូវបានផ្ញើទេ។ សូមរង់ចាំហាងឆ្លើយតប ឬបញ្ចប់ ឬបោះបង់សំណើដែលកំពុងបើក រួចព្យាយាមម្តងទៀត។ រទេះរបស់អ្នកត្រូវបានរក្សាទុក។',
    },
  },
  order016b: {
    declinedByYou: 'អ្នកបានបដិសេធ',
    toOrders: 'ទៅកាន់ការបញ្ជាទិញរបស់ខ្ញុំ',
    state: {
      awaiting: 'ហាងបានកំណត់ថ្លៃដឹកជញ្ជូន។ សូមពិនិត្យតម្លៃសរុបខាងក្រោម ហើយទទួលយកមុន {{time}} (ម៉ោងកម្ពុជា) ឬបដិសេធ។',
      confirmedPickup: 'ការបញ្ជាទិញរបស់អ្នកត្រូវបានបញ្ជាក់។ តម្លៃសរុបគឺ {{total}}។ ហាងនឹងទាក់ទងអ្នកអំពីការបង់ប្រាក់ និងការមកយក។',
      confirmedDelivery:
        'ការបញ្ជាទិញរបស់អ្នកត្រូវបានបញ្ជាក់។ តម្លៃសរុបគឺ {{total}}។ ហាងនឹងទាក់ទងអ្នកអំពីការបង់ប្រាក់ និងការដឹកជញ្ជូន។',
      rejected: 'ហាងបានបដិសេធសំណើបញ្ជាទិញនេះ។ គ្មានអ្វីត្រូវបង់ទេ។',
      rejectedReason: 'មូលហេតុ៖ {{reason}}',
      QUOTE_DECLINED: 'អ្នកបានបដិសេធថ្លៃដឹកជញ្ជូន ដូច្នេះសំណើនេះបានបញ្ចប់។ គ្មានអ្វីត្រូវបង់ទេ។',
      QUOTE_EXPIRED: 'អ្នកមិនបានទទួលយកថ្លៃដឹកជញ្ជូនទាន់ពេល ដូច្នេះសំណើនេះបានបញ្ចប់។ គ្មានអ្វីត្រូវបង់ទេ។',
      CONFIRMATION_DEADLINE_PASSED: 'ហាងមិនបានបញ្ជាក់ទាន់ពេល ដូច្នេះសំណើនេះបានបញ្ចប់។ គ្មានអ្វីត្រូវបង់ទេ។',
    },
    reason: {
      OUT_OF_STOCK: 'ទំនិញមួយអស់ស្តុក',
      CANNOT_DELIVER_TO_AREA: 'ហាងមិនអាចដឹកជញ្ជូនទៅតំបន់របស់អ្នកបានទេ',
      OTHER: 'មូលហេតុផ្សេងទៀត',
    },
    quote: {
      title: 'ថ្លៃដឹកជញ្ជូនពីហាង',
      revised: 'ហាងបានប្តូរថ្លៃដឹកជញ្ជូន។ នេះជាចំនួនថ្មី។',
      products: 'ទំនិញ',
      fee: 'ថ្លៃដឹកជញ្ជូន',
      total: 'សរុប',
      estimate: 'ការប៉ាន់ស្មានការដឹកជញ្ជូន',
      expires: 'ទទួលយកមុន {{time}} (ម៉ោងកម្ពុជា)។ បើអ្នកមិនឆ្លើយតបមុនពេលនោះទេ សំណើនឹងបញ្ចប់ ហើយគ្មានអ្វីត្រូវបង់ទេ។',
      explain:
        'បើអ្នកទទួលយក ការបញ្ជាទិញរបស់អ្នកនឹងត្រូវបានបញ្ជាក់ជាមួយតម្លៃសរុបនេះ។ បើអ្នកបដិសេធ សំណើនឹងបញ្ចប់ ហើយគ្មានអ្វីត្រូវបង់ទេ។',
      accept: 'ទទួលយក និងបញ្ជាក់ការបញ្ជាទិញ',
      decline: 'បដិសេធថ្លៃដឹកជញ្ជូន',
      declineTitle: 'បដិសេធថ្លៃដឹកជញ្ជូននេះ?',
      declineText: 'សំណើបញ្ជាទិញរបស់អ្នកនឹងបញ្ចប់ ហើយទំនិញនឹងត្រឡប់មកលក់វិញ។ គ្មានអ្វីត្រូវបង់ទេ។',
      keep: 'ត្រឡប់ក្រោយ',
      declineConfirm: 'បដិសេធថ្លៃដឹកជញ្ជូន',
      earlier: 'ថ្លៃដឹកជញ្ជូនមុនៗ',
      replaced: 'ត្រូវបានជំនួស',
      earlierRow: 'ថ្លៃដឹកជញ្ជូន {{fee}} · សរុប {{total}}',
      accepted: 'អ្នកបានទទួលយកថ្លៃដឹកជញ្ជូន។ ការបញ្ជាទិញរបស់អ្នកត្រូវបានបញ្ជាក់។',
      declined: 'អ្នកបានបដិសេធថ្លៃដឹកជញ្ជូន។ សំណើបានបញ្ចប់។',
    },
    problem: {
      QUOTE_SUPERSEDED: 'ហាងបានប្តូរថ្លៃដឹកជញ្ជូន — សូមពិនិត្យចំនួនថ្មី។',
      QUOTE_EXPIRED: 'ថ្លៃដឹកជញ្ជូននេះបានផុតកំណត់។',
      INVALID_STATE_TRANSITION: 'ការបញ្ជាទិញនេះបានផ្លាស់ប្តូរ។ ទំព័រនេះបង្ហាញស្ថានភាពបច្ចុប្បន្ន។',
      NETWORK: 'គ្មានការតភ្ជាប់។ សូមព្យាយាមម្តងទៀត ចម្លើយរបស់អ្នកត្រូវបានរាប់តែម្តងប៉ុណ្ណោះ។',
      GENERIC: 'មានបញ្ហាអ្វីមួយ។ សូមព្យាយាមម្តងទៀត។',
      AUTHENTICATION_REQUIRED: 'សូមបើកហាងម្តងទៀតពី Telegram។',
    },
    orders: {
      acceptBy: 'ទទួលយកថ្លៃដឹកជញ្ជូនមុន {{time}}',
    },
  },
};

export const quoteResources = { en, km };
