
import { db } from "../_lib/firebase-admin.js";
import type { Query } from "firebase-admin/firestore";
import { handler, requireRole } from "../_lib/http.js";
import { C } from "../_lib/collections.js";

type Filter = {
  field: string;
  op: "==" | "in";
  value: string | string[];
};

async function count(col: string, filters: Filter[] = []) {
  let query: Query = db.collection(col);

  for (const filter of filters) {
    query = query.where(
      filter.field,
      filter.op,
      filter.value
    );
  }

  const result = await query.count().get();
  return result.data().count;
}

async function total(col: string): Promise<number> {
  const snapshot = await db
    .collection(col)
    .where("status", "==", "SUCCESSFUL")
    .select("amountKes")
    .get();

  return snapshot.docs.reduce((sum, document) => {
    const amount = Number(document.get("amountKes") ?? 0);

    return sum + (
      Number.isFinite(amount) && amount > 0
        ? amount
        : 0
    );
  }, 0);
}

export default handler(async (req) => {
  await requireRole(req, "admin");

  const [
    users,
    sellers,
    applications,
    live,
    pendingProducts,
    orders,
    activeSubs,
    merch,
    subs,
    payOk,
    payAll
  ] = await Promise.all([
    count(C.users),

    count(C.users, [
      { field: "role", op: "==", value: "seller" }
    ]),

    count(C.sellerApplications, [
      { field: "status", op: "==", value: "PENDING" }
    ]),

    count(C.products, [
      { field: "status", op: "==", value: "PUBLISHED" }
    ]),

    count(C.products, [
      { field: "status", op: "==", value: "PENDING_APPROVAL" }
    ]),

    count(C.orders),

    count(C.subscriptions, [
      { field: "status", op: "==", value: "ACTIVE" }
    ]),

    total(C.payments),
    total(C.subscriptionPayments),

    count(C.payments, [
      { field: "status", op: "==", value: "SUCCESSFUL" }
    ]),

    count(C.payments, [
      {
        field: "status",
        op: "in",
        value: [
          "SUCCESSFUL",
          "FAILED",
          "CANCELLED",
          "EXPIRED"
        ]
      }
    ])
  ]);

  return {
    users,
    sellers,
    applications,
    live,
    pendingProducts,
    orders,
    activeSubs,
    merch,
    subs,
    successRate: payAll
      ? `${Math.round((payOk / payAll) * 100)}%`
      : "—"
  };
});
