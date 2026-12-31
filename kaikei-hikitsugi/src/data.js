import { isValidDate, MAX_AMOUNT } from './calc.js';

export const VERSION = 1;
export const MAX_CATEGORIES = 200;
export const MAX_ENTRIES = 10000;

export function newId() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

const cat = (type, name, budget = 0) => ({ id: newId(), type, name, budget });

export function emptyState(today = new Date()) {
  // 日本の団体に多い4月始まりを初期値にする(画面で変更可)
  const y = today.getMonth() >= 3 ? today.getFullYear() : today.getFullYear() - 1;
  return {
    version: VERSION,
    org: '',
    treasurer: '',
    start: `${y}-04-01`,
    end: `${y + 1}-03-31`,
    carry: 0,
    categories: [
      cat('income', '会費'), cat('income', '補助金・助成金'), cat('income', '寄付金'), cat('income', '雑収入'),
      cat('expense', '行事費'), cat('expense', '消耗品費'), cat('expense', '通信費'), cat('expense', '会議費'), cat('expense', '雑費'),
    ],
    entries: [],
    actual: { cash: null, bank: null },
  };
}

/** 読み込んだデータを検査して、知っている項目だけを取り出す。不正なら例外。 */
export function validate(raw) {
  const fail = (m) => { throw new Error(m); };
  const obj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const str = (v, max) => (typeof v === 'string' && v.length <= max ? v : fail('文字の項目が不正です'));
  const money = (v) => (Number.isInteger(v) && v >= 0 && v <= MAX_AMOUNT ? v : fail('金額が不正です'));
  const date = (v) => (v === '' || isValidDate(v) ? v : fail('日付が不正です'));
  const type = (v) => (v === 'income' || v === 'expense' ? v : fail('区分が不正です'));

  if (!obj(raw) || raw.version !== VERSION) fail('このアプリの保存データではありません');
  if (!Array.isArray(raw.categories) || !Array.isArray(raw.entries) || !obj(raw.actual)) fail('データの形が不正です');
  if (raw.categories.length > MAX_CATEGORIES || raw.entries.length > MAX_ENTRIES) fail('件数が多すぎます');

  const ids = new Map();
  const categories = raw.categories.map((c) => {
    if (!obj(c)) fail('費目が不正です');
    const out = { id: str(c.id, 40), type: type(c.type), name: str(c.name, 40), budget: money(c.budget) };
    if (ids.has(out.id)) fail('費目IDが重複しています');
    ids.set(out.id, out.type);
    return out;
  });
  const entryIds = new Set();
  const entries = raw.entries.map((e) => {
    if (!obj(e)) fail('明細が不正です');
    const out = {
      id: str(e.id, 40), date: date(e.date), type: type(e.type), categoryId: str(e.categoryId, 40),
      memo: str(e.memo, 200), amount: money(e.amount), receipt: str(e.receipt, 30),
    };
    if (!out.date) fail('明細に日付がありません');
    if (ids.get(out.categoryId) !== out.type) fail('明細の費目が合いません');
    if (entryIds.has(out.id)) fail('明細IDが重複しています');
    entryIds.add(out.id);
    return out;
  });
  const opt = (v) => (v === null ? null : money(v));
  return {
    version: VERSION,
    org: str(raw.org, 80),
    treasurer: str(raw.treasurer, 40),
    start: date(raw.start),
    end: date(raw.end),
    carry: money(raw.carry),
    categories,
    entries,
    actual: { cash: opt(raw.actual.cash), bank: opt(raw.actual.bank) },
  };
}

/** 表計算ソフトで数式として実行されないようにしてCSVの1セルにする。 */
export function csvCell(v) {
  let s = String(v);
  if (typeof v === 'string' && /^[\s]*[=+\-@＝＋－＠]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(state, rows) {
  const name = new Map(state.categories.map((c) => [c.id, c.name]));
  const lines = [['日付', '区分', '費目', '摘要', '収入', '支出', '残高', '領収書番号']];
  lines.push(['', '', '', '前年度繰越金', '', '', state.carry, '']);
  for (const e of rows) {
    lines.push([
      e.date, e.type === 'income' ? '収入' : '支出', name.get(e.categoryId), e.memo,
      e.type === 'income' ? e.amount : '', e.type === 'expense' ? e.amount : '', e.balance, e.receipt,
    ]);
  }
  // Excelで文字化けしないようにBOMを付ける
  return '\uFEFF' + lines.map((l) => l.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

/** 次年度用: 費目と予算を引き継ぎ、繰越金を入れて明細を空にする。 */
export function nextYear(state, carry) {
  const shift = (d) => {
    if (!d) return '';
    const [y, m, day] = d.split('-').map(Number);
    const last = new Date(Date.UTC(y + 1, m, 0)).getUTCDate();
    const wasLast = day === new Date(Date.UTC(y, m, 0)).getUTCDate();
    const nd = wasLast ? last : Math.min(day, last);
    return `${y + 1}-${String(m).padStart(2, '0')}-${String(nd).padStart(2, '0')}`;
  };
  return {
    ...state,
    start: shift(state.start),
    end: shift(state.end),
    carry,
    entries: [],
    actual: { cash: null, bank: null },
  };
}
