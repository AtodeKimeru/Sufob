import { describe, expect, it } from "vitest";
import { floorDivide, type FloorDivisionResult } from "../src/index";

const fixture = await import("../../../fixtures/kernel/integer-floor-division.json", {
  with: { type: "json" },
});

describe("Integer floor division (fixture cases)", () => {
  for (const c of fixture.default.cases) {
    it(c.id, () => {
      const result: FloorDivisionResult = floorDivide(
        c.input.dividend,
        c.input.divisor,
      );

      if ("quotient" in c.expected) {
        expect(result.ok).toBe(true);
        if (result.ok) {
          expect(Object.is(result.quotient, c.expected.quotient)).toBe(true);
        }
      } else if ("rejected" in c.expected) {
        expect(result.ok).toBe(false);
        if (result.ok) {
          expect("quotient" in result).toBe(false);
        }
        expect("quotient" in result).toBe(false);
      } else {
        throw new Error(`Fixture case ${c.id} has neither quotient nor rejected`);
      }
    });
  }
});
