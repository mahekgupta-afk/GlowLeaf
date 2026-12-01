"use client";
import { useMemo, useState } from "react";
import { Alert, Check, Chevron, Clock, Copy } from "./Icons";
import { StateBadge } from "./StateBadge";
import { KIND_LABEL, clock, countdown, deadlines, isOpen, summaryLines, type InvView, type RunView } from "@/lib/runView";

type Filter = "all" | "open" | "CONFIRMED" | "DECLINED" | "NO_RESPONSE" | "ESCALATED";
const inr = (n: number | null) => (n == null ? "-" : `INR ${n.toLocaleString("en-IN")}`);

const FILTERS: { key: Filter; label: string; count: (r: RunView) => number }[] = [
  { key: "all", label: "All", count: (r) => r.invitation_count },
  { key: "open", label: "Awaiting", count: (r) => r.counts.in_progress },
  { key: "CONFIRMED", label: "Confirmed", count: (r) => r.counts.CONFIRMED },
  { key: "DECLINED", label: "Declined", count: (r) => r.counts.DECLINED },
  { key: "NO_RESPONSE", label: "No response", count: (r) => r.counts.NO_RESPONSE },
  { key: "ESCALATED", label: "Escalated", count: (r) => r.counts.ESCALATED },
];

export function RunDashboard({ run, now, sample = false }: { run: RunView; now: number; sample?: boolean }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [copied, setCopied] = useState<"link" | "summary" | null>(null);

  const total = run.invitation_count, done = total - run.counts.in_progress, complete = run.status === "complete";
  const awaiting = useMemo(() => run.invitations.filter(isOpen), [run]);
  const escalated = useMemo(() => run.invitations.filter((i) => i.final_status === "ESCALATED"), [run]);
  const shown = useMemo(() => run.invitations.filter((i) => filter === "all" ? true : filter === "open" ? isOpen(i) : i.final_status === filter), [run, filter]);

  async function copy(text: string, what: "link" | "summary") {
    try { await navigator.clipboard.writeText(text); setCopied(what); setTimeout(() => setCopied(null), 1800); } catch { /* clipboard unavailable */ }
  }

  return (
    <div className="stack">
      {sample && <div className="banner" role="note"><Alert size={18} /><span><b>Sample data.</b> This page shows what a campaign looks like in every state. Nothing here is real and no email is sent.</span></div>}

      <div className="row spread">
        <div>
          <p className="eyebrow">Campaign</p>
          <h1 style={{ margin: 0 }}>{run.source_filename ?? "Campaign"}</h1>
          <p className="muted small" style={{ margin: "6px 0 0" }}>Started {new Date(run.created_at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })} · {total} invitations</p>
        </div>
        <div className="row">
          <span className={`badge ${complete ? "ok" : "info live"}`}>{complete ? "Complete" : "In progress"}</span>
          {!sample && <button className="btn sm" onClick={() => copy(location.href, "link")}>{copied === "link" ? <><Check size={15} /> Copied</> : <><Copy size={15} /> Copy link</>}</button>}
        </div>
      </div>

      <div>
        <div className="row spread small" style={{ marginBottom: 6 }}><span className="muted">{done} of {total} invitations settled</span><span className="muted">{Math.round(total ? (done / total) * 100 : 0)}%</span></div>
        <div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label="Invitations settled"><i style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></div>
      </div>

      <div className="stats" role="group" aria-label="Filter invitations by state">
        {FILTERS.map((f) => (
          <button key={f.key} className="stat" aria-pressed={filter === f.key} onClick={() => setFilter(f.key)}><b>{f.count(run)}</b><span>{f.label}</span></button>
        ))}
      </div>

      {escalated.length > 0 && (
        <section className="alert warn" aria-labelledby="esc">
          <h2 id="esc" className="row" style={{ gap: 8 }}><Alert size={18} /> Needs the manager&apos;s decision ({escalated.length})</h2>
          <ul className="errs" style={{ gap: 12, marginTop: 12 }}>
            {escalated.map((i) => {
              const quote = [...i.messages].reverse().find((m) => m.kind === "inbound")?.excerpt;
              return (
                <li key={i.invite_id} style={{ display: "block" }}>
                  <b>{i.invite_id} · {i.creator_name}</b> <span className="muted small">{i.escalation_reason}</span>
                  {quote && <div className="bubble">&ldquo;{quote}&rdquo;</div>}
                  <div className="muted small" style={{ marginTop: 4 }}>The creator was only told the brand team will reply. Nothing was agreed or refused.</div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <div className={complete ? "stack" : "grid2"}>
        {!complete && (
          <section className="card" aria-labelledby="aw">
            <div className="card-h"><h2 id="aw">Awaiting responses ({awaiting.length})</h2><span className="muted small">Live countdowns</span></div>
            {awaiting.length === 0 ? <p className="empty">Everyone has answered. The summary email is being sent.</p> : awaiting.map((i) => {
              const d = deadlines(i, run.timing);
              const start = new Date(i.last_outbound_at ?? i.invited_at ?? now).getTime(), win = run.timing.no_response_after_min * 60_000;
              const pct = Math.min(100, Math.max(0, ((now - start) / win) * 100)), mark = (run.timing.reminder_after_min / run.timing.no_response_after_min) * 100;
              return (
                <div className="await" key={i.invite_id}>
                  <div className="row spread"><div><b>{i.invite_id} · {i.creator_name}</b> <span className="muted small">{i.creator_email}</span></div><StateBadge inv={i} /></div>
                  {d && (
                    <>
                      <div className="bar warnbar" style={{ margin: "10px 0 6px" }} aria-hidden="true"><i style={{ width: `${pct}%` }} />{i.reminder_count === 0 && <span className="mark" style={{ left: `${mark}%` }} />}</div>
                      <div className="muted small mono row" style={{ gap: 14 }}>
                        {d.reminderAt && <span><Clock size={13} /> Reminder {countdown(d.reminderAt, now)}</span>}
                        <span>Closes as no response {countdown(d.closesAt, now)} ({clock(d.closesAt)})</span>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </section>
        )}

        <section className="card" aria-labelledby="sum">
          <div className="card-h">
            <h2 id="sum">{complete ? "Summary sent to the manager" : "Summary email preview"}</h2>
            <button className="btn sm" onClick={() => copy(summaryLines(run, !complete), "summary")}>{copied === "summary" ? <><Check size={15} /> Copied</> : <><Copy size={15} /> Copy</>}</button>
          </div>
          <pre className="summary" aria-label="Summary lines">{summaryLines(run, !complete)}</pre>
          <p className="muted small" style={{ marginBottom: 0 }}>{complete ? "Every invitation is accounted for. This is exactly what the manager received." : "Sent once, automatically, when every invitation is settled. Invitations still open show as pending here."}</p>
        </section>
      </div>

      <section aria-labelledby="all">
        <div className="card-h"><h2 id="all">{filter === "all" ? "All invitations" : FILTERS.find((f) => f.key === filter)!.label} ({shown.length})</h2>
          {filter !== "all" && <button className="btn sm ghost" onClick={() => setFilter("all")}>Show all</button>}</div>
        {shown.length === 0 && <div className="card empty">Nothing in this state yet.</div>}
        {shown.map((i: InvView) => {
          const on = openId === i.invite_id, last = i.messages.at(-1);
          return (
            <article className="inv" key={i.invite_id} data-open={on}>
              <button className="inv-h" aria-expanded={on} onClick={() => setOpenId(on ? null : i.invite_id)}>
                <span>
                  <span className="inv-id">{i.invite_id}</span> <span>{i.creator_name}</span>
                  <span className="inv-who" style={{ display: "block" }}>{i.creator_email}{last ? ` · ${KIND_LABEL[last.kind] ?? last.kind}, ${clock(last.at)}` : ""}</span>
                </span>
                <span className="inv-r">
                  <span className="fee mono">{i.final_status === "CONFIRMED" ? inr(i.agreed_fee) : ""}</span>
                  <StateBadge inv={i} />
                  <span className="chev"><Chevron size={18} /></span>
                </span>
              </button>
              {on && (
                <div className="inv-b">
                  <div className="kv"><span><b>Campaign</b> {i.campaign}</span><span><b>Deliverables</b> {i.deliverables}</span><span><b>Offered</b> {inr(i.standard_fee)}</span></div>
                  <ol className="timeline" aria-label={`Email timeline for ${i.invite_id}`}>
                    {i.messages.length === 0 && <li className="tl muted small">No activity yet.</li>}
                    {i.messages.map((m, k) => (
                      <li className={`tl ${m.direction}`} key={k}>
                        <span className="tt">{KIND_LABEL[m.kind] ?? m.kind}</span><span className="when">{clock(m.at)}</span>
                        {m.excerpt && m.kind !== "invite" && <div className="bubble">{m.direction === "in" ? `“${m.excerpt}”` : m.excerpt}</div>}
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </article>
          );
        })}
      </section>
    </div>
  );
}
