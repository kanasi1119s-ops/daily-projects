/* お年玉くじ照合の中核ロジック(DOM非依存。ブラウザとNodeの両方で使う) */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.NengaCore = factory();
})(this, function () {
  'use strict';
  var MAX_DIGITS = 6;

  function toHalf(s) {
    return String(s == null ? '' : s).replace(/[０-９]/g, function (c) {
      return String.fromCharCode(c.charCodeAt(0) - 0xfee0);
    });
  }

  /* 1枚分の番号。下2〜6けたの数字だけを受け付ける。不正なら null */
  function normalizeNumber(input) {
    var s = toHalf(input).replace(/[\s\-ー－]/g, '');
    return /^\d{2,6}$/.test(s) ? s : null;
  }

  /* 当せん番号の欄。区切り文字で分割し、けた数が合わないものは errors に入れる */
  function parseWinning(input, digits) {
    var parts = toHalf(input).split(/[\s,、，.・\/]+/).filter(Boolean);
    var numbers = [], errors = [];
    parts.forEach(function (p) {
      if (/^\d+$/.test(p) && p.length === digits) {
        if (numbers.indexOf(p) < 0) numbers.push(p);
      } else errors.push(p);
    });
    return { numbers: numbers, errors: errors };
  }

  /* 有効な等級だけを、けた数の多い順に返す */
  function activeRules(prizes) {
    return prizes.map(function (p, i) {
      return { name: p.name || (i + 1) + '番目の賞', digits: p.digits, numbers: parseWinning(p.numbers, p.digits).numbers, order: i };
    }).filter(function (r) { return r.numbers.length > 0; })
      .sort(function (a, b) { return b.digits - a.digits || a.order - b.order; });
  }

  /*
   * win: 当せんした等級名(なければ null)
   * check: 入力けたが足りず、6けたを見直すべき等級名の配列
   */
  function judge(number, rules) {
    var win = null, check = [];
    for (var i = 0; i < rules.length; i++) {
      var r = rules[i];
      if (number.length >= r.digits) {
        if (r.numbers.indexOf(number.slice(-r.digits)) >= 0) { win = r.name; break; }
      } else if (r.numbers.some(function (n) { return n.slice(-number.length) === number; })) {
        check.push(r.name);
      }
    }
    return { win: win, check: check };
  }

  /* 貼り付け: 1行に「番号[区切り]メモ」 */
  function parseBulk(text) {
    var cards = [], errors = [];
    String(text).split(/\r\n|\r|\n/).forEach(function (line, i) {
      var t = line.trim();
      if (!t) return;
      var m = t.match(/^([0-9０-９]+)(?:[\s,、，]+(.*))?$/);
      var n = m && normalizeNumber(m[1]);
      if (n) cards.push({ number: n, memo: (m[2] || '').trim() });
      else errors.push({ line: i + 1, text: t });
    });
    return { cards: cards, errors: errors };
  }

  function csvCell(v) {
    var s = String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; /* 表計算ソフトの数式実行を防ぐ */
    return '"' + s.replace(/"/g, '""') + '"';
  }

  function toCsv(cards, rules) {
    var rows = [['番号', 'メモ', '結果', '要確認', '引き換え済み']];
    cards.forEach(function (c) {
      var j = judge(c.number, rules);
      rows.push([c.number, c.memo, j.win || '', j.check.join(' '), c.done ? '済' : '']);
    });
    return '\uFEFF' + rows.map(function (r, i) {
      return r.map(function (v, col) {
        /* 番号は数字だけなので、="05" の形にして表計算ソフトで先頭の0が消えないようにする */
        return i > 0 && col === 0 && /^\d+$/.test(v) ? '="' + v + '"' : csvCell(v);
      }).join(',');
    }).join('\r\n') + '\r\n';
  }

  /* バックアップ/保存データの検査。壊れた値は捨て、全体が別物なら null */
  function sanitizeState(raw) {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.cards) || !Array.isArray(raw.prizes)) return null;
    var cards = [];
    raw.cards.forEach(function (c) {
      var n = c && typeof c.number === 'string' && normalizeNumber(c.number);
      if (n) cards.push({ number: n, memo: String(c.memo == null ? '' : c.memo).slice(0, 100), done: c.done === true });
    });
    var prizes = [];
    raw.prizes.slice(0, 10).forEach(function (p) {
      if (p && p.digits >= 1 && p.digits <= MAX_DIGITS && Math.floor(p.digits) === p.digits) {
        prizes.push({ name: String(p.name || '').slice(0, 20), digits: p.digits, numbers: String(p.numbers || '').slice(0, 200) });
      }
    });
    return prizes.length ? { cards: cards, prizes: prizes } : null;
  }

  /* けた数は2027年用の発表を確認して直せるように、画面で変更できる初期値 */
  function defaultState() {
    return { cards: [], prizes: [
      { name: '1等', digits: 6, numbers: '' },
      { name: '2等', digits: 4, numbers: '' },
      { name: '3等', digits: 2, numbers: '' }
    ] };
  }

  return { normalizeNumber: normalizeNumber, parseWinning: parseWinning, activeRules: activeRules, judge: judge,
    parseBulk: parseBulk, toCsv: toCsv, sanitizeState: sanitizeState, defaultState: defaultState };
});
