import { PARTS, estimate, parseMonths, parseYen, type Cause, type Estimate, type Part } from './calc';

export interface Row {
  id: number;
  partId: string;
  billed: string;
  cause: Cause;
  years: string;
  months: string;
}

export const emptyRow = (id: number): Row => ({ id, partId: 'cross', billed: '', cause: 'unknown', years: '', months: '' });

export interface Judged {
  row: Row;
  part: Part;
  billed: number;
  months: number;
  est: Estimate;
}

export function judge(row: Row, stayYears: string, stayMonths: string): Judged | { row: Row; part: Part; error: string } {
  const part = PARTS.find((p) => p.id === row.partId) ?? PARTS[0];
  const billed = parseYen(row.billed);
  if (billed === null) return { row, part, error: '請求額を0以上の整数(円)で入力してください。' };
  const own = row.years.trim() !== '' || row.months.trim() !== '';
  const months = own ? parseMonths(row.years, row.months) : parseMonths(stayYears, stayMonths);
  if (part.life !== null && months === null)
    return { row, part, error: '経過年数を整数で入力してください(年は100以下、月は0〜11)。' };
  return { row, part, billed, months: months ?? 0, est: estimate(billed, part, months ?? 0, row.cause) };
}

export const yen = (n: number) => `${n.toLocaleString('ja-JP')}円`;
export const range = (e: Estimate) => (e.min === e.max ? yen(e.min) : `${yen(e.min)}〜${yen(e.max)}`);
const period = (m: number) => `${Math.floor(m / 12)}年${m % 12}か月`;

export function letter(items: Judged[], special = false): string {
  if (items.length === 0) return '';
  const lines = items.map((j, i) => {
    const age =
      j.part.life === null
        ? '経過年数を考慮しない区分'
        : `経過${period(j.months)}・耐用年数${j.part.life}年`;
    const basis =
      j.row.cause === 'normal'
        ? '通常の使用による損耗・経年変化と認識しているため0円としています'
        : j.row.cause === 'unknown'
          ? `原因の確認が必要なため幅で示しています。借主負担となる場合は${age}で計算しています`
          : `${age}として整理しています`;
    return `${i + 1}. ${j.part.label}: ご請求 ${yen(j.billed)} / 当方の試算 ${range(j.est)}(${basis})`;
  });
  return [
    '〇〇 御中(管理会社・貸主名を記入してください)',
    '',
    '退去に伴う精算のご連絡をありがとうございます。内容を確認するため、下記についてご教示ください。',
    '',
    ...lines,
    '',
    '確認したい点',
    '・各項目の単価、数量(面積・枚数)、工事範囲がわかる内訳書',
    '・通常の使用による損耗・経年変化ではなく、借主の負担と判断された理由(写真などの資料)',
    '・負担額の算定で、経過年数をどのように考慮されたか',
    '・根拠となる契約書の条項や特約',
    ...(special ? ['・特約を適用する項目と、契約時の説明内容(上記の試算は特約を反映していません)'] : []),
    '',
    '上記の試算は、国土交通省「原状回復をめぐるトラブルとガイドライン」の考え方を参考にした目安です。',
    'お手数ですが、書面またはメールでご回答をお願いいたします。',
    '',
    '(氏名・物件名・部屋番号・日付を記入してください)',
  ].join('\n');
}
