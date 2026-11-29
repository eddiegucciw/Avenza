// Every AVENZA collection is prefixed so this app can share one Firebase project
// (and one Firestore database) with your other projects without clashing.
// Keep in sync with api/_lib/collections.ts and firestore.rules.
export const PREFIX = "avenza_";

export const C = {
  users: `${PREFIX}users`,
  sellerApplications: `${PREFIX}sellerApplications`,
  stores: `${PREFIX}stores`,
  subscriptionPlans: `${PREFIX}subscriptionPlans`,
  subscriptions: `${PREFIX}subscriptions`,
  subscriptionPayments: `${PREFIX}subscriptionPayments`,
  products: `${PREFIX}products`,
  productImages: `${PREFIX}productImages`,
  orders: `${PREFIX}orders`,
  sellerOrders: `${PREFIX}sellerOrders`,
  payments: `${PREFIX}payments`,
  notifications: `${PREFIX}notifications`,
  platformSettings: `${PREFIX}platformSettings`,
  storeRatings: `${PREFIX}storeRatings`,
  chats: `${PREFIX}chats`,
  auditLogs: `${PREFIX}auditLogs`
} as const;
