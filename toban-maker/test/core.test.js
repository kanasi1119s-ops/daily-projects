import test from 'node:test';
import assert from 'node:assert/strict';
import { parseDate, buildDays, parseMembers, parseBlocked, assign, carryOverText, nextPeriod, toCsv, toIcs, isoDate } from '../public/core.js';

const range = (start, end, weekdays = [0, 1, 2, 3, 4, 5, 6], excludeText = '') => buildDays({ start, end, weekdays, excludeText }).days;

test('存在しない日付は拒否', () => {
  assert.equal(parseDate('2027-02-29'), null);
  assert.notEqual(parseDate('2028-02-29'), null);
});
test('曜日・除外日・期間の検証', () => {
  assert.deepEqual(range('2027-01-04', '2027-01-10', [1, 3], '1/6').map(isoDate), ['2027-01-04']);
  assert.ok(buildDays({ start: '2027-01-02', end: '2027-01-01', weekdays: [1] }).errors.length);
  assert.ok(buildDays({ start: '2027-01-01', end: '2028-06-01', weekdays: [1] }).errors.length);
});
test('不可指定: 全角・年またぎ・誤記', () => {
  const days = range('2026-12-25', '2027-01-08');
  assert.equal(parseBlocked('１２／２８〜１／４', days).blocked.size, 8);
  assert.equal(parseBlocked('12/28 ~ 1/4', days).blocked.size, 8);
  assert.equal(parseBlocked('火曜日', days).blocked.size, 2);
  assert.deepEqual(parseBlocked('2/30 火祝 1/5~1/6~1/7', days).errors.length, 3);
  assert.deepEqual(parseBlocked('2027-01-05~2027-01-01', days).errors.length, 1);
});
test('メンバー行の検証', () => {
  const days = range('2027-01-01', '2027-01-07');
  assert.equal(parseMembers('A\nB｜月｜２', days).members[1].carry, 2);
  for (const bad of ['', 'A\nA', '|月', 'A||-1', 'A|x', 'A|||']) assert.ok(parseMembers(bad, days).errors.length, bad);
});
test('均等割り当て・不可日・同日重複なし(乱数多数)', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const days = range('2027-01-01', '2027-02-28', [1, 2, 3, 4, 5]);
    const { members } = parseMembers('A\nB|火 木\nC|金\nD\nE|月\nF|1/1~1/20', days);
    const { rows, summary } = assign(days, members, 2, seed);
    rows.forEach((r) => {
      assert.equal(r.shortage, 0);
      assert.equal(new Set(r.names).size, r.names.length);
      r.names.forEach((n) => assert.ok(!members.find((m) => m.name === n).blocked.has(r.date)));
    });
    const c = summary.map((s) => s.total);
    assert.ok(Math.max(...c) - Math.min(...c) <= 1, `seed ${seed}: ${c}`);
  }
});
test('人数不足は明示し、累計を考慮する', () => {
  const days = range('2027-01-04', '2027-01-09');
  const short = assign(days, parseMembers('A|月', days).members, 2, 1);
  assert.deepEqual(short.rows.map((r) => r.shortage), [2, 1, 1, 1, 1, 1]);
  const carry = assign(days, parseMembers('A||6\nB', days).members, 1, 1);
  assert.deepEqual(carry.summary.map((s) => s.count), [0, 6]);
  assert.equal(carryOverText(carry.summary), 'A |  | 0\nB |  | 0');
});
test('CSVは数式を無効化し、ICSは75バイト以内で折り返す', () => {
  const rows = [{ date: parseDate('2027-12-31'), names: ['=1+1', 'a,b'], shortage: 0 }];
  assert.ok(toCsv(rows, 2).includes(`'=1+1,"a,b"`));
  const ics = toIcs('長いタイトル;'.repeat(8), rows, 'a,b');
  assert.ok(ics.includes('DTEND;VALUE=DATE:20280101'));
  for (const line of ics.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75);
});
test('日本語の日付表記と曜日の連記', () => {
  const days = range('2027-01-01', '2027-01-14');
  const r = parseBlocked('1月5日 2027年1月8日 火木', days);
  assert.deepEqual(r.errors, []);
  assert.equal(r.blocked.size, 5); // 火(5,12) 木(7,14) と 1/8
});
test('次の期間', () => {
  assert.deepEqual(nextPeriod('2027-01-01', '2027-03-31'), { start: '2027-04-01', end: '2027-06-30' });
  assert.deepEqual(nextPeriod('2027-01-05', '2027-01-11'), { start: '2027-01-12', end: '2027-01-18' });
});
