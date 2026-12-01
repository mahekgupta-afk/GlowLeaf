import { getConnection } from "@/lib/repo/gmailConnection";
import { db } from "@/lib/repo/supabase";

export const dynamic = "force-dynamic";

/** Public. Reports reachability only, never secrets or addresses. */
export async function GET() {
  let dbOk = false, gmail: "connected" | "disconnected" | "unknown" = "unknown";
  try {
    const { error } = await db().from("runs").select("id", { head: true, count: "exact" }).limit(1);
    dbOk = !error;
    if (dbOk) gmail = (await getConnection())?.status === "active" ? "connected" : "disconnected";
  } catch { /* leave defaults */ }
  return Response.json({ ok: dbOk, db: dbOk, gmail });
}
