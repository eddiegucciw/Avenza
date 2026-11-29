import { HttpError } from "./http.js";

interface MpesaConfig {
  base: string;
  key: string;
  secret: string;
  shortcode: string;
  passkey: string;
  partyB: string;
  transactionType: string;
  callbackUrl: string;
}

// Values pasted on a phone often pick up spaces, quotes or a line break; strip them.
export const env = (name: string) => process.env[name]?.trim().replace(/^["']|["']$/g, "") || undefined;

function config(): MpesaConfig {
  const key = env("MPESA_CONSUMER_KEY");
  const secret = env("MPESA_CONSUMER_SECRET");
  const shortcode = env("MPESA_SHORTCODE");
  const passkey = env("MPESA_PASSKEY");
  const appUrl = env("APP_URL")?.replace(/\/$/, "");
  const callbackSecret = env("MPESA_CALLBACK_SECRET");

  if (!key || !secret || !shortcode || !passkey || !appUrl || !callbackSecret) {
    throw new HttpError(503, "M-PESA payments are not configured yet. Please use cash on delivery or try again later.");
  }
  return {
    base: env("MPESA_ENV")?.toLowerCase() === "production" ? "https://api.safaricom.co.ke" : "https://sandbox.safaricom.co.ke",
    key, secret, shortcode, passkey,
    partyB: env("MPESA_PARTY_B") || shortcode,
    transactionType: env("MPESA_TRANSACTION_TYPE") || "CustomerPayBillOnline",
    callbackUrl: `${appUrl}/api/payments/mpesa-callback?secret=${encodeURIComponent(callbackSecret)}`
  };
}

/** Throws a clear error before we reserve stock if M-PESA is not set up. */
export function assertMpesaConfigured() {
  config();
}

/** Accepts 07XXXXXXXX, 01XXXXXXXX, +2547…, 2547… and returns 2547XXXXXXXX / 2541XXXXXXXX, or null. */
export function normalizeKePhone(raw: string): string | null {
  let p = raw.replace(/[\s\-()]/g, "");
  if (p.startsWith("+")) p = p.slice(1);
  if (p.startsWith("0")) p = "254" + p.slice(1);
  else if (/^[71]\d{8}$/.test(p)) p = "254" + p;
  return /^254[71]\d{8}$/.test(p) ? p : null;
}

function timestamp(): string {
  // Daraja expects YYYYMMDDHHmmss; use Kenyan time (UTC+3).
  const d = new Date(Date.now() + 3 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}`;
}

async function accessToken(c: MpesaConfig): Promise<string> {
  const auth = Buffer.from(`${c.key}:${c.secret}`).toString("base64");
  let res: Response;
  try {
    res = await fetch(`${c.base}/oauth/v1/generate?grant_type=client_credentials`, {
      headers: { Authorization: `Basic ${auth}` }
    });
  } catch (e) {
    console.error("Daraja unreachable", e);
    throw new HttpError(502, "Could not reach M-PESA. Please try again in a moment.");
  }
  const data = (await res.json().catch(() => ({}))) as { access_token?: string; errorMessage?: string };
  if (!res.ok || !data.access_token) {
    console.error("Daraja auth failed", res.status, data);
    if (res.status === 400 || res.status === 401) {
      const where = c.base.includes("sandbox") ? "sandbox" : "production";
      throw new HttpError(502, `M-PESA rejected the app keys (${where}). Check MPESA_CONSUMER_KEY and MPESA_CONSUMER_SECRET in Vercel match your Daraja ${where} app, then redeploy.`);
    }
    throw new HttpError(502, "Could not connect to M-PESA. Please try again.");
  }
  return data.access_token;
}

export async function stkPush(opts: { amount: number; phone: string; reference: string; description: string }) {
  const c = config();
  const ts = timestamp();
  const token = await accessToken(c);
  const res = await fetch(`${c.base}/mpesa/stkpush/v1/processrequest`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      BusinessShortCode: c.shortcode,
      Password: Buffer.from(`${c.shortcode}${c.passkey}${ts}`).toString("base64"),
      Timestamp: ts,
      TransactionType: c.transactionType,
      Amount: Math.round(opts.amount),
      PartyA: opts.phone,
      PartyB: c.partyB,
      PhoneNumber: opts.phone,
      CallBackURL: c.callbackUrl,
      AccountReference: opts.reference.slice(0, 12),
      TransactionDesc: opts.description.slice(0, 13)
    })
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, string>;
  if (!res.ok || data.ResponseCode !== "0" || !data.CheckoutRequestID) {
    console.error("STK push failed", res.status, data);
    throw new HttpError(502, data.errorMessage || data.ResponseDescription || "M-PESA could not send the payment prompt.");
  }
  return { checkoutRequestId: data.CheckoutRequestID, merchantRequestId: data.MerchantRequestID ?? "" };
}

export type StkQueryResult = { final: true; resultCode: number; resultDesc: string } | { final: false; message: string };

/** Asks Daraja for the outcome of an STK push (used when a callback is late or missing). */
export async function stkQuery(checkoutRequestId: string): Promise<StkQueryResult> {
  const c = config();
  const ts = timestamp();
  const token = await accessToken(c);
  const res = await fetch(`${c.base}/mpesa/stkpushquery/v1/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      BusinessShortCode: c.shortcode,
      Password: Buffer.from(`${c.shortcode}${c.passkey}${ts}`).toString("base64"),
      Timestamp: ts,
      CheckoutRequestID: checkoutRequestId
    })
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, string>;
  if (data.ResultCode !== undefined && data.ResultCode !== null && data.ResultCode !== "") {
    return { final: true, resultCode: Number(data.ResultCode), resultDesc: String(data.ResultDesc ?? "") };
  }
  return { final: false, message: data.errorMessage || "The payment is still being processed." };
}
