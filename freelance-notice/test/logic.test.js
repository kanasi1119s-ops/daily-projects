import test from 'node:test';
import assert from 'node:assert/strict';
import { parseDate, parseAmount, daysBetween, validate, buildNotice, formatYen } from '../src/logic.js';

const base = {
  clientName: '株式会社テスト', freelancerName: '山田太郎', orderDate: '2026-12-01',
  workContent: 'ロゴ制作\n一式', deliveryDate: '2026-12-20', deliveryPlace: 'メール納品',
  inspection: 'no', amountMode: 'fixed', amount: '150,000', taxMode: 'excl',
  payDate: '2027-01-31', nonCash: 'no',
};

test('parseDate rejects invalid', () => {
  assert.equal(parseDate('2026-02-30'), null);
  assert.equal(parseDate('2026/12/01'), null);
  assert.notEqual(parseDate('2028-02-29'), null);
});
test('parseAmount', () => {
  assert.equal(parseAmount('150,000'), 150000);
  assert.equal(parseAmount('１５０００'), 15000);
  assert.equal(parseAmount('-1'), null);
  assert.equal(parseAmount('1.5'), null);
  assert.equal(parseAmount(''), null);
});
test('daysBetween', () => assert.equal(daysBetween('2026-12-20', '2027-01-31'), 42));
test('valid base ok', () => assert.ok(validate(base).ok));
test('missing required', () => assert.ok(!validate({ ...base, clientName: ' ' }).ok));
test('60日超は不可', () => {
  const v = validate({ ...base, payDate: '2027-03-01' });
  assert.ok(!v.ok);
});
test('ちょうど60日は可', () => assert.ok(validate({ ...base, payDate: '2027-02-18' }).ok));
test('inspection needs date', () => assert.ok(!validate({ ...base, inspection: 'yes' }).ok));
test('nonCash needs detail', () => assert.ok(!validate({ ...base, nonCash: 'yes' }).ok));
test('formula mode', () => {
  const f = { ...base, amountMode: 'formula', amountFormula: '時給3000円×時間' };
  assert.ok(validate(f).ok);
  assert.match(buildNotice(f), /算定方法/);
});
test('buildNotice content', () => {
  const t = buildNotice(base);
  assert.match(t, /¥150,000 \(消費税別\)/);
  assert.match(t, /2026年12月1日/);
  assert.match(t, /検査は行わない/);
});
test('buildNotice throws on invalid', () => assert.throws(() => buildNotice({})));
test('formatYen', () => assert.equal(formatYen(1234567), '¥1,234,567'));
test('支払期日が委託日より前は警告', () => {
  const v = validate({ ...base, payDate: '2026-11-01' });
  assert.ok(v.warnings.some(w => w.includes('委託日')));
});
test('不正な日付は errors', () => assert.ok(!validate({ ...base, orderDate: '2026-13-01' }).ok));
test('作成日行を出力しない', () => assert.doesNotMatch(buildNotice(base), /作成日/));
