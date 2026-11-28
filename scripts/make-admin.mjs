// Promote an existing AVENZA account to administrator.
// Usage: node scripts/make-admin.mjs ./service-account.json you@example.com
// The person must register on the site first. Never commit the service-account file.
import { readFileSync } from "node:fs";
import { initializeApp, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, FieldValue } from "firebase-admin/firestore";

const [keyPath, email] = process.argv.slice(2);
if (!keyPath || !email) {
  console.error("Usage: node scripts/make-admin.mjs <service-account.json> <email>");
  process.exit(1);
}

initializeApp({ credential: cert(JSON.parse(readFileSync(keyPath, "utf8"))) });
const user = await getAuth().getUserByEmail(email);
await getFirestore().doc(`avenza_users/${user.uid}`).set(
  { role: "admin", email, suspended: false, updatedAt: FieldValue.serverTimestamp() },
  { merge: true }
);
console.log(`${email} is now an AVENZA administrator. Sign out and back in to see the Admin menu.`);
