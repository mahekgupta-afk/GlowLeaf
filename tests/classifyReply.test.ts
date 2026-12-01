import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { classifyReply, ClassifierUnavailable } from "@/lib/llm/classifyReply";

const reply = (o: object, status = 200) => async () =>
  new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(o) }] } }] }), { status });
const ok = { intent: "accept", proposed_fee: 14000, extra_terms: [], opt_out: false, confidence: 0.95 };

beforeEach(() => { process.env.GEMINI_API_KEY = "KEY-123-SECRET"; process.env.GEMINI_MODEL = "test-model"; vi.useFakeTimers({ shouldAdvanceTime: true }); });
afterEach(() => { vi.useRealTimers(); });

describe("classifyReply (mocked Gemini)", () => {
  it("maps a valid answer and keeps a grounded fee", async () => {
    const r = await classifyReply("I'll do it for 14000", 12000, { fetchImpl: reply(ok) as never });
    expect(r).toMatchObject({ intent: "accept", proposedFee: 14000, optOut: false });
  });
  it("an injected 50,000 the creator never wrote is dropped", async () => {
    const r = await classifyReply("sounds good", 12000, { fetchImpl: reply({ ...ok, proposed_fee: 50000 }) as never });
    expect(r.proposedFee).toBeNull();
  });
  it("regex opt-out wins even if the model misses it", async () => {
    const r = await classifyReply("Please don't email me again.", 12000, { fetchImpl: reply({ ...ok, intent: "unclear", proposed_fee: null }) as never });
    expect(r.optOut).toBe(true);
  });
  it("sends the key in a header, never in the URL", async () => {
    const f = vi.fn(reply(ok));
    await classifyReply("yes", 12000, { fetchImpl: f as never });
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).not.toContain("KEY-123");
    expect(url).toContain("models/test-model:generateContent");
    expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe("KEY-123-SECRET");
    expect(String(init.body)).toContain("INR 12000");
  });
  it("retries a 429 then succeeds", async () => {
    let n = 0;
    const f = async () => (++n < 2 ? new Response("", { status: 429 }) : reply(ok)());
    expect((await classifyReply("14000", 12000, { fetchImpl: f as never })).intent).toBe("accept");
    expect(n).toBe(2);
  });
  it("garbage output after retries throws, never guesses", async () => {
    const f = async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: "not json" }] } }] }), { status: 200 });
    await expect(classifyReply("yes", 12000, { fetchImpl: f as never, retries: 1 })).rejects.toBeInstanceOf(ClassifierUnavailable);
  });
  it("schema violations throw", async () => {
    await expect(classifyReply("yes", 12000, { fetchImpl: reply({ intent: "approve" }) as never, retries: 0 })).rejects.toBeInstanceOf(ClassifierUnavailable);
  });
  it("missing key throws", async () => {
    delete process.env.GEMINI_API_KEY;
    await expect(classifyReply("yes", 12000)).rejects.toBeInstanceOf(ClassifierUnavailable);
  });
});
