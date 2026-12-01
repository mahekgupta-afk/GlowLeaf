import { describe, expect, it } from "vitest";
import { decrypt, encrypt, pkceChallenge, safeEqual, sign, verify } from "@/lib/crypto";
import { buildMime } from "@/lib/gmail/mime";

const k = Buffer.alloc(32, 7);

describe("crypto", () => {
  it("round-trips and is non-deterministic", () => {
    const a = encrypt("refresh-token", k), b = encrypt("refresh-token", k);
    expect(a).not.toBe(b);
    expect(decrypt(a, k)).toBe("refresh-token");
  });
  it("rejects tampered ciphertext and wrong key", () => {
    const blob = Buffer.from(encrypt("x", k), "base64"); blob[blob.length - 1] ^= 1;
    expect(() => decrypt(blob.toString("base64"), k)).toThrow();
    expect(() => decrypt(encrypt("x", k), Buffer.alloc(32, 8))).toThrow();
  });
  it("signed payloads detect tampering", () => {
    const t = sign({ state: "s" }, k);
    expect(verify<{ state: string }>(t, k)?.state).toBe("s");
    expect(verify(t.replace(/^./, "A"), k)).toBeNull();
    expect(verify(t, Buffer.alloc(32, 1))).toBeNull();
    expect(verify(undefined, k)).toBeNull();
  });
  it("PKCE challenge matches the RFC 7636 example", () =>
    expect(pkceChallenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk")).toBe("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"));
  it("safeEqual", () => { expect(safeEqual("a", "a")).toBe(true); expect(safeEqual("a", "ab")).toBe(false); });
});

describe("mime", () => {
  it("blocks header injection in the subject", () => {
    const m = buildMime({ from: "a@x.com", to: "b@y.com", subject: "[INV-1] hi\r\nBcc: evil@z.com", text: "t" });
    expect(m.split("\r\n\r\n")[0]).not.toMatch(/^Bcc:/m);
  });
  it("rejects a recipient with injected recipients", () => {
    expect(() => buildMime({ from: "a@x.com", to: "b@y.com, c@z.com", subject: "s", text: "t" })).toThrow();
    expect(() => buildMime({ from: "a@x.com", to: "b@y.com\r\nBcc: c@z.com", subject: "s", text: "t" })).toThrow();
  });
  it("encodes non-ASCII subjects and keeps threading headers", () => {
    const m = buildMime({ from: "a@x.com", to: "b@y.com", subject: "[INV-1] ₹12,000", text: "t", inReplyTo: "<m@id>", references: "<m@id>" });
    expect(m).toMatch(/Subject: =\?UTF-8\?B\?/);
    expect(m).toMatch(/In-Reply-To: <m@id>/);
  });
});
