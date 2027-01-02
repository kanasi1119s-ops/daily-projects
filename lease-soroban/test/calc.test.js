import test from 'node:test';
import assert from 'node:assert/strict';
import { presentValue, schedule, evaluate, summarize, validateContract, monthIndex, monthLabel } from '../src/calc.js';
import { csvToContracts, contractsToCsv, toCsv, decodeText, toMonth, toNumber } from '../src/csv.js';

const S = { applyStart: '2027-04', useShort: true, useLow: true, lowLimit: 3000000 };
const C = (o = {}) => ({ name: 'a', start: '2027-04', term: 60, payment: 100000, timing: 'arrears', rate: 3, purchaseOption: false, ...o });
const sum = (a, k) => a.reduce((t, r) => t + r[k], 0);

test('現在価値(年3%・60回・月10万)', () => {
  assert.equal(presentValue(100000, 3, 60, 'arrears'), 5565236);
  assert.equal(presentValue(100000, 3, 60, 'advance'), 5579149);
  assert.equal(presentValue(100000, 0, 60, 'advance'), 6000000);
});

test('償却表は残高0で終わり、合計が一致する', () => {
  for (const timing of ['arrears', 'advance']) for (const rate of [0, 0.3, 3, 30]) for (const n of [1, 13, 60, 600]) {
    const { liability, rows } = schedule(123457, rate, n, timing, 0);
    assert.equal(rows.at(-1).closing, 0);
    assert.equal(rows.at(-1).asset, 0);
    assert.equal(sum(rows, 'depreciation'), liability);
    assert.equal(sum(rows, 'payment') - sum(rows, 'interest'), liability);
    assert.ok(rows.every((r) => r.closing >= 0));
  }
});

test('長期・高利率でも利息が理論値から1円以内', () => {
  for (const timing of ['arrears', 'advance']) for (const rate of [1.5, 10, 30]) {
    const r = rate / 1200;
    for (const row of schedule(123457, rate, 600, timing, 0).rows) {
      const theory = (timing === 'advance' ? row.opening - row.payment : row.opening) * r;
      assert.ok(Math.abs(row.interest - theory) <= 2, `${timing} ${rate} ${row.month} ${row.interest} ${theory}`);
    }
  }
});

test('判定', () => {
  assert.equal(evaluate(C({ term: 12, payment: 1e6 }), S).status, 'short');
  assert.equal(evaluate(C({ term: 13, payment: 1e6 }), S).status, 'onbs');
  assert.equal(evaluate(C({ payment: 50000 }), S).status, 'low');
  assert.equal(evaluate(C({ payment: 50001 }), S).status, 'onbs');
  assert.equal(evaluate(C({ payment: 50000 }), { ...S, useLow: false }).status, 'onbs');
  assert.equal(evaluate(C({ start: '2022-04' }), S).status, 'ended');
  assert.equal(evaluate(C({ purchaseOption: true }), S).status, 'unsupported');
});

test('期首移行は残りの月数だけを割り引く', () => {
  const r = evaluate(C({ start: '2025-04' }), S);
  assert.equal(r.rows.length, 36);
  assert.equal(monthLabel(r.rows[0].month), '2027-04');
  assert.equal(r.liability, presentValue(100000, 3, 36, 'arrears'));
});

test('年度集計がつながる', () => {
  const results = [C({ start: '2025-04' }), C({ start: '2028-10', term: 30 }), C({ term: 6 })].map((c) => evaluate(c, S));
  const ys = summarize(results, S);
  assert.equal(ys.length, 4);
  ys.forEach((y, i) => {
    assert.equal(y.opening + y.additions + y.interest - y.payments, y.closing);
    assert.equal(y.assetOpening + y.additions - y.depreciation, y.assetClosing);
    if (i) { assert.equal(y.opening, ys[i - 1].closing); assert.equal(y.assetOpening, ys[i - 1].assetClosing); }
    assert.equal(y.current + y.noncurrent, y.closing);
    assert.ok(y.current >= 0 && y.noncurrent >= 0);
  });
  assert.equal(ys[0].exempt, 600000);
  assert.equal(ys.at(-1).closing, 0);
  assert.equal(sum(ys, 'difference'), 0);
});

test('入力検証', () => {
  assert.deepEqual(validateContract(C()), []);
  for (const bad of [{ name: ' ' }, { start: '2027-13' }, { term: 0 }, { term: 1.5 }, { payment: NaN }, { rate: 31 }, { timing: 'x' }]) {
    assert.equal(validateContract(C(bad)).length, 1, JSON.stringify(bad));
  }
  assert.equal(monthIndex('1-1'), null);
});

test('CSVの往復と数式対策', () => {
  const list = [C({ name: '=1+1,"x"' }), C({ timing: 'advance', rate: 1.5 })];
  const text = contractsToCsv(list);
  assert.ok(text.includes("\"'=1+1"));
  assert.deepEqual(csvToContracts(text).contracts, list);
  assert.ok(toCsv([[-5]]).includes('-5') && !toCsv([[-5]]).includes("'"));
});

test('CSVは1行でも誤れば取り込まない', () => {
  const r = csvToContracts('契約名,開始年月,期間(月),月額(税抜),支払,年利率(%),購入オプション\n良,2027/4,60,"300,000",前払,1.5,無\n悪,2027-04,x,1,後払,1,無');
  assert.equal(r.contracts.length, 0);
  assert.match(r.errors[0], /^3行目/);
  assert.equal(csvToContracts('a,b').errors.length, 1);
  assert.equal(csvToContracts('契約名,開始年月,月額(税抜),期間(月),支払,年利率(%),購入オプション\nx,2027-04,100,12,前払,1,無').errors.length, 1);
  const h = '契約名,開始年月,期間(月),月額(税抜),支払,年利率(%),購入オプション\n';
  assert.match(csvToContracts(`${h}x,2027-04,60,100,前払,1,無,余り`).errors[0], /列が多すぎ/);
  assert.throws(() => csvToContracts('契約名\n"a'), /引用符/);
});

test('表記ゆれと文字コード', () => {
  assert.equal(toMonth('２０２７年４月'), '2027-04');
  assert.equal(toMonth('2027/4/1'), '2027-04');
  assert.equal(toMonth('Apr-27'), '2027-04');
  assert.equal(toNumber('１,０００円'), 1000);
  assert.equal(decodeText(new Uint8Array([0x8c, 0x5f, 0x96, 0xf1])), '契約');
});
