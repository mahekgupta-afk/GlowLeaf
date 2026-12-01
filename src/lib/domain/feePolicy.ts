/** Hard cap guard. Called before any fee is persisted or emailed. */
export function assertFeeWithinCap(fee: number, maxFee: number): void {
  if (!Number.isFinite(fee) || fee <= 0) throw new Error(`Invalid fee ${fee}`);
  if (fee > maxFee) throw new Error(`Fee ${fee} exceeds approved maximum ${maxFee}`);
}

export const isValidFee = (n: unknown): n is number =>
  typeof n === "number" && Number.isFinite(n) && n > 0;
