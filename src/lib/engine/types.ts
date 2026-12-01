import type { Classification, FinalStatus, Status } from "../domain/types";
import type { Timing } from "../config";
import type { ParsedMessage } from "../gmail/parse";

export interface InvRow {
  id: string; run_id: string; invite_id: string;
  creator_id: string; creator_name: string; creator_email: string;
  campaign: string; product: string; deliverables: string; posting_deadline: string | null;
  manager_email: string; standard_fee: number; max_fee: number;
  status: Status; final_status: FinalStatus | null; agreed_fee: number | null;
  gmail_thread_id: string | null; reminder_count: number; clarification_count: number;
  counter_sent: boolean; opted_out: boolean; pending_fee: number | null;
  last_inbound_message_id: string | null;
  escalation_reason: string | null; escalation_sent_at: string | null;
  invited_at: string | null; last_outbound_at: string | null; last_inbound_at: string | null; reminded_at: string | null;
  version: number;
}

export type NewInv = Pick<InvRow, "invite_id" | "creator_id" | "creator_name" | "creator_email" | "campaign" | "product"
  | "deliverables" | "posting_deadline" | "manager_email" | "standard_fee" | "max_fee">;

export interface MessageRow extends MessageRec { id?: string; created_at: string }

export interface RunRow { id: string; status: "in_progress" | "complete"; created_at: string; completed_at: string | null; invitation_count: number; source_filename: string | null }

export interface MessageRec {
  invitation_id: string | null; direction: "in" | "out"; kind: string;
  gmail_message_id: string | null; gmail_thread_id: string | null; rfc_message_id: string | null;
  subject: string | null; body: string | null; classification?: unknown; decision?: unknown;
}

/** All persistence the engine needs. Implemented by Supabase (prod) and in memory (tests). */
export interface Store {
  insertRun(filename: string | null, invs: NewInv[]): Promise<RunRow>;
  getRun(id: string): Promise<RunRow | null>;
  activeRuns(): Promise<RunRow[]>;
  invitationsOfRun(runId: string): Promise<InvRow[]>;
  openInvitations(): Promise<InvRow[]>;
  /** Optimistic concurrency: applies the patch only if `version` still matches. */
  updateInvitation(id: string, version: number, patch: Partial<InvRow>): Promise<boolean>;
  recordMessage(m: MessageRec): Promise<boolean>;
  lastRfcId(invitationId: string): Promise<string | null>;
  /** Text of the creator's latest inbound message, for an escalation that must be (re)sent. */
  lastEscalationQuote?(invitationId: string): Promise<string | null>;
  claim(key: string): Promise<boolean>;
  release(key: string): Promise<void>;
  claimSummary(runId: string, manager: string): Promise<boolean>;
  markSummarySent(runId: string, manager: string, gmailId: string): Promise<void>;
  unclaimSummary(runId: string, manager: string): Promise<void>;
  sentSummaries(runId: string): Promise<string[]>;
  completeRun(runId: string): Promise<void>;
  /** Message log for these invitations (for the public timeline). */
  messagesOf?(invitationIds: string[]): Promise<MessageRow[]>;
  audit(invitationId: string | null, event: string, payload?: unknown): Promise<void>;
  /** Records that a tick ran (kept for a couple of hours), so health can show the scheduler is alive. */
  heartbeat?(summary: object): Promise<void>;
  tryLock(ttlSec: number): Promise<boolean>;
  unlock(): Promise<void>;
}

export interface Sent { id: string; threadId: string; messageIdHeader: string | null }
export interface Mailer {
  send(m: { to: string; subject: string; text: string; threadId?: string; inReplyTo?: string; references?: string }): Promise<Sent>;
  readThread(threadId: string): Promise<ParsedMessage[]>;
  connected(): Promise<boolean>;
}

export interface Deps {
  store: Store; mail: Mailer; timing: Timing; now: () => Date;
  classify: (text: string, offeredFee: number) => Promise<Classification>;
}

export interface TickReport {
  skipped?: "locked" | "gmail_disconnected";
  invited: number; replies: number; reminders: number; noResponse: number; escalations: number; summaries: number; errors: string[];
}
