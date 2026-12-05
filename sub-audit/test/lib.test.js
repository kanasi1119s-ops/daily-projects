import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../src/lib.js';

const S = (o) => ({ id: 'a', name: 'X', amount: 1000, cycle: 'monthly', nextDate: '2026-01-31', category: '動画', usage: 3, note: '', paused: false, ...o });

test('monthlyCost conversions', () => {
  assert.equal(L.monthlyCost(S({ cycle: 'yearly', amount: 12000 })), 1000);
  assert.equal(L.monthlyCost(S({ cycle: 'quarterly', amount: 3000 })), 1000);
  assert.ok(Math.abs(L.monthlyCost(S({ cycle: 'weekly', amount: 100 })) - 433.33) < 0.01);
});
test('nextBilling: month-end clamp without drift', () => {
  const s = S({ nextDate: '2026-01-31' });
  assert.equal(L.nextBilling(s, '2026-02-01'), '2026-02-28');
  assert.equal(L.nextBilling(s, '2026-03-01'), '2026-03-31');
});
test('nextBilling: future date unchanged, yearly, weekly, past', () => {
  assert.equal(L.nextBilling(S({ nextDate: '2026-05-01' }), '2026-01-01'), '2026-05-01');
  assert.equal(L.nextBilling(S({ cycle: 'yearly', nextDate: '2024-02-29' }), '2026-03-01'), '2027-02-28');
  assert.equal(L.nextBilling(S({ cycle: 'weekly', nextDate: '2026-01-01' }), '2026-01-10'), '2026-01-15');
  assert.equal(L.nextBilling(S({ nextDate: '2026-01-15' }), '2026-01-15'), '2026-01-15');
  assert.equal(L.nextBilling(S({ nextDate: '' }), '2026-01-15'), null);
});
test('parseDate rejects invalid', () => {
  assert.equal(L.parseDate('2026-02-30'), null);
  assert.equal(L.parseDate('abc'), null);
});
test('upcoming sorted and bounded', () => {
  const r = L.upcoming([S({ id: 'b', nextDate: '2026-01-20' }), S({ id: 'c', nextDate: '2026-01-10' }), S({ id: 'd', cycle: 'yearly', nextDate: '2026-12-01' })], '2026-01-05', 30);
  assert.deepEqual(r.map((x) => x.sub.id), ['c', 'b']);
});
test('totals ignore paused', () => {
  const t = L.totals([S(), S({ paused: true }), S({ category: '音楽', amount: 500 })]);
  assert.equal(t.monthly, 1500); assert.equal(t.count, 2); assert.equal(t.yearly, 18000);
});
test('reviewCandidates ranking', () => {
  const r = L.reviewCandidates([S({ id: 'a', usage: 1, amount: 500 }), S({ id: 'b', usage: 1, amount: 2000 }), S({ id: 'c', usage: 5 }), S({ id: 'd', usage: 2, paused: true })]);
  assert.deepEqual(r.map((x) => x.sub.id), ['b', 'a']);
});
test('validate', () => {
  assert.equal(L.validate(S()).length, 0);
  assert.ok(L.validate(S({ name: ' ' })).length);
  assert.ok(L.validate(S({ amount: -1 })).length);
  assert.equal(L.validate(S({ amount: 'abc' })).length, 1);
  assert.ok(L.validate(S({ cycle: 'x' })).length);
  assert.ok(L.validate(S({ nextDate: '2026-13-01' })).length);
});
test('CSV roundtrip with quotes, commas, newline, formula injection', () => {
  const subs = [S({ name: 'A,"B"', note: 'line1\nline2' }), S({ id: 'z', name: '=HYPERLINK("x")', paused: true })];
  const csv = L.toCSV(subs);
  assert.ok(csv.includes("'=HYPERLINK"));
  const { subs: back, errors } = L.importCSV(csv);
  assert.deepEqual(errors, []);
  assert.equal(back[0].name, 'A,"B"'); assert.equal(back[0].note, 'line1\nline2');
  assert.equal(back[1].name, '=HYPERLINK("x")'); assert.equal(back[1].paused, true);
});
test('importCSV errors', () => {
  assert.equal(L.importCSV('').errors.length, 1);
  assert.equal(L.importCSV('a,b\n1,2').errors.length, 1);
  const r = L.importCSV('名前,金額,周期\nNetflix,"1,490円",月\n,100,月\nBad,abc,月');
  assert.equal(r.subs.length, 1); assert.equal(r.subs[0].amount, 1490); assert.equal(r.errors.length, 2);
});
test('ICS structure and escaping', () => {
  const ics = L.toICS([S({ name: 'A;B,C', note: 'x\ny' }), S({ paused: true, id: 'p' })], '2026-01-05');
  assert.ok(ics.includes('A\;B\\,C')); assert.ok(ics.includes('x\\ny'));
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, 1);
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n')); assert.ok(ics.includes('DTSTART;VALUE=DATE:20260131'));
});
test('normalize clamps and defaults', () => {
  const n = L.normalize({ name: ' a ', amount: '12.345', cycle: 'monthly', usage: 99, category: 'zzz' });
  assert.equal(n.name, 'a'); assert.equal(n.usage, 5); assert.equal(n.category, 'その他'); assert.equal(n.amount, 12.35);
});
test('blank amount rejected (form and CSV)', () => {
  assert.equal(L.validate(S({ amount: '' })).length, 1);
  assert.equal(L.validate(S({ amount: null })).length, 1);
  assert.equal(L.validate(S({ amount: '0' })).length, 0);
  assert.equal(L.importCSV('名前,金額,周期\nA,,月').subs.length, 0);
});
test('mergeImported skips duplicates', () => {
  const a = L.normalize(S({ id: undefined }));
  const r = L.mergeImported([a], [L.normalize(S({ id: undefined })), L.normalize(S({ id: undefined, name: 'Y' })), L.normalize(S({ id: undefined, name: 'Y' }))]);
  assert.equal(r.added, 1); assert.equal(r.skipped, 2); assert.equal(r.merged.length, 2);
});
