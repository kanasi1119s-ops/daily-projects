import { describe, it, expect } from "vitest";
import { simulate, best, breakEvenDiscount, type Input } from "../src/calc";
import { DEFAULT_RULES } from "../src/rules";

const base: Input = {
  salesStd: 5_000_000, salesRed: 0, purchasesStd: 1_000_000, purchasesRed: 0,
  businessType: 5, b2bShare: 0.5, discountRate: 0.05, adminCost: 50_000,
};

describe("simulate", () => {
  it("computes each option", () => {
    const o = Object.fromEntries(simulate(base, { ...DEFAULT_RULES, specialEnabled: true }).map((x) => [x.key, x]));
    expect(o.exempt.total).toBe(125_000);
    expect(o.honsoku.tax).toBe(400_000);
    expect(o.simplified.tax).toBe(250_000);
    expect(o.special.tax).toBe(100_000);
    expect(best(Object.values(o)).key).toBe("exempt");
  });
  it("omits special when disabled", () => {
    const keys = simulate(base, { ...DEFAULT_RULES, specialEnabled: false }).map((x) => x.key);
    expect(keys).not.toContain("special");
    expect(simulate(base, { ...DEFAULT_RULES, specialEnabled: true }).map((x) => x.key)).toContain("special");
  });
  it("handles reduced rate and refunds", () => {
    const o = simulate({ ...base, salesStd: 0, salesRed: 1_000_000, purchasesStd: 2_000_000 }, DEFAULT_RULES);
    expect(o.find((x) => x.key === "honsoku")!.tax).toBe(80_000 - 200_000);
  });
  it("rejects bad input", () => {
    expect(() => simulate({ ...base, salesStd: -1 }, DEFAULT_RULES)).toThrow();
    expect(() => simulate({ ...base, b2bShare: 2 }, DEFAULT_RULES)).toThrow();
    expect(() => simulate({ ...base, businessType: 9 }, DEFAULT_RULES)).toThrow();
    expect(() => simulate({ ...base, salesStd: NaN }, DEFAULT_RULES)).toThrow();
  });
});

describe("breakEvenDiscount", () => {
  it("returns ratio", () => {
    expect(breakEvenDiscount(base, DEFAULT_RULES)).toBeCloseTo(150_000 / 2_500_000);
  });
  it("null when no B2B sales", () => {
    expect(breakEvenDiscount({ ...base, b2bShare: 0 }, DEFAULT_RULES)).toBeNull();
  });
});
