// 金額はすべて円の整数で扱う。
// 1件100億円まで。上限件数を合計しても整数の精度を超えない。
export const MAX_AMOUNT = 10_000_000_000;

/** 入力文字列を円の整数にする。解釈できなければ null。 */
export function parseAmount(input) {
  const s = String(input ?? '').normalize('NFKC').replace(/[,\s¥円]/g, '');
  if (!/^\d+$/.test(s)) return null;
  const n = Number(s);
  return n <= MAX_AMOUNT ? n : null;
}

export function isValidDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export const yen = (n) => `${n < 0 ? '△' : ''}${Math.abs(n).toLocaleString('ja-JP')}円`;

/** 日付順(同日は入力順)に並べ、各行に残高を付ける。 */
export function ledger(state) {
  let balance = state.carry;
  return state.entries
    .map((e, i) => [e, i])
    .sort(([a, i], [b, j]) => (a.date < b.date ? -1 : a.date > b.date ? 1 : i - j))
    .map(([e]) => {
      balance += e.type === 'income' ? e.amount : -e.amount;
      return { ...e, balance };
    });
}

export function summarize(state) {
  const section = (type) => {
    const rows = state.categories
      .filter((c) => c.type === type)
      .map((c) => {
        const actual = state.entries
          .filter((e) => e.categoryId === c.id)
          .reduce((sum, e) => sum + e.amount, 0);
        return { id: c.id, name: c.name, budget: c.budget, actual, diff: actual - c.budget };
      });
    const budget = rows.reduce((s, r) => s + r.budget, 0);
    const actual = rows.reduce((s, r) => s + r.actual, 0);
    return { rows, budget, actual, diff: actual - budget };
  };
  const income = section('income');
  const expense = section('expense');
  return {
    income,
    expense,
    carry: state.carry,
    totalIncome: state.carry + income.actual,
    nextCarry: state.carry + income.actual - expense.actual,
  };
}

/** 手元現金+預金などの実際の残高と帳簿残高を比べる。未入力なら null。 */
export function reconcile(state) {
  const { cash, bank } = state.actual;
  if (cash === null && bank === null) return null;
  const actual = (cash ?? 0) + (bank ?? 0);
  const book = summarize(state).nextCarry;
  return { actual, book, diff: actual - book };
}

/** 総会の前に見直したい点を挙げる。 */
export function warnings(state) {
  const out = [];
  const rows = ledger(state);
  const label = (e) => `${e.date} ${e.memo || '(摘要なし)'}`;
  for (const e of rows) {
    if ((state.start && e.date < state.start) || (state.end && e.date > state.end)) {
      out.push(`会計年度の外の日付です: ${label(e)}`);
    }
    if (e.type === 'expense' && !e.receipt) out.push(`領収書番号がない支出です: ${label(e)}`);
  }
  const minus = rows.find((e) => e.balance < 0);
  if (minus) out.push(`帳簿残高がマイナスになっています: ${label(minus)} の時点`);
  const seen = new Set();
  for (const e of rows) {
    if (!e.receipt) continue;
    if (seen.has(e.receipt)) out.push(`領収書番号「${e.receipt}」が重複しています`);
    seen.add(e.receipt);
  }
  const r = reconcile(state);
  if (r && r.diff !== 0) out.push(`実際の残高と帳簿残高が ${yen(r.diff)} ずれています`);
  return out;
}
