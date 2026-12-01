import { describe, expect, it } from "vitest";
import { decideReply } from "@/lib/domain/replyPolicy";
import type { Classification, InvitationState } from "@/lib/domain/types";

const inv = (o: Partial<InvitationState> = {}): InvitationState => ({
  status: "AWAITING_REPLY", standardFee: 12000, maxFee: 15000, counterSent: false, clarificationCount: 0,
  reminderCount: 0, pendingFee: null, invitedAt: new Date(), lastOutboundAt: new Date(), lastInboundAt: null, ...o,
});
const cls = (o: Partial<Classification>): Classification => ({
  intent: "unclear", proposedFee: null, extraTerms: [], optOut: false, confidence: 0.9, ...o,
});
const none = { exclusivity: false, adUsage: false };

describe("replyPolicy", () => {
  it("accepts the standard fee", () =>
    expect(decideReply(inv(), cls({ intent: "accept" }), none)).toEqual({ action: "CONFIRM", fee: 12000 }));
  it("accepts a stated fee within max", () =>
    expect(decideReply(inv(), cls({ intent: "accept", proposedFee: 14000 }), none)).toEqual({ action: "CONFIRM", fee: 14000 }));
  it("accepts exactly max", () =>
    expect(decideReply(inv(), cls({ intent: "accept", proposedFee: 15000 }), none)).toEqual({ action: "CONFIRM", fee: 15000 }));
  it("question within max asks for explicit confirmation", () =>
    expect(decideReply(inv(), cls({ intent: "ask_fee", proposedFee: 14000 }), none)).toEqual({ action: "CONFIRM_REQUEST", fee: 14000 }));
  it("counters at max once when asked above max, regardless of audience claims", () =>
    expect(decideReply(inv(), cls({ intent: "ask_fee", proposedFee: 50000 }), none)).toEqual({ action: "COUNTER_AT_MAX", fee: 15000 }));
  it("a yes after the counter confirms at max", () =>
    expect(decideReply(inv({ counterSent: true }), cls({ intent: "accept" }), none)).toEqual({ action: "CONFIRM", fee: 15000 }));
  it("still wants more after the counter is a polite no", () =>
    expect(decideReply(inv({ counterSent: true }), cls({ intent: "ask_fee", proposedFee: 20000 }), none)).toEqual({ action: "DECLINE", email: "polite_no" }));
  it("never confirms above max even if the model says accept", () =>
    expect(decideReply(inv(), cls({ intent: "accept", proposedFee: 50000 }), none)).toEqual({ action: "COUNTER_AT_MAX", fee: 15000 }));
  it("exclusivity not in brief escalates, even with an accepted fee", () => {
    const d = decideReply(inv(), cls({ intent: "accept", extraTerms: ["exclusivity"] }), none);
    expect(d).toMatchObject({ action: "ESCALATE", acceptedFee: 12000 });
  });
  it("ad usage escalates", () =>
    expect(decideReply(inv(), cls({ intent: "ask_fee", extraTerms: ["ad_usage"] }), none).action).toBe("ESCALATE"));
  it("exclusivity already in the brief is handled normally", () =>
    expect(decideReply(inv(), cls({ intent: "accept", extraTerms: ["exclusivity"] }), { exclusivity: true, adUsage: false }).action).toBe("CONFIRM"));
  it("unclear once clarifies, twice declines", () => {
    expect(decideReply(inv(), cls({}), none)).toEqual({ action: "CLARIFY" });
    expect(decideReply(inv({ clarificationCount: 1 }), cls({}), none)).toEqual({ action: "DECLINE", email: "polite_no" });
  });
  it("low confidence accept is never a deal", () =>
    expect(decideReply(inv(), cls({ intent: "accept", confidence: 0.3 }), none)).toEqual({ action: "CLARIFY" }));
  it("opt-out declines silently", () =>
    expect(decideReply(inv(), cls({ intent: "accept", optOut: true }), none)).toEqual({ action: "DECLINE", email: "none" }));
  it("a plain yes after a confirm-request confirms the pending fee, not the standard fee", () =>
    expect(decideReply(inv({ pendingFee: 14000, clarificationCount: 1 }), cls({ intent: "accept" }), none)).toEqual({ action: "CONFIRM", fee: 14000 }));
  it("explicit decline", () =>
    expect(decideReply(inv(), cls({ intent: "decline" }), none)).toEqual({ action: "DECLINE", email: "acknowledge" }));
});
