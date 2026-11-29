export interface OrderForm {
  clientName: string;      // 発注者(業務委託事業者)の名称
  freelancerName: string;  // 受注者(フリーランス)の名称
  orderDate: string;       // 業務委託をした日 YYYY-MM-DD
  content: string;         // 給付の内容
  deliveryDate: string;    // 給付を受領/役務提供を受ける期日
  deliveryPlace: string;   // 場所(任意)
  inspects: boolean;       // 検査をするか
  inspectionDate: string;  // 検査完了日
  amount: string;          // 報酬額(算定方法でも可)
  paymentDate: string;     // 支払期日
  paymentMethod: string;   // 支払方法(任意)
}

export const emptyForm = (): OrderForm => ({
  clientName: '', freelancerName: '', orderDate: '', content: '', deliveryDate: '',
  deliveryPlace: '', inspects: false, inspectionDate: '', amount: '', paymentDate: '', paymentMethod: '',
});

export type Level = 'error' | 'warn';
export interface Issue { level: Level; field: keyof OrderForm | 'general'; message: string }

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** YYYY-MM-DD を UTC ミリ秒に。不正なら null(2月30日なども不正)。 */
export function parseDate(s: string): number | null {
  const m = DATE_RE.exec(s);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = Date.UTC(y, mo - 1, d);
  const dt = new Date(t);
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return t;
}

export function formatDate(t: number): string {
  const d = new Date(t);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

export function toJapaneseDate(s: string): string {
  const t = parseDate(s);
  if (t === null) return s;
  const d = new Date(t);
  return `${d.getUTCFullYear()}年${d.getUTCMonth() + 1}月${d.getUTCDate()}日`;
}

/**
 * 支払期日の上限(受領日を1日目として数えて60日目)。
 * 受領日を算入するため +59 日。保守的な側(早め)に倒している。
 */
export function maxPaymentDate(receiptDate: string): string | null {
  const t = parseDate(receiptDate);
  if (t === null) return null;
  return formatDate(t + 59 * 86400000);
}

export function validate(f: OrderForm): Issue[] {
  const issues: Issue[] = [];
  const req = (field: keyof OrderForm, label: string) => {
    if (!String(f[field]).trim()) issues.push({ level: 'error', field, message: `${label}が未入力です` });
  };
  req('clientName', '発注者の名称');
  req('freelancerName', '受注者の名称');
  req('content', '給付(業務)の内容');
  req('amount', '報酬の額');

  const dates: [keyof OrderForm, string][] = [
    ['orderDate', '業務委託をした日'], ['deliveryDate', '受領(提供)期日'], ['paymentDate', '支払期日'],
  ];
  for (const [k, label] of dates) {
    const v = String(f[k]);
    if (!v) issues.push({ level: 'error', field: k, message: `${label}が未入力です` });
    else if (parseDate(v) === null) issues.push({ level: 'error', field: k, message: `${label}の日付が正しくありません` });
  }
  if (f.inspects) {
    if (!f.inspectionDate) issues.push({ level: 'error', field: 'inspectionDate', message: '検査をする場合は検査完了日が必要です' });
    else if (parseDate(f.inspectionDate) === null) issues.push({ level: 'error', field: 'inspectionDate', message: '検査完了日の日付が正しくありません' });
  }

  const o = parseDate(f.orderDate), d = parseDate(f.deliveryDate), p = parseDate(f.paymentDate);
  if (o !== null && d !== null && d < o) {
    issues.push({ level: 'error', field: 'deliveryDate', message: '受領期日が委託日より前になっています' });
  }
  const ins = f.inspects ? parseDate(f.inspectionDate) : null;
  if (d !== null && ins !== null && ins < d) {
    issues.push({ level: 'warn', field: 'inspectionDate', message: '検査完了日が受領(提供)期日より前になっています。日付をご確認ください' });
  }
  if (d !== null && p !== null) {
    if (p < d) issues.push({ level: 'warn', field: 'paymentDate', message: '支払期日が受領期日より前です(前払いの場合は問題ありません)' });
    const max = maxPaymentDate(f.deliveryDate)!;
    if (p > parseDate(max)!) {
      issues.push({ level: 'error', field: 'paymentDate', message: `支払期日が受領日から60日を超えています。${toJapaneseDate(max)}までに設定してください` });
    }
  }
  if (f.paymentMethod.trim() && !/(振込|現金|口座)/.test(f.paymentMethod)) {
    issues.push({ level: 'warn', field: 'paymentMethod', message: '現金以外(電子マネー等)で支払う場合は、支払方法の詳細・手数料の扱いの明示が別途必要になる場合があります(要確認)' });
  }
  if (!f.deliveryPlace.trim()) {
    issues.push({ level: 'warn', field: 'deliveryPlace', message: '受領・提供の場所は任意項目ですが、記載しておくと後のトラブル防止になります' });
  }
  return issues;
}

export const hasErrors = (issues: Issue[]) => issues.some(i => i.level === 'error');

const or = (v: string) => (v.trim() ? v : '【未入力】');
const orDate = (v: string) => (v ? toJapaneseDate(v) : '【未入力】');

/** 発注書のプレーンテキストを生成 */
export function renderText(f: OrderForm): string {
  const lines = [
    '発 注 書(取引条件の明示)',
    '',
    `発注者(業務委託事業者): ${or(f.clientName)}`,
    `受注者(フリーランス)  : ${or(f.freelancerName)} 殿`,
    '',
    `業務委託をした日: ${orDate(f.orderDate)}`,
    `業務の内容      : ${or(f.content)}`,
    `受領(提供)期日  : ${orDate(f.deliveryDate)}`,
  ];
  if (f.deliveryPlace.trim()) lines.push(`受領(提供)場所  : ${f.deliveryPlace}`);
  if (f.inspects) lines.push(`検査完了日      : ${orDate(f.inspectionDate)}`);
  lines.push(`報酬の額        : ${or(f.amount)}`, `支払期日        : ${orDate(f.paymentDate)}`);
  if (f.paymentMethod.trim()) lines.push(`支払方法        : ${f.paymentMethod}`);
  lines.push('', '※本書面は取引条件の明示を目的とした書面です。');
  return lines.join('\n');
}
