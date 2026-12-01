import { describe, expect, it } from "vitest";
import { extractFees, feeIsGrounded, wordsToNumber } from "@/lib/llm/numbers";

describe("extractFees", () => {
  const has = (t: string, n: number) => expect(extractFees(t).has(n), `${t} -> ${[...extractFees(t)]}`).toBe(true);
  it("plain and comma forms", () => { has("12000", 12000); has("₹12,000", 12000); has("Rs. 1,20,000", 120000); has("12000/-", 12000); });
  it("k, decimal k, lakh", () => { has("12k", 12000); has("12 K", 12000); has("13.5k", 13500); has("1.5 lakh", 150000); has("2 lakhs", 200000); });
  it("number words", () => { has("twelve thousand", 12000); has("fifteen thousand five hundred", 15500); has("one lakh", 100000); has("twenty-five thousand", 25000); });
  it("does not invent numbers", () => { expect(extractFees("Sounds great, I'm in!").size).toBe(0); expect(feeIsGrounded(14000, "I'll do it")).toBe(false); });
  it("wordsToNumber rejects non-number phrases", () => expect(wordsToNumber(["hello"])).toBeNull());
});
