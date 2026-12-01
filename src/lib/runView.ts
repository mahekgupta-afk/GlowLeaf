/** Shared, client-safe helpers for the dashboard. No server imports. */
export interface TimelineMsg { direction: "in" | "out"; kind: string; at: string; subject: string | null; excerpt: string }
export interface InvView {
  invite_id: string; creator_name: string; creator_email: string; campaign: string; deliverables: string;
  status: string; final_status: string | null; agreed_fee: number | null; standard_fee: number; pending_fee: number | null;
  escalation_reason: string | null; invited_at: string | null; last_outbound_at: string | null; last_inbound_at: string | null;
  reminder_count: number; clarification_count: number; counter_sent: boolean; messages: TimelineMsg[];
}
export interface RunView {
  id: string; status: "in_progress" | "complete"; created_at: string; completed_at: string | null; invitation_count: number;
  source_filename: string | null; summary_sent: boolean; counts: Record<string, number>;
  timing: { reminder_after_min: number; no_response_after_min: number }; invitations: InvView[];
}

export type Tone = "ok" | "warn" | "bad" | "info" | "neutral";
export const stateOf = (i: Pick<InvView, "status" | "final_status">): { label: string; tone: Tone } => {
  const s = i.final_status ?? i.status;
  return ({
    QUEUED: { label: "Sending", tone: "neutral" }, AWAITING_REPLY: { label: "Awaiting reply", tone: "info" },
    REMINDED: { label: "Reminded", tone: "warn" }, COUNTERED: { label: "Counter sent", tone: "warn" }, CLARIFYING: { label: "Clarifying", tone: "warn" },
    CONFIRMED: { label: "Confirmed", tone: "ok" }, DECLINED: { label: "Declined", tone: "bad" },
    NO_RESPONSE: { label: "No response", tone: "neutral" }, ESCALATED: { label: "Escalated to manager", tone: "warn" },
  } as Record<string, { label: string; tone: Tone }>)[s] ?? { label: s, tone: "neutral" };
};
export const isOpen = (i: Pick<InvView, "final_status">) => !i.final_status;

/** When the next automatic step happens for an open invitation: reminder (if none sent) and the no-response close-out. */
export function deadlines(i: InvView, t: RunView["timing"]) {
  const base = new Date(i.last_outbound_at ?? i.invited_at ?? 0).getTime();
  if (!base) return null;
  return { reminderAt: i.reminder_count === 0 ? base + t.reminder_after_min * 60_000 : null, closesAt: base + t.no_response_after_min * 60_000 };
}
export function countdown(ms: number, now: number): string {
  const d = Math.round((ms - now) / 1000);
  if (d <= 0) return "due now";
  const m = Math.floor(d / 60), s = d % 60;
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `in ${m}m ${String(s).padStart(2, "0")}s`;
}
export const clock = (iso: string | number | null) => (iso ? new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "-");

export const KIND_LABEL: Record<string, string> = {
  invite: "Invitation sent", reminder: "Reminder sent", clarify: "Clarification asked", counter: "Counter-offer sent (at the approved maximum)",
  confirm: "Deal confirmed", polite_no: "Polite no sent", acknowledge: "Thank-you sent", holding: "Holding note sent (manager will reply)",
  escalation: "Escalated to the manager", summary: "Summary sent", inbound: "Creator replied", bounce: "Delivery failure (bounce)",
  auto_reply: "Automatic reply ignored", inbound_unmatched: "Message from another sender ignored",
};

/**
 * The lines of the manager's summary email. The real email only ever contains the four final statuses and is sent once
 * everything is settled, so while invitations are still open the preview shows them as "pending" instead of inventing a status.
 */
export const summaryLines = (r: RunView, preview = false) =>
  [...r.invitations].sort((a, b) => a.invite_id.localeCompare(b.invite_id, undefined, { numeric: true }))
    .map((i) => `${i.invite_id} | ${i.final_status ?? (preview ? "pending" : i.status)} | ${i.final_status === "CONFIRMED" && i.agreed_fee != null ? i.agreed_fee : "-"}`).join("\n");

const KEY = "gl-runs";
export interface SavedRun { id: string; filename: string; at: string }
export const savedRuns = (): SavedRun[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { return []; } };
export const saveRun = (r: SavedRun) => { try { localStorage.setItem(KEY, JSON.stringify([r, ...savedRuns().filter((x) => x.id !== r.id)].slice(0, 20))); } catch { /* storage may be blocked */ } };
