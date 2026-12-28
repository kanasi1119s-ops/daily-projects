const test = require('node:test');
const assert = require('node:assert');
const C = require('../src/core.js');

const item = (o) => C.makeItem({ name: 'パン', amount: '108', ...o }).item;

test('金額の読み取り', () => {
  assert.equal(C.parseAmount('１，０８０円'), 108000);
  assert.equal(C.parseAmount('¥98.5'), 9850);
  for (const bad of ['', '-1', '0', '1,2', '1e3', 'abc', '10000001']) assert.equal(C.parseAmount(bad), null, bad);
});

test('税込108円は1%で101円、本体100円も同じ', () => {
  assert.equal(C.prices(item({}), 'floor').new, 101);
  const p = C.prices(item({ basis: 'excl', amount: '100', eatIn: true }), 'floor');
  assert.deepEqual([p.old, p.new, p.eat, p.diff], [108, 101, 110, -7]);
});

test('端数処理: 税込100円 → 93.51...', () => {
  const it = item({ amount: '100' });
  assert.deepEqual(['floor', 'round', 'ceil'].map((m) => C.prices(it, m).new), [93, 94, 94]);
});

test('整数計算は全金額でBigIntの結果と一致する', () => {
  for (let yen = 1; yen <= 20000; yen++) {
    const got = C.prices({ basis: 'incl', cents: yen * 100, fixed: null, eatIn: false }, 'floor').new;
    assert.equal(got, Number((BigInt(yen) * 101n) / 108n), String(yen));
  }
});

test('指定した新価格を使う', () => {
  const p = C.prices(item({ fixed: '108' }), 'floor');
  assert.deepEqual([p.new, p.diff], [108, 0]);
});

test('入力の検査', () => {
  assert.ok(C.makeItem({ name: '', amount: '100' }).error);
  assert.ok(C.makeItem({ name: 'a', amount: '100.5' }).error);
  assert.ok(C.makeItem({ name: 'a', amount: '100', fixed: 'x' }).error);
  assert.equal(C.makeItem({ name: 'a', amount: '100.5', basis: 'excl' }).item.shelf, '未分類');
});

test('期間の境目', () => {
  const cases = { '2027-01-31': ['before', 8], '2027-02-01': ['early', 8], '2027-03-31': ['early', 8],
    '2027-04-01': ['late', 1], '2027-05-31': ['late', 1], '2027-06-01': ['after', 1],
    '2029-03-31': ['after', 1], '2029-04-01': ['ended', null] };
  for (const [d, [p, r]] of Object.entries(cases)) assert.deepEqual([C.phase(d), C.registerRate(d)], [p, r], d);
  assert.equal(C.isDate('2027-02-30'), false);
});

test('売場の掲示: 期間と貼替状況で変わる', () => {
  const none = [item({}), item({})];
  const all = none.map((i) => ({ ...i, switched: true }));
  const mixed = [none[0], all[1]];
  const state = (list, d) => C.shelfStatus(list, d, 'floor')[0].state;
  const table = [['2027-01-15', 'ok', 'error', 'error'], ['2027-02-15', 'ok', 'sign', 'mixed'],
    ['2027-04-15', 'sign', 'ok', 'mixed'], ['2027-06-15', 'error', 'ok', 'error']];
  for (const [d, a, b, c] of table) assert.deepEqual([state(none, d), state(all, d), state(mixed, d)], [a, b, c], d);
  assert.match(C.shelfStatus(none, '2027-04-15')[0].sign, /税率8％に基づく.*レジでは税率1％/);
  assert.match(C.shelfStatus(all, '2027-02-15')[0].sign, /税率1％に基づく.*レジでは税率8％/);
});

test('店内飲食がある売場の掲示には10%の一文が入る', () => {
  const sign = C.shelfStatus([item({ eatIn: true })], '2027-04-15', 'floor')[0].sign;
  assert.match(sign, /店内で飲食される場合の税率は10％/);
  assert.doesNotMatch(C.shelfStatus([item({})], '2027-04-15', 'floor')[0].sign, /10％/);
});

test('価格が変わらない商品に掲示は要らない', () => {
  const s = C.shelfStatus([item({ fixed: '108' })], '2027-04-15', 'floor')[0];
  assert.deepEqual([s.state, s.total, s.unchanged, s.sign], ['ok', 0, 1, '']);
});

test('CSVの往復で内容が変わらない', () => {
  const items = [item({ name: '=1+1', shelf: 'a,"b"', eatIn: true, switched: true, fixed: '100' }),
    item({ name: "'-x", basis: 'excl', amount: '98.5' }), item({ name: '改\n行' })];
  const csv = C.toCsv(items, 'floor');
  assert.ok(csv.includes("'=1+1"));
  const back = C.fromCsv(csv);
  assert.deepEqual(back.errors, []);
  assert.deepEqual(back.items, items);
});

test('CSVの不正な行は理由を返して飛ばす', () => {
  const r = C.fromCsv('商品名,金額,入力方式\nパン,108,\n牛乳,abc,\n卵,100,ドル\n');
  assert.equal(r.items.length, 1);
  assert.equal(r.errors.length, 2);
  assert.equal(C.fromCsv('a,b\n1,2').items.length, 0);
  assert.equal(C.fromCsv('商品名,金額\n"パン,100').errors.length, 1);
  assert.equal(C.fromCsv('').errors.length, 1);
});

test('保存データの復元', () => {
  const data = { items: [item({ basis: 'excl', amount: '98.5', fixed: '99' })], rounding: 'ceil' };
  assert.deepEqual(C.restore(JSON.stringify(data)), data);
  for (const bad of ['{', 'null', '{"items":1}', '{"items":[{"name":"a"}]}', '{"items":[null]}']) assert.equal(C.restore(bad), null, bad);
});
