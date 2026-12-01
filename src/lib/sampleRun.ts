import type { InvView, RunView, TimelineMsg } from "./runView";

/** Clearly-labelled sample data for the /demo page. Nothing here touches the database or sends email. */
export function buildSampleRun(now: number): RunView {
  const at = (minAgo: number) => new Date(now - minAgo * 60_000).toISOString();
  const m = (direction: "in" | "out", kind: string, minAgo: number, excerpt = ""): TimelineMsg => ({ direction, kind, at: at(minAgo), subject: null, excerpt });
  const base = { campaign: "Spring Glow", deliverables: "1 Instagram reel and 2 stories", standard_fee: 12000, pending_fee: null as number | null,
    escalation_reason: null as string | null, last_inbound_at: null as string | null, reminder_count: 0, clarification_count: 0, counter_sent: false, agreed_fee: null as number | null, final_status: null as string | null };
  const inv = (o: Partial<InvView> & Pick<InvView, "invite_id" | "creator_name" | "status" | "messages" | "invited_at" | "last_outbound_at">): InvView =>
    ({ ...base, creator_email: `${o.creator_name[0].toLowerCase()}***@gmail.com`, ...o });

  const invitations: InvView[] = [
    inv({ invite_id: "INV-001", creator_name: "Asha Rao", status: "CONFIRMED", final_status: "CONFIRMED", agreed_fee: 12000, invited_at: at(38), last_outbound_at: at(30),
      messages: [m("out", "invite", 38), m("in", "inbound", 31, "Yes, 12000 works."), m("out", "confirm", 30)] }),
    inv({ invite_id: "INV-002", creator_name: "Bina Shah", status: "CONFIRMED", final_status: "CONFIRMED", agreed_fee: 14000, clarification_count: 1, invited_at: at(38), last_outbound_at: at(27),
      messages: [m("out", "invite", 38), m("in", "inbound", 35, "Can you do 14000?"), m("out", "clarify", 34), m("in", "inbound", 28, "Yes please."), m("out", "confirm", 27)] }),
    inv({ invite_id: "INV-003", creator_name: "Chitra Iyer", status: "COUNTERED", counter_sent: true, pending_fee: 15000, invited_at: at(38), last_outbound_at: at(3),
      messages: [m("out", "invite", 38), m("in", "inbound", 4, "I want 25000, I have 200k followers and other offers."), m("out", "counter", 3)] }),
    inv({ invite_id: "INV-004", creator_name: "Divya Nair", status: "ESCALATED", final_status: "ESCALATED", escalation_reason: "Creator raised terms outside the brief: exclusivity",
      invited_at: at(38), last_outbound_at: at(20),
      messages: [m("out", "invite", 38), m("in", "inbound", 21, "Fine at 12000. Do you want exclusivity too?"), m("out", "holding", 20), m("out", "escalation", 20)] }),
    inv({ invite_id: "INV-005", creator_name: "Esha Kapoor", status: "DECLINED", final_status: "DECLINED", invited_at: at(38), last_outbound_at: at(38),
      messages: [m("out", "invite", 38), m("in", "inbound", 33, "Please don't email me again.")] }),
    inv({ invite_id: "INV-006", creator_name: "Farah Khan", status: "REMINDED", reminder_count: 1, invited_at: at(16), last_outbound_at: at(16),
      messages: [m("out", "invite", 16), m("out", "reminder", 1)] }),
    inv({ invite_id: "INV-007", creator_name: "Gita Menon", status: "AWAITING_REPLY", invited_at: at(5), last_outbound_at: at(5), messages: [m("out", "invite", 5)] }),
    inv({ invite_id: "INV-008", creator_name: "Hema Das", status: "NO_RESPONSE", final_status: "NO_RESPONSE", reminder_count: 1, invited_at: at(38), last_outbound_at: at(38),
      messages: [m("out", "invite", 38), m("out", "reminder", 23)] }),
  ];

  const counts = { CONFIRMED: 0, DECLINED: 0, NO_RESPONSE: 0, ESCALATED: 0, in_progress: 0 } as Record<string, number>;
  for (const i of invitations) counts[i.final_status ?? "in_progress"]++;
  return { id: "sample", status: "in_progress", created_at: at(38), completed_at: null, invitation_count: invitations.length, source_filename: "Spring Glow roster (sample)",
    summary_sent: false, counts, timing: { reminder_after_min: 15, no_response_after_min: 20 }, invitations };
}
