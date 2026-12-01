import { describe, expect, it } from "vitest";
import { addressOf, extractText, isAutoReply, isBounce, parseMessage, stripQuoted, type GmailMessage } from "@/lib/gmail/parse";
import { inviteBody, inviteSubject } from "@/lib/mail/templates";

const b64 = (s: string) => Buffer.from(s).toString("base64url");
const msg = (o: { headers?: Record<string, string>; text?: string; html?: string; from?: string }): GmailMessage => ({
  id: "m1", threadId: "t1", internalDate: "1700000000000",
  payload: {
    mimeType: "multipart/alternative",
    headers: Object.entries({ From: o.from ?? "Asha <asha@example.com>", Subject: "Re: [INV-001] hi", ...o.headers }).map(([name, value]) => ({ name, value })),
    parts: [
      ...(o.text !== undefined ? [{ mimeType: "text/plain", body: { data: b64(o.text) } }] : []),
      ...(o.html !== undefined ? [{ mimeType: "text/html", body: { data: b64(o.html) } }] : []),
    ],
  },
});

describe("stripQuoted", () => {
  it("removes Gmail quoted history", () =>
    expect(stripQuoted("Sounds good, 12000 works.\n\nOn Tue, 1 Dec 2026 at 3:00 PM Glowleaf <g@x.com> wrote:\n> Fee we're offering: INR 12000\n> thanks")).toBe("Sounds good, 12000 works."));
  it("handles a wrapped 'On ... wrote:' line", () =>
    expect(stripQuoted("Yes.\n\nOn Tue, 1 Dec 2026 at 3:00 PM Glowleaf Team\n<g@x.com> wrote:\n> old")).toBe("Yes."));
  it("removes Outlook blocks and mobile signatures", () => {
    expect(stripQuoted("Ok deal.\n\nFrom: Glowleaf\nSent: Tuesday\nTo: me\nSubject: x\nold text")).toBe("Ok deal.");
    expect(stripQuoted("Ok deal.\n\nSent from my iPhone")).toBe("Ok deal.");
  });
  it("removes signature delimiter and '>' lines", () =>
    expect(stripQuoted("I want 20000.\n-- \nAsha\n@asha_skin")).toBe("I want 20000."));
  it("keeps a fee mentioned in the new text, drops one in the quote", () =>
    expect(stripQuoted("I'd need 14,000.\n> Fee we're offering: INR 12000")).toBe("I'd need 14,000."));
});

describe("parsing", () => {
  it("prefers text/plain and falls back to html", () => {
    expect(extractText(msg({ text: "plain", html: "<p>html</p>" }).payload)).toBe("plain");
    expect(extractText(msg({ html: "<p>Hello&nbsp;there</p><br>Bye &amp; thanks" }).payload)).toContain("Bye & thanks");
  });
  it("extracts the bare address", () => {
    expect(addressOf('Asha K <Asha@Example.com>')).toBe("asha@example.com");
    expect(addressOf("asha@example.com")).toBe("asha@example.com");
  });
  it("flags our own messages", () =>
    expect(parseMessage(msg({ from: "Glowleaf <me@gl.com>", text: "x" }), "ME@gl.com").fromMe).toBe(true));
  it("detects auto replies", () => {
    expect(isAutoReply(msg({ headers: { "Auto-Submitted": "auto-replied" } }).payload, "x")).toBe(true);
    expect(isAutoReply(msg({ headers: { "Auto-Submitted": "no" } }).payload, "x")).toBe(false);
    expect(isAutoReply(msg({ headers: { Precedence: "bulk" } }).payload, "x")).toBe(true);
    expect(isAutoReply(msg({}).payload, "Automatic reply: [INV-001] hi")).toBe(true);
    expect(isAutoReply(msg({}).payload, "Out of office")).toBe(true);
    expect(isAutoReply(msg({}).payload, "Re: [INV-001] hi")).toBe(false);
  });
  it("detects bounces", () => {
    expect(isBounce("mailer-daemon@googlemail.com", "Delivery Status Notification (Failure)")).toBe(true);
    expect(isBounce("asha@example.com", "Re: hi")).toBe(false);
  });
  it("full parse gives only the new reply text", () => {
    const p = parseMessage(msg({ text: "Yes, 12000 is fine.\n\nOn Mon, X wrote:\n> hi" }), "me@gl.com");
    expect(p).toMatchObject({ from: "asha@example.com", reply: "Yes, 12000 is fine.", fromMe: false, autoReply: false });
  });
});

describe("invite template", () => {
  const f = { inviteId: "INV-001", creatorName: "Asha", campaign: "Spring", product: "Serum", deliverables: "1 reel", postingDeadline: "2027-01-15", standardFee: 12000 };
  it("subject starts with the invite ID", () => expect(inviteSubject(f)).toMatch(/^\[INV-001\] /));
  it("offers the standard fee and mentions deliverables and deadline", () => {
    const b = inviteBody(f);
    expect(b).toContain("INR 12000"); expect(b).toContain("1 reel"); expect(b).toContain("2027-01-15");
  });
});
