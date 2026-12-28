/* 値札きりかえ帳: 画面に依存しない計算。ブラウザと Node の両方で読む。 */
(function (root) {
  'use strict';

  const DATES = {
    displayStart: '2027-02-01', // 1%の税込表示を始められる日(特例)
    rateStart: '2027-04-01',    // レジの税率が1%になる日
    displayEnd: '2027-05-31',   // 8%表示を残せる最後の日(特例)
    rateEnd: '2029-03-31',      // 1%の最後の日
  };
  const MAX_ITEMS = 2000;
  const MAX_CENTS = 10000000 * 100;
  const ROUNDINGS = ['floor', 'round', 'ceil'];

  // 整数どうしの割り算。浮動小数の誤差を避ける。
  function divide(num, den, mode) {
    const r = num % den;
    const q = (num - r) / den;
    if (mode === 'ceil') return r ? q + 1 : q;
    if (mode === 'round') return r * 2 >= den ? q + 1 : q;
    return q;
  }

  // 金額の文字列を「銭」(1/100円)の整数にする。読めなければ null。
  function parseAmount(text) {
    const s = String(text == null ? '' : text)
      .normalize('NFKC')
      .trim()
      .replace(/^[¥\\]\s*/, '')
      .replace(/\s*円$/, '');
    if (!/^(\d+|\d{1,3}(,\d{3})+)(\.\d{1,2})?$/.test(s)) return null;
    const [int, frac = ''] = s.replace(/,/g, '').split('.');
    const cents = Number(int) * 100 + Number((frac + '00').slice(0, 2));
    return cents > 0 && cents <= MAX_CENTS ? cents : null;
  }

  // 入力を検査して商品にする。だめなら { error }。
  function makeItem(input) {
    const name = String(input.name || '').trim();
    const shelf = String(input.shelf || '').trim() || '未分類';
    const basis = input.basis === 'excl' ? 'excl' : 'incl';
    if (!name) return { error: '商品名がありません' };
    if (name.length > 60 || shelf.length > 30) return { error: '商品名は60字、売場は30字までです' };
    const cents = parseAmount(input.amount);
    if (cents === null) return { error: '金額は1円以上1000万円以下の数字にしてください' };
    if (basis === 'incl' && cents % 100) return { error: '税込価格は円単位(小数なし)にしてください' };
    let fixed = null;
    if (String(input.fixed == null ? '' : input.fixed).trim() !== '') {
      const f = parseAmount(input.fixed);
      if (f === null || f % 100) return { error: '指定する新価格は円単位の数字にしてください' };
      fixed = f / 100;
    }
    return { item: { name, shelf, basis, cents, fixed, eatIn: !!input.eatIn, switched: !!input.switched } };
  }

  // 税込価格(円)。old=8% / new=1% / eat=店内飲食10%
  function prices(item, rounding) {
    const mode = ROUNDINGS.includes(rounding) ? rounding : 'floor';
    const den = item.basis === 'excl' ? 10000 : 10800;
    const old = item.basis === 'excl' ? divide(item.cents * 108, den, mode) : item.cents / 100;
    const calc = divide(item.cents * 101, den, mode);
    const next = item.fixed != null ? item.fixed : calc;
    return { old, new: next, eat: item.eatIn ? divide(item.cents * 110, den, mode) : null, diff: next - old };
  }

  function isDate(s) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    const d = new Date(s + 'T00:00:00Z');
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
  }

  function phase(date) {
    if (date < DATES.displayStart) return 'before';
    if (date < DATES.rateStart) return 'early';
    if (date <= DATES.displayEnd) return 'late';
    if (date <= DATES.rateEnd) return 'after';
    return 'ended';
  }

  function registerRate(date) {
    const p = phase(date);
    if (p === 'late' || p === 'after') return 1;
    return p === 'ended' ? null : 8;
  }

  // 売場ごとに、その日に何が必要かを返す。
  function shelfStatus(items, date, rounding) {
    const p = phase(date);
    const reg = registerRate(date);
    const shelves = new Map();
    for (const it of items) {
      if (!shelves.has(it.shelf)) shelves.set(it.shelf, []);
      shelves.get(it.shelf).push(it);
    }
    return [...shelves.keys()].sort((a, b) => a.localeCompare(b, 'ja')).map((shelf) => {
      const list = shelves.get(shelf);
      const changing = list.filter((it) => prices(it, rounding).diff !== 0);
      const done = changing.filter((it) => it.switched).length;
      const base = { shelf, total: changing.length, done, unchanged: list.length - changing.length, sign: '', state: 'ok' };
      if (p === 'ended') {
        return { ...base, state: 'check', message: '1%の期間(2029年3月31日まで)を過ぎています。最新の制度を確認してください。' };
      }
      const wrong = changing.filter((it) => (it.switched ? 1 : 8) !== reg).length;
      if (!wrong) return { ...base, message: '掲示文は要りません。' };
      if (p === 'before') {
        return { ...base, state: 'error', message: `2月1日より前です。1%の値札が${wrong}件あります。8%の値札に戻してください。` };
      }
      if (p === 'after') {
        return { ...base, state: 'error', message: `8%の値札が${wrong}件残っています。特例は5月31日で終わっています。貼り替えてください。` };
      }
      const other = reg === 1 ? 8 : 1;
      // 店内飲食は10%のままなので、掲示の「レジでは○%」が全部の会計に当てはまらない
      const eat = list.some((it) => it.eatIn) ? '店内で飲食される場合の税率は10％です。' : '';
      if (wrong === changing.length) {
        return { ...base, state: 'sign', message: '次の掲示が必要です。',
          sign: `この棚の商品は、税率${other}％に基づく税込価格で表示しています。レジでは税率${reg}％に基づき精算いたします。${eat}` };
      }
      return { ...base, state: 'mixed', message: '値札が混在しています。掲示を出し、1%の値札に「1%」の印があるか確かめてください。',
        sign: `この棚には、税率8％と税率1％に基づく税込価格の値札が混在しています。1％の値札には「1％」と表示しています。レジでは税率${reg}％に基づき精算いたします。${eat}` };
    });
  }

  function parseCsv(text) {
    const rows = [];
    let row = [], cell = '', quoted = false;
    const s = String(text).replace(/^\uFEFF/, '');
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (quoted) {
        if (c === '"') {
          if (s[i + 1] === '"') { cell += '"'; i++; } else quoted = false;
        } else cell += c;
      } else if (c === '"' && cell === '') quoted = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && s[i + 1] === '\n') i++;
        row.push(cell); rows.push(row); row = []; cell = '';
      } else cell += c;
    }
    if (quoted) return null; // 引用符が閉じていない
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }

  const HEADERS = ['売場', '商品名', '入力方式', '金額', '店内飲食', '指定新価格', '貼替済'];
  const yes = (v) => /^(1|有|あり|はい|済|○|〇|true|yes)$/i.test(String(v || '').trim());

  function fromCsv(text) {
    const rows = parseCsv(text);
    if (!rows) return { items: [], errors: ['引用符(")が閉じていないため読めません'] };
    if (!rows.length) return { items: [], errors: ['ファイルが空です'] };
    const head = rows[0].map((h) => h.trim());
    const col = (n) => head.indexOf(n);
    if (col('商品名') < 0 || col('金額') < 0) {
      return { items: [], errors: ['1行目に「商品名」と「金額」の見出しが必要です'] };
    }
    const items = [], errors = [];
    rows.slice(1).forEach((r, i) => {
      if (r.every((v) => !v.trim())) return;
      const get = (n) => (col(n) < 0 ? '' : unguard(r[col(n)] || ''));
      const basisText = get('入力方式').trim();
      if (basisText && !/^(本体|税抜|税込|税込8|税込8%)$/.test(basisText.normalize('NFKC'))) {
        errors.push(`${i + 2}行目: 入力方式は「税込」か「本体」にしてください`);
        return;
      }
      const res = makeItem({
        shelf: get('売場'), name: get('商品名'), amount: get('金額'), fixed: get('指定新価格'),
        basis: /本体|税抜/.test(basisText) ? 'excl' : 'incl',
        eatIn: yes(get('店内飲食')), switched: yes(get('貼替済')),
      });
      if (res.error) errors.push(`${i + 2}行目: ${res.error}`);
      else items.push(res.item);
    });
    return { items, errors };
  }

  // 表計算ソフトが数式として実行しないようにする(書き出し時に ' を足し、取込時に外す)
  const guard = (v) => (/^'*[=+\-@\t\r]/.test(v) ? "'" + v : v);
  const unguard = (v) => (/^''*[=+\-@\t\r]/.test(v) ? v.slice(1) : v);
  const quote = (v) => (/[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v);
  const yen = (cents) => (cents % 100 ? (cents / 100).toFixed(2) : String(cents / 100));

  function toCsv(items, rounding) {
    const lines = [[...HEADERS, '8%税込', '1%税込', '店内10%税込']];
    for (const it of items) {
      const p = prices(it, rounding);
      lines.push([guard(it.shelf), guard(it.name), it.basis === 'excl' ? '本体' : '税込', yen(it.cents),
        it.eatIn ? '有' : '', it.fixed == null ? '' : String(it.fixed), it.switched ? '済' : '',
        String(p.old), String(p.new), p.eat == null ? '' : String(p.eat)]);
    }
    return '\uFEFF' + lines.map((l) => l.map(quote).join(',')).join('\r\n') + '\r\n';
  }

  // 保存データを読み戻す。壊れていれば null。
  function restore(json) {
    try {
      const d = JSON.parse(json);
      if (!d || !Array.isArray(d.items) || d.items.length > MAX_ITEMS) return null;
      const items = d.items.map((x) => {
        const r = makeItem({ ...x, amount: yen(x.cents), fixed: x.fixed == null ? '' : x.fixed });
        if (r.error) throw new Error(r.error);
        return r.item;
      });
      return { items, rounding: ROUNDINGS.includes(d.rounding) ? d.rounding : 'floor' };
    } catch (e) {
      return null;
    }
  }

  const api = { DATES, MAX_ITEMS, divide, parseAmount, makeItem, prices, isDate, phase, registerRate, shelfStatus, parseCsv, fromCsv, toCsv, restore };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Core = api;
})(typeof self !== 'undefined' ? self : this);
