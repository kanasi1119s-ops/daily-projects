import test from 'node:test';
import assert from 'node:assert/strict';
import { parseYen, normalizeDate, normalizeRow, checkRow, summarize, rowsToCsv, csvToRows, toFormTsv } from '../src/core.js';

const row = (o) => normalizeRow({ date: '2026-05-01', person: '本人', payee: '病院', amount: '1000', ...o });

test('金額の解析', () => {
  assert.equal(parseYen('１，２００円'), 1200);
  assert.equal(parseYen(''), 0);
  for (const bad of ['-1', '1.5', '1,2,3', 'abc', '1e3']) assert.ok(Number.isNaN(parseYen(bad)), bad);
});
test('日付の解析', () => {
  assert.equal(normalizeDate('2026/3/5'), '2026-03-05');
  assert.equal(normalizeDate('2026-02-30'), null);
  assert.equal(normalizeDate(''), '');
});
test('2026年以外の支払いは集計しない', () => {
  const s = summarize([row({ date: '2025-12-31', amount: '500000' })]);
  assert.equal(s.excluded, 1);
  assert.equal(s.medical, 0);
});
test('足切り10万円と、所得200万円未満の5%', () => {
  const rows = [row({ amount: '150000' })];
  assert.equal(summarize(rows).medical, 50000);
  assert.equal(summarize(rows, { income: '1000000' }).medical, 100000);
  assert.equal(summarize(rows, { income: '2000000' }).medical, 50000);
  assert.equal(summarize(rows, { income: '0' }).medical, 150000);
});
test('上限200万円', () => {
  assert.equal(summarize([row({ amount: '5000000' })]).medical, 2000000);
});
test('補填はその行の支払額まで', () => {
  const s = summarize([row({ amount: '50000', reimbursed: '80000' }), row({ payee: '別', amount: '120000' })]);
  assert.equal(s.medical, 20000);
  assert.match(s.checks[0].warnings.join(), /超えて/);
});
test('セルフメディケーション: 下限・上限・取組', () => {
  const rows = (a) => [row({ amount: String(a), selfmed: '1' })];
  assert.equal(summarize(rows(12000), { checkup: true }).selfmed, 0);
  assert.equal(summarize(rows(30000), { checkup: true }).selfmed, 18000);
  assert.equal(summarize(rows(200000), { checkup: true }).selfmed, 88000);
  assert.equal(summarize(rows(30000), {}).selfmed, 0);
});
test('どちらが大きいか（18万8千円の境目）', () => {
  const rows = (a) => [row({ amount: String(a), selfmed: '1' })];
  assert.equal(summarize(rows(150000), { checkup: true }).better, 'selfmed');
  assert.equal(summarize(rows(188000), { checkup: true }).better, 'same');
  assert.equal(summarize(rows(200000), { checkup: true }).better, 'medical');
});
test('軽減額の目安', () => {
  assert.equal(summarize([row({ amount: '200000' })], { rate: '10' }).medicalSaving, 10210 + 10000);
});
test('二重入力の警告', () => {
  assert.match(summarize([row({}), row({})]).checks[1].warnings.join(), /1行目/);
});
test('必須項目', () => {
  assert.ok(checkRow(row({ person: '' })).errors.length);
  assert.ok(checkRow(row({ amount: '0' })).errors.length);
});
test('CSVの往復（引用符・改行・数式）', () => {
  const rows = [row({ person: '=cmd', payee: 'a,"b"\nc', selfmed: '1', reimbursed: '10' })];
  const csv = rowsToCsv(rows);
  assert.match(csv, /'=cmd/);
  assert.deepEqual(csvToRows(csv), rows);
});
test('CSVの不正', () => {
  assert.throws(() => csvToRows(''), /空/);
  assert.throws(() => csvToRows('a,b\n1,2'), /見出し/);
  assert.throws(() => csvToRows('受けた人,支払先,支払額\n"a,b,1'), /引用符/);
});
test('フォーム向け出力', () => {
  const tsv = toFormTsv([row({ category: '医薬品購入', reimbursed: '5000' }), row({ person: '' })]);
  assert.deepEqual(tsv.split('\r\n'), ['本人\t病院\t\t該当する\t\t\t1000\t1000\t2026/05/01']);
});
