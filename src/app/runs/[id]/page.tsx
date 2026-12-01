"use client";
import Link from "next/link";
import { Fragment, use, useEffect, useState } from "react";
import { StateBadge } from "@/components/StateBadge";
import { KIND_LABEL, clock, countdown, deadlines, isOpen, summaryLines, type InvView, type RunView } from "@/lib/runView";

export default function RunPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [run, setRun] = useState<RunView | null>(null);
  const [missing, setMissing] = useState(false);
  const [offline, setOffline] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [updated, setUpdated] = useState<number | null>(null);
  const [open, setOpen] = useState<string | null>(null);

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

  if (missing) return <main className="wrap"><h1>Campaign not found</h1><p className="sub">Check the link, or <Link href="/">go to the dashboard</Link>.</p></main>;
  if (!run) return <main className="wrap"><p className="muted">Loading campaign…</p></main>;

  const total = run.invitation_count, done = total - run.counts.in_progress;
  const awaiting = run.invitations.filter(isOpen);
  const complete = run.status === "complete";

  return (
    <main className="wrap">
      <p className="small"><Link href="/">← Dashboard</Link></p>
      <div className="row spread">
        <div>
          <h1>{run.source_filename ?? "Campaign"}</h1>
          <p className="sub">Started {new Date(run.created_at).toLocaleString()} · {total} invitations</p>
        </div>
        <div className="row">
          <span className={`badge ${complete ? "ok" : "info"}`}>{complete ? "Complete" : "In progress"}</span>
          <span className="muted small" aria-live="polite">{offline ? "Reconnecting…" : updated ? `Updated ${Math.max(0, Math.round((now - updated) / 1000))}s ago` : ""}</span>
        </div>
      </div>

      <div className="stats">
        <div className={`stat${run.counts.in_progress ? " hot" : ""}`}><b>{run.counts.in_progress}</b><span>Awaiting response</span></div>
        <div className="stat"><b>{run.counts.CONFIRMED}</b><span>Confirmed</span></div>
        <div className="stat"><b>{run.counts.DECLINED}</b><span>Declined</span></div>
        <div className="stat"><b>{run.counts.NO_RESPONSE}</b><span>No response</span></div>
        <div className="stat"><b>{run.counts.ESCALATED}</b><span>Escalated</span></div>
      </div>
      <div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label="Invitations settled"><i style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></div>
      <p className="muted small" style={{ marginTop: 0 }}>{done} of {total} invitations settled</p>

      {complete && (
        <section className="card">
          <h2>Summary sent to the manager</h2>
          <p className="muted small">Every invitation is accounted for. This is the summary email.</p>
          <div className="summary">{summaryLines(run)}</div>
        </section>
      )}

      {!complete && (
        <section className="card" aria-labelledby="aw">
          <h2 id="aw">Awaiting responses ({awaiting.length})</h2>
          {awaiting.length === 0 ? <p className="muted">Everyone has answered. The summary email is being sent.</p> : (
            <ul className="list">
              {awaiting.map((i) => {
                const d = deadlines(i, run.timing);
                return (
                  <li className="item" key={i.invite_id}>
                    <div className="row spread">
                      <div><span className="t">{i.invite_id} · {i.creator_name}</span> <span className="muted small">{i.creator_email}</span>
                        <div className="muted small">{i.campaign}</div></div>
                      <StateBadge inv={i} />
                    </div>
                    {d && (
                      <div className="muted small mono" style={{ marginTop: 4 }}>
                        {d.reminderAt && <>Reminder {countdown(d.reminderAt, now)} ({clock(d.reminderAt)}) · </>}
                        Closes as no response {countdown(d.closesAt, now)} ({clock(d.closesAt)})
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      <section className="card" aria-labelledby="all">
        <h2 id="all">All invitations</h2>
        <div className="tbl">
          <table>
            <thead><tr><th>Invite</th><th>Creator</th><th>Status</th><th>Agreed fee</th><th className="hide-sm">Last activity</th></tr></thead>
            <tbody>
              {run.invitations.map((i: InvView) => {
                const isOn = open === i.invite_id, last = i.messages.at(-1);
                return (
                  <Fragment key={i.invite_id}>
                    <tr className="click" onClick={() => setOpen(isOn ? null : i.invite_id)} tabIndex={0} aria-expanded={isOn}
                      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setOpen(isOn ? null : i.invite_id))}>
                      <td><b>{i.invite_id}</b></td>
                      <td>{i.creator_name}<div className="muted small">{i.creator_email}</div></td>
                      <td><StateBadge inv={i} />{i.escalation_reason && <div className="muted small">{i.escalation_reason}</div>}</td>
                      <td className="mono">{i.final_status === "CONFIRMED" ? `INR ${i.agreed_fee}` : "-"}</td>
                      <td className="hide-sm muted small">{last ? `${KIND_LABEL[last.kind] ?? last.kind}, ${clock(last.at)}` : "-"}</td>
                    </tr>
                    {isOn && (
                      <tr><td colSpan={5}>
                        <div className="muted small">Deliverables: {i.deliverables} · Standard fee INR {i.standard_fee}</div>
                        <div className="timeline" aria-label={`Timeline for ${i.invite_id}`}>
                          {i.messages.length === 0 && <div className="muted small">No activity yet.</div>}
                          {i.messages.map((m, k) => (
                            <div className={`tl ${m.direction}`} key={k}>
                              <b>{KIND_LABEL[m.kind] ?? m.kind}</b> <span className="muted small">{clock(m.at)}</span>
                              {m.excerpt && m.kind !== "invite" && <q>{m.excerpt}</q>}
                            </div>
                          ))}
                        </div>
                      </td></tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="muted small">Select a row to see its email timeline.</p>
      </section>
    </main>
  );
}
