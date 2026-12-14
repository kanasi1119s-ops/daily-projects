// 純粋ロジック(DOM非依存)。ブラウザ/Node両方から利用する。

export const MS_DAY = 86400000;

/** 'YYYY-MM-DD' を UTC 日付として解釈。不正なら null */
export function parseDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const [y, m, d] = s.split('-').map(Number);
  const t = Date.UTC(y, m - 1, d);
  const dt = new Date(t);
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return t;
}

export function formatDateJa(s) {
  const t = parseDate(s);
  if (t === null) return '';
  const d = new Date(t);
  return `${d.getUTCFullYear()}年${d.getUTCMonth() + 1}月${d.getUTCDate()}日`;
}

export function daysBetween(fromStr, toStr) {
  const a = parseDate(fromStr), b = parseDate(toStr);
  if (a === null || b === null) return null;
  return Math.round((b - a) / MS_DAY);
}

export function formatYen(n) {
  if (!Number.isFinite(n)) return '';
  return '¥' + Math.trunc(n).toLocaleString('en-US');
}

/** 報酬額の入力(文字列/数値)を整数円に。不正/負/非整数は null */
export function parseAmount(v) {
  if (v === '' || v === null || v === undefined) return null;
  const s = String(v).replace(/[,，\s¥円]/g, '').replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
  if (!/^\d+$/.test(s)) return null;
  const n = Number(s);
  return Number.isSafeInteger(n) ? n : null;
}

export const REQUIRED = [
  ['clientName', '発注事業者の名称'],
  ['freelancerName', 'フリーランスの名称'],
  ['orderDate', '業務委託をした日'],
  ['workContent', '給付(業務)の内容'],
  ['deliveryDate', '給付を受領する/役務の提供を受ける期日'],
  ['deliveryPlace', '給付を受領する/役務の提供を受ける場所'],
  ['amount', '報酬の額'],
  ['payDate', '報酬の支払期日'],
];

/**
 * 入力検証。errors: 必須不備(出力不可) / warnings: 要確認(出力可)
 */
export function validate(f) {
  const errors = [];
  const warnings = [];
  for (const [k, label] of REQUIRED) {
    if (k === 'amount') continue;
    if (!String(f[k] ?? '').trim()) errors.push(`${label}が未入力です`);
  }
  if (f.amountMode === 'formula') {
    if (!String(f.amountFormula ?? '').trim()) errors.push('報酬額の算定方法が未入力です');
  } else if (parseAmount(f.amount) === null) {
    errors.push('報酬の額が正しい金額(0以上の整数)ではありません');
  }
  for (const [k, label] of [['orderDate', '業務委託をした日'], ['deliveryDate', '受領期日'], ['payDate', '支払期日']]) {
    if (String(f[k] ?? '').trim() && parseDate(f[k]) === null) errors.push(`${label}の日付形式が不正です`);
  }
  if (f.inspection === 'yes') {
    if (!String(f.inspectionDate ?? '').trim()) errors.push('検査を行う場合は検収完了日が必要です');
    else if (parseDate(f.inspectionDate) === null) errors.push('検収完了日の日付形式が不正です');
  }
  if (f.nonCash === 'yes' && !String(f.nonCashDetail ?? '').trim()) {
    errors.push('現金以外の方法で支払う場合は、その方法の詳細が必要です');
  }

  // 日付の前後関係
  const od = daysBetween(f.orderDate, f.deliveryDate);
  if (od !== null && od < 0) warnings.push('受領期日が業務委託日より前になっています');

  const op = daysBetween(f.orderDate, f.payDate);
  if (op !== null && op < 0) warnings.push('支払期日が業務委託日より前になっています');

  // 支払期日(法第4条): 検査の有無によらず「給付を受領した日から起算して60日以内」でできる限り短く
  const pd = daysBetween(f.deliveryDate, f.payDate); // 起算点は受領日(検収日ではない)
  if (pd !== null) {
    if (pd < 0) warnings.push('支払期日が受領期日より前になっています');
    else if (pd > 60) errors.push(`支払期日が受領日から${pd}日後です。法第4条により受領日から60日以内で定める必要があります`);
    else if (pd > 30) warnings.push(`支払期日が受領日から${pd}日後です。60日以内ですが「できる限り短い期間内」とされています`);
  }
  if (f.inspection === 'yes') {
    const id = daysBetween(f.deliveryDate, f.inspectionDate);
    if (id !== null && id < 0) warnings.push('検収完了日が受領期日より前になっています');
  }
  if (f.amountMode !== 'formula' && parseAmount(f.amount) === 0) warnings.push('報酬額が0円です。意図した金額か確認してください');
  return { errors, warnings, ok: errors.length === 0 };
}

/** 明示書本文(プレーンテキスト)を生成 */
export function buildNotice(f) {
  const v = validate(f);
  if (!v.ok) throw new Error('入力に不備があります: ' + v.errors.join(' / '));
  const L = [];
  const taxLabel = f.taxMode === 'incl' ? '(消費税込)' : f.taxMode === 'excl' ? '(消費税別)' : '';
  const amountLine = f.amountMode === 'formula'
    ? `算定方法: ${String(f.amountFormula).trim()}`
    : `${formatYen(parseAmount(f.amount))} ${taxLabel}`.trim();
  L.push('取 引 条 件 明 示 書');
  L.push('(特定受託事業者に係る取引の適正化等に関する法律 第3条に基づく明示)');
  L.push('');
  L.push(`${String(f.freelancerName).trim()} 殿`);
  L.push('');
  L.push(`発注事業者: ${String(f.clientName).trim()}`);
  if (String(f.clientContact ?? '').trim()) L.push(`連絡先: ${String(f.clientContact).trim()}`);
  L.push('');
  L.push('下記のとおり、業務を委託します。');
  L.push('');
  L.push('1. 業務委託をした日');
  L.push(`   ${formatDateJa(f.orderDate)}`);
  L.push('2. 給付(業務)の内容');
  for (const line of String(f.workContent).trim().split('\n')) L.push(`   ${line}`);
  L.push('3. 給付を受領する(役務の提供を受ける)期日');
  L.push(`   ${formatDateJa(f.deliveryDate)}`);
  L.push('4. 給付を受領する(役務の提供を受ける)場所');
  L.push(`   ${String(f.deliveryPlace).trim()}`);
  L.push('5. 検査完了日');
  L.push(f.inspection === 'yes' ? `   ${formatDateJa(f.inspectionDate)}` : '   検査は行わない');
  L.push('6. 報酬の額');
  L.push(`   ${amountLine}`);
  L.push('7. 報酬の支払期日');
  L.push(`   ${formatDateJa(f.payDate)}`);
  L.push('8. 報酬の支払方法');
  L.push(f.nonCash === 'yes'
    ? `   現金以外の方法: ${String(f.nonCashDetail).trim()}`
    : '   現金(銀行振込等)');
  if (String(f.notes ?? '').trim()) {
    L.push('9. その他の事項');
    for (const line of String(f.notes).trim().split('\n')) L.push(`   ${line}`);
  }
  L.push('');
  L.push('※ 本書面は入力内容をもとに機械的に作成したものです。内容の適法性・十分性を保証するものではありません。');
  return L.join('\n');
}
