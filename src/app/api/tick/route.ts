import { adminOrCron } from "@/lib/auth/tick";
import { engine } from "@/lib/engine/runtime";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  if (!(await adminOrCron(req))) return Response.json({ error: "unauthorized" }, { status: 401 });
  try { return Response.json({ ok: true, ...(await engine().tick()) }); }
  catch (e) { return Response.json({ ok: false, error: e instanceof Error ? e.message : "tick failed" }, { status: 500 }); }
}
