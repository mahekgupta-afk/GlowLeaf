"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Alert, Eye, FileIcon, Spinner, Upload, X } from "@/components/Icons";
import { savedRuns, saveRun, type RunView, type SavedRun } from "@/lib/runView";

type Err = { sheet: string; row: number | null; message: string };
const kb = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

export default function Dashboard() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Err[] | null>(null);
  const [recent, setRecent] = useState<{ saved: SavedRun; run: RunView | null }[] | null>(null);

  useEffect(() => {
    const saved = savedRuns();
    setRecent(saved.map((s) => ({ saved: s, run: null })));
    saved.forEach(async (s) => {
      try {
        const r = await fetch(`/api/runs/${s.id}`);
        if (r.ok) { const run = (await r.json()) as RunView; setRecent((cur) => cur?.map((x) => (x.saved.id === s.id ? { ...x, run } : x)) ?? cur); }
      } catch { /* offline: keep the saved entry */ }
    });
  }, []);

  function pick(f: File | null | undefined) { if (f) { setFile(f); setErrors(null); } }

  async function upload() {
    if (!file) { setErrors([{ sheet: "Upload", row: null, message: "Choose an .xlsx file first." }]); return; }
    setBusy(true); setErrors(null);
    try {
      const body = new FormData(); body.set("file", file);
      const res = await fetch("/api/runs", { method: "POST", body });
      const j = await res.json().catch(() => ({}));
      if (res.ok && j.run_id) { saveRun({ id: j.run_id, filename: file.name, at: new Date().toISOString() }); router.push(`/runs/${j.run_id}`); return; }
      setErrors(j.errors ?? [{ sheet: "Upload", row: null, message: "Something went wrong. Please try again." }]);
    } catch { setErrors([{ sheet: "Upload", row: null, message: "Could not reach the server. Check your connection and try again." }]); }
    setBusy(false);
  }

  return (
    <main className="wrap">
      <p className="eyebrow">Glowleaf creator outreach</p>
      <h1>Lock creator collaborations in a day</h1>
      <p className="lead">Upload the campaign roster. We invite every creator, handle replies and fees within the approved limits, and send the brand manager one summary when every invitation is settled.</p>

      <ol className="steps" aria-label="How it works">
        <li><b>Upload</b> the roster. The whole file is checked first.</li>
        <li><b>Track</b> every creator live: awaiting, confirmed, escalated.</li>
        <li><b>Get one summary</b> email when everything is settled.</li>
      </ol>

      <div className="grid2">
        <section className="card" aria-labelledby="up">
          <div className="card-h"><h2 id="up">Start a campaign</h2><a className="small" href="/Glowleaf_Input_Template.xlsx" download>Download the template</a></div>

          {!file ? (
            <div className={`drop${over ? " over" : ""}`} role="button" tabIndex={0} aria-label="Choose a roster file"
              onClick={() => input.current?.click()} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), input.current?.click())}
              onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
              onDrop={(e) => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files[0]); }}>
              <div className="ico"><Upload size={22} /></div>
              <strong>Drop your roster here</strong>
              <span className="muted small">or click to choose an Excel file (.xlsx)</span>
            </div>
          ) : (
            <div className="filechip">
              <span className="ico"><FileIcon size={24} /></span>
              <span className="grow"><span className="name" style={{ display: "block" }}>{file.name}</span><span className="muted small">{kb(file.size)}</span></span>
              <button className="btn sm ghost" onClick={() => { setFile(null); setErrors(null); if (input.current) input.current.value = ""; }} disabled={busy} aria-label="Remove file"><X size={16} /> Remove</button>
            </div>
          )}
          <input ref={input} type="file" hidden onChange={(e) => pick(e.target.files?.[0])} aria-label="Roster file" />

          <div className="row" style={{ marginTop: 16 }}>
            <button className="btn primary" onClick={upload} disabled={busy || !file}>{busy ? <><Spinner /> Checking your file…</> : "Upload and start"}</button>
            <span className="muted small">If anything is wrong, nothing is sent to any creator.</span>
          </div>

          {errors && (
            <div className="alert bad" role="alert" style={{ marginTop: 16 }}>
              <strong><Alert size={18} /> The file was not accepted. Nothing was sent to any creator.</strong>
              <ul className="errs">{errors.map((er, i) => <li key={i}><span className="chip">{er.sheet}{er.row ? ` · row ${er.row}` : ""}</span><span>{er.message}</span></li>)}</ul>
              <p className="small muted" style={{ margin: "10px 0 0" }}>Fix the file and upload it again. <a href="/Glowleaf_Input_Template.xlsx" download>Download the template</a> to compare.</p>
            </div>
          )}
        </section>

        <aside className="stack">
          <section className="card" aria-labelledby="rec">
            <div className="card-h"><h2 id="rec">Your campaigns</h2></div>
            {recent === null ? <div className="skel" style={{ height: 64 }} /> : recent.length === 0 ? (
              <div className="empty">
                <p style={{ margin: "0 0 10px" }}>Campaigns you start here will appear in this list.</p>
                <Link className="btn sm" href="/demo"><Eye size={15} /> See a sample campaign</Link>
              </div>
            ) : recent.map(({ saved, run }) => {
              const total = run?.invitation_count ?? 0, done = run ? total - run.counts.in_progress : 0;
              return (
                <Link key={saved.id} href={`/runs/${saved.id}`} className="await" style={{ display: "block", color: "inherit", textDecoration: "none" }}>
                  <div className="row spread"><b>{saved.filename}</b>{run && <span className={`badge ${run.status === "complete" ? "ok" : "info live"}`}>{run.status === "complete" ? "Complete" : "In progress"}</span>}</div>
                  <div className="muted small">{new Date(saved.at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</div>
                  {run && <>
                    <div className="bar" style={{ margin: "8px 0 4px" }}><i style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></div>
                    <div className="muted small">{done} of {total} settled · {run.counts.CONFIRMED} confirmed · {run.counts.ESCALATED} escalated</div>
                  </>}
                </Link>
              );
            })}
          </section>

          <section className="card" aria-labelledby="rules">
            <div className="card-h"><h2 id="rules">The rules we follow</h2></div>
            <ul className="muted small" style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 6 }}>
              <li>Never agree above a creator&apos;s approved maximum.</li>
              <li>A deal exists only after a clear yes to a specific fee.</li>
              <li>Exclusivity or ad-reuse requests go to the manager.</li>
              <li>One reminder, then no response. Opt-outs are respected.</li>
            </ul>
          </section>
        </aside>
      </div>
    </main>
  );
}
