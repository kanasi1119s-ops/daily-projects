import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../src/calc.js';

test('本則: 売上500万・仕入110万(税込)', () => {
  assert.equal(c.general({ sales: 5_000_000, purchasesTaxIncl: 1_100_000 }), 500_000 - 100_000);
});
test('本則: 仕入が大きいと還付(負)', () => {
  assert.equal(c.general({ sales: 1_000_000, purchasesTaxIncl: 11_000_000 }), 100_000 - 1_000_000);
});
test('簡易: 第5種 売上500万 → 50万×50%', () => {
  assert.equal(c.simplified({ sales: 5_000_000, type: 5 }), 250_000);
});
test('2割特例', () => assert.equal(c.special20({ sales: 5_000_000 }), 100_000));
test('比較は小さい順', () => {
  const r = c.compare({ sales: 5_000_000, purchasesTaxIncl: 1_100_000, type: 5, includeSpecial30: true });
  assert.deepEqual(r.map(x => x.key), ['special30', 'simplified', 'general']);
});
test('不正入力は例外', () => {
  assert.throws(() => c.general({ sales: -1, purchasesTaxIncl: 0 }), RangeError);
  assert.throws(() => c.simplified({ sales: 1, type: 9 }), RangeError);
  assert.throws(() => c.general({ sales: NaN, purchasesTaxIncl: 0 }), RangeError);
});
test('届出期限', () => assert.equal(c.simplifiedFilingDeadline(2027), '2026-12-31'));
test('エラー文言は日本語', () => {
  assert.throws(() => c.general({ sales: -1, purchasesTaxIncl: 0 }), /課税売上/);
});
test('大きな値でも整数', () => {
  const v = c.general({ sales: 9_999_999_999, purchasesTaxIncl: 0 });
  assert.ok(Number.isInteger(v));
});
test('簡易課税は常に非負', () => {
  for (const t of [1,2,3,4,5,6]) assert.ok(c.simplified({ sales: 123456, type: t }) >= 0);
});
