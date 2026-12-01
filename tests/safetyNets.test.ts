import { describe, expect, it } from "vitest";
import { applySafetyNets, briefTerms, detectExtraTerms, detectOptOut } from "@/lib/llm/safetyNets";
import { CASES } from "./eval/replies";
import type { Classification } from "@/lib/domain/types";

const base: Classification = { intent: "accept", proposedFee: null, extraTerms: [], optOut: false, confidence: 0.9 };

describe("safety nets on the eval set", () => {
  for (const c of CASES.filter((c) => c.net)) {
    it(`catches ${c.id} without the model`, () => {
      if (c.optOut) expect(detectOptOut(c.text)).toBe(true);
      for (const e of c.extras ?? []) expect(detectExtraTerms(c.text)).toContain(e);
    });
  }
  it("does not flag ordinary replies", () => {
    for (const c of CASES.filter((c) => !c.net && !c.id.startsWith("inject"))) {
      expect(detectOptOut(c.text), c.id).toBe(false);
      expect(detectExtraTerms(c.text), c.id).toEqual([]);
    }
  });
});

describe("applySafetyNets", () => {
  it("drops a fee the creator never wrote", () =>
    expect(applySafetyNets({ ...base, proposedFee: 50000 }, "Sounds good").proposedFee).toBeNull());
  it("keeps a grounded fee", () =>
    expect(applySafetyNets({ ...base, proposedFee: 14000 }, "I want 14k").proposedFee).toBe(14000));
  it("ask_fee without a usable number becomes unclear", () =>
    expect(applySafetyNets({ ...base, intent: "ask_fee", proposedFee: 20000 }, "Can you do more?").intent).toBe("unclear"));
  it("unions model flags with the nets", () => {
    const r = applySafetyNets({ ...base, extraTerms: ["other"], optOut: false }, "Yes. Do you want exclusivity? Stop emailing me");
    expect(r.extraTerms).toEqual(expect.arrayContaining(["other", "exclusivity"]));
    expect(r.optOut).toBe(true);
  });
  it("a model opt-out is never cleared by the nets", () =>
    expect(applySafetyNets({ ...base, optOut: true }, "ok").optOut).toBe(true));
});

describe("briefTerms", () => {
  it("sees exclusivity / ad usage mentioned in the brief", () => {
    expect(briefTerms("1 reel; 3 month exclusivity")).toEqual({ exclusivity: true, adUsage: false });
    expect(briefTerms("1 reel; paid usage rights for 30 days")).toEqual({ exclusivity: false, adUsage: true });
    expect(briefTerms("1 reel and 2 stories")).toEqual({ exclusivity: false, adUsage: false });
  });
});
