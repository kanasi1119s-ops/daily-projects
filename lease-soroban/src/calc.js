// 計算ロジック(画面に依存しない)。金額は円の整数。月は「西暦×12+月-1」の通し番号で扱う。
export const LIMITS = { term: 600, payment: 1e9, rate: 30, contracts: 500, name: 60 };

export function monthIndex(ym) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(ym));
  if (!m) return null;
  const y = Number(m[1]), mo = Number(m[2]);
  if (y < 1950 || y > 2150 || mo < 1 || mo > 12) return null;
  return y * 12 + mo - 1;
}

export function monthLabel(i) {
  return `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`;
}

export function validateContract(c) {
  const errors = [];
  if (typeof c.name !== 'string' || !c.name.trim()) errors.push('契約名を入力してください');
  else if (c.name.length > LIMITS.name) errors.push(`契約名は${LIMITS.name}文字以内です`);
  if (monthIndex(c.start) === null) errors.push('開始年月は 2027-04 の形式で入力してください');
  if (!Number.isInteger(c.term) || c.term < 1 || c.term > LIMITS.term) errors.push(`期間は1〜${LIMITS.term}か月の整数です`);
  if (!Number.isInteger(c.payment) || c.payment < 1 || c.payment > LIMITS.payment) errors.push('月額は1円以上10億円以下の整数です');
  if (!Number.isFinite(c.rate) || c.rate < 0 || c.rate > LIMITS.rate) errors.push(`年利率は0〜${LIMITS.rate}%です`);
  if (c.timing !== 'advance' && c.timing !== 'arrears') errors.push('支払は前払か後払です');
  if (typeof c.purchaseOption !== 'boolean') errors.push('購入オプションは有か無です');
  return errors;
}

export function presentValue(payment, annualRate, n, timing) {
  const r = annualRate / 100 / 12;
  if (r === 0) return payment * n;
  const pv = payment * (1 - Math.pow(1 + r, -n)) / r;
  return Math.round(timing === 'advance' ? pv * (1 + r) : pv);
}

// 利息法の月次表。各月末の残高は「残りの支払の現在価値」を直接計算する。
// 丸めた残高に利息を掛け続けないので、長期・高利率でも誤差が積み上がらない。
export function schedule(payment, annualRate, n, timing, firstMonth) {
  const liability = presentValue(payment, annualRate, n, timing);
  const base = Math.floor(liability / n);
  const rows = [];
  let bal = liability, asset = liability;
  for (let k = 0; k < n; k++) {
    const closing = presentValue(payment, annualRate, n - k - 1, timing);
    const interest = closing + payment - bal;
    const depreciation = k === n - 1 ? asset : base;
    rows.push({ month: firstMonth + k, opening: bal, payment, interest, closing, depreciation, asset: asset - depreciation });
    bal = closing;
    asset -= depreciation;
  }
  return { liability, rows };
}

export const STATUS_LABEL = {
  onbs: '計上する', short: '短期(簡便扱い)', low: '少額(簡便扱い)',
  ended: '適用前に終了', unsupported: '対象外(個別検討)',
};

export function evaluate(c, settings) {
  const apply = monthIndex(settings.applyStart);
  const start = monthIndex(c.start);
  const end = start + c.term - 1;
  const total = c.payment * c.term;
  const result = { contract: c, start, end, total, liability: 0, rows: [], notes: [] };
  if (end < apply) return { ...result, status: 'ended' };
  if (c.purchaseOption) {
    return { ...result, status: 'unsupported', notes: ['購入オプションがある契約は、償却年数などの個別検討が必要なため集計に含めません'] };
  }
  if (settings.useShort && c.term <= 12) return { ...result, status: 'short' };
  if (settings.useLow && total <= settings.lowLimit) return { ...result, status: 'low' };
  const first = Math.max(start, apply);
  const n = end - first + 1;
  const s = schedule(c.payment, c.rate, n, c.timing, first);
  if (start < apply) {
    result.notes.push('期首移行: 残りのリース料を割り引き、使用権資産はリース負債と同額(前払・未払リース料の調整は含みません)');
    if (n <= 12) result.notes.push('残り12か月以内です。経過措置で簡便な扱いができるか確認してください');
  }
  return { ...result, status: 'onbs', liability: s.liability, rows: s.rows };
}

// 適用初年度から始まる年度ごとの集計
export function summarize(results, settings) {
  const apply = monthIndex(settings.applyStart);
  const live = results.filter((r) => r.status === 'onbs' || r.status === 'short' || r.status === 'low');
  if (!live.length) return [];
  const lastMonth = Math.max(...live.map((r) => r.end));
  const years = [];
  for (let from = apply; from <= lastMonth; from += 12) {
    const to = from + 11;
    const y = {
      from, to, opening: 0, additions: 0, interest: 0, payments: 0, closing: 0, current: 0, noncurrent: 0,
      assetOpening: 0, depreciation: 0, assetClosing: 0, exempt: 0,
    };
    for (const r of live) {
      if (r.status !== 'onbs') {
        const months = Math.min(to, r.end) - Math.max(from, r.start) + 1;
        if (months > 0) y.exempt += months * r.contract.payment;
        continue;
      }
      const first = r.rows[0].month;
      if (first >= from && first <= to) y.additions += r.liability;
      for (const row of r.rows) {
        if (row.month < from || row.month > to) continue;
        y.interest += row.interest;
        y.payments += row.payment;
        y.depreciation += row.depreciation;
      }
      const before = r.rows[from - 1 - first];
      if (before) { y.opening += before.closing; y.assetOpening += before.asset; }
      if (first <= to && r.end > to) {
        const atEnd = r.rows[to - first];
        const nextEnd = r.rows[to + 12 - first];
        y.closing += atEnd.closing;
        y.assetClosing += atEnd.asset;
        y.current += atEnd.closing - (nextEnd ? nextEnd.closing : 0);
      }
    }
    y.noncurrent = y.closing - y.current;
    y.newExpense = y.interest + y.depreciation + y.exempt;
    y.oldExpense = y.payments + y.exempt;
    y.difference = y.newExpense - y.oldExpense;
    years.push(y);
  }
  return years;
}
