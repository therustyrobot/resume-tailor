"use client";
import { useCallback, useEffect, useRef, useState } from "react";

type Job = {
  id: string; status: string; company?: string; title?: string; yaml?: string; notes?: string[]; error?: string;
  source: { url?: string; text?: string }; listing?: string; history?: { at: string; prompt: string; yaml: string }[];
};

const PAGE_W = 816; // 612pt in CSS px
const PAGE_H = 1056;

export default function Editor({ id }: { id: string }) {
  const isBase = id === "base";
  const [job, setJob] = useState<Job | null>(null);
  const [text, setText] = useState("");
  const [saved, setSaved] = useState("");
  const [kind, setKind] = useState<"designed" | "ats">("designed");
  const [html, setHtml] = useState("");
  const [ask, setAsk] = useState("");
  const [busy, setBusy] = useState<"" | "save" | "ask" | "retailor">("");
  const [msg, setMsg] = useState("");
  const [notes, setNotes] = useState<string[]>([]);
  const [showListing, setShowListing] = useState(false);
  const [scale, setScale] = useState(0.7);
  const [frameH, setFrameH] = useState(PAGE_H);
  const previewRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const dirty = text !== saved;

  const load = useCallback(async () => {
    if (isBase) {
      const r = await fetch("/api/base");
      if (!r.ok) return setMsg("Could not load base resume.");
      const b = await r.json();
      setJob({ id: "base", status: "ready", yaml: b.yaml, source: {} });
      setText(b.yaml); setSaved(b.yaml);
      return;
    }
    const r = await fetch(`/api/jobs/${id}`);
    if (!r.ok) return setMsg("Job not found.");
    const j: Job = await r.json();
    setJob(j);
    if (j.yaml) { setText((t) => (t && t !== saved ? t : j.yaml!)); setSaved(j.yaml); }
    setNotes(j.notes ?? []);
  }, [id, isBase, saved]);

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [id]);

  // Poll while tailoring
  useEffect(() => {
    if (!job || job.status === "ready" || job.status === "error") return;
    const t = setTimeout(load, 4000);
    return () => clearTimeout(t);
  }, [job, load]);

  // Live preview (debounced)
  useEffect(() => {
    if (!text) return;
    const t = setTimeout(async () => {
      const r = await fetch("/api/render", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ yaml: text, kind }) });
      setHtml(await r.text());
    }, 350);
    return () => clearTimeout(t);
  }, [text, kind]);

  // Fit preview to panel width
  useEffect(() => {
    const el = previewRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setScale(Math.min(1, (el.clientWidth - 32) / PAGE_W)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const save = useCallback(async () => {
    setBusy("save"); setMsg("");
    const r = isBase
      ? await fetch("/api/base", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ yaml: text }) })
      : await fetch(`/api/jobs/${id}`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ yaml: text }) });
    setBusy("");
    if (r.ok) { setSaved(text); setMsg("Saved."); } else setMsg((await r.json()).error || "Save failed.");
  }, [id, isBase, text]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "s") { e.preventDefault(); save(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [save]);

  async function askClaude() {
    if (!ask.trim()) return;
    setBusy("ask"); setMsg("Claude is revising...");
    const r = await fetch(`/api/jobs/${id}/revise`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ instruction: ask, yaml: text }) });
    setBusy("");
    const b = await r.json();
    if (!r.ok) return setMsg(b.error || "Revision failed.");
    setText(b.yaml);
    if (!isBase) setSaved(b.yaml);
    setNotes(b.notes ?? []);
    setAsk("");
    setMsg(isBase ? "Revised. Review it, then Save." : "Revised and saved. Use Undo to go back.");
  }

  async function undo() {
    const h = job?.history;
    if (!h?.length) return;
    const prev = h[h.length - 1];
    setText(prev.yaml);
    setMsg(`Restored the version before "${prev.prompt}". Save to keep it.`);
    setJob({ ...job!, history: h.slice(0, -1) });
  }

  async function retailor() {
    if (!confirm("Re-run tailoring from the base resume? Your current text stays in history.")) return;
    setBusy("retailor");
    await fetch(`/api/jobs/${id}`, { method: "POST" });
    setBusy("");
    setJob({ ...job!, status: "queued" });
  }

  function onFrameLoad() {
    const d = frameRef.current?.contentDocument;
    if (d) setFrameH(Math.max(PAGE_H, d.documentElement.scrollHeight));
  }

  const pages = Math.round(frameH / PAGE_H);
  const heading = isBase ? "Base resume" : [job?.company, job?.title].filter(Boolean).join(" · ") || "Job";

  if (job && !isBase && (job.status === "queued" || job.status === "tailoring") && !job.yaml) {
    return <main><div className="card"><b>{heading}</b><p className="muted">Claude is tailoring your resume. This page updates on its own.</p></div></main>;
  }
  if (job?.status === "error" && !job.yaml) {
    return <main><div className="card"><b>{heading}</b><p className="err">{job.error}</p><button onClick={retailor}>Try again</button></div></main>;
  }

  return (
    <div className="editor">
      <div className="left">
        <div className="bar">
          <b style={{ marginRight: "auto" }}>{heading}</b>
          {job?.source.url && <a href={job.source.url} target="_blank" rel="noreferrer">Listing ↗</a>}
          {job?.listing && <button onClick={() => setShowListing((s) => !s)}>{showListing ? "Hide listing" : "Show listing"}</button>}
          {!isBase && <button onClick={undo} disabled={!job?.history?.length}>Undo</button>}
          {!isBase && <button onClick={retailor} disabled={!!busy}>Re-tailor</button>}
          <button className="primary" onClick={save} disabled={!dirty || !!busy}>{busy === "save" ? "Saving..." : dirty ? "Save" : "Saved"}</button>
        </div>
        {showListing ? (
          <textarea className="code" readOnly value={job?.listing ?? ""} />
        ) : (
          <textarea className="code" spellCheck value={text} onChange={(e) => setText(e.target.value)} />
        )}
        {notes.length > 0 && (
          <div className="notes"><b>Claude&apos;s notes</b><ul>{notes.map((n, i) => <li key={i}>{n}</li>)}</ul></div>
        )}
        <div className="ask">
          <input placeholder='Ask Claude for a change, e.g. "tighten the summary" or "lead with design systems"' value={ask}
            onChange={(e) => setAsk(e.target.value)} onKeyDown={(e) => e.key === "Enter" && !busy && askClaude()} disabled={busy === "ask"} />
          <button onClick={askClaude} disabled={!!busy || !ask.trim()}>{busy === "ask" ? "Working..." : "Ask"}</button>
        </div>
      </div>
      <div className="right">
        <div className="bar" style={{ display: "flex", gap: 8, padding: "8px 12px", borderBottom: "1px solid var(--line)", background: "var(--panel)", alignItems: "center", flexWrap: "wrap" }}>
          <span className="tabs row">
            <button className={kind === "designed" ? "on" : ""} onClick={() => setKind("designed")}>Designed</button>
            <button className={kind === "ats" ? "on" : ""} onClick={() => setKind("ats")}>ATS</button>
          </span>
          {kind === "designed" && pages > 1 && <span className="err">Runs to {pages} pages; trim to fit one.</span>}
          <span className="muted" style={{ marginLeft: "auto" }}>{msg}</span>
          <a className="btn" href={`/api/jobs/${id}/pdf?kind=designed`} onClick={(e) => dirty && !confirm("You have unsaved changes. Export the last saved version?") && e.preventDefault()}>PDF</a>
          <a className="btn" href={`/api/jobs/${id}/pdf?kind=ats`} onClick={(e) => dirty && !confirm("You have unsaved changes. Export the last saved version?") && e.preventDefault()}>ATS PDF</a>
        </div>
        <div className="preview" ref={previewRef}>
          <div style={{ width: PAGE_W * scale, height: frameH * scale }}>
            <div className="sheet" style={{ width: PAGE_W, height: frameH, transform: `scale(${scale})` }}>
              <iframe ref={frameRef} srcDoc={html} onLoad={onFrameLoad} title="Preview" sandbox="allow-same-origin" style={{ width: PAGE_W, height: frameH }} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
