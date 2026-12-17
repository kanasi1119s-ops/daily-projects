import type { FormData, Issue } from './types';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** YYYY-MM-DD を UTC の日数に変換。不正な日付は NaN。 */
export function toDay(s: string): number {
  if (!DATE_RE.test(s)) return NaN;
  const [y, m, d] = s.split('-').map(Number);
  const t = Date.UTC(y, m - 1, d);
  const dt = new Date(t);
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return NaN;
  return t / 86400000;
}

export function parseAmount(s: string): number {
  const n = Number(s.replace(/[,，\s円]/g, ''));
  return Number.isFinite(n) ? n : NaN;
}

export function validate(f: FormData): Issue[] {
  const out: Issue[] = [];
  const err = (field: Issue['field'], message: string) => out.push({ level: 'error', field, message });
  const warn = (field: Issue['field'], message: string) => out.push({ level: 'warn', field, message });
  const req = (field: keyof FormData, label: string) => {
    const v = f[field];
    if (typeof v === 'string' && v.trim() === '') err(field, `${label}を入力してください。`);
  };

  req('clientName', '発注事業者の名称');
  req('freelancerName', 'フリーランス（受託者）の名称');
  req('workDescription', '業務内容（給付の内容）');
  req('deliveryPlace', '納品（役務提供）の場所');

  const order = toDay(f.orderDate);
  const delivery = toDay(f.deliveryDate);
  const pay = toDay(f.paymentDate);

  if (!f.orderDate) err('orderDate', '業務委託をした日を入力してください。');
  else if (Number.isNaN(order)) err('orderDate', '業務委託をした日の形式が正しくありません。');

  if (!f.deliveryDate) err('deliveryDate', '納品（給付受領・役務提供）の期日を入力してください。');
  else if (Number.isNaN(delivery)) err('deliveryDate', '納品期日の形式が正しくありません。');

  if (!f.paymentDate) err('paymentDate', '報酬の支払期日を入力してください。');
  else if (Number.isNaN(pay)) err('paymentDate', '支払期日の形式が正しくありません。');

  if (!Number.isNaN(order) && !Number.isNaN(delivery) && delivery < order) {
    warn('deliveryDate', '納品期日が委託日より前になっています。日付をご確認ください。');
  }

  // 第4条: 給付を受領した日から起算して60日以内、かつできる限り短い期間内
  if (!Number.isNaN(delivery) && !Number.isNaN(pay)) {
    const diff = pay - delivery;
    if (diff > 60) {
      err('paymentDate', `支払期日が納品期日から${diff}日後です。法第4条により、受領日から60日以内に設定する必要があります。`);
    } else if (diff < 0) {
      warn('paymentDate', '支払期日が納品期日より前になっています（前払い等の場合は問題ありません）。');
    } else if (diff > 30) {
      warn('paymentDate', '支払期日は「できる限り短い期間内」とされています。30日を超える設定は見直しをご検討ください。');
    }
  }

  if (f.hasInspection) {
    const insp = toDay(f.inspectionDate);
    if (!f.inspectionDate) err('inspectionDate', '検査を行う場合は検査完了日を入力してください。');
    else if (Number.isNaN(insp)) err('inspectionDate', '検査完了日の形式が正しくありません。');
    else if (!Number.isNaN(delivery) && insp < delivery) warn('inspectionDate', '検査完了日が納品期日より前になっています。');
    if (!Number.isNaN(insp) && !Number.isNaN(delivery) && !Number.isNaN(pay) && pay - delivery > 60) {
      // 検査で60日の起算日は後ろ倒しにならないことの注意
      warn('inspectionDate', '検査をしても、60日の起算日は「受領日」のままです（検査完了日ではありません）。');
    }
  }

  const amount = parseAmount(f.feeAmount);
  if (f.feeType === 'fixed') {
    if (f.feeAmount.trim() === '') err('feeAmount', '報酬の額を入力してください。');
    else if (!(amount > 0)) err('feeAmount', '報酬の額は0より大きい数値で入力してください。');
  } else {
    if (f.feeAmount.trim() === '' || !(amount > 0)) err('feeAmount', '単価（時間単価・数量単価）を0より大きい数値で入力してください。');
    if (f.feeCalcNote.trim() === '') err('feeCalcNote', '報酬の算定方法（単価と数量・時間の決め方など）を入力してください。');
  }

  if (f.paymentMethod === 'other' && f.paymentMethodNote.trim() === '') {
    err('paymentMethodNote', '現金以外の方法で支払う場合は、その方法（例: 電子マネー、相殺など）を入力してください。');
  }

  if (f.clientAddress.trim() === '') warn('clientAddress', '発注事業者の住所・連絡先が空です。トラブル防止のため記載を推奨します。');
  if (f.ipNote.trim() === '') warn('ipNote', '成果物の著作権等の扱いが未記載です。後日の紛争予防のため記載を推奨します。');

  return out;
}
