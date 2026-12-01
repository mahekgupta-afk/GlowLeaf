import { describe, expect, it } from "vitest";
import { clean, escalationSubject, invSubject, summaryBody } from "@/lib/mail/templates";

describe("templates", () => {
  it("summary matches the brief exactly", () =>
    expect(summaryBody([
      { inviteId: "INV-003", status: "NO_RESPONSE", agreedFee: null },
      { inviteId: "INV-001", status: "CONFIRMED", agreedFee: 12000 },
      { inviteId: "INV-004", status: "ESCALATED", agreedFee: null },
      { inviteId: "INV-002", status: "DECLINED", agreedFee: null },
    ])).toBe("INV-001 | CONFIRMED | 12000\nINV-002 | DECLINED | -\nINV-003 | NO_RESPONSE | -\nINV-004 | ESCALATED | -"));
  it("subjects", () => {
    expect(invSubject("INV-001", "Invitation")).toBe("[INV-001] Invitation");
    expect(escalationSubject("INV-004")).toBe("ESCALATION [INV-004]");
  });
  it("strips header injection", () => expect(clean("a\r\nBcc: x@y.com")).not.toMatch(/[\r\n]/));
});
