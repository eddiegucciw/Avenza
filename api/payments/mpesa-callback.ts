import type { VercelRequest, VercelResponse } from "@vercel/node";
import { applyPaymentResult } from "../_lib/payments.js";
import { env } from "../_lib/mpesa.js";

type Item = { Name: string; Value?: string | number };

/**
 * Safaricom Daraja STK callback.
 * The URL carries a secret only our server knows; the result is applied idempotently,
 * the amount is checked against our own record, and nothing from the browser is trusted.
 */
export default async function mpesaCallback(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.status(405).json({ ResultCode: 1, ResultDesc: "Method not allowed" });
    return;
  }
  const secret = env("MPESA_CALLBACK_SECRET");
  if (!secret || req.query.secret !== secret) {
    res.status(401).json({ ResultCode: 1, ResultDesc: "Unauthorized" });
    return;
  }

  try {
    const cb = (req.body as { Body?: { stkCallback?: Record<string, unknown> } })?.Body?.stkCallback;
    if (!cb || !cb.CheckoutRequestID) {
      res.status(200).json({ ResultCode: 0, ResultDesc: "Ignored" });
      return;
    }
    const items = ((cb.CallbackMetadata as { Item?: Item[] } | undefined)?.Item ?? []) as Item[];
    const value = (name: string) => items.find((i) => i.Name === name)?.Value;
    const amount = value("Amount");

    await applyPaymentResult(String(cb.CheckoutRequestID), {
      resultCode: Number(cb.ResultCode),
      resultDesc: String(cb.ResultDesc ?? ""),
      amount: amount === undefined ? undefined : Number(amount),
      receipt: value("MpesaReceiptNumber") === undefined ? undefined : String(value("MpesaReceiptNumber"))
    });
    res.status(200).json({ ResultCode: 0, ResultDesc: "Accepted" });
  } catch (e) {
    console.error("M-PESA callback error", e);
    res.status(500).json({ ResultCode: 1, ResultDesc: "Error" });
  }
}
