export type FinalStatus = "CONFIRMED" | "DECLINED" | "NO_RESPONSE" | "ESCALATED";
export type OpenStatus = "QUEUED" | "AWAITING_REPLY" | "REMINDED" | "COUNTERED" | "CLARIFYING";
export type Status = OpenStatus | FinalStatus;

export const TERMINAL: readonly Status[] = ["CONFIRMED", "DECLINED", "NO_RESPONSE", "ESCALATED"];
export const isTerminal = (s: Status): s is FinalStatus => TERMINAL.includes(s);

export type ExtraTerm = "exclusivity" | "ad_usage" | "other";

/** Output of the LLM, validated. Never trusted for money decisions. */
export interface Classification {
  intent: "accept" | "decline" | "ask_fee" | "unclear";
  proposedFee: number | null;
  extraTerms: ExtraTerm[];
  optOut: boolean;
  confidence: number; // 0..1
}

export interface InvitationState {
  status: Status;
  standardFee: number;
  maxFee: number;
  counterSent: boolean;
  clarificationCount: number;
  reminderCount: number;
  /** Fee currently on the table when it differs from the standard fee (after a counter or a confirm-request). */
  pendingFee: number | null;
  invitedAt: Date | null;
  lastOutboundAt: Date | null;
  lastInboundAt: Date | null;
}

/** Which out-of-scope terms the invitation's own brief already mentions. */
export interface BriefTerms { exclusivity: boolean; adUsage: boolean }

export type Decision =
  | { action: "CONFIRM"; fee: number }
  | { action: "COUNTER_AT_MAX"; fee: number }
  | { action: "CONFIRM_REQUEST"; fee: number } // agree in principle, ask for an explicit yes
  | { action: "CLARIFY" }
  | { action: "ESCALATE"; reason: string; acceptedFee: number | null }
  | { action: "DECLINE"; email: "polite_no" | "acknowledge" | "none" };
