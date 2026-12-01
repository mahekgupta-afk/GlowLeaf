import type { InvRow, MessageRec, NewInv, RunRow, Store } from "@/lib/engine/types";

/** In-memory Store with the same uniqueness and optimistic-concurrency rules as the database. */
export class MemoryStore implements Store {
  runs: RunRow[] = []; invs: InvRow[] = []; messages: MessageRec[] = [];
  claims = new Set<string>(); summaries = new Map<string, { sent: boolean }>(); locked = false; audits: { event: string; payload: unknown }[] = [];
  private n = 0;
  constructor(private now: () => Date) {}

  async insertRun(filename: string | null, items: NewInv[]) {
    const run: RunRow = { id: `run${++this.n}-0000-0000`, status: "in_progress", created_at: this.now().toISOString(), completed_at: null, invitation_count: items.length, source_filename: filename };
    this.runs.push(run);
    for (const x of items) this.invs.push({ ...x, id: `inv${++this.n}`, run_id: run.id, status: "QUEUED", final_status: null, agreed_fee: null, gmail_thread_id: null,
      reminder_count: 0, clarification_count: 0, counter_sent: false, opted_out: false, pending_fee: null, last_inbound_message_id: null,
      escalation_reason: null, escalation_sent_at: null, invited_at: null, last_outbound_at: null, last_inbound_at: null, reminded_at: null, version: 0 });
    return run;
  }
  async getRun(id: string) { return this.runs.find((r) => r.id === id) ?? null; }
  async activeRuns() { return this.runs.filter((r) => r.status === "in_progress"); }
  async invitationsOfRun(runId: string) { return this.invs.filter((i) => i.run_id === runId).map((i) => ({ ...i })); }
  async openInvitations() {
    return this.invs.filter((i) => ["QUEUED", "AWAITING_REPLY", "REMINDED", "COUNTERED", "CLARIFYING"].includes(i.status)).map((i) => ({ ...i }));
  }
  async updateInvitation(id: string, version: number, patch: Partial<InvRow>) {
    const i = this.invs.find((x) => x.id === id);
    if (!i || i.version !== version) return false;
    if (patch.agreed_fee != null && patch.agreed_fee > i.max_fee) throw new Error("check constraint: agreed_fee <= max_fee");
    Object.assign(i, patch, { version: version + 1 });
    return true;
  }
  async recordMessage(m: MessageRec) {
    if (m.gmail_message_id && this.messages.some((x) => x.gmail_message_id === m.gmail_message_id)) return false;
    this.messages.push({ ...m, created_at: this.now().toISOString() } as MessageRec); return true;
  }
  async lastRfcId(invId: string) { return [...this.messages].reverse().find((m) => m.invitation_id === invId && m.rfc_message_id)?.rfc_message_id ?? null; }
  async lastEscalationQuote(invId: string) { return [...this.messages].reverse().find((m) => m.invitation_id === invId && m.direction === "in")?.body ?? null; }
  async claim(key: string) { if (this.claims.has(key)) return false; this.claims.add(key); return true; }
  async release(key: string) { this.claims.delete(key); }
  async claimSummary(run: string, mgr: string) { const k = `${run}|${mgr}`; if (this.summaries.has(k)) return false; this.summaries.set(k, { sent: false }); return true; }
  async markSummarySent(run: string, mgr: string) { this.summaries.set(`${run}|${mgr}`, { sent: true }); }
  async unclaimSummary(run: string, mgr: string) { this.summaries.delete(`${run}|${mgr}`); }
  async sentSummaries(run: string) { return [...this.summaries].filter(([k, v]) => k.startsWith(`${run}|`) && v.sent).map(([k]) => k); }
  async completeRun(runId: string) { const r = this.runs.find((x) => x.id === runId)!; r.status = "complete"; r.completed_at = this.now().toISOString(); }
  async audit(_i: string | null, event: string, payload?: unknown) { this.audits.push({ event, payload }); }
  async heartbeat(summary: object) { this.audits.push({ event: "tick", payload: summary }); }
  async tryLock() { if (this.locked) return false; this.locked = true; return true; }
  async unlock() { this.locked = false; }
}
