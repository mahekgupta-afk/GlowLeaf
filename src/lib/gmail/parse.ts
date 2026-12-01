/** Pure helpers: Gmail API message JSON -> clean, typed message. No I/O. */

export interface GmailPart { mimeType?: string; headers?: { name: string; value: string }[]; body?: { data?: string }; parts?: GmailPart[] }
export interface GmailMessage { id: string; threadId: string; labelIds?: string[]; internalDate?: string; payload?: GmailPart }

export interface ParsedMessage {
  id: string; threadId: string; from: string; subject: string;
  messageIdHeader: string | null; inReplyTo: string | null; date: Date | null;
  fromMe: boolean; autoReply: boolean; bounce: boolean;
  text: string;       // full plain text
  reply: string;      // new text only: quoted history and signature removed
}

const decode = (d?: string) => (d ? Buffer.from(d, "base64url").toString("utf8") : "");
const htmlToText = (h: string) =>
  h.replace(/<(style|script)[\s\S]*?<\/\1>/gi, "").replace(/<br\s*\/?>|<\/(p|div|li|tr)>/gi, "\n")
    .replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"');

function collect(part: GmailPart | undefined, type: string, out: string[]) {
  if (!part) return;
  if (part.mimeType === type && part.body?.data) out.push(decode(part.body.data));
  part.parts?.forEach((p) => collect(p, type, out));
}

/** Prefers text/plain; falls back to stripped text/html. Never evaluates anything. */
export function extractText(payload?: GmailPart): string {
  const plain: string[] = []; collect(payload, "text/plain", plain);
  if (plain.join("").trim()) return plain.join("\n");
  const html: string[] = []; collect(payload, "text/html", html);
  return htmlToText(html.join("\n"));
}

export const addressOf = (raw: string): string => {
  const m = raw.match(/<([^>]+)>/);
  return (m ? m[1] : raw).trim().toLowerCase();
};

/** Removes quoted history, forwarded headers and mobile/email signatures, leaving what the person just wrote. */
export function stripQuoted(text: string): string {
  let t = text.replace(/\r\n?/g, "\n");
  const cuts = [
    /^On\s[\s\S]{0,300}?\swrote:\s*$/m,            // Gmail / Apple Mail (may wrap lines)
    /^-{2,}\s*Original Message\s*-{2,}/im,
    /^-{2,}\s*Forwarded message\s*-{2,}/im,
    /^From:\s.+\n(?:Sent|Date):\s/m,               // Outlook block
    /^_{8,}\s*$/m,
    /^-- ?$/m,                                      // signature delimiter
    /^Sent from my (iPhone|iPad|Android|Galaxy|mobile).*/im,
    /^Get Outlook for .*/im,
  ];
  let end = t.length;
  for (const re of cuts) { const m = re.exec(t); if (m && m.index < end) end = m.index; }
  t = t.slice(0, end);
  return t.split("\n").filter((l) => !/^\s*>/.test(l)).join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

const hdr = (p: GmailPart | undefined, name: string) =>
  p?.headers?.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value ?? null;

export function isAutoReply(p: GmailPart | undefined, subject: string): boolean {
  const auto = hdr(p, "Auto-Submitted");
  if (auto && auto.toLowerCase() !== "no") return true;
  if (/^(bulk|auto_reply|junk)$/i.test(hdr(p, "Precedence") ?? "")) return true;
  if (hdr(p, "X-Autoreply") || hdr(p, "X-Autorespond") || hdr(p, "X-Auto-Response-Suppress")) return true;
  return /^\s*(automatic reply|auto[- ]?reply|autoreply|out of office)/i.test(subject);
}

export function isBounce(from: string, subject: string): boolean {
  return /mailer-daemon|postmaster/i.test(from) || /delivery status notification|undeliverable|mail delivery failed|delivery has failed/i.test(subject);
}

export function parseMessage(m: GmailMessage, myAddress: string): ParsedMessage {
  const p = m.payload;
  const from = addressOf(hdr(p, "From") ?? ""), subject = hdr(p, "Subject") ?? "";
  const text = extractText(p);
  return {
    id: m.id, threadId: m.threadId, from, subject,
    messageIdHeader: hdr(p, "Message-ID") ?? hdr(p, "Message-Id"), inReplyTo: hdr(p, "In-Reply-To"),
    date: m.internalDate ? new Date(Number(m.internalDate)) : null,
    fromMe: from === myAddress.toLowerCase(),
    autoReply: isAutoReply(p, subject), bounce: isBounce(from, subject),
    text, reply: stripQuoted(text),
  };
}
