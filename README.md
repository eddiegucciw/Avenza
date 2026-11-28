# AVENZA

**Style without boundaries.** A multi-vendor fashion marketplace for Kenya (KES), built with React, Vite, Tailwind and Firebase, deployed on **Vercel**.

The browser talks to Firebase directly for reading data, and to small **Vercel API routes** (`/api/*`) for anything that must be trusted: placing orders, prices, stock, M-PESA, approvals. There is no separate Cloud Functions deploy.

## What works

- Customers: register, sign in, reset password, browse, search, filter by price, view variants (size/colour with their own stock), cart, checkout with **M-PESA STK Push** or **cash on delivery**, delivery or pickup, live order tracking.
- Sellers: apply (with logo), get approved, pay a subscription by M-PESA, edit store and fulfilment methods, add products with photos and variants, submit for approval, archive, fulfil orders (accept, ship, deliver, cancel with stock returned, record cash received), see sales.
- Admins: dashboard with real counts and separate merchandise/subscription revenue, approve/reject/suspend sellers, approve/reject products, create and price plans, set the delivery fee and turn cash on delivery on or off, view users and orders.
- Images: everything, photos included, is stored in **Cloud Firestore**. Firebase Storage is not used, so the free Spark plan works. Photos are resized and compressed in the browser; each product keeps a small cover and thumbnail on the product, and its gallery (up to 6 photos) in `productImages/{productId}`.
- Security: server-calculated totals, stock reserved inside a Firestore transaction, failed payments release stock, idempotent M-PESA callback with a secret URL and amount check, strict Firestore rules, roles changeable only on the server.

**Not built yet:** chat, notifications, reviews, favourites, App Check, automated tests, subscription expiry reminders.

## Project layout

```
api/                 Vercel serverless routes (server-only, uses firebase-admin)
  _lib/              shared helpers: auth, M-PESA, orders, payments
  orders/create.ts   place an order (server prices + stock)
  payments/          mpesa-callback.ts (Daraja), check.ts (status query)
  subscriptions/     start.ts (seller pays a plan)
  seller/            order-status.ts (fulfilment)
  admin/             applications.ts, products.ts
src/                 React app
scripts/make-admin.mjs
firestore.rules, firestore.indexes.json, firebase.json, vercel.json
```

## 1. Firebase setup

1. Create a project at https://console.firebase.google.com.
2. **Authentication** → Sign-in method → enable **Email/Password**.
3. **Firestore Database** → create (production mode).
4. Project settings → **Your apps** → add a Web app → copy the config into the `VITE_FIREBASE_*` variables.
5. Project settings → **Service accounts** → *Generate new private key*. Keep the JSON file private.
6. Deploy rules and indexes from your computer:

   ```bash
   npm install -g firebase-tools
   firebase login
   firebase use --add            # pick your project
   firebase deploy --only firestore:rules,firestore:indexes
   ```

## 2. Deploy to Vercel

1. Import this GitHub repo at https://vercel.com/new. Vercel detects Vite automatically.
2. Under **Settings → Environment Variables**, add every variable from `.env.example`:
   - `VITE_FIREBASE_*` from step 4 above.
   - `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` from the service-account JSON (`project_id`, `client_email`, `private_key`). Paste the private key including the `-----BEGIN PRIVATE KEY-----` lines.
   - `APP_URL` = your live URL, e.g. `https://avenza.vercel.app`.
   - The `MPESA_*` values (see below). Pick any long random string for `MPESA_CALLBACK_SECRET`.
3. Deploy. Then in Firebase → Authentication → Settings → **Authorized domains**, add your Vercel domain.

## 3. Create the first admin

Register normally on the site, then on your computer:

```bash
npm install
node scripts/make-admin.mjs ./service-account.json you@example.com
```

Sign out and back in; the **Admin** link appears. Go to **Admin → Subscription plans** to create plans with your own prices, and **Admin → Settings** to set the delivery fee.

## 4. M-PESA (Daraja)

1. Create an app at https://developer.safaricom.co.ke and copy the consumer key and secret.
2. **Sandbox:** shortcode `174379` and the sandbox passkey from the Daraja portal, `MPESA_ENV=sandbox`.
3. **Live:** after Safaricom approves your Go-Live, set `MPESA_ENV=production`, your paybill/till, and its passkey. For a till use `MPESA_TRANSACTION_TYPE=CustomerBuyGoodsOnline` and `MPESA_PARTY_B=<till number>`.
4. The callback URL is set automatically to `APP_URL/api/payments/mpesa-callback?secret=…`. It must be a public HTTPS URL, so test payments on your Vercel deployment, not localhost.

If M-PESA variables are missing, checkout shows "M-PESA payments are not configured yet" and cash on delivery still works. Payments are never faked.

## 5. Android app

The Android app (Capacitor 8, package `com.avenza.marketplace`) opens your live Vercel site, so it shares the same backend, database and accounts.

1. In GitHub → **Settings → Secrets and variables → Actions → Variables**, add `APP_URL` (your Vercel URL).
2. Push to `main` or run **Actions → Android build → Run workflow**.
3. Download **avenza-debug-apk** from the finished run and install it on your phone.

For Play Store releases, create a keystore once (`keytool -genkey -v -keystore avenza.jks -keyalg RSA -keysize 2048 -validity 10000 -alias avenza`) and add these **secrets**: `ANDROID_KEYSTORE_BASE64` (output of `base64 -w0 avenza.jks`), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. The workflow then also builds a signed APK and AAB. Never commit the keystore.

## Troubleshooting a blank page

If the site shows a message saying Firebase isn't connected, add the `VITE_FIREBASE_*` variables in Vercel and **redeploy**. Vite reads them at build time, so adding them without redeploying has no effect.

## Run locally

```bash
npm install
cp .env.example .env.local   # fill in values
npx vercel dev               # runs the site AND the /api routes
```

`npm run dev` runs only the frontend; API calls need `vercel dev`.

## How an order flows

1. Checkout sends only product IDs, variant IDs and quantities to `/api/orders/create`.
2. The server reads current prices, checks each seller's subscription and fulfilment options, and reserves stock in one transaction. It then creates one `orders` document and one `sellerOrders` document per seller.
3. **COD:** the order is CONFIRMED and UNPAID. The seller marks "Cash received" after delivery.
4. **M-PESA:** the order is PENDING_PAYMENT and an STK push is sent. The Daraja callback (or the customer's "check status" button) confirms it. Failed, cancelled or expired payments cancel the order and return the stock.
