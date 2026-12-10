import { addDays, diffDays, endOfMonth, parseDate } from "./date";

/** 受領日を1日目として数えた60日目(安全側の解釈)。 */
export const LIMIT_DAYS = 60;
export const SUBCONTRACT_LIMIT_DAYS = 30;

export function latestPaymentDate(receipt: string): string {
  return addDays(receipt, LIMIT_DAYS - 1);
}

/** 再委託: 元委託者からの支払期日から30日以内(同日含め安全側) */
export function latestSubcontractPaymentDate(upstreamDue: string): string {
  return addDays(upstreamDue, SUBCONTRACT_LIMIT_DAYS);
}

export interface PaymentCheck {
  ok: boolean;
  elapsed: number; // 受領日を1日目とした経過日数
  latest: string;
  message: string;
}

export function checkPayment(receipt: string, due: string): PaymentCheck | { error: string } {
  if (!parseDate(receipt)) return { error: "受領日が正しい日付ではありません" };
  if (!parseDate(due)) return { error: "支払期日が正しい日付ではありません" };
  const elapsed = diffDays(receipt, due) + 1;
  const latest = latestPaymentDate(receipt);
  if (elapsed < 1) return { error: "支払期日が受領日より前になっています" };
  const ok = elapsed <= LIMIT_DAYS;
  return {
    ok, elapsed, latest,
    message: ok
      ? `受領日から${elapsed}日目で、60日以内に収まっています。`
      : `受領日から${elapsed}日目で、60日を超えています。${latest}までに設定してください。`,
  };
}

export interface MonthRow { month: string; worstReceipt: string; due: string; elapsed: number; ok: boolean }

/** 「月末締め・翌月末払い」等の最悪ケース(月初に受領)を月ごとに試算する */
export function monthEndCycleTable(year: number, monthsAfter = 1): MonthRow[] {
  const rows: MonthRow[] = [];
  for (let m = 1; m <= 12; m++) {
    const receipt = `${year}-${String(m).padStart(2, "0")}-01`;
    const t = m + monthsAfter;
    const y = year + Math.floor((t - 1) / 12);
    const mm = ((t - 1) % 12) + 1;
    const due = endOfMonth(y, mm);
    const elapsed = diffDays(receipt, due) + 1;
    rows.push({ month: `${year}-${String(m).padStart(2, "0")}`, worstReceipt: receipt, due, elapsed, ok: elapsed <= LIMIT_DAYS });
  }
  return rows;
}
