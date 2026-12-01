import type { FinalStatus } from "../domain/types";

/** Strip CR/LF so cell text can never inject headers. */
export const clean = (s: string) => s.replace(/[\r\n]+/g, " ").trim();

export const invSubject = (inviteId: string, rest: string) => `[${clean(inviteId)}] ${clean(rest)}`;
export const escalationSubject = (inviteId: string) => `ESCALATION [${clean(inviteId)}]`;
export const SUMMARY_SUBJECT = "Creator outreach summary";

export interface SummaryRow { inviteId: string; status: FinalStatus; agreedFee: number | null }

export function summaryBody(rows: SummaryRow[]): string {
  return [...rows]
    .sort((a, b) => a.inviteId.localeCompare(b.inviteId, undefined, { numeric: true }))
    .map((r) => `${r.inviteId} | ${r.status} | ${r.status === "CONFIRMED" && r.agreedFee !== null ? r.agreedFee : "-"}`)
    .join("\n");
}

export interface InviteFields {
  inviteId: string; creatorName: string; campaign: string; product: string;
  deliverables: string; postingDeadline: string; standardFee: number;
}

export const inviteSubject = (f: InviteFields) => invSubject(f.inviteId, `Collaboration invitation: ${f.campaign}`);

export function inviteBody(f: InviteFields): string {
  return [
    `Hi ${clean(f.creatorName)},`,
    "",
    `Glowleaf would love to work with you on our ${clean(f.campaign)} campaign for ${clean(f.product)}.`,
    "",
    `What we'd ask you to deliver: ${f.deliverables.trim()}`,
    `Posting deadline: ${clean(f.postingDeadline)}`,
    `Fee we're offering: INR ${f.standardFee}`,
    "",
    "If you're happy with this, just reply to this email and say so. If you'd like to discuss the fee or anything else, tell us what you have in mind.",
    "",
    "Thanks,",
    "The Glowleaf team",
  ].join("\n");
}
