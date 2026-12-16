import { describe, it, expect } from "vitest";
import { normalize, corporateCheckDigitValid, checkTNumber, summarize } from "./lib";

// 国税庁の公開例: 法人番号 5011101062388 (株式会社 ... ではなく計算例として検算)
function makeValid(body12: string): string {
  let sum = 0;
  for (let n = 1; n <= 12; n++) sum += Number(body12[body12.length - n]) * (n % 2 === 1 ? 1 : 2);
  return String(9 - (sum % 9)) + body12;
}

describe("normalize", () => {
  it("全角・ハイフン・空白を除去", () => {
    expect(normalize(" Ｔ１２３-４５ ")).toBe("T12345");
  });
});
describe("checkdigit", () => {
  it("生成した有効番号は通る", () => {
    for (const b of ["011101062388", "123456789012", "999999999999", "000000000001"]) {
      expect(corporateCheckDigitValid(makeValid(b))).toBe(true);
    }
  });
  it("1桁変えると失敗", () => {
    const v = makeValid("123456789012");
    const bad = v.slice(0, 5) + ((Number(v[5]) + 1) % 10) + v.slice(6);
    expect(corporateCheckDigitValid(bad)).toBe(false);
  });
});
describe("実在の公開法人番号", () => {
  it("国税庁・トヨタ自動車の法人番号が通る", () => {
    expect(corporateCheckDigitValid("7000012050002")).toBe(true);
    expect(corporateCheckDigitValid("1180301018771")).toBe(true);
    expect(corporateCheckDigitValid("7000012050003")).toBe(false);
  });
});
describe("checkTNumber", () => {
  it("T抜けの13桁にはヒント", () => {
    const r = checkTNumber("7000012050002");
    expect(!r.ok && r.reason).toContain("T7000012050002");
  });
  it("正常", () => {
    const r = checkTNumber("T" + makeValid("123456789012"));
    expect(r.ok && r.kind).toBe("corporate");
  });
  it("Tなし/桁違い/空/英字混じり", () => {
    expect(checkTNumber("").ok).toBe(false);
    expect(checkTNumber("1234567890123").ok).toBe(false);
    expect(checkTNumber("T123").ok).toBe(false);
    expect(checkTNumber("T12345678901AB").ok).toBe(false);
  });
  it("全角入力を受け付ける", () => {
    const v = makeValid("123456789012");
    const full = "Ｔ" + v.replace(/\d/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0xfee0));
    expect(checkTNumber(full).ok).toBe(true);
  });
  it("先頭0は形式のみ", () => {
    const r = checkTNumber("T0123456789012");
    expect(r.ok && r.kind).toBe("individual-or-other");
  });
});
describe("summarize", () => {
  it("税抜: 税率ごとに1回端数処理", () => {
    const s = summarize([{ amount: 333, rate: 10 }, { amount: 333, rate: 10 }, { amount: 100, rate: 8 }], "excl", "floor");
    expect(s).toEqual([
      { rate: 10, base: 666, tax: 66, total: 732 },
      { rate: 8, base: 100, tax: 8, total: 108 },
    ]);
  });
  it("税込", () => {
    const s = summarize([{ amount: 1100, rate: 10 }], "incl", "round");
    expect(s[0]).toEqual({ rate: 10, base: 1000, tax: 100, total: 1100 });
  });
  it("端数モード", () => {
    expect(summarize([{ amount: 15, rate: 8 }], "excl", "ceil")[0].tax).toBe(2);
    expect(summarize([{ amount: 15, rate: 8 }], "excl", "floor")[0].tax).toBe(1);
  });
  it("空", () => { expect(summarize([], "excl", "floor")).toEqual([]); });
});
