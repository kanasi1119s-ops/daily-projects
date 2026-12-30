const test = require('node:test');
const assert = require('node:assert');
const C = require('../core.js');

const rules = C.activeRules([
  { name: '3等', digits: 2, numbers: '45 ７８' },
  { name: '1等', digits: 6, numbers: '123456' },
  { name: '2等', digits: 4, numbers: '9945' },
]);

test('番号の正規化', () => {
  assert.strictEqual(C.normalizeNumber('１２ ３４-５６'), '123456');
  for (const bad of ['', '1', '1234567', 'A123', '12.3', null]) assert.strictEqual(C.normalizeNumber(bad), null);
  assert.strictEqual(C.normalizeNumber('05'), '05');
});
test('当せん番号はけた数が合うものだけ', () => {
  assert.deepStrictEqual(C.parseWinning('12、34,5 ab 12', 2), { numbers: ['12', '34'], errors: ['5', 'ab'] });
});
test('上位の等級を優先する', () => {
  assert.deepStrictEqual(C.judge('123456', rules), { win: '1等', check: [] });
  assert.deepStrictEqual(C.judge('009945', rules), { win: '2等', check: [] });
  assert.deepStrictEqual(C.judge('000078', rules), { win: '3等', check: [] });
  assert.deepStrictEqual(C.judge('000000', rules), { win: null, check: [] });
});
test('けたが足りないときは要確認を出し、当せんと断定しない', () => {
  assert.deepStrictEqual(C.judge('56', rules), { win: null, check: ['1等'] });
  assert.deepStrictEqual(C.judge('45', rules), { win: '3等', check: ['2等'] });
});
test('当せん番号が空の等級は無視', () => {
  assert.strictEqual(C.activeRules(C.defaultState().prizes).length, 0);
});
test('まとめ貼り付け', () => {
  const r = C.parseBulk('123456 山田さん\r\n\n７８、佐藤\nxx\n1');
  assert.deepStrictEqual(r.cards, [{ number: '123456', memo: '山田さん' }, { number: '78', memo: '佐藤' }]);
  assert.deepStrictEqual(r.errors.map(e => e.line), [4, 5]);
});
test('CSVは数式を無効化し、引用符を重ねる', () => {
  const csv = C.toCsv([{ number: '05', memo: '=1+1"', done: true }], rules);
  assert.ok(csv.includes('"\'=1+1"""'));
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes('\r\n="05",'), '先頭の0を保つ');
});
test('壊れた保存データを捨てる', () => {
  assert.strictEqual(C.sanitizeState(null), null);
  assert.strictEqual(C.sanitizeState({ cards: [], prizes: [] }), null);
  const s = C.sanitizeState({ cards: [null, { number: 'zz' }, { number: '12', memo: null }], prizes: [{ digits: 9 }, { digits: 2, numbers: '12' }] });
  assert.strictEqual(s.cards.length, 1);
  assert.strictEqual(s.prizes.length, 1);
});
