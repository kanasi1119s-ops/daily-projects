import test from "node:test";
import assert from "node:assert/strict";
import { compare, salesTax } from "../src/calc.js";

test("本則: 売500万/仕入150万(10%)", () => {
  const r = compare({ sales10: 5_000_000, purchases10: 1_500_000 });
  assert.equal(r.methods.find((m) => m.key === "standard").tax, 350_000);
});
test("2割特例: 売上税額の20%", () => {
  const r = compare({ sales10: 5_000_000 });
  assert.equal(r.methods.find((m) => m.key === "twenty").tax, 100_000);
});
test("簡易課税 第5種(50%)", () => {
  const r = compare({ sales10: 5_000_000 }, { deemedCategory: 5 });
  assert.equal(r.methods.find((m) => m.key === "simplified").tax, 250_000);
});
test("軽減税率8%の売上", () => {
  assert.equal(salesTax({ sales8: 1_000_000 }), 80_000);
});
test("仕入が多いと本則が還付(負)になり最小", () => {
  const r = compare({ sales10: 1_000_000, purchases10: 3_000_000 });
  assert.equal(r.cheapest, "standard");
  assert.ok(r.methods[0].tax < 0);
});
test("負数・非数は例外", () => {
  assert.throws(() => compare({ sales10: -1 }), RangeError);
  assert.throws(() => compare({ sales10: "abc" }), RangeError);
});
test("3割特例は includeThirty のときのみ", () => {
  assert.equal(compare({ sales10: 100 }).methods.some((m) => m.key === "thirty"), false);
  assert.equal(compare({ sales10: 100 }, { includeThirty: true }).methods.some((m) => m.key === "thirty"), true);
});
test("上限超え・boolean・null・空白文字列は拒否", () => {
  for (const v of [1e308, 1e14, true, null, "  "]) assert.throws(() => compare({ sales10: v }), RangeError);
});
test("省略(undefined)は0扱い", () => assert.equal(compare({}).sales, 0));
