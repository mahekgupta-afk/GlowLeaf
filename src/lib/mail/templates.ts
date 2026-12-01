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
  /** Short run tag so the same invite ID in a different upload never shares a Gmail thread. */
  ref?: string;
}

/** Every creator email in a thread reuses this exact subject so Gmail keeps them together. */
export const inviteSubject = (f: InviteFields) =>
  invSubject(f.inviteId, `Collaboration invitation: ${f.campaign}${f.ref ? ` (ref ${clean(f.ref)})` : ""}`);

export function inviteBody(f: InviteFields): string {
  return [
    `Hi ${clean(f.creatorName)},`,
    "",
    `Glowleaf would love to work with you on our ${clean(f.campaign)} campaign${f.product.trim() ? ` for ${clean(f.product)}` : ""}.`,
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

const sign = ["", "Thanks,", "The Glowleaf team"];
const hi = (name: string) => `Hi ${clean(name)},`;

export const confirmationBody = (name: string, fee: number) =>
  [hi(name), "", `Wonderful, we're confirmed at INR ${fee}. We'll be in touch shortly with next steps.`, ...sign].join("\n");

export const counterBody = (name: string, max: number) =>
  [hi(name), "", `Thanks for your reply. The most we're able to offer for this collaboration is INR ${max}. If that works for you, just reply "yes" and we'll confirm.`, ...sign].join("\n");

export const politeNoBody = (name: string, max: number | null) =>
  [hi(name), "", max !== null
    ? `Thank you for considering it. Unfortunately we can't go beyond INR ${max} for this collaboration, so we won't be able to proceed this time. We'd be glad to work together in future.`
    : "Thank you for your reply. Unfortunately we aren't able to take this collaboration forward this time. We'd be glad to work together in future.", ...sign].join("\n");

export const acknowledgeBody = (name: string) =>
  [hi(name), "", "Thanks for letting us know. We appreciate your time and hope to work together another time.", ...sign].join("\n");

export const clarifyBody = (name: string, offer: number) =>
  [hi(name), "", `Thanks for getting back to us. We want to be sure we've understood you correctly: are you happy to go ahead at INR ${offer}, or is there a different fee you have in mind? A short yes or the amount you'd like is all we need.`, ...sign].join("\n");

export const confirmRequestBody = (name: string, fee: number) =>
  [hi(name), "", `Thanks for your reply. We can agree to INR ${fee}. To make it official, please reply "yes" to confirm that fee.`, ...sign].join("\n");

export const reminderBody = (name: string) =>
  [hi(name), "", "A quick reminder about the collaboration invitation below. We'd love to hear whether you're interested. A short reply is all we need.", ...sign].join("\n");

export const holdingBody = (name: string) =>
  [hi(name), "", "Thanks for your message. Your request needs a decision from our brand team, and they'll get back to you directly.", ...sign].join("\n");

export interface EscalationFields {
  inviteId: string; creatorName: string; creatorEmail: string; campaign: string; product: string;
  quote: string; reason: string; offeredFee: number; maxFee: number; acceptedFee: number | null;
}
export function escalationBody(f: EscalationFields): string {
  return [
    `${clean(f.creatorName)} <${clean(f.creatorEmail)}> has made a request on ${f.inviteId} that needs your decision.`,
    "",
    `Campaign: ${clean(f.campaign)}${f.product.trim() ? ` (${clean(f.product)})` : ""}`,
    `Reason: ${clean(f.reason)}`,
    `Fee offered: INR ${f.offeredFee} (approved maximum INR ${f.maxFee})`,
    f.acceptedFee !== null ? `The creator also appeared to accept INR ${f.acceptedFee}. Nothing has been confirmed.` : "No fee has been agreed.",
    "",
    "What the creator wrote:",
    ...f.quote.split("\n").map((l) => `> ${l}`),
    "",
    "We have not agreed to or refused this request. The creator has only been told that the brand team will reply. Please reply to the creator directly.",
  ].join("\n");
}

export const REJECTION_SUBJECT = "Creator outreach: file not accepted";
export const rejectionBody = (errors: { sheet: string; row: number | null; message: string }[]) =>
  ["Your roster file was not accepted, and no emails were sent to any creator.", "", "What needs fixing:",
    ...errors.slice(0, 50).map((e) => `- ${e.sheet}${e.row ? ` row ${e.row}` : ""}: ${clean(e.message)}`),
    ...(errors.length > 50 ? [`...and ${errors.length - 50} more.`] : []), "", "Please correct the file and upload it again."].join("\n");
