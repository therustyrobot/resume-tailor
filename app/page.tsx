"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

type Row = { id: string; createdAt: string; status: string; company?: string; title?: string; url?: string; error?: string };

export default function Home() {
  const [jobs, setJobs] = useState<Row[] | null>(null);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function load() {
    const r = await fetch("/api/jobs");
    if (r.ok) setJobs(await r.json());
  }
  useEffect(() => {
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, []);

  async function submit() {
    setBusy(true); setErr("");
    const v = input.trim();
    const isUrl = /^https?:\/\/\S+$/.test(v);
    const r = await fetch("/api/jobs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(isUrl ? { url: v } : { text: v }) });
    setBusy(false);
    if (!r.ok) { setErr((await r.json()).error || "Failed"); return; }
    setInput("");
    load();
  }

  return (
    <main style={{ display: "grid", gap: 20 }}>
      <div className="card" style={{ display: "grid", gap: 10 }}>
        <strong>New job</strong>
        <textarea rows={5} placeholder="Paste a job URL or the full listing text" value={input} onChange={(e) => setInput(e.target.value)} />
        <div className="row">
          <button className="primary" disabled={busy || !input.trim()} onClick={submit}>{busy ? "Sending..." : "Tailor resume"}</button>
          <span className="muted">Takes a minute or two. You'll get a push notification when it's ready.</span>
        </div>
        {err && <div className="err">{err}</div>}
      </div>
      <div className="card">
        <strong>Jobs</strong>
        {!jobs ? <p className="muted">Loading...</p> : jobs.length === 0 ? <p className="muted">No jobs yet.</p> : (
          <table className="jobs"><tbody>
            {jobs.map((j) => (
              <tr key={j.id}>
                <td style={{ width: 110 }}><span className={`pill ${j.status}`}>{j.status}</span></td>
                <td>
                  <Link href={`/jobs/${j.id}`}><b>{j.company || "Untitled"}</b>{j.title ? ` · ${j.title}` : ""}</Link>
                  {j.url && <div className="muted" style={{ fontSize: 12, wordBreak: "break-all" }}>{j.url}</div>}
                  {j.error && <div className="err" style={{ fontSize: 12 }}>{j.error}</div>}
                </td>
                <td className="muted" style={{ width: 150, textAlign: "right" }}>{new Date(j.createdAt).toLocaleString()}</td>
              </tr>
            ))}
          </tbody></table>
        )}
      </div>
    </main>
  );
}
