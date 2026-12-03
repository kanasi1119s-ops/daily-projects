import { validateRegistrationNumber } from './registration';
import { taxForSubtotal, type AmountMode, type Rate, type Rounding } from './tax';

export type InvoiceType = 'standard' | 'simplified';
export type Severity = 'error' | 'warn' | 'info';

export interface Line {
  description: string;
  amount: number;
  rate: Rate;
  /** 軽減税率対象である旨（※など）が明細に表示されているか */
  reducedMarked: boolean;
}

export interface StatedTax {
  rate: Rate;
  /** 請求書に記載されている税率ごとの消費税額。未記載は null */
  tax: number | null;
  /** 請求書に税率ごとの合計額が区分記載されているか */
  subtotalListed: boolean;
}

export interface InvoiceInput {
  type: InvoiceType;
  issuerName: string;
  registrationNumber: string;
  date: string;
  recipientName: string;
  amountMode: AmountMode;
  rounding: Rounding;
  lines: Line[];
  stated: StatedTax[];
}

export interface Issue {
  severity: Severity;
  code: string;
  message: string;
}

export interface Summary {
  rate: Rate;
  subtotal: number;
  computedTax: number;
}

export interface CheckResult {
  issues: Issue[];
  summaries: Summary[];
  errorCount: number;
  warnCount: number;
}

const yen = (n: number) => `${n.toLocaleString('ja-JP')}円`;

export function checkInvoice(input: InvoiceInput): CheckResult {
  const issues: Issue[] = [];
  const add = (severity: Severity, code: string, message: string) => issues.push({ severity, code, message });
  const std = input.type === 'standard';

  if (!input.issuerName.trim()) add('error', 'ISSUER_NAME', '発行事業者の氏名または名称が未入力です。');

  const reg = validateRegistrationNumber(input.registrationNumber);
  if (reg.status === 'empty') add('error', 'REG_EMPTY', '登録番号（T+13桁）が未入力です。');
  else if (reg.status === 'bad-format')
    add('error', 'REG_FORMAT', `登録番号は「T」+数字13桁で記載します（入力: ${reg.normalized}）。`);
  else if (reg.status === 'check-digit-mismatch')
    add('warn', 'REG_CHECKDIGIT',
      '検査用数字が一致しません。法人の場合は入力ミスの可能性があります（個人事業主の番号はこの検証の対象外です）。国税庁の公表サイトでご確認ください。');

  if (!input.date) add('error', 'DATE', '取引年月日が未入力です。');

  if (std && !input.recipientName.trim()) add('error', 'RECIPIENT', '書類の交付を受ける事業者の氏名または名称が未入力です（簡易適格請求書なら省略可）。');

  if (input.lines.length === 0) add('error', 'LINES', '明細（取引内容）がありません。');

  const validRates: Rate[] = [10, 8];
  input.lines.forEach((l, i) => {
    const no = i + 1;
    if (!l.description.trim()) add('warn', 'LINE_DESC', `明細${no}: 取引内容が空です。`);
    if (Number.isNaN(l.amount)) add('error', 'LINE_AMOUNT_EMPTY', `明細${no}: 金額が未入力です。`);
    else if (!Number.isInteger(l.amount)) add('error', 'LINE_AMOUNT', `明細${no}: 金額は整数（円）で入力してください。`);
    if (!validRates.includes(l.rate)) add('error', 'LINE_RATE', `明細${no}: 税率は10%または8%のみ対応です。`);
    if (l.rate === 8 && !l.reducedMarked)
      add('error', 'REDUCED_MARK', `明細${no}: 8%（軽減税率）の品目には「※」等で軽減税率対象である旨の表示が必要です。`);
    if (l.rate === 10 && l.reducedMarked)
      add('warn', 'REDUCED_MARK_ON_10', `明細${no}: 10%の明細に軽減税率マークが付いています。`);
  });

  const summaries: Summary[] = [];
  for (const rate of validRates) {
    const ls = input.lines.filter((l) => l.rate === rate && Number.isInteger(l.amount));
    if (ls.length === 0) {
      const orphan = input.stated.find((s) => s.rate === rate);
      if (orphan?.tax != null && orphan.tax !== 0)
        add('warn', 'TAX_WITHOUT_LINES', `${rate}%の明細がないのに、${rate}%の消費税額 ${yen(orphan.tax)} が入力されています。`);
      continue;
    }
    const subtotal = ls.reduce((s, l) => s + l.amount, 0);
    const computedTax = taxForSubtotal(subtotal, rate, input.amountMode, input.rounding);
    summaries.push({ rate, subtotal, computedTax });

    const st = input.stated.find((s) => s.rate === rate);
    if (std && !(st?.subtotalListed))
      add('error', 'SUBTOTAL_LISTED', `${rate}%: 税率ごとに区分した合計額（${input.amountMode === 'excl' ? '税抜' : '税込'}）の記載が必要です。`);
    if (st?.tax == null) {
      if (std) add('error', 'TAX_MISSING', `${rate}%: 税率ごとの消費税額等が記載されていません（計算値: ${yen(computedTax)}）。`);
      else add('warn', 'TAX_MISSING_SIMPLE', `${rate}%: 消費税額等（または適用税率）の記載を確認してください（計算値: ${yen(computedTax)}）。`);
    } else if (!Number.isInteger(st.tax)) {
      add('error', 'TAX_NOT_INTEGER', `${rate}%: 記載の消費税額は整数（円）で入力してください。`);
    } else if (st.tax !== computedTax) {
      add('warn', 'TAX_MISMATCH',
        `${rate}%: 記載の消費税額 ${yen(st.tax)} が計算値 ${yen(computedTax)} と異なります。端数処理を明細ごとに行っていないか確認してください（税率ごとに1回の端数処理が必要）。`);
    }
  }

  if (input.lines.length > 0 && summaries.length === 0 && issues.every((i) => !i.code.startsWith('LINE_AMOUNT')))
    add('error', 'NO_SUMMARY', '集計できる明細がありません。');

  if (issues.length === 0)
    add('info', 'ALL_OK', '入力内容の範囲では、記載要件の不備は見つかりませんでした。最終判断は税理士・税務署等にご確認ください。');

  return {
    issues,
    summaries,
    errorCount: issues.filter((i) => i.severity === 'error').length,
    warnCount: issues.filter((i) => i.severity === 'warn').length,
  };
}
