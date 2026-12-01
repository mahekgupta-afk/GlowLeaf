import type { Timing } from "../config";
import type { InvitationState } from "./types";

export type TimerAction = "NONE" | "REMIND" | "NO_RESPONSE";

/**
 * Windows are measured from our last outbound email (the invitation at first). Inbox
 * processing runs before this in every tick, so a reply that arrived always wins.
 * A reminder is sent at most once per invitation.
 */
export function timerAction(inv: InvitationState, now: Date, t: Timing): TimerAction {
  if (inv.status === "QUEUED" || ["CONFIRMED", "DECLINED", "NO_RESPONSE", "ESCALATED"].includes(inv.status)) return "NONE";
  const base = inv.lastOutboundAt ?? inv.invitedAt;
  if (!base) return "NONE";
  const mins = (now.getTime() - base.getTime()) / 60000;
  if (mins >= t.noResponseAfterMin) return "NO_RESPONSE";
  if (mins >= t.reminderAfterMin && inv.reminderCount === 0) return "REMIND";
  return "NONE";
}
