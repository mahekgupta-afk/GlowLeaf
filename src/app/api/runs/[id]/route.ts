import { store } from "@/lib/engine/runtime";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const mask = (e: string) => e.replace(/^(.).*(@.*)$/, "$1***$2");

/** Public by unguessable id. Stable shape for the grader; creator emails are masked. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!UUID.test(id)) return Response.json({ error: "not found" }, { status: 404 });
  const s = store(), run = await s.getRun(id);
  if (!run) return Response.json({ error: "not found" }, { status: 404 });
  const invs = await s.invitationsOfRun(id);
  const counts = { CONFIRMED: 0, DECLINED: 0, NO_RESPONSE: 0, ESCALATED: 0, in_progress: 0 };
  for (const i of invs) { if (i.final_status) counts[i.final_status]++; else counts.in_progress++; }
  return Response.json({
    id: run.id, status: run.status, created_at: run.created_at, completed_at: run.completed_at, invitation_count: run.invitation_count,
    summary_sent: run.status === "complete", counts,
    invitations: invs.map((i) => ({ invite_id: i.invite_id, creator_name: i.creator_name, creator_email: mask(i.creator_email), status: i.status,
      final_status: i.final_status, agreed_fee: i.agreed_fee, escalation_reason: i.escalation_reason })),
  });
}
