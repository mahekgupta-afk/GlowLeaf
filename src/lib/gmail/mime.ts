const strip = (s: string) => s.replace(/[\r\n]+/g, " ").trim();
const ADDR = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]{2,}$/;

export interface Outgoing {
  from: string; to: string; subject: string; text: string;
  inReplyTo?: string; references?: string;
}

const encodeWord = (s: string) => (/^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${Buffer.from(s).toString("base64")}?=`);

/** Builds an RFC 2822 message. Rejects bad addresses; strips CR/LF from every header value. */
export function buildMime(m: Outgoing): string {
  if (!ADDR.test(m.to)) throw new Error("Invalid recipient address");
  if (!ADDR.test(m.from)) throw new Error("Invalid sender address");
  const h = [
    `From: ${m.from}`, `To: ${m.to}`, `Subject: ${encodeWord(strip(m.subject))}`,
    "MIME-Version: 1.0", 'Content-Type: text/plain; charset="UTF-8"', "Content-Transfer-Encoding: base64",
  ];
  if (m.inReplyTo) h.push(`In-Reply-To: ${strip(m.inReplyTo)}`);
  if (m.references) h.push(`References: ${strip(m.references)}`);
  const body = Buffer.from(m.text, "utf8").toString("base64").replace(/(.{76})/g, "$1\r\n");
  return `${h.join("\r\n")}\r\n\r\n${body}`;
}
