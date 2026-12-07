import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeDate, normalizeAmount, sanitizePartner, buildName, dedupeNames, toCsv, buildZip, crc32, guessDateFromFilename } from '../src/core.js';

test('normalizeDate formats', () => {
  assert.equal(normalizeDate('2026-12-07'), '20261207');
  assert.equal(normalizeDate('2026/1/5'), '20260105');
  assert.equal(normalizeDate('20261207'), '20261207');
  assert.equal(normalizeDate('令和8年12月7日'), '20261207');
  assert.equal(normalizeDate('R8.12.7'), '20261207');
  assert.equal(normalizeDate('令和元年5月1日'), '20190501');
  assert.equal(normalizeDate('２０２６／１２／０７'), '20261207');
});
test('normalizeDate rejects invalid', () => {
  for (const s of ['2026-02-30', '2026-13-01', '', 'abc', '2026-1', '18990101']) assert.equal(normalizeDate(s), null, s);
});
test('normalizeAmount', () => {
  assert.equal(normalizeAmount('¥11,000'), '11000');
  assert.equal(normalizeAmount('１２３円'), '123');
  assert.equal(normalizeAmount('0'), '0');
  for (const s of ['', '-5', '1.5', 'abc', '99999999999999']) assert.equal(normalizeAmount(s), null, s);
});
test('sanitizePartner', () => {
  assert.equal(sanitizePartner('株式会社 A/B:C*'), '株式会社ABC');
  assert.equal(sanitizePartner('a_b'), 'ab');
  assert.equal(sanitizePartner('../etc'), 'etc');
  assert.equal(sanitizePartner('あ'.repeat(50)).length, 40);
});
test('buildName', () => {
  const r = buildName({ originalName: 'scan.PDF', date: '2026-12-07', partner: '株式会社テスト', amount: '11,000', kind: '請求書' });
  assert.equal(r.name, '20261207_株式会社テスト_11000_請求書.pdf');
  assert.equal(buildName({ originalName: 'x.pdf', date: '', partner: '', amount: 'x', kind: '請求書' }).errors.length, 3);
  assert.equal(buildName({ originalName: 'x.pdf', date: '20260101', partner: 'A', amount: '1', kind: 'bogus' }).name, '20260101_A_1_その他.pdf');
  assert.equal(buildName({ originalName: 'noext', date: '20260101', partner: 'A', amount: '1', kind: '領収書' }).name, '20260101_A_1_領収書');
});
test('dedupeNames', () => {
  assert.deepEqual(dedupeNames(['a.pdf', 'A.pdf', null, 'a.pdf', 'b']), ['a.pdf', 'A_2.pdf', null, 'a_3.pdf', 'b']);
});
test('toCsv escapes and guards formulas', () => {
  const c = toCsv([{ date: '20260101', partner: '=cmd', amount: '1', kind: '請求書', name: 'a,"b".pdf', originalName: 'x.pdf' }]);
  assert.ok(c.startsWith('﻿取引年月日'));
  assert.ok(c.includes("'=cmd"));
  assert.ok(c.includes('"a,""b"".pdf"'));
});
test('guessDateFromFilename', () => {
  assert.equal(guessDateFromFilename('scan_20261207_001.pdf'), '20261207');
  assert.equal(guessDateFromFilename('2026-12-07.pdf'), '20261207');
  assert.equal(guessDateFromFilename('IMG_1234.jpg'), null);
});
test('crc32 known value', () => assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926));
test('buildZip structure', () => {
  const z = buildZip([{ name: '日本.txt', data: new TextEncoder().encode('hello') }, { name: 'b.txt', data: new Uint8Array(0) }]);
  const dv = new DataView(z.buffer);
  assert.equal(dv.getUint32(0, true), 0x04034b50);
  assert.equal(dv.getUint32(z.length - 22, true), 0x06054b50);
  assert.equal(dv.getUint16(z.length - 22 + 10, true), 2);
});
test('sanitizePartner trims dots at both ends', () => assert.equal(sanitizePartner('..abc..'), 'abc'));
