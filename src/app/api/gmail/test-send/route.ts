import { adminFromRequest } from "@/lib/auth/admin";
import { sendMail } from "@/lib/gmail/client";

export const dynamic = "force-dynamic";

/** Sends one test email, only ever to the signed-in admin's own address. */
export async function POST(req: Request) {
  const admin = await adminFromRequest(req);
  if (!admin) return Response.json({ error: "unauthorized" }, { status: 401 });
  try {
    const r = await sendMail({ to: admin, subject: "[TEST] Glowleaf Gmail connection", text: "If you can read this, Gmail OAuth sending works." });
    return Response.json({ ok: true, messageId: r.id, threadId: r.threadId });
  } catch (e) {
    return Response.json({ ok: false, error: e instanceof Error ? e.message : "send failed" }, { status: 502 });
  }
}
