import { adminFromRequest } from "@/lib/auth/admin";
import { randomToken } from "@/lib/crypto";
import { readThread, sendMail } from "@/lib/gmail/client";
import { inviteBody, inviteSubject } from "@/lib/mail/templates";

export const dynamic = "force-dynamic";

const testRecipients = () =>
  (process.env.TEST_CREATOR_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);

/** Admin-only Phase 4 check. Sends a sample invitation, but only to addresses listed in TEST_CREATOR_EMAILS. */
export async function POST(req: Request) {
  if (!(await adminFromRequest(req))) return Response.json({ error: "unauthorized" }, { status: 401 });
  const { to } = (await req.json().catch(() => ({}))) as { to?: string };
  if (!to || !testRecipients().includes(to.toLowerCase()))
    return Response.json({ error: "recipient is not in TEST_CREATOR_EMAILS" }, { status: 400 });
  const f = { inviteId: `INV-TEST-${randomToken(3)}`, creatorName: "Test Creator", campaign: "Spring Glow", product: "Vitamin C Serum",
    deliverables: "1 Instagram reel and 2 stories", postingDeadline: "2027-01-15", standardFee: 12000 };
  try {
    const r = await sendMail({ to, subject: inviteSubject(f), text: inviteBody(f) });
    return Response.json({ ok: true, inviteId: f.inviteId, threadId: r.threadId, messageId: r.messageIdHeader });
  } catch (e) {
    return Response.json({ ok: false, error: e instanceof Error ? e.message : "send failed" }, { status: 502 });
  }
}

/** GET ?thread=<id>: what the app sees on that thread (new text only, auto-reply and bounce flags). */
export async function GET(req: Request) {
  if (!(await adminFromRequest(req))) return Response.json({ error: "unauthorized" }, { status: 401 });
  const thread = new URL(req.url).searchParams.get("thread");
  if (!thread) return Response.json({ error: "thread required" }, { status: 400 });
  try {
    const msgs = await readThread(thread);
    return Response.json({ ok: true, messages: msgs.map((m) => ({
      id: m.id, from: m.fromMe ? "(us)" : m.from, subject: m.subject, at: m.date, autoReply: m.autoReply, bounce: m.bounce, reply: m.reply })) });
  } catch (e) {
    return Response.json({ ok: false, error: e instanceof Error ? e.message : "read failed" }, { status: 502 });
  }
}
