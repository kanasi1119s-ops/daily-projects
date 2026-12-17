import type { FormData } from './types';
import { parseAmount } from './validate';

export interface Row {
  no: string;
  label: string;
  value: string;
}

export const TITLE = '取引条件明示書';
export const SUBTITLE = '（特定受託事業者に係る取引の適正化等に関する法律 第3条に基づく明示）';

export function formatDate(s: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  return m ? `${m[1]}年${Number(m[2])}月${Number(m[3])}日` : '';
}

export function formatYen(s: string): string {
  const n = parseAmount(s);
  return Number.isFinite(n) ? `${Math.round(n).toLocaleString('ja-JP')}円` : '';
}

export function buildRows(f: FormData): Row[] {
  const party = (name: string, addr: string) => [name.trim(), addr.trim()].filter(Boolean).join('\n');
  const tax = f.taxMode === 'incl' ? '（消費税込）' : '（消費税別）';
  let fee: string;
  const yen = formatYen(f.feeAmount);
  if (!yen || !(parseAmount(f.feeAmount) > 0)) fee = '';
  else if (f.feeType === 'fixed') fee = `${yen} ${tax}`;
  else {
    const unit = f.feeType === 'hourly' ? '時間単価' : '数量単価';
    fee = `${unit} ${yen} ${tax}\n算定方法: ${f.feeCalcNote.trim()}`;
  }
  const delivery = [`期日: ${formatDate(f.deliveryDate)}`, `場所: ${f.deliveryPlace.trim()}`].join('\n');
  const inspection = f.hasInspection ? `検査完了日: ${formatDate(f.inspectionDate)}` : '検査は行いません。';
  const method =
    f.paymentMethod === 'bank' ? '銀行振込' : `現金以外の方法: ${f.paymentMethodNote.trim()}`;

  const rows: Row[] = [
    { no: '1', label: '発注事業者（委託者）', value: party(f.clientName, f.clientAddress) },
    { no: '2', label: 'フリーランス（受託者）', value: party(f.freelancerName, f.freelancerAddress) },
    { no: '3', label: '業務委託をした日', value: formatDate(f.orderDate) },
    { no: '4', label: '業務内容（給付の内容）', value: f.workDescription.trim() },
    { no: '5', label: '納品（給付受領・役務提供）の期日と場所', value: delivery },
    { no: '6', label: '検査', value: inspection },
    { no: '7', label: '報酬の額', value: fee },
    { no: '8', label: '報酬の支払期日', value: formatDate(f.paymentDate) },
    { no: '9', label: '支払方法', value: method },
  ];
  if (f.ipNote.trim()) rows.push({ no: '10', label: '知的財産権の取扱い（任意記載）', value: f.ipNote.trim() });
  return rows;
}

export const FOOTER =
  '※ 本書は、法第3条に定める取引条件を書面（電磁的方法を含む）により明示するものです。記載内容に変更があった場合は、速やかに変更後の内容を明示します。';

export function toPlainText(f: FormData): string {
  const lines = [TITLE, SUBTITLE, ''];
  for (const r of buildRows(f)) {
    lines.push(`【${r.no}. ${r.label}】`, r.value, '');
  }
  lines.push(FOOTER);
  return lines.join('\n');
}
