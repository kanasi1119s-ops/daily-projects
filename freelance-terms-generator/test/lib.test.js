const test = require('node:test');
const assert = require('node:assert');
const L = require('../src/lib.js');

const base = { clientName: 'A社', freelancerName: '山田', contractDate: '2026-12-01', description: 'LP制作',
  deliveryDate: '2026-12-20', deliveryPlace: 'メール納品', paymentDate: '2027-01-31', amountMode: 'fixed',
  amount: '100000', taxMode: 'excl', inspection: 'no', paymentMethod: 'bank' };

test('正常系', () => { assert.ok(L.validate(base).ok); });
test('必須欠落', () => { assert.ok(!L.validate({}).ok); assert.ok(L.validate({}).errors.length >= 7); });
test('60日超はエラー', () => {
  const r = L.validate({ ...base, paymentDate: '2027-03-01' });
  assert.ok(!r.ok);
});
test('60日ちょうどはOK', () => { assert.ok(L.validate({ ...base, paymentDate: '2027-02-18' }).ok); });
test('61日はNG', () => { assert.ok(!L.validate({ ...base, paymentDate: '2027-02-19' }).ok); });
test('不正日付', () => { assert.strictEqual(L.parseDate('2026-02-30'), null); assert.ok(!L.validate({ ...base, deliveryDate: '2026-13-01' }).ok); });
test('検査あり日付必須', () => { assert.ok(!L.validate({ ...base, inspection: 'yes' }).ok); assert.ok(L.validate({ ...base, inspection: 'yes', inspectionDate: '2026-12-25' }).ok); });
test('算定方法', () => { assert.ok(!L.validate({ ...base, amountMode: 'calc' }).ok); assert.ok(L.validate({ ...base, amountMode: 'calc', amountCalc: '時給×時間' }).ok); });
test('負の金額・非数', () => { assert.ok(!L.validate({ ...base, amount: '-1' }).ok); assert.ok(!L.validate({ ...base, amount: 'abc' }).ok); });
test('金額0は許容(入力あり)', () => { assert.ok(L.validate({ ...base, amount: '0' }).ok); });
test('現金以外', () => { assert.ok(!L.validate({ ...base, paymentMethod: 'other' }).ok); });
test('render', () => {
  const t = L.render(base);
  assert.match(t, /100,000円（消費税別）/); assert.match(t, /2026年12月20日/); assert.match(t, /検査は行わない/);
});
test('円フォーマット', () => { assert.strictEqual(L.formatYen('1234567'), '1,234,567円'); });
test('整数円のみ', () => {
  for (const a of ['1000.5', '1e3', '-5', 'abc', '1,000']) assert.ok(!L.validate({ ...base, amount: a }).ok, a);
  assert.strictEqual(L.formatYen(''), ''); assert.strictEqual(L.formatYen(null), '');
});
test('未入力表示', () => { assert.match(L.render({ ...base, amount: '' }), /（未入力）/); });
