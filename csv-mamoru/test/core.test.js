import test from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../public/core.js';
import { buildXlsx, columnName, crc32 } from '../public/xlsx.js';

const sjisNihon = new Uint8Array([0x93, 0xfa, 0x96, 0x7b]);

test('文字コード判定', () => {
  assert.equal(c.detectEncoding(sjisNihon), 'shift_jis');
  assert.equal(c.detectEncoding(new TextEncoder().encode('日本')), 'utf-8');
  assert.equal(c.detectEncoding(new Uint8Array([0xff, 0xfe, 0x41, 0])), 'utf-16le');
});

test('EUC-JPのかなと、Shift_JISの半角カナを取り違えない', () => {
  assert.equal(c.detectEncoding(new Uint8Array([0xa4, 0xa2, 0xa4, 0xa4])), 'euc-jp');
  assert.equal(c.detectEncoding(new Uint8Array([0xb6, 0xc0, 0xb6, 0xc5])), 'shift_jis');
});

test('CSV解析: 引用符・改行・末尾', () => {
  assert.deepEqual(c.parseCSV('a,"b,1","c""d"\r\n"x\ny",,\n', ',').rows, [['a', 'b,1', 'c"d'], ['x\ny', '', '']]);
  assert.deepEqual(c.parseCSV('a\rb', ',').rows, [['a'], ['b']]);
  assert.equal(c.parseCSV('"abc', ',').unterminated, true);
  assert.deepEqual(c.parseCSV('""', ',').rows, [['']]);
  assert.deepEqual(c.parseCSV('a\n""', ',').rows, [['a'], ['']]);
});

test('セル数の上限', () => {
  assert.throws(() => c.parseCSV(',,,', ',', 2), RangeError);
  assert.throws(() => c.parseCSV('\n\n\n', ',', 2), RangeError);
  assert.equal(c.parseCSV('a,b\n', ',', 2).rows.length, 1);
});

test('区切り文字判定', () => {
  assert.equal(c.detectDelimiter('a\tb\tc\n'), '\t');
  assert.equal(c.detectDelimiter('"a;b;c",d\n'), ',');
  assert.equal(c.detectDelimiter('title\na\tb\n1\t2\n'), '\t');
});

test('危険な値の判定', () => {
  assert.equal(c.riskOf('00123'), '先頭の0が消える');
  assert.equal(c.riskOf('1234567890123456'), '16桁目以降が0になる');
  assert.equal(c.riskOf('1-2'), '日付に変わる');
  for (const bad of ['=SUM(A1)', '\t=1+1', '＝1+1', '＠SUM']) assert.equal(c.riskOf(bad), '数式として扱われる', bad);
  assert.equal(c.riskOf('2024-01-05'), '日付の表示形式が変わる');
  for (const ok of ['0', '0.5', '-100', '+1,000', '12%', 'abc', '-', '---', '－', '－5']) assert.equal(c.riskOf(ok), null, ok);
});

test('CSV出力と数式対策', () => {
  assert.equal(c.toCSV([['a,b', '=1+1', '-5']], { guardFormulas: true }), '"a,b",\'=1+1,-5\r\n');
});

test('Shift_JIS変換は往復で一致し、表せない文字を報告する', () => {
  const s = 'ABC,日本語,ｱｲｳ,①㈱髙﨑～－\r\n';
  const r = c.encodeSjis(s);
  assert.deepEqual(r.bad, []);
  assert.equal(c.decode(r.bytes, 'shift_jis'), s);
  assert.deepEqual([...c.encodeSjis('髙').bytes], [0xfb, 0xfc]); // Windowsと同じIBM拡張側
  assert.deepEqual(c.encodeSjis('a😀').bad, ['😀']);
});

test('上限チェック', () => {
  assert.equal(c.checkLimits([['a']]), null);
  assert.match(c.checkLimits([['x'.repeat(32768)]]), /1行目/);
});

test('xlsx部品', async () => {
  assert.equal(columnName(0), 'A');
  assert.equal(columnName(26), 'AA');
  assert.equal(columnName(16383), 'XFD');
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
  const x = await buildXlsx([['00123', '<&>']]);
  assert.equal(String.fromCharCode(x[0], x[1]), 'PK');
});
