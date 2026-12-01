import "server-only";
import { db } from "../repo/supabase";
import type { InvRow, MessageRec, NewInv, RunRow, Store } from "./types";

const OPEN = ["QUEUED", "AWAITING_REPLY", "REMINDED", "COUNTERED", "CLARIFYING"];
const DUP = "23505"; // unique_violation

function must<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(`db: ${r.error.message}`);
  return r.data;
}

export function supabaseStore(): Store {
  const c = db();
  return {
    async insertRun(filename, items: NewInv[]) {
      const run = must(await c.from("runs").insert({ source_filename: filename, invitation_count: items.length }).select().single()) as RunRow;
      const { error } = await c.from("invitations").insert(items.map((x) => ({ ...x, run_id: run.id })));
      if (error) { await c.from("runs").delete().eq("id", run.id); throw new Error(`db: ${error.message}`); } // no partial runs
      return run;
    },
    async getRun(id) { return must(await c.from("runs").select("*").eq("id", id).maybeSingle()) as RunRow | null; },
    async activeRuns() { return must(await c.from("runs").select("*").eq("status", "in_progress")) as RunRow[]; },
    async invitationsOfRun(runId) {
      return must(await c.from("invitations").select("*").eq("run_id", runId).order("invite_id")) as InvRow[];
    },
    async openInvitations() { return must(await c.from("invitations").select("*").in("status", OPEN)) as InvRow[]; },
    async updateInvitation(id, version, patch) {
      const { id: _i, version: _v, ...rest } = patch;
      const { data, error } = await c.from("invitations").update({ ...rest, version: version + 1 }).eq("id", id).eq("version", version).select("id");
      if (error) throw new Error(`db: ${error.message}`);
      return (data?.length ?? 0) === 1;
    },
    async recordMessage(m: MessageRec) {
      const { error } = await c.from("messages").insert(m);
      if (error?.code === DUP) return false;
      if (error) throw new Error(`db: ${error.message}`);
      return true;
    },
    async lastRfcId(invId) {
      const r = must(await c.from("messages").select("rfc_message_id").eq("invitation_id", invId).not("rfc_message_id", "is", null)
        .order("created_at", { ascending: false }).limit(1).maybeSingle()) as { rfc_message_id: string } | null;
      return r?.rfc_message_id ?? null;
    },
    async lastEscalationQuote(invId) {
      const r = must(await c.from("messages").select("body").eq("invitation_id", invId).eq("direction", "in").eq("kind", "inbound")
        .order("created_at", { ascending: false }).limit(1).maybeSingle()) as { body: string } | null;
      return r?.body ?? null;
    },
    async claim(key) {
      const { error } = await c.from("outbound_dedupe").insert({ key });
      if (error?.code === DUP) return false;
      if (error) throw new Error(`db: ${error.message}`);
      return true;
    },
    async release(key) { await c.from("outbound_dedupe").delete().eq("key", key); },
    async claimSummary(runId, manager) {
      const { error } = await c.from("summaries").insert({ run_id: runId, manager_email: manager });
      if (error?.code === DUP) return false;
      if (error) throw new Error(`db: ${error.message}`);
      return true;
    },
    async markSummarySent(runId, manager, gmailId) {
      must(await c.from("summaries").update({ sent_at: new Date().toISOString(), gmail_message_id: gmailId }).eq("run_id", runId).eq("manager_email", manager));
    },
    async unclaimSummary(runId, manager) { await c.from("summaries").delete().eq("run_id", runId).eq("manager_email", manager).is("sent_at", null); },
    async sentSummaries(runId) {
      return (must(await c.from("summaries").select("manager_email").eq("run_id", runId).not("sent_at", "is", null)) as { manager_email: string }[]).map((r) => r.manager_email);
    },
    async completeRun(runId) { must(await c.from("runs").update({ status: "complete", completed_at: new Date().toISOString() }).eq("id", runId)); },
    async messagesOf(ids) {
      if (!ids.length) return [];
      return must(await c.from("messages").select("invitation_id,direction,kind,subject,body,created_at").in("invitation_id", ids).order("created_at", { ascending: true })) as never;
    },
    async audit(invitationId, event, payload) { await c.from("audit_log").insert({ invitation_id: invitationId, event, payload: payload ?? null }); },
    async heartbeat(summary) {
      await c.from("audit_log").insert({ invitation_id: null, event: "tick", payload: summary });
      await c.from("audit_log").delete().eq("event", "tick").lt("at", new Date(Date.now() - 2 * 3600_000).toISOString());
    },
    async tryLock(ttlSec) {
      const now = new Date(), until = new Date(now.getTime() + ttlSec * 1000).toISOString();
      const { data, error } = await c.from("tick_lock").update({ locked_until: until }).eq("id", 1).lt("locked_until", now.toISOString()).select("id");
      if (error) throw new Error(`db: ${error.message}`);
      return (data?.length ?? 0) === 1;
    },
    async unlock() { await c.from("tick_lock").update({ locked_until: new Date(0).toISOString() }).eq("id", 1); },
  };
}
