import React from "react";
import ReactDOM from "react-dom/client";
import "./index.css";

const root = ReactDOM.createRoot(document.getElementById("root")!);

// Vite bakes these in at build time. If they're missing, Firebase throws on startup and the
// page stays blank — so check first and explain what to fix instead.
const REQUIRED = [
  "VITE_FIREBASE_API_KEY",
  "VITE_FIREBASE_AUTH_DOMAIN",
  "VITE_FIREBASE_PROJECT_ID",
  "VITE_FIREBASE_STORAGE_BUCKET",
  "VITE_FIREBASE_APP_ID"
] as const;
const missing = REQUIRED.filter((k) => !import.meta.env[k]);

function Problem({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, fontFamily: "system-ui, sans-serif", background: "#F4F0E8", color: "#171717" }}>
      <div style={{ maxWidth: 560 }}>
        <p style={{ letterSpacing: "0.3em", fontSize: 22, marginBottom: 16 }}>AVENZA</p>
        <h1 style={{ fontSize: 20, marginBottom: 12 }}>{title}</h1>
        <div style={{ color: "#555", lineHeight: 1.6, fontSize: 15 }}>{children}</div>
      </div>
    </div>
  );
}

if (missing.length) {
  root.render(
    <Problem title="The site isn't connected to Firebase yet">
      <p>These environment variables are missing from the build:</p>
      <ul style={{ margin: "12px 0", paddingLeft: 20 }}>{missing.map((m) => <li key={m}><code>{m}</code></li>)}</ul>
      <p>Add them in Vercel → Project → Settings → Environment Variables (for Production), then go to Deployments and click <b>Redeploy</b>. Variables only take effect on a new build.</p>
    </Problem>
  );
} else {
  import("./Root")
    .then(({ default: Root }) => root.render(<React.StrictMode><Root /></React.StrictMode>))
    .catch((err: unknown) => {
      console.error(err);
      root.render(
        <Problem title="AVENZA couldn't start">
          <p>{err instanceof Error ? err.message : String(err)}</p>
          <p style={{ marginTop: 12 }}>Check that the Firebase values in Vercel are copied exactly from the Firebase console, then redeploy.</p>
        </Problem>
      );
    });
}
