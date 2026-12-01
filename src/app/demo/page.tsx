"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { RunDashboard } from "@/components/RunDashboard";
import { buildSampleRun } from "@/lib/sampleRun";

export default function Demo() {
  const [t0, setT0] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  useEffect(() => { const n = Date.now(); setT0(n); setNow(n); const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i); }, []);
  const run = useMemo(() => (t0 ? buildSampleRun(t0) : null), [t0]);
  if (!run) return <main className="wrap" aria-busy="true"><div className="skel" style={{ height: 300 }} /></main>;
  return (
    <main className="wrap">
      <p className="small"><Link href="/">← Dashboard</Link></p>
      <RunDashboard run={run} now={now} sample />
    </main>
  );
}
