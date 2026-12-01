"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { StateBadge } from "@/components/StateBadge";
import { savedRuns, saveRun, type RunView, type SavedRun } from "@/lib/runView";

type Err = { sheet: string; row: number | null; message: string };

export default function Dashboard() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Err[] | null>(null);
  const [recent, setRecent] = useState<{ saved: SavedRun; run: RunView | null }[]>([]);

  useEffect(() => {
    const saved = savedRuns();
    setRecent(saved.map((s) => ({ saved: s, run: null })));
    saved.forEach(async (s) => {
      try {
        const r = await fetch(`/api/runs/${s.id}`);
        if (r.ok) { const run = (await r.json()) as RunView; setRecent((cur) => cur.map((x) => (x.saved.id === s.id ? { ...x, run } : x))); }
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
      <h1>Lock creator collaborations in a day</h1>
      <p className="sub">Upload the campaign roster. We invite every creator by email, handle replies and fees within the approved limits, and send the brand manager one summary when every invitation is dealt with.</p>

      <section className="card" aria-labelledby="up">
        <div className="row spread"><h2 id="up">Start a campaign</h2><a className="small" href="/Glowleaf_Input_Template.xlsx" download>Download the roster template</a></div>
        <div className={`drop${over ? " over" : ""}`} role="button" tabIndex={0}
          onClick={() => input.current?.click()} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && input.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files[0]); }}>
          <strong>{file ? file.name : "Drop your roster here, or click to choose"}</strong>
          <span className="muted small">{file ? `${(file.size / 1024).toFixed(1)} KB. Click to change.` : "Excel file (.xlsx) with a Creators sheet and an Invitations sheet"}</span>
          <input ref={input} type="file" hidden onChange={(e) => pick(e.target.files?.[0])} aria-label="Roster file" />
        </div>
        <div className="row" style={{ marginTop: 14 }}>
          <button className="btn primary" onClick={upload} disabled={busy}>{busy ? "Checking your file…" : "Upload and start"}</button>
          <span className="muted small">The whole file is checked first. If anything is wrong, nothing is sent to any creator.</span>
        </div>
        {errors && (
          <div className="alert bad" role="alert">
            <strong>The file was not accepted. Nothing was sent to any creator.</strong>
            <ul>{errors.map((er, i) => <li key={i}><b>{er.sheet}{er.row ? `, row ${er.row}` : ""}:</b> {er.message}</li>)}</ul>
          </div>
        )}
      </section>

      <section className="card" aria-labelledby="rec">
        <h2 id="rec">Your campaigns</h2>
        {recent.length === 0 ? <p className="muted">Campaigns you start from this browser appear here.</p> : (
          <ul className="list">
            {recent.map(({ saved, run }) => (
              <li className="item" key={saved.id}>
                <div className="row spread">
                  <div>
                    <Link className="t" href={`/runs/${saved.id}`}>{saved.filename}</Link>
                    <div className="muted small">Started {new Date(saved.at).toLocaleString()}{run ? ` · ${run.invitation_count} invitations` : ""}</div>
                  </div>
                  {run ? (
                    <div className="row small">
                      <span className={`badge ${run.status === "complete" ? "ok" : "info"}`}>{run.status === "complete" ? "Complete" : "In progress"}</span>
                      <span className="muted">{run.counts.in_progress} awaiting · {run.counts.CONFIRMED} confirmed · {run.counts.ESCALATED} escalated</span>
                    </div>
                  ) : <span className="muted small">Loading…</span>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card" aria-labelledby="how">
        <h2 id="how">What happens next</h2>
        <ol className="muted" style={{ margin: 0, paddingLeft: 20 }}>
          <li>Each creator gets an invitation at their standard fee.</li>
          <li>Replies are read, and fees are never agreed above the approved maximum.</li>
          <li>Requests like exclusivity or ad reuse go to the manager as their own email.</li>
          <li>Silent creators get one reminder, then are marked no response.</li>
          <li>When every invitation is settled, the manager gets one summary email.</li>
        </ol>
      </section>
    </main>
  );
}
