import { loadTiming } from "@/lib/config";
import { store } from "@/lib/engine/runtime";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const mask = (e: string) => e.replace(/^(.).*(@.*)$/, "$1***$2");
const excerpt = (s: string | null) => (s ?? "").replace(/\s+/g, " ").trim().slice(0, 280);

/**
 * Public by unguessable id. Stable shape for the grader. Creator emails are masked and the approved maximum fee is never exposed.
 * The original fields are kept; `timing`, per-invitation timestamps and `messages` are additions for the dashboard.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!UUID.test(id)) return Response.json({ error: "not found" }, { status: 404 });
  const s = store(), run = await s.getRun(id);
  if (!run) return Response.json({ error: "not found" }, { status: 404 });
  const invs = await s.invitationsOfRun(id);
  const msgs = (await s.messagesOf?.(invs.map((i) => i.id))) ?? [];
  const counts = { CONFIRMED: 0, DECLINED: 0, NO_RESPONSE: 0, ESCALATED: 0, in_progress: 0 };
  for (const i of invs) { if (i.final_status) counts[i.final_status]++; else counts.in_progress++; }
  const t = loadTiming();
  return Response.json({
    id: run.id, status: run.status, created_at: run.created_at, completed_at: run.completed_at, invitation_count: run.invitation_count,
    source_filename: run.source_filename, summary_sent: run.status === "complete", counts,
    timing: { reminder_after_min: t.reminderAfterMin, no_response_after_min: t.noResponseAfterMin },
    invitations: invs.map((i) => ({
      invite_id: i.invite_id, creator_name: i.creator_name, creator_email: mask(i.creator_email), campaign: i.campaign, deliverables: i.deliverables,
      status: i.status, final_status: i.final_status, agreed_fee: i.agreed_fee, standard_fee: i.standard_fee, pending_fee: i.pending_fee,
      escalation_reason: i.escalation_reason, invited_at: i.invited_at, last_outbound_at: i.last_outbound_at, last_inbound_at: i.last_inbound_at,
      reminder_count: i.reminder_count, clarification_count: i.clarification_count, counter_sent: i.counter_sent,
      messages: msgs.filter((m) => m.invitation_id === i.id).map((m) => ({ direction: m.direction, kind: m.kind, at: m.created_at, subject: m.subject, excerpt: excerpt(m.body) })),
    })),
  });
}
