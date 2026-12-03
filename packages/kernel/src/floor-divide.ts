/**
 * Result of {@link floorDivide}.
 *
 * The boolean `ok` discriminates the two branches. On success the branch is
 * `{ ok: true, quotient: n }` where `quotient` is a safe integer. On rejection
 * the branch is `{ ok: false }` with no `quotient` key.
 */
export type FloorDivisionResult =
  | { ok: true; quotient: number }
  | { ok: false };

/**
 * Integer floor division.
 *
 * Divides a safe-integer dividend by a non-zero safe-integer divisor and returns
 * the exact mathematical quotient rounded toward negative infinity, in one
 * rounding step at the end.
 *
 * Never throws. Returns {@link FloorDivisionResult}: success branch
 * `{ ok: true, quotient: n }`, rejection branch `{ ok: false }` with no
 * `quotient` key.
 */
export function floorDivide(dividend: number, divisor: number): FloorDivisionResult {
  const valid =
    Number.isFinite(dividend) &&
    Number.isFinite(divisor) &&
    Number.isInteger(dividend) &&
    Number.isInteger(divisor) &&
    Math.abs(dividend) <= Number.MAX_SAFE_INTEGER &&
    Math.abs(divisor) <= Number.MAX_SAFE_INTEGER &&
    divisor !== 0;

  if (!valid) {
    return { ok: false };
  }

  const quotient = Math.floor(dividend / divisor);
  // A zero quotient MUST be 0, never negative zero: Math.floor(-0) is -0.
  return { ok: true, quotient: quotient === 0 ? 0 : quotient };
}
