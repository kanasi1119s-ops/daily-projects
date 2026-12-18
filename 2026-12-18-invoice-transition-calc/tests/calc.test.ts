import { describe, it, expect } from "vitest";
import { taxFromGross, purchaseDeductionRate, calcPurchase, calcSeller } from "../src/calc";

describe("taxFromGross", () => {
  it("10%/8%", () => { expect(taxFromGross(110000, 10)).toBe(10000); expect(taxFromGross(108000, 8)).toBe(8000); });
  it("切り捨て", () => expect(taxFromGross(1000, 10)).toBe(90));
  it("不正値は0", () => { expect(taxFromGross(-5, 10)).toBe(0); expect(taxFromGross(NaN, 10)).toBe(0); });
});
describe("purchaseDeductionRate", () => {
  it("境界", () => {
    expect(purchaseDeductionRate("2026-09-30")).toBe(0.8);
    expect(purchaseDeductionRate("2026-10-01")).toBe(0.7);
    expect(purchaseDeductionRate("2028-10-01")).toBe(0.5);
    expect(purchaseDeductionRate("2030-10-01")).toBe(0.3);
    expect(purchaseDeductionRate("2031-10-01")).toBe(0);
    expect(purchaseDeductionRate("2023-09-30")).toBe(1);
  });
  it("不正日付はNaN", () => expect(purchaseDeductionRate("")).toBeNaN());
});
describe("calcPurchase", () => {
  it("70%", () => expect(calcPurchase({ date: "2026-12-18", gross: 110000, rate: 10 })).toMatchObject({ tax: 10000, deductible: 7000, notDeductible: 3000 }));
  it("日付なしは控除0", () => expect(calcPurchase({ date: "", gross: 110000, rate: 10 }).deductible).toBe(0));
});
describe("calcSeller", () => {
  const base = { sales10: 1100000, sales8: 0, purchase10: 330000, purchase8: 0, year: 2026, isIndividual: true, fromExempt: true, categoryId: 5 };
  it("2割特例", () => { const r = calcSeller(base); expect(r.salesTax).toBe(100000); expect(r.special?.amount).toBe(20000); expect(r.standard).toBe(70000); expect(r.simplified).toBe(50000); expect(r.best).toBe("special"); });
  it("2027は3割", () => expect(calcSeller({ ...base, year: 2027 }).special?.amount).toBe(30000));
  it("法人は特例なし", () => expect(calcSeller({ ...base, isIndividual: false }).special).toBeNull());
  it("2029は特例なし", () => expect(calcSeller({ ...base, year: 2029 }).special).toBeNull());
  it("還付(仕入>売上)", () => { const r = calcSeller({ ...base, sales10: 110000, purchase10: 550000 }); expect(r.standard).toBeLessThan(0); expect(r.best).toBe("standard"); });
});
