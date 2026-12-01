"use client";
import { use, useEffect, useState } from "react";

interface Run {
  status: string; summary_sent: boolean; invitation_count: number;
  counts: Record<string, number>;
  invitations: { invite_id: string; creator_name: string; creator_email: string; status: string; final_status: string | null; agreed_fee: number | null; escalation_reason: string | null }[];
}

export default function RunPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [run, setRun] = useState<Run | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let stop = false;
    async function load() {
      const r = await fetch(`/api/runs/${id}`);
      if (r.status === 404) { setMissing(true); return; }
      if (r.ok && !stop) setRun(await r.json());
    }
    void load();
    const t = setInterval(load, 5000);
    return () => { stop = true; clearInterval(t); };
  }, [id]);

  if (missing) return <main style={{ padding: 16 }}><h1>Run not found</h1></main>;
  if (!run) return <main style={{ padding: 16 }}>Loading…</main>;
  return (
    <main style={{ maxWidth: 900, margin: "0 auto", padding: 16 }}>
      <h1>Campaign progress</h1>
      <p>{run.status === "complete" ? "All invitations are dealt with and the summary has been emailed to the manager." : "In progress. This page refreshes by itself."}</p>
      <p>{Object.entries(run.counts).map(([k, v]) => `${k.replace("_", " ")}: ${v}`).join(" · ")}</p>
      <div style={{ overflowX: "auto" }}>
        <table style={{ borderCollapse: "collapse", width: "100%" }}>
          <thead><tr>{["Invite", "Creator", "Status", "Fee"].map((h) => <th key={h} style={{ textAlign: "left", borderBottom: "1px solid #ccc", padding: 6 }}>{h}</th>)}</tr></thead>
          <tbody>{run.invitations.map((i) => (
            <tr key={i.invite_id}>
              <td style={{ padding: 6 }}>{i.invite_id}</td>
              <td style={{ padding: 6 }}>{i.creator_name} <small>({i.creator_email})</small></td>
              <td style={{ padding: 6 }}>{i.final_status ?? i.status}{i.escalation_reason ? ` — ${i.escalation_reason}` : ""}</td>
              <td style={{ padding: 6 }}>{i.final_status === "CONFIRMED" ? i.agreed_fee : "-"}</td>
            </tr>))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
