import * as functions from "firebase-functions";
import * as admin from "firebase-admin";
import axios from "axios";
const db = admin.firestore();

// ⚠️ Configure these with: firebase functions:config:set daraja.key="..." daraja.secret="..." daraja.shortcode="..." daraja.passkey="..." daraja.callback="https://<region>-<project>.cloudfunctions.net/mpesaCallback" daraja.env="sandbox"
// Never commit real values here.
const cfg = () => {
  const c: any = functions.config().daraja || {};
  return {
    key: c.key,
    secret: c.secret,
    shortcode: c.shortcode,
    passkey: c.passkey,
    callback: c.callback,
    env: c.env || "sandbox"
  };
};

const baseUrl = (env: string) =>
  env === "production"
    ? "https://api.safaricom.co.ke"
    : "https://sandbox.safaricom.co.ke";

async function getAccessToken(): Promise<string> {
  const { key, secret, env } = cfg();
  if (!key || !secret) throw new functions.https.HttpsError("failed-precondition", "Daraja credentials missing.");
  const url = `${baseUrl(env)}/oauth/v1/generate?grant_type=client_credentials`;
  const auth = Buffer.from(`${key}:${secret}`).toString("base64");
  const res = await axios.get(url, { headers: { Authorization: `Basic ${auth}` } });
  return res.data.access_token;
}

function stkTimestamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

export const initiateMpesa = functions.https.onCall(async (data, ctx) => {
  if (!ctx.auth) throw new functions.https.HttpsError("unauthenticated", "Sign in required.");
  const uid = ctx.auth.uid;
  const { orderId, subscriptionId, phone, amountKes, type } = data ?? {};

  const kind = type === "SUBSCRIPTION" ? "SUBSCRIPTION" : "ORDER";

  let amount = 0;
  let customerId = uid;

  if (kind === "ORDER") {
    if (!orderId) throw new functions.https.HttpsError("invalid-argument", "orderId required.");
    const orderSnap = await db.doc(`orders/${orderId}`).get();
    if (!orderSnap.exists) throw new functions.https.HttpsError("not-found", "Order missing.");
    const o = orderSnap.data()!;
    if (o.customerId !== uid) throw new functions.https.HttpsError("permission-denied", "Not your order.");
    if (o.paymentStatus === "PAID") throw new functions.https.HttpsError("failed-precondition", "Already paid.");
    amount = o.totalKes;
  } else {
    if (!subscriptionId) throw new functions.https.HttpsError("invalid-argument", "subscriptionId required.");
    const subSnap = await db.doc(`subscriptions/${subscriptionId}`).get();
    if (!subSnap.exists) throw new functions.https.HttpsError("not-found", "Subscription missing.");
    const sub = subSnap.data()!;
    if (sub.sellerId !== uid) throw new functions.https.HttpsError("permission-denied", "Not your subscription.");
    const planSnap = await db.doc(`subscriptionPlans/${sub.planId}`).get();
    if (!planSnap.exists) throw new functions.https.HttpsError("not-found", "Plan missing.");
    amount = planSnap.data()!.priceKes;
  }

  const c = cfg();
  const timestamp = stkTimestamp();
  const password = Buffer.from(`${c.shortcode}${c.passkey}${timestamp}`).toString("base64");
  const token = await getAccessToken();
  const stkUrl = `${baseUrl(c.env)}/mpesa/stkpush/v1/processrequest`;

  const paymentRef = db.collection("payments").doc();
  await paymentRef.set({
    orderId: orderId ?? null,
    subscriptionId: subscriptionId ?? null,
    customerId,
    amountKes: amount,
    phone,
    method: "MPESA",
    type: kind,
    status: "INITIATED",
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  });

  try {
    const res = await axios.post(stkUrl, {
      BusinessShortCode: c.shortcode,
      Password: password,
      Timestamp: timestamp,
      TransactionType: "CustomerPayBillOnline",
      Amount: amount,
      PartyA: phone,
      PartyB: c.shortcode,
      PhoneNumber: phone,
      CallBackURL: c.callback,
      AccountReference: kind === "ORDER" ? `ORDER-${orderId}` : `SUB-${subscriptionId}`,
      TransactionDesc: kind === "ORDER" ? "AVENZA order" : "AVENZA subscription"
    }, { headers: { Authorization: `Bearer ${token}` } });

    await paymentRef.update({
      checkoutRequestId: res.data.CheckoutRequestID,
      merchantRequestId: res.data.MerchantRequestID,
      status: "PENDING",
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    return { paymentId: paymentRef.id, checkoutRequestId: res.data.CheckoutRequestID };
  } catch (e: any) {
    await paymentRef.update({
      status: "FAILED",
      error: e?.response?.data ?? String(e?.message ?? e),
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });
    throw new functions.https.HttpsError("internal", "Daraja request failed.");
  }
});

export const mpesaCallback = functions.https.onRequest(async (req, res) => {
  try {
    const body = req.body;
    const stk = body?.Body?.stkCallback;
    if (!stk) { res.status(200).send("ok"); return; }

    const { CheckoutRequestID, ResultCode, ResultDesc, CallbackMetadata } = stk;

    const q = await db.collection("payments").where("checkoutRequestId", "==", CheckoutRequestID).limit(1).get();
    if (q.empty) { res.status(200).send("unknown"); return; }
    const payDoc = q.docs[0];
    const pay = payDoc.data();
    if (pay.status === "SUCCESSFUL") { res.status(200).send("dup"); return; }

    if (ResultCode === 0) {
      const items: any[] = CallbackMetadata?.Item ?? [];
      const receipt = items.find(i => i.Name === "MpesaReceiptNumber")?.Value;
      const amount = items.find(i => i.Name === "Amount")?.Value;

      if (amount !== pay.amountKes) {
        await payDoc.ref.update({ status: "FAILED", error: "AMOUNT_MISMATCH", updatedAt: admin.firestore.FieldValue.serverTimestamp() });
        res.status(200).send("mismatch"); return;
      }

      await payDoc.ref.update({
        status: "SUCCESSFUL",
        mpesaReceipt: receipt,
        rawCallback: body,
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });

      if (pay.type === "ORDER" && pay.orderId) {
        const orderRef = db.doc(`orders/${pay.orderId}`);
        await orderRef.update({
          paymentStatus: "PAID", status: "CONFIRMED",
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        });
        const soSnap = await orderRef.collection("sellerOrders").get();
        for (const so of soSnap.docs) {
          await so.ref.update({
            paymentStatus: "PAID", status: "CONFIRMED",
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
          });
        }
      } else if (pay.type === "SUBSCRIPTION" && pay.subscriptionId) {
        const subRef = db.doc(`subscriptions/${pay.subscriptionId}`);
        const subSnap = await subRef.get();
        if (subSnap.exists) {
          const sub = subSnap.data()!;
          const planSnap = await db.doc(`subscriptionPlans/${sub.planId}`).get();
          const days = planSnap.exists ? planSnap.data()!.billingPeriodDays : 30;
          const now = admin.firestore.Timestamp.now();
          const expires = admin.firestore.Timestamp.fromMillis(now.toMillis() + days * 86400_000);
          await subRef.update({
            status: "ACTIVE", startedAt: now, expiresAt: expires,
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
          });
        }
      }
    } else {
      await payDoc.ref.update({
        status: "FAILED", error: ResultDesc, rawCallback: body,
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });
    }

    res.status(200).send("ok");
  } catch (e) {
    console.error(e);
    res.status(200).send("error");
  }
});
