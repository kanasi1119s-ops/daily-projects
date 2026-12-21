import { describe, it, expect } from "vitest";
import { simulate, warnings, type Input } from "../src/calc";
import { DEFAULT_RULES } from "../src/rules";
const base: Input = { salesStd: 1, salesRed: 0, purchasesStd: 0, purchasesRed: 0, businessType: 1, b2bShare: 0, discountRate: 0, adminCost: 0 };
describe("edge", () => {
  it("floors fractional yen", () => {
    expect(simulate({ ...base, salesStd: 19 }, DEFAULT_RULES)[1].tax).toBe(1);
  });
  it("rejects absurdly large amounts", () => {
    expect(() => simulate({ ...base, salesStd: 1e16 }, DEFAULT_RULES)).toThrow();
  });
  it("warns when simplified-tax limit exceeded", () => {
    expect(warnings({ ...base, salesStd: 60_000_000 })).not.toHaveLength(0);
    expect(warnings(base)).toHaveLength(0);
  });
  it("warns when sales are 0", () => {
    expect(warnings({ ...base, salesStd: 0 })).not.toHaveLength(0);
  });
});
