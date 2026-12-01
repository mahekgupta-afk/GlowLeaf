import { describe, expect, it } from "vitest";
import { timerAction } from "@/lib/domain/timers";
import { loadTiming } from "@/lib/config";
import type { InvitationState } from "@/lib/domain/types";

const t = loadTiming({});
const at = new Date("2026-01-01T10:00:00Z");
const mk = (o: Partial<InvitationState> = {}): InvitationState => ({
  status: "AWAITING_REPLY", standardFee: 1, maxFee: 2, counterSent: false, clarificationCount: 0, reminderCount: 0, pendingFee: null,
  invitedAt: at, lastOutboundAt: at, lastInboundAt: null, ...o,
});
const plus = (m: number) => new Date(at.getTime() + m * 60000);

describe("timers", () => {
  it("defaults are 15 and 20", () => expect(t).toEqual({ reminderAfterMin: 15, noResponseAfterMin: 20 }));
  it("nothing before 15 min", () => expect(timerAction(mk(), plus(14), t)).toBe("NONE"));
  it("reminds at 15 min", () => expect(timerAction(mk(), plus(15), t)).toBe("REMIND"));
  it("never reminds twice", () => expect(timerAction(mk({ reminderCount: 1, status: "REMINDED" }), plus(17), t)).toBe("NONE"));
  it("no response at 20 min", () => expect(timerAction(mk({ reminderCount: 1, status: "REMINDED" }), plus(20), t)).toBe("NO_RESPONSE"));
  it("terminal never acts", () => expect(timerAction(mk({ status: "CONFIRMED" }), plus(99), t)).toBe("NONE"));
  it("rejects a no-response window shorter than the reminder", () =>
    expect(() => loadTiming({ REMINDER_AFTER_MIN: "20", NO_RESPONSE_AFTER_MIN: "10" })).toThrow());
});
