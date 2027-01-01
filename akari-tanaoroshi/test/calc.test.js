import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, summarize, sortByPriority, cleanRow, cleanSettings, daysUntil, statusText } from '../src/calc.js';
import { toCsv, fromCsv } from '../src/csv.js';

const S = { yenPerKwh: 31, ledRatio: 0.5 };
const T = '2027-01-01';

test('削減額の試算', () => {
  const r = evaluate({ model: 'FL40SS・W/37', count: 10, hours: 8, days: 250, ledWatts: 17 }, S, T);
  assert.equal(r.kwhSaved, 400);
  assert.equal(r.yenSaved, 12400);
});
test('禁止日当日は禁止期間、前日は残り1日', () => {
  assert.equal(evaluate({ model: 'FPL36' }, S, '2027-01-01').status, 'banned');
  const before = evaluate({ model: 'FPL36' }, S, '2026-12-31');
  assert.equal(before.status, 'upcoming');
  assert.equal(before.remaining, 1);
  assert.equal(daysUntil('2028-01-01', '2027-01-01'), 365);
});
test('LEDと特殊用途は削減額を出さない', () => {
  assert.equal(evaluate({ model: 'LDA7N' }, S, T).yenSaved, null);
  assert.equal(evaluate({ model: 'GL-15' }, S, T).yenSaved, null);
});
test('推定は要確認の表示と集計になる', () => {
  const r = evaluate({ model: 'FL40SW', count: 3 }, S, T);
  assert.match(statusText(r), /要確認/);
  assert.equal(summarize([r]).unconfirmed, 3);
});
test('不正な数値は範囲内に直す', () => {
  const r = cleanRow({ count: '-5', hours: '99', days: 'abc', watts: '', ledWatts: '0' });
  assert.deepEqual([r.count, r.hours, r.days, r.watts, r.ledWatts], [0, 24, 250, '', 0]);
});
test('優先順は禁止済みが先', () => {
  const items = ['LDA7', 'FHF32EX-N', 'FPL36', '不明'].map((model) => evaluate({ model }, S, T));
  assert.deepEqual(sortByPriority(items).map((i) => i.model), ['FPL36', 'FHF32EX-N', '不明', 'LDA7']);
});
test('CSVは往復でき、数式は無効化される', () => {
  const rows = [cleanRow({ place: '=HYPERLINK("x"),改\n行', model: 'FL40', count: 2 }), cleanRow({ place: "'=a", model: '-x' })];
  const csv = toCsv(rows);
  assert.ok(!/(^|,|\r\n)"?=/.test(csv.slice(1)));
  assert.deepEqual(fromCsv(csv), rows);
});
test('型番の列がないCSVはエラー', () => {
  assert.throws(() => fromCsv('a,b\n1,2'), /型番/);
  assert.throws(() => fromCsv(''), /空/);
});
test('[デバッグ1] 判別できない蛍光体は禁止期間に数えない', () => {
  const r = evaluate({ model: 'FL40', count: 4 }, S, T);
  assert.equal(r.status, 'check');
  assert.equal(summarize([r]).banned, 0);
  assert.match(statusText(r), /早ければ2027-01-01/);
});
test('[デバッグ1] 末尾の消費電力と2本組の品番', () => {
  assert.equal(evaluate({ model: 'FL40SSW37' }, S, T).effectiveWatts, 37);
  assert.equal(evaluate({ model: 'FL40SSW37' }, S, T).info.banDate, '2027-01-01');
  assert.equal(evaluate({ model: 'FCL32.40EX-D' }, S, T).effectiveWatts, null);
});
test('[デバッグ1] null行があっても落ちない', () => {
  assert.equal(cleanRow(null).model, '');
});
test('[デバッグ2] 設定がnullでも初期値になる', () => {
  assert.deepEqual(cleanSettings(null), { yenPerKwh: 31, ledRatio: 0.5 });
});
test('[デバッグ3] CSVの「本」・全角・桁区切りを読み、数値でなければエラー', () => {
  const r = fromCsv('型番,本数,1日の点灯時間\nFL40,１０本,8時間\nFL40,"1,000",\n');
  assert.deepEqual([r[0].count, r[0].hours, r[1].count, r[1].hours], [10, 8, 1000, 8]);
  assert.throws(() => fromCsv('型番,本数\nFL40,たくさん'), /2行目の「本数」/);
});
