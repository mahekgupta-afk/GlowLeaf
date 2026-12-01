"use client";
import Link from "next/link";
import { use, useEffect, useState } from "react";
import { RunDashboard } from "@/components/RunDashboard";
import type { RunView } from "@/lib/runView";

export default function RunPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [run, setRun] = useState<RunView | null>(null);
  const [missing, setMissing] = useState(false);
  const [offline, setOffline] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [updated, setUpdated] = useState<number | null>(null);

  useEffect(() => {
    let stop = false;
    async function load() {
      try {
        const r = await fetch(`/api/runs/${id}`, { cache: "no-store" });
        if (r.status === 404) { if (!stop) setMissing(true); return; }
        if (r.ok && !stop) { setRun(await r.json()); setUpdated(Date.now()); setOffline(false); } else if (!stop) setOffline(true);
      } catch { if (!stop) setOffline(true); }
    }
    void load();
    const poll = setInterval(load, 5000), tick = setInterval(() => setNow(Date.now()), 1000);
    return () => { stop = true; clearInterval(poll); clearInterval(tick); };
  }, [id]);

  if (missing) return <main className="wrap"><h1>Campaign not found</h1><p className="lead">Check the link, or <Link href="/">go to the dashboard</Link>.</p></main>;
  if (!run) return (
    <main className="wrap" aria-busy="true"><div className="stack"><div className="skel" style={{ height: 56, width: "50%" }} /><div className="skel" style={{ height: 80 }} /><div className="skel" style={{ height: 220 }} /></div></main>
  );
  return (
    <main className="wrap">
      <div className="row spread small" style={{ marginBottom: 14 }}>
        <Link href="/">← Dashboard</Link>
        <span className="muted" aria-live="polite">{offline ? "Reconnecting…" : updated ? `Updated ${Math.max(0, Math.round((now - updated) / 1000))}s ago` : ""}</span>
      </div>
      <RunDashboard run={run} now={now} />
    </main>
  );
}
