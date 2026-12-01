import type { ParsedMessage } from "@/lib/gmail/parse";
import type { Mailer, Sent } from "@/lib/engine/types";

export interface Outbox { to: string; subject: string; text: string; threadId: string }

/** Fake Gmail: stores threads, lets the test play the creator. */
export class FakeMail implements Mailer {
  sent: Outbox[] = []; threads = new Map<string, ParsedMessage[]>(); isConnected = true; failNextSend = false;
  private n = 0;
  constructor(public me = "sender@glowleaf.test", private now: () => Date = () => new Date()) {}

  async connected() { return this.isConnected; }
  async send(m: { to: string; subject: string; text: string; threadId?: string; inReplyTo?: string }): Promise<Sent> {
    if (this.failNextSend) { this.failNextSend = false; throw new Error("send failed"); }
    const threadId = m.threadId ?? `thr${++this.n}`;
    const id = `msg${++this.n}`, rfc = `<${id}@fake>`;
    this.sent.push({ to: m.to, subject: m.subject, text: m.text, threadId });
    this.push(threadId, { id, threadId, from: this.me, subject: m.subject, messageIdHeader: rfc, inReplyTo: m.inReplyTo ?? null,
      fromMe: true, autoReply: false, bounce: false, text: m.text, reply: m.text });
    return { id, threadId, messageIdHeader: rfc };
  }
  async readThread(threadId: string) { return [...(this.threads.get(threadId) ?? [])]; }

  private push(threadId: string, m: Omit<ParsedMessage, "date">) {
    const list = this.threads.get(threadId) ?? [];
    list.push({ ...m, date: this.now() }); this.threads.set(threadId, list);
  }
  /** The creator writes back on a thread. `reply` is the new text (quoted history already stripped). */
  creatorReplies(threadId: string, from: string, reply: string, o: { auto?: boolean; bounce?: boolean } = {}) {
    const id = `msg${++this.n}`;
    this.push(threadId, { id, threadId, from, subject: "Re: x", messageIdHeader: `<${id}@creator>`, inReplyTo: null,
      fromMe: false, autoReply: !!o.auto, bounce: !!o.bounce, text: reply, reply });
  }
  to(addr: string) { return this.sent.filter((s) => s.to === addr); }
  threadOf(creator: string) { return this.sent.find((s) => s.to === creator)!.threadId; }
}
