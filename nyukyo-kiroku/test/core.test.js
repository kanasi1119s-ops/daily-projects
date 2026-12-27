const test = require('node:test');
const assert = require('node:assert');
const C = require('../src/core.js');
const { jpegWithDate } = require('./fixtures.js');

const ab = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.length);

test('EXIFの撮影日時を両バイト順で読む', () => {
  for (const le of [true, false]) {
    assert.strictEqual(C.exifDate(ab(jpegWithDate('2027:03:28 10:05:00', le))), '2027-03-28 10:05');
  }
});
test('壊れた・途中で切れた入力でも例外を出さない', () => {
  const full = jpegWithDate('2027:03:28 10:05:00', true);
  for (let n = 0; n < full.length; n++) assert.doesNotThrow(() => C.exifDate(ab(full.subarray(0, n))));
  for (let i = 2; i < full.length; i++) {
    const b = Buffer.from(full);
    b[i] = 0xff;
    assert.doesNotThrow(() => C.exifDate(ab(b)));
  }
  assert.strictEqual(C.exifDate(ab(Buffer.from('not a jpeg'))), null);
});
test('未設定の日時は無視する', () => {
  assert.strictEqual(C.exifDate(ab(jpegWithDate('0000:00:00 00:00:00', true))), null);
});
test('日付の検査と加算', () => {
  assert.strictEqual(C.isDate('2027-02-29'), false);
  assert.strictEqual(C.isDate('2028-02-29'), true);
  assert.strictEqual(C.addDays('2027-12-28', 7), '2028-01-04');
  assert.strictEqual(C.addDays('x', 7), '');
});
const item = () => ({ id: '1', room: '玄関', place: '床', note: '', createdAt: 1, extra: 1,
  photos: [{ name: 'a.jpg', type: 'image/jpeg', hash: 'a'.repeat(64), data: 'AAAA' }] });
test('見出しと記録は既知の項目だけ残す', () => {
  const h = C.parseHeader(JSON.stringify({ app: C.BACKUP, version: 1, count: 1, info: { property: 'A', moveIn: '2027-03-28', sent: 'bad' } }));
  assert.deepStrictEqual(h.info, { property: 'A', moveIn: '2027-03-28', sent: '' });
  assert.strictEqual(C.parseItem(JSON.stringify(item()), new Set()).extra, undefined);
});
test('不正な見出しと記録は拒否する', () => {
  for (const line of ['{', 'null', '{"app":"x"}', JSON.stringify({ app: C.BACKUP, version: 1, count: -1 })]) {
    assert.throws(() => C.parseHeader(line));
  }
  const bad = [
    (d) => { d.id = ''; }, (d) => { d.photos[0].type = 'text/html'; }, (d) => { d.photos[0].data = '<>>>'; },
    (d) => { d.photos[0].data = 'AAAAA'; }, (d) => { d.room = 'x'.repeat(51); }, (d) => { d.photos = [null]; },
    (d) => { d.photos = Array(C.MAX_PHOTOS + 1).fill(d.photos[0]); },
  ];
  for (const f of bad) { const d = item(); f(d); assert.throws(() => C.parseItem(JSON.stringify(d), new Set())); }
  assert.throws(() => C.parseItem(JSON.stringify(item()), new Set(['1'])));
});
test('部屋ごと・登録順に並ぶ', () => {
  const s = C.sortItems([{ room: 'b', createdAt: 1 }, { room: 'a', createdAt: 3 }, { room: 'a', createdAt: 2 }]);
  assert.deepStrictEqual(s.map((x) => x.createdAt), [2, 3, 1]);
});
