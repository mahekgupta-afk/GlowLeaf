"use client";
import { useState } from "react";

type Err = { sheet: string; row: number | null; message: string };

export default function Home() {
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Err[] | null>(null);
  const [runId, setRunId] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);

  async function upload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const file = new FormData(e.currentTarget).get("file");
    if (!(file instanceof File) || !file.size) { setErrors([{ sheet: "Upload", row: null, message: "Choose an .xlsx file first." }]); return; }
    setBusy(true); setErrors(null); setRunId(null);
    try {
      const res = await fetch("/api/runs", { method: "POST", body: (() => { const f = new FormData(); f.set("file", file); return f; })() });
      const j = await res.json().catch(() => ({}));
      if (res.ok) { setRunId(j.run_id); setWarnings(j.warnings ?? []); }
      else setErrors(j.errors ?? [{ sheet: "Upload", row: null, message: "Something went wrong. Please try again." }]);
    } catch { setErrors([{ sheet: "Upload", row: null, message: "Could not reach the server." }]); }
    setBusy(false);
  }

  return (
    <main style={{ maxWidth: 720, margin: "0 auto", padding: 16, lineHeight: 1.5 }}>
      <h1>Glowleaf Creator Outreach</h1>
      <p>Upload the campaign roster (.xlsx). We invite every creator by email, handle replies and fees within the approved limits,
        and send the brand manager one summary when every invitation is dealt with.</p>
      <p><a href="/Glowleaf_Input_Template.xlsx" download>Download the roster template</a></p>
      <form onSubmit={upload}>
        <input type="file" name="file" accept=".xlsx" />{" "}
        <button type="submit" disabled={busy}>{busy ? "Checking…" : "Upload roster"}</button>
      </form>

      {runId && (
        <section role="status" style={{ marginTop: 16, padding: 12, background: "#e8f5e9" }}>
          <strong>Campaign started.</strong> Invitations are going out now.{" "}
          <a href={`/runs/${runId}`}>Follow progress</a>
          {warnings.length > 0 && <ul>{warnings.map((w) => <li key={w}>{w}</li>)}</ul>}
        </section>
      )}
      {errors && (
        <section role="alert" style={{ marginTop: 16, padding: 12, background: "#fdecea" }}>
          <strong>The file was not accepted. Nothing was sent to any creator.</strong>
          <ul>{errors.map((er, i) => <li key={i}>{er.sheet}{er.row ? `, row ${er.row}` : ""}: {er.message}</li>)}</ul>
        </section>
      )}
    </main>
  );
}
