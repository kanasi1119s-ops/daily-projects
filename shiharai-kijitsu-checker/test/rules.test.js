import test from 'node:test';
import assert from 'node:assert/strict';
import { checkRow, summarize } from '../src/rules.js';
import { parseDate, formatDate, twoMonthLimit } from '../src/dates.js';
import { isBankHoliday } from '../src/holidays.js';
import { parseCsv, toRecords, csvCell, decodeBytes } from '../src/csv.js';

const run = (over, today = '2026-12-22') => checkRow({ law: '取適法', monthly: '', holidayAgreed: '', ...over }, today);
const limitOf = (r) => formatDate(r.limit);

test('日付: 不正な日は受け付けない', () => {
  assert.equal(parseDate('2026-02-29'), null);
  assert.equal(parseDate('2026/13/01'), null);
  assert.equal(parseDate('２０２６／１／５'), parseDate('2026-01-05'));
});

test('60日は受領日を1日目として数える', () => {
  const ok = run({ received: '2026-04-01', due: '2026-05-29', paid: '2026-05-29' });
  assert.equal(limitOf(ok), '2026-05-30');
  assert.equal(ok.status, 'ok');
  assert.equal(run({ received: '2026-04-01', due: '2026-06-01', paid: '2026-05-29' }).status, 'ng');
});

test('月締めは2か月以内', () => {
  const r = run({ received: '2026-07-01', due: '2026-08-31', paid: '2026-08-31', monthly: 'はい' });
  assert.equal(limitOf(r), '2026-08-31');
  assert.equal(r.status, 'warn');
  assert.equal(run({ received: '2026-07-01', due: '2026-08-31', paid: '2026-08-31' }).status, 'ng');
});

test('2か月の末日', () => {
  const f = (s) => formatDate(twoMonthLimit(parseDate(s)));
  assert.equal(f('2026-07-01'), '2026-08-31');
  assert.equal(f('2026-12-31'), '2027-02-28');
  assert.equal(f('2026-12-29'), '2027-02-28');
  assert.equal(f('2026-12-28'), '2027-02-27');
});

test('遅延利息は60日経過日から支払日まで', () => {
  // 受領 4/1 → 上限 5/30。6/8 支払は 5/31〜6/8 の9日
  const r = run({ received: '2026-04-01', due: '2026-05-29', paid: '2026-06-08', amount: '1,000,000' });
  assert.equal(r.interest, Math.floor((1000000 * 146 * 9) / 365000));
  assert.equal(r.status, 'ng');
});

test('期日前倒しの遅れは違反だが、60日以内は法定利息なし', () => {
  const r = run({ received: '2026-04-01', due: '2026-04-30', paid: '2026-05-08', amount: '1000' });
  assert.equal(r.status, 'ng');
  assert.equal(r.interest, null);
});

test('未払いは基準日で判定', () => {
  assert.equal(run({ received: '2026-12-01', due: '2027-01-29' }).status, 'ok');
  assert.equal(run({ received: '2026-10-01', due: '2026-10-30' }).status, 'ng');
});

test('休業日の順延合意', () => {
  // 2026-05-30は土曜。合意ありで6/1払いは許容
  const base = { received: '2026-04-01', due: '2026-05-30', paid: '2026-06-01', amount: '1000000' };
  const yes = run({ ...base, holidayAgreed: 'はい' });
  assert.equal(yes.status, 'warn');
  assert.equal(yes.interest, null);
  assert.equal(run(base).status, 'ng');
});

test('年末年始と祝日は休業日', () => {
  for (const d of ['2026-12-31', '2027-01-02', '2027-03-22', '2026-09-22']) assert.ok(isBankHoliday(parseDate(d)), d);
  assert.ok(!isBankHoliday(parseDate('2026-12-30')));
});

test('再委託は元委託の支払期日から30日', () => {
  const r = run({ law: '再委託', originalDue: '2026-11-30', due: '2026-12-29' });
  assert.equal(limitOf(r), '2026-12-29');
  assert.equal(r.status, 'warn');
  assert.equal(run({ law: '再委託', originalDue: '2026-11-30', due: '2026-12-30' }).status, 'ng');
  assert.equal(run({ law: '再委託', due: '2026-12-30' }).status, 'error');
});

test('手形は取適法で指摘', () => {
  assert.equal(run({ received: '2026-12-01', due: '2027-01-29', method: '手形' }).status, 'ng');
});

test('期日未設定は違反の可能性', () => {
  assert.equal(run({ received: '2026-12-01', due: '' }).status, 'ng');
});

test('不明な区分・金額・フラグは入力エラー', () => {
  for (const over of [{ law: '建設業法' }, { amount: '1万' }, { monthly: 'たぶん' }, { received: '' }]) {
    assert.equal(run({ received: '2026-12-01', due: '2027-01-29', ...over }).status, 'error', JSON.stringify(over));
  }
});

test('「再委託なし」は再委託と扱わない', () => {
  assert.equal(run({ law: '再委託なし', received: '2026-12-01', due: '2026-12-25' }).status, 'error');
});

test('未来の支払日は要確認', () => {
  assert.equal(run({ received: '2026-12-01', due: '2027-01-29', paid: '2027-01-29' }).status, 'warn');
});

test('上限超えの期日には休業日の順延を適用しない', () => {
  // 上限日 2026-11-03（祝日）。期日11/30は上限超えのため、11/4払いは遅れ
  const r = run({ received: '2026-09-05', due: '2026-11-30', paid: '2026-11-04', holidayAgreed: 'はい', amount: '10000' });
  assert.equal(r.lateDays, 1);
  assert.equal(r.interest, 4);
});

test('2025年以前の手形は違反と断定しない', () => {
  const r = run({ received: '2025-10-01', due: '2025-11-28', paid: '2025-11-28', method: '手形' });
  assert.equal(r.status, 'warn');
});

test('金額なしの遅延は利息未計算を知らせる', () => {
  const r = run({ received: '2026-04-01', due: '2026-05-29', paid: '2026-06-08' });
  assert.match(r.messages.join(), /金額がない/);
});

test('集計', () => {
  const s = summarize([run({ received: '2026-12-01', due: '2027-01-29' }), run({ received: 'x' })]);
  assert.deepEqual([s.total, s.ok, s.error], [2, 1, 1]);
});

test('CSV: 引用符・改行・タブ', () => {
  assert.deepEqual(parseCsv('a,b\r\n"1,000","x\ny ""z"""\r\n'), [['a', 'b'], ['1,000', 'x\ny "z"']]);
  assert.deepEqual(parseCsv('a\tb\n1\t2'), [['a', 'b'], ['1', '2']]);
  assert.throws(() => parseCsv('a\n"x'));
  assert.throws(() => toRecords([['取引先'], ['a']]));
});

test('CSV: 数式の無効化とShift_JIS', () => {
  const u16 = new Uint8Array([0xff, 0xfe, 0xd7, 0x53, 0x18, 0x98]);
  assert.equal(decodeBytes(u16), '受領');
  assert.equal(csvCell('=1+1'), "'=1+1");
  assert.equal(decodeBytes(new Uint8Array([0x8e, 0xf3, 0x97, 0xcc, 0x93, 0xfa])), '受領日');
});
