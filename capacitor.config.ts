import type { CapacitorConfig } from "@capacitor/cli";

// The Android app opens your live Vercel site, so it always uses the same
// backend, database and logins as the website and updates when you redeploy.
// APP_URL is read at build time (set it as a GitHub Actions variable).
const url = process.env.APP_URL?.replace(/\/$/, "");

const config: CapacitorConfig = {
  appId: "com.avenza.marketplace",
  appName: "AVENZA",
  webDir: "dist",
  backgroundColor: "#F4F0E8",
  ...(url ? { server: { url, cleartext: false } } : {}),
  android: {
    allowMixedContent: false
  }
};

export default config;
