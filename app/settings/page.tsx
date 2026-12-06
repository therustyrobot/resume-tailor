"use client";
import { useEffect, useState } from "react";

export default function Settings() {
  const [rules, setRules] = useState("");
  const [msg, setMsg] = useState("");
  const [origin, setOrigin] = useState("");
  useEffect(() => {
    setOrigin(window.location.origin);
    fetch("/api/base").then((r) => r.json()).then((b) => setRules(b.rules));
  }, []);
  async function save() {
    const r = await fetch("/api/base", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ rules }) });
    setMsg(r.ok ? "Saved." : "Save failed.");
  }
  return (
    <main style={{ display: "grid", gap: 20 }}>
      <div className="card" style={{ display: "grid", gap: 10 }}>
        <strong>Tailoring rules</strong>
        <span className="muted">Sent to Claude with every job and every revision.</span>
        <textarea className="code" rows={16} value={rules} onChange={(e) => setRules(e.target.value)} style={{ resize: "vertical" }} />
        <div className="row"><button className="primary" onClick={save}>Save rules</button><span className="muted">{msg}</span></div>
      </div>
      <div className="card" style={{ display: "grid", gap: 8 }}>
        <strong>Sending jobs in</strong>
        <div>Webhook: <code>POST {origin}/api/webhook</code> with header <code>Authorization: Bearer &lt;WEBHOOK_SECRET&gt;</code> (or <code>?token=</code>).</div>
        <div>Body: JSON <code>{`{"url": "..."}`}</code> or <code>{`{"text": "..."}`}</code>, or a plain-text body that is either a URL or the listing.</div>
        <pre style={{ background: "#f4f3f1", padding: 10, borderRadius: 6, overflow: "auto" }}>{`curl -X POST ${origin}/api/webhook \\
  -H "Authorization: Bearer $WEBHOOK_SECRET" \\
  -d "https://example.com/jobs/123"`}</pre>
        <div className="muted">iPhone: make a Shortcut that accepts URLs from the Share Sheet and runs &quot;Get contents of URL&quot; with method POST, the header above, and the shared URL as the request body.</div>
      </div>
    </main>
  );
}
