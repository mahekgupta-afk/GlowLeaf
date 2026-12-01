import { getConnection } from "@/lib/repo/gmailConnection";
import { db } from "@/lib/repo/supabase";

export const dynamic = "force-dynamic";

/** Public. Reports reachability and scheduler liveness only, never secrets or addresses. */
export async function GET() {
  let dbOk = false, gmail: "connected" | "disconnected" | "unknown" = "unknown";
  let scheduler: { last_tick_at: string | null; seconds_ago: number | null; alive: boolean } = { last_tick_at: null, seconds_ago: null, alive: false };
  try {
    const { error } = await db().from("runs").select("id", { head: true, count: "exact" }).limit(1);
    dbOk = !error;
    if (dbOk) {
      gmail = (await getConnection())?.status === "active" ? "connected" : "disconnected";
      const { data } = await db().from("audit_log").select("at").eq("event", "tick").order("at", { ascending: false }).limit(1).maybeSingle();
      if (data?.at) { const s = Math.round((Date.now() - new Date(data.at).getTime()) / 1000); scheduler = { last_tick_at: data.at, seconds_ago: s, alive: s < 150 }; }
    }
  } catch { /* leave defaults */ }
  return Response.json({ ok: dbOk, db: dbOk, gmail, scheduler });
}
