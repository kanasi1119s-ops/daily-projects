import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseAmount, isValidDate, ledger, summarize, reconcile, warnings } from '../src/calc.js';
import { emptyState, validate, csvCell, toCsv, nextYear } from '../src/data.js';

const sample = () => {
  const s = emptyState(new Date(2026, 11, 31));
  s.carry = 1000;
  const inc = s.categories.find((c) => c.type === 'income');
  const exp = s.categories.find((c) => c.type === 'expense');
  inc.budget = 5000;
  s.entries = [
    { id: 'b', date: '2026-06-01', type: 'expense', categoryId: exp.id, memo: '支出', amount: 700, receipt: '1' },
    { id: 'a', date: '2026-05-01', type: 'income', categoryId: inc.id, memo: '会費', amount: 4000, receipt: '' },
  ];
  return s;
};

test('金額の解釈', () => {
  assert.equal(parseAmount('１,２００円'), 1200);
  assert.equal(parseAmount('¥3,000'), 3000);
  assert.equal(parseAmount('￥3000'), 3000);
  for (const bad of ['', '-1', '1.5', '1e3', 'abc', '9999999999999']) assert.equal(parseAmount(bad), null, bad);
});

test('実在しない日付を拒否', () => {
  assert.ok(isValidDate('2028-02-29'));
  assert.ok(!isValidDate('2027-02-29'));
  assert.ok(!isValidDate('2026-13-01'));
});

test('初期の会計年度は4月始まり', () => {
  assert.equal(emptyState(new Date(2027, 2, 31)).start, '2026-04-01');
  assert.equal(emptyState(new Date(2027, 3, 1)).start, '2027-04-01');
});

test('残高は日付順、集計と繰越', () => {
  const s = sample();
  assert.deepEqual(ledger(s).map((r) => r.balance), [5000, 4300]);
  const sum = summarize(s);
  assert.equal(sum.totalIncome, 5000);
  assert.equal(sum.nextCarry, 4300);
  assert.equal(sum.income.diff, -1000);
});

test('残高合わせと注意', () => {
  const s = sample();
  assert.equal(reconcile(s), null);
  s.actual = { cash: 300, bank: 3900 };
  assert.equal(reconcile(s).diff, -100);
  s.entries[0].receipt = '';
  s.entries[0].date = '2027-04-01';
  const w = warnings(s).join('\n');
  assert.match(w, /会計年度の外/);
  assert.match(w, /領収書番号がない/);
  assert.match(w, /△100円/);
});

test('保存データの検査', () => {
  const s = sample();
  assert.deepEqual(validate(JSON.parse(JSON.stringify(s))), s);
  const broken = [
    (d) => { d.version = 2; }, (d) => { d.carry = -1; }, (d) => { d.entries[0].amount = 1.5; },
    (d) => { d.entries[0].categoryId = 'none'; }, (d) => { d.entries[0].type = 'income'; },
    (d) => { d.entries[1].id = 'b'; }, (d) => { d.categories.push(null); }, (d) => { d.actual = null; },
  ];
  for (const mutate of broken) {
    const d = JSON.parse(JSON.stringify(s));
    mutate(d);
    assert.throws(() => validate(d), mutate.toString());
  }
});

test('CSVの数式対策と引用符', () => {
  assert.equal(csvCell('=1+1'), "'=1+1");
  assert.equal(csvCell(' @x'), "' @x");
  assert.equal(csvCell('a,"b"'), '"a,""b"""');
  assert.equal(csvCell(-5), '-5');
  const s = sample();
  assert.ok(toCsv(s, ledger(s)).startsWith('\uFEFF日付,'));
});

test('次年度への引き継ぎ', () => {
  const s = sample();
  s.start = '2027-03-01';
  s.end = '2028-02-29';
  const n = nextYear(s, 4300);
  assert.equal(n.start, '2028-03-01');
  assert.equal(n.end, '2029-02-28');
  assert.equal(n.carry, 4300);
  assert.equal(n.entries.length, 0);
  assert.equal(n.categories.length, s.categories.length);
  assert.equal(nextYear({ ...s, end: '2027-02-28' }, 0).end, '2028-02-29');
});
