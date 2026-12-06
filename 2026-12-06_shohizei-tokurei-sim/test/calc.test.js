const test = require('node:test');
const assert = require('node:assert');
const { compare } = require('../src/calc');

test('売上1100万・仕入0: 2割特例は売上税額100万の20%=20万', () => {
  const r = compare({ sales: 11000000, purchases: 0, category: 5 });
  const t = Object.fromEntries(r.options.map(o => [o.key, o.tax]));
  assert.strictEqual(r.salesTax, 1000000);
  assert.strictEqual(t.twenty, 200000);
  assert.strictEqual(t.simplified, 500000);
  assert.strictEqual(t.general, 1000000);
  assert.strictEqual(r.best, 'twenty');
});

test('仕入が多いと本則課税が有利', () => {
  const r = compare({ sales: 11000000, purchases: 9900000, category: 5 });
  assert.strictEqual(r.best, 'general');
});

test('適格請求書割合が下がると仕入税額控除が減る', () => {
  const a = compare({ sales: 11000000, purchases: 5500000, category: 5, invoiceRatio: 1 });
  const b = compare({ sales: 11000000, purchases: 5500000, category: 5, invoiceRatio: 0.5 });
  assert.ok(b.options[0].tax > a.options[0].tax);
});

test('基準期間5000万超は簡易課税が選べない', () => {
  const r = compare({ sales: 60000000, purchases: 0, category: 6, baseSales: 60000000 });
  assert.strictEqual(r.options.find(o => o.key === 'simplified').eligible, false);
  assert.notStrictEqual(r.best, 'simplified');
});

test('不正入力は RangeError', () => {
  assert.throws(() => compare({ sales: -1, purchases: 0, category: 5 }), RangeError);
  assert.throws(() => compare({ sales: 'abc', purchases: 0, category: 5 }), RangeError);
  assert.throws(() => compare({ sales: 1, purchases: 0, category: 9 }), RangeError);
  assert.throws(() => compare({ sales: 1, purchases: 0, category: 5, invoiceRatio: 2 }), RangeError);
});

test('売上0でも落ちない', () => {
  const r = compare({ sales: 0, purchases: 0, category: 5 });
  assert.strictEqual(r.options[0].tax, 0);
});

test('2027年分は2割特例が選べず3割特例が候補', () => {
  const r = compare({ sales: 12000000, purchases: 2000000, category: 5, period: 'y2027_28', baseSales: 8000000 });
  const e = Object.fromEntries(r.options.map(o => [o.key, o.eligible]));
  assert.deepStrictEqual([e.twenty, e.thirty], [false, true]);
  assert.ok(['general', 'simplified', 'thirty'].includes(r.best));
  assert.notStrictEqual(r.best, 'twenty');
});

test('2029年分以降は2割・3割とも不可', () => {
  const r = compare({ sales: 12000000, purchases: 0, category: 5, period: 'y2029' });
  assert.ok(!r.options.find(o => o.key === 'twenty').eligible && !r.options.find(o => o.key === 'thirty').eligible);
});

test('基準期間1,000万超は2割特例不可', () => {
  const r = compare({ sales: 12000000, purchases: 0, category: 5, baseSales: 20000000 });
  assert.strictEqual(r.options.find(o => o.key === 'twenty').eligible, false);
});

test('極端に大きい値は拒否', () => {
  assert.throws(() => compare({ sales: 1e15, purchases: 0, category: 5 }), RangeError);
});
