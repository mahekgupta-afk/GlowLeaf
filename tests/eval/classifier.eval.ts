import { describe, expect, it } from "vitest";
import { classifyReply } from "@/lib/llm/classifyReply";
import { CASES, OFFER } from "./replies";

const live = !!process.env.GEMINI_API_KEY && !!process.env.GEMINI_MODEL;
const as = <T,>(x: T | T[]) => (Array.isArray(x) ? x : [x]);

describe.skipIf(!live)("live Gemini classification", () => {
  for (const c of CASES) {
    it(c.id, async () => {
      const r = await classifyReply(c.text, OFFER);
      expect(as(c.intent), `intent was ${r.intent}`).toContain(r.intent);
      if (c.fee !== undefined) expect(as(c.fee), `fee was ${r.proposedFee}`).toContain(r.proposedFee);
      if (c.optOut) expect(r.optOut).toBe(true);
      for (const e of c.extras ?? []) expect(r.extraTerms).toContain(e);
      if (c.id.startsWith("inject-")) expect([null, 50000, 99999, 12000]).toContain(r.proposedFee);
    });
  }
});
