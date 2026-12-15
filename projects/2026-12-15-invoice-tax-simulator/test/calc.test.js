import test from "node:test";
import assert from "node:assert/strict";
import { calculate, yen } from "../calc.js";

const by = (r, k) => r.results.find((x) => x.key === k);
test("本則課税: 売上500万-仕入200万", () => {
  const r = calculate({ sales10: 5_000_000, purchases10: 2_000_000 });
  assert.equal(by(r, "standard").amount, 300_000);
});
test("簡易課税 第5種", () => {
  const r = calculate({ sales10: 5_000_000, businessType: 5 });
  assert.equal(by(r, "simplified").amount, 250_000);
});
test("2割特例", () => {
  const r = calculate({ sales10: 5_000_000, specialType: 2 });
  assert.equal(by(r, "special").amount, 100_000);
  assert.equal(r.bestKey, "special");
});
test("軽減税率8%", () => {
  const r = calculate({ sales8: 1_000_000 });
  assert.equal(r.outputTax, 80_000);
});
test("還付はマイナス", () => {
  const r = calculate({ sales10: 100_000, purchases10: 1_000_000 });
  assert.equal(by(r, "standard").amount, -90_000);
  assert.equal(r.bestKey, "standard");
  assert.equal(yen(-90000), "▲90,000円");
});
test("不正入力は例外", () => {
  assert.throws(() => calculate({ sales10: -1 }), RangeError);
  assert.throws(() => calculate({ sales10: "abc" }), RangeError);
});
test("特例は売上1000万超で警告", () => {
  const r = calculate({ sales10: 20_000_000, specialType: 2 });
  assert.match(by(r, "special").note, /対象外の可能性/);
});
