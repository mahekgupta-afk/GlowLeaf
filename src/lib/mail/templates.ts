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
