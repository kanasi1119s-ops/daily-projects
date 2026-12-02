const test = require('node:test');
const assert = require('node:assert');
const C = require('../src/lib.js');

test('経過措置の期間境界', () => {
  assert.strictEqual(C.transitionalRate('2023-09-30'), null);
  assert.strictEqual(C.transitionalRate('2023-10-01'), 0.8);
  assert.strictEqual(C.transitionalRate('2026-09-30'), 0.8);
  assert.strictEqual(C.transitionalRate('2026-10-01'), 0.7);
  assert.strictEqual(C.transitionalRate('2028-10-01'), 0.5);
  assert.strictEqual(C.transitionalRate('2029-10-01'), 0.3);
  assert.strictEqual(C.transitionalRate('2031-09-30'), 0.3);
  assert.strictEqual(C.transitionalRate('2031-10-01'), 0);
  assert.strictEqual(C.transitionalRate('2026-02-30'), null);
  assert.strictEqual(C.transitionalRate('abc'), null);
});
test('税額計算(切捨て)', () => {
  assert.strictEqual(C.taxFromGross(110000, 10), 10000);
  assert.strictEqual(C.taxFromGross(108000, 8), 8000);
  assert.strictEqual(C.taxFromGross(999, 10), 90);
  assert.ok(isNaN(C.taxFromGross(100, 5)));
  assert.ok(isNaN(C.taxFromGross(-1, 10)));
});
test('免税事業者 2026-12 は70%控除', () => {
  const r = C.calcItem({ gross: 110000, taxRate: 10, date: '2026-12-02', supplier: 'exempt' });
  assert.strictEqual(r.deductible, 7000); assert.strictEqual(r.lost, 3000);
});
test('登録事業者は全額控除', () => {
  const r = C.calcItem({ gross: 110000, taxRate: 10, date: '2030-01-01', supplier: 'qualified' });
  assert.strictEqual(r.lost, 0);
});
test('少額特例', () => {
  const it = { gross: 9999, taxRate: 10, date: '2027-01-01', supplier: 'exempt' };
  assert.strictEqual(C.calcItem(it, { smallAmountSpecial: true }).lost, 0);
  assert.ok(C.calcItem(it, { smallAmountSpecial: false }).lost > 0);
  assert.ok(C.calcItem({ ...it, gross: 10000 }, { smallAmountSpecial: true }).lost > 0);
  assert.ok(C.calcItem({ ...it, date: '2029-10-01' }, { smallAmountSpecial: true }).lost > 0);
});
test('制度開始前は全額控除、終了後は0%', () => {
  assert.strictEqual(C.calcItem({ gross: 11000, taxRate: 10, date: '2023-09-30', supplier: 'exempt' }).lost, 0);
  assert.strictEqual(C.calcItem({ gross: 11000, taxRate: 10, date: '2031-10-01', supplier: 'exempt' }).lost, 1000);
});
test('不正入力はエラー', () => {
  assert.ok(C.calcItem({ gross: NaN, taxRate: 10, date: '2026-12-02' }).error);
  assert.ok(C.calcItem({ gross: 100, taxRate: 10, date: '2026-13-02' }).error);
});
test('見通し: 期間が進むほど負担増', () => {
  const s = C.scenarioByPeriod([{ gross: 110000, taxRate: 10, date: '2026-12-02', supplier: 'exempt' }], {});
  assert.deepStrictEqual(s.map(x => x.lost), [2000, 3000, 5000, 7000, 10000]);
});
test('見通し: 少額特例は期限後(2031以降)に効かない', () => {
  const s = C.scenarioByPeriod([{ gross: 5000, taxRate: 10, date: '2026-12-02', supplier: 'exempt' }], { smallAmountSpecial: true });
  assert.strictEqual(s[0].lost, 0); assert.ok(s[4].lost > 0);
});
test('実質負担を揃える参考単価', () => {
  const g = C.breakEvenGross(110000, 10, 0.7);
  const r = C.calcItem({ gross: g, taxRate: 10, date: '2026-12-02', supplier: 'exempt' });
  assert.ok(Math.abs((g - r.deductible) - 100000) <= 2);
});
test('登録番号チェック', () => {
  assert.strictEqual(C.checkRegistrationNumber('T7000012050002').kind, 'corporate-valid'); // 国税庁の法人番号
  assert.strictEqual(C.checkRegistrationNumber('Ｔ７００００１２０５０００２').kind, 'corporate-valid');
  assert.strictEqual(C.checkRegistrationNumber('t7000012050002').ok, true);
  assert.strictEqual(C.checkRegistrationNumber('T8000012050002').kind, 'format-only');
  assert.strictEqual(C.checkRegistrationNumber('7000012050002').ok, false);
  assert.strictEqual(C.checkRegistrationNumber('T123').ok, false);
  assert.strictEqual(C.checkRegistrationNumber('').kind, 'empty');
  assert.strictEqual(C.checkRegistrationNumber(null).ok, false);
});
test('CSV: 数式注入の無害化とエスケープ', () => {
  const items = [{ name: '=cmd|x', date: '2026-12-02', gross: 110000, taxRate: 10, supplier: 'exempt' }, { name: 'a,"b"', date: '2026-12-02', gross: 110000, taxRate: 10, supplier: 'exempt' }];
  const csv = C.toCsv(items, C.calcAll(items, {}));
  assert.ok(csv.includes("'=cmd|x")); assert.ok(csv.includes('"a,""b"""'));
});
test('金額の検証: 小数・巨大値・負数はエラー', () => {
  const base = { taxRate: 10, date: '2026-12-02', supplier: 'exempt' };
  assert.ok(C.calcItem({ ...base, gross: 1234.9 }).error);
  assert.ok(C.calcItem({ ...base, gross: 1e13 }).error);
  assert.ok(C.calcItem({ ...base, gross: -1 }).error);
  assert.strictEqual(C.calcItem({ ...base, gross: 0 }).lost, 0);
});
