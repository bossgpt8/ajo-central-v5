import { ensure, type Policy } from "./types";
export const MAX_MONEY = 999_999_999_999_999n;
export function money(value: unknown, allowZero = false): bigint {
  ensure(typeof value === "string" && /^(0|[1-9]\d{0,14})$/.test(value), "Enter a valid integer kobo amount.");
  const n = BigInt(value);
  ensure((allowZero ? n >= 0n : n > 0n) && n <= MAX_MONEY, "Amount is outside the supported range.");
  return n;
}
export const sum = (values: (string | bigint)[]) => values.reduce<bigint>((a, b) => a + BigInt(b), 0n);
export function rounded(numerator: bigint, denominator: bigint, rule: Policy["rounding"]) {
  ensure(denominator > 0n && numerator >= 0n, "Invalid rounding input.");
  const q = numerator / denominator, r = numerator % denominator;
  if (rule === "floor") return q;
  if (rule === "ceil") return q + (r > 0n ? 1n : 0n);
  ensure(rule === "nearest_half_up", "Owner must select a fee rounding rule.");
  return q + (r * 2n >= denominator ? 1n : 0n);
}
export function totalFee(gross: bigint, policy: Policy, periods: number, override?: string | null) {
  if (override != null) {
    const fee = money(override, true);
    ensure(fee < gross, "An individual fee must leave a positive payout.");
    return fee;
  }
  const value = money(policy.feeValue, true);
  const perCharge = policy.feeKind === "none" ? 0n : policy.feeKind === "fixed" ? value : rounded(gross * value, 10000n, policy.rounding);
  ensure(policy.feeKind !== "percentage" || value <= 10000n, "Percentage fee cannot exceed 100%.");
  const total = perCharge * BigInt(policy.feeRecurrence === "period" ? periods : 1);
  ensure(total < gross, "Fee terms must leave a positive net payout.");
  return total;
}
export function instalmentFee(gross: bigint, total: bigint, grossAlready: bigint, feeAlready: bigint, portion: bigint, policy: Policy) {
  ensure(portion > 0n && grossAlready + portion <= gross, "Gross instalment exceeds the remaining entitlement.");
  if (policy.feeCollection === "separate") return 0n;
  let fee: bigint;
  if (grossAlready + portion === gross) fee = total - feeAlready;
  else if (policy.feeInstalments === "first") fee = grossAlready === 0n ? total : 0n;
  else fee = rounded(total * (grossAlready + portion), gross, policy.rounding) - feeAlready;
  ensure(fee >= 0n && feeAlready + fee <= total && portion > fee, "This instalment must leave positive cash after its fee. Increase the gross portion.");
  return fee;
}
export const formatMoney = (n: bigint | string) => {
  const v = BigInt(n), negative = v < 0n, a = negative ? -v : v;
  return `${negative ? "-" : ""}₦${(a / 100n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${(a % 100n).toString().padStart(2, "0")}`;
};
