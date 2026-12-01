import { z } from "zod";

const num = (def: number) => z.coerce.number().positive().default(def);
const schema = z.object({
  REMINDER_AFTER_MIN: num(15),
  NO_RESPONSE_AFTER_MIN: num(20),
  RUN_SLA_MIN: num(120),
});

export type Timing = { reminderAfterMin: number; noResponseAfterMin: number };

export function loadTiming(env: Record<string, string | undefined> = process.env): Timing {
  const p = schema.parse(env);
  if (p.NO_RESPONSE_AFTER_MIN <= p.REMINDER_AFTER_MIN)
    throw new Error("NO_RESPONSE_AFTER_MIN must be greater than REMINDER_AFTER_MIN");
  return { reminderAfterMin: p.REMINDER_AFTER_MIN, noResponseAfterMin: p.NO_RESPONSE_AFTER_MIN };
}
