import { assertFeeWithinCap } from "../domain/feePolicy";
import { decideReply } from "../domain/replyPolicy";
import { timerAction } from "../domain/timers";
import { type Classification, type Decision, type InvitationState, isTerminal } from "../domain/types";
import { ClassifierUnavailable } from "../llm/errors";
import { briefTerms } from "../llm/safetyNets";
import * as T from "../mail/templates";
import type { ParsedMessage } from "../gmail/parse";
import type { Deps, InvRow, Sent, TickReport } from "./types";

const OPEN = ["AWAITING_REPLY", "REMINDED", "COUNTERED", "CLARIFYING"];
const d = (s: string | null) => (s ? new Date(s) : null);

export const toState = (i: InvRow): InvitationState => ({
  status: i.status, standardFee: i.standard_fee, maxFee: i.max_fee, counterSent: i.counter_sent,
  clarificationCount: i.clarification_count, reminderCount: i.reminder_count, pendingFee: i.pending_fee,
  invitedAt: d(i.invited_at), lastOutboundAt: d(i.last_outbound_at), lastInboundAt: d(i.last_inbound_at),
});

/** Same mailbox, ignoring case and Gmail "+tag" aliases (creator@x.com+c1 replies come from creator@x.com). */
export const normalizeAddress = (a: string) => a.trim().toLowerCase().replace(/\+[^@]*@/, "@");

class Conflict extends Error {}

export class Engine {
  constructor(private d: Deps) {}
  private iso = () => this.d.now().toISOString();

  async tick(): Promise<TickReport> {
    const rep: TickReport = { invited: 0, replies: 0, reminders: 0, noResponse: 0, escalations: 0, summaries: 0, errors: [] };
    if (!(await this.d.store.tryLock(240))) return { ...rep, skipped: "locked" };
    try {
      if (!(await this.d.mail.connected())) return { ...rep, skipped: "gmail_disconnected" };
      // Inbox before timers: a reply that has arrived always beats a pending reminder or timeout.
      for (const stage of [this.sendQueued, this.processInbox, this.processTimers, this.finalize])
        await stage.call(this, rep);
      try { await this.d.store.heartbeat?.({ invited: rep.invited, replies: rep.replies, reminders: rep.reminders, noResponse: rep.noResponse, summaries: rep.summaries, errors: rep.errors.length }); } catch { /* monitoring must never break a tick */ }
      return rep;
    } finally {
      await this.d.store.unlock();
    }
  }

  private guard(rep: TickReport, label: string) {
    return (e: unknown) => {
      if (e instanceof Conflict) return; // another writer got there first; next tick re-reads
      rep.errors.push(`${label}: ${e instanceof Error ? e.message : "error"}`);
    };
  }

  // ---------- sending helpers ----------
  private subjectOf(i: InvRow) {
    return T.inviteSubject({ inviteId: i.invite_id, creatorName: i.creator_name, campaign: i.campaign, product: i.product,
      deliverables: i.deliverables, postingDeadline: i.posting_deadline ?? "", standardFee: i.standard_fee, ref: i.run_id.slice(0, 4) });
  }

  /** Exactly-once per key: claim, send, and give the claim back if sending fails. Returns null if it was already sent. */
  private async sendOnce(i: InvRow | null, key: string, kind: string, mail: { to: string; subject: string; text: string; threadId?: string }): Promise<Sent | null> {
    if (!(await this.d.store.claim(key))) return null;
    try {
      const inReplyTo = i && mail.threadId ? ((await this.d.store.lastRfcId(i.id)) ?? undefined) : undefined;
      const sent = await this.d.mail.send({ ...mail, inReplyTo, references: inReplyTo });
      await this.d.store.recordMessage({ invitation_id: i?.id ?? null, direction: "out", kind, gmail_message_id: sent.id,
        gmail_thread_id: sent.threadId, rfc_message_id: sent.messageIdHeader, subject: mail.subject, body: mail.text });
      return sent;
    } catch (e) {
      await this.d.store.release(key);
      throw e;
    }
  }

  private mailCreator(i: InvRow, kind: string, text: string) {
    return this.sendOnce(i, `${i.id}:${kind}`, kind, { to: i.creator_email, subject: this.subjectOf(i), text, threadId: i.gmail_thread_id ?? undefined });
  }

  private async patch(i: InvRow, p: Partial<InvRow>): Promise<InvRow> {
    if (p.agreed_fee != null) assertFeeWithinCap(p.agreed_fee, i.max_fee);
    if (!(await this.d.store.updateInvitation(i.id, i.version, p))) throw new Conflict();
    return { ...i, ...p, version: i.version + 1 };
  }

  // ---------- 1. invitations ----------
  private async sendQueued(rep: TickReport) {
    for (const i of await this.d.store.openInvitations()) {
      if (i.status !== "QUEUED") continue;
      try {
        const key = `${i.id}:invite`;
        const sent = await this.sendOnce(i, key, "invite", {
          to: i.creator_email, subject: this.subjectOf(i),
          text: T.inviteBody({ inviteId: i.invite_id, creatorName: i.creator_name, campaign: i.campaign, product: i.product,
            deliverables: i.deliverables, postingDeadline: i.posting_deadline ?? "", standardFee: i.standard_fee }),
        });
        if (!sent) { await this.d.store.audit(i.id, "invite_claim_without_state", null); continue; } // sent before a crash; needs a human look
        const now = this.iso();
        await this.patch(i, { status: "AWAITING_REPLY", gmail_thread_id: sent.threadId, invited_at: now, last_outbound_at: now });
        rep.invited++;
      } catch (e) { this.guard(rep, `invite ${i.invite_id}`)(e); }
    }
  }

  // ---------- 2. replies ----------
  private async processInbox(rep: TickReport) {
    for (const i0 of await this.d.store.openInvitations()) {
      if (!OPEN.includes(i0.status) || !i0.gmail_thread_id) continue;
      try { await this.inboxFor(i0, rep); } catch (e) { this.guard(rep, `inbox ${i0.invite_id}`)(e); }
    }
  }

  private async inboxFor(i0: InvRow, rep: TickReport) {
    let i = i0;
    const thread = await this.d.mail.readThread(i.gmail_thread_id!);
    const ptr = i.last_inbound_message_id ? thread.findIndex((m) => m.id === i.last_inbound_message_id) : -1;
    const floor = (d(i.invited_at)?.getTime() ?? 0) - 60_000;
    const fresh = thread.slice(ptr + 1).filter((m) => !m.fromMe && (m.date?.getTime() ?? Infinity) >= floor);
    let lastSeen = i.last_inbound_message_id;

    for (const m of fresh) {
      if (m.bounce) { await this.record(i, m, "bounce"); lastSeen = m.id; continue; }       // logged; the timers close it out
      if (m.autoReply) { await this.record(i, m, "auto_reply"); lastSeen = m.id; continue; }
      if (normalizeAddress(m.from) !== normalizeAddress(i.creator_email)) { await this.record(i, m, "inbound_unmatched"); lastSeen = m.id; continue; }

      const next = await this.handleReply(i, m);
      if (!next) break;                // classifier unavailable: keep this reply pending, retry next tick
      i = next; lastSeen = m.id; rep.replies++;
      if (i.final_status === "ESCALATED") rep.escalations++;
      if (isTerminal(i.status)) return;
    }
    if (lastSeen !== i.last_inbound_message_id) await this.patch(i, { last_inbound_message_id: lastSeen });
  }

  private record(i: InvRow, m: ParsedMessage, kind: string, extra: { classification?: unknown; decision?: unknown } = {}) {
    return this.d.store.recordMessage({ invitation_id: i.id, direction: "in", kind, gmail_message_id: m.id, gmail_thread_id: m.threadId,
      rfc_message_id: m.messageIdHeader, subject: m.subject, body: m.reply, ...extra });
  }

  private async handleReply(i: InvRow, m: ParsedMessage): Promise<InvRow | null> {
    const state = toState(i);
    const offered = state.pendingFee ?? state.standardFee;
    let cls: Classification;
    if (!m.reply.trim()) cls = { intent: "unclear", proposedFee: null, extraTerms: [], optOut: false, confidence: 0 };
    else {
      try { cls = await this.d.classify(m.reply, offered); }
      catch (e) {
        if (e instanceof ClassifierUnavailable) { await this.d.store.audit(i.id, "classifier_unavailable", { message: e.message }); return null; }
        throw e;
      }
    }
    const decision = decideReply(state, cls, briefTerms(i.deliverables));
    const next = await this.apply(i, m, cls, decision);
    await this.record(i, m, "inbound", { classification: cls, decision });
    await this.d.store.audit(i.id, "decision", { decision: decision.action });
    return next;
  }

  private async apply(i: InvRow, m: ParsedMessage, cls: Classification, dec: Decision): Promise<InvRow> {
    const now = this.iso();
    const base = { last_inbound_at: now, last_inbound_message_id: m.id };
    switch (dec.action) {
      case "CONFIRM":
        assertFeeWithinCap(dec.fee, i.max_fee);
        await this.mailCreator(i, "confirm", T.confirmationBody(i.creator_name, dec.fee));
        return this.patch(i, { ...base, status: "CONFIRMED", final_status: "CONFIRMED", agreed_fee: dec.fee, pending_fee: null });
      case "COUNTER_AT_MAX":
        assertFeeWithinCap(dec.fee, i.max_fee);
        await this.mailCreator(i, "counter", T.counterBody(i.creator_name, dec.fee));
        return this.patch(i, { ...base, status: "COUNTERED", counter_sent: true, pending_fee: dec.fee, last_outbound_at: now });
      case "CONFIRM_REQUEST":
        assertFeeWithinCap(dec.fee, i.max_fee);
        await this.mailCreator(i, "clarify", T.confirmRequestBody(i.creator_name, dec.fee));
        return this.patch(i, { ...base, status: "CLARIFYING", clarification_count: i.clarification_count + 1, pending_fee: dec.fee, last_outbound_at: now });
      case "CLARIFY":
        await this.mailCreator(i, "clarify", T.clarifyBody(i.creator_name, i.pending_fee ?? i.standard_fee));
        return this.patch(i, { ...base, status: "CLARIFYING", clarification_count: i.clarification_count + 1, last_outbound_at: now });
      case "ESCALATE": {
        await this.mailCreator(i, "holding", T.holdingBody(i.creator_name));
        await this.sendEscalation({ ...i, escalation_reason: dec.reason }, m.reply, dec.acceptedFee);
        return this.patch(i, { ...base, status: "ESCALATED", final_status: "ESCALATED", escalation_reason: dec.reason, escalation_sent_at: this.iso() });
      }
      case "DECLINE": {
        if (dec.email === "polite_no") await this.mailCreator(i, "polite_no", T.politeNoBody(i.creator_name, i.counter_sent ? i.max_fee : null));
        else if (dec.email === "acknowledge") await this.mailCreator(i, "acknowledge", T.acknowledgeBody(i.creator_name));
        return this.patch(i, { ...base, status: "DECLINED", final_status: "DECLINED", opted_out: cls.optOut || dec.email === "none" });
      }
    }
  }

  private async sendEscalation(i: InvRow, quote: string, acceptedFee: number | null) {
    return this.sendOnce(i, `${i.id}:escalation`, "escalation", {
      to: i.manager_email, subject: T.escalationSubject(i.invite_id),
      text: T.escalationBody({ inviteId: i.invite_id, creatorName: i.creator_name, creatorEmail: i.creator_email, campaign: i.campaign,
        product: i.product, quote: quote || "(no text)", reason: i.escalation_reason ?? "Request outside the brief",
        offeredFee: i.pending_fee ?? i.standard_fee, maxFee: i.max_fee, acceptedFee }),
    });
  }

  // ---------- 3. timers ----------
  private async processTimers(rep: TickReport) {
    const now = this.d.now();
    for (const i of await this.d.store.openInvitations()) {
      if (!OPEN.includes(i.status)) continue;
      try {
        const action = timerAction(toState(i), now, this.d.timing);
        if (action === "REMIND") {
          await this.mailCreator(i, "reminder", T.reminderBody(i.creator_name));
          // A reminder does not restart the window: NO_RESPONSE stays measured from the last real outbound email.
          await this.patch(i, { reminder_count: 1, reminded_at: this.iso(), status: i.status === "AWAITING_REPLY" ? "REMINDED" : i.status });
          rep.reminders++;
        } else if (action === "NO_RESPONSE") {
          await this.patch(i, { status: "NO_RESPONSE", final_status: "NO_RESPONSE" });
          rep.noResponse++;
        }
      } catch (e) { this.guard(rep, `timer ${i.invite_id}`)(e); }
    }
  }

  // ---------- 4. escalation backstop + summary ----------
  private async finalize(rep: TickReport) {
    for (const run of await this.d.store.activeRuns()) {
      try {
        const invs = await this.d.store.invitationsOfRun(run.id);
        if (invs.length === 0 || invs.some((i) => !isTerminal(i.status))) continue;

        for (const i of invs.filter((i) => i.final_status === "ESCALATED" && !i.escalation_sent_at)) {
          const q = (await this.d.store.lastEscalationQuote?.(i.id)) ?? "";
          if (await this.sendEscalation(i, q, null)) rep.escalations++;
          await this.patch(i, { escalation_sent_at: this.iso() });
        }

        const managers = [...new Set(invs.map((i) => i.manager_email))];
        for (const mgr of managers) {
          if (!(await this.d.store.claimSummary(run.id, mgr))) continue;
          try {
            const rows = invs.filter((i) => i.manager_email === mgr).map((i) => ({ inviteId: i.invite_id, status: i.final_status!, agreedFee: i.agreed_fee }));
            const sent = await this.d.mail.send({ to: mgr, subject: T.SUMMARY_SUBJECT, text: T.summaryBody(rows) });
            await this.d.store.markSummarySent(run.id, mgr, sent.id);
            await this.d.store.recordMessage({ invitation_id: null, direction: "out", kind: "summary", gmail_message_id: sent.id,
              gmail_thread_id: sent.threadId, rfc_message_id: sent.messageIdHeader, subject: T.SUMMARY_SUBJECT, body: T.summaryBody(rows) });
            rep.summaries++;
          } catch (e) { await this.d.store.unclaimSummary(run.id, mgr); throw e; }
        }
        if ((await this.d.store.sentSummaries(run.id)).length >= managers.length) await this.d.store.completeRun(run.id);
      } catch (e) { this.guard(rep, `finalize ${run.id.slice(0, 8)}`)(e); }
    }
  }
}
