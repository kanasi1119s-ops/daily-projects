import { checkPayment } from "./payment";
import { parseDate } from "./date";

/** 全角数字・カンマを正規化して数値文字列にする */
export function normalizeFee(v: string): string {
  return v.normalize("NFKC").replace(/[,，\s円]/g, "");
}

export interface OrderInput {
  clientName: string; freelancerName: string; orderDate: string;
  work: string; deliveryDate: string; place: string;
  inspection: boolean; inspectionDate: string;
  fee: string; feeIncludesTax: "税込" | "税別"; dueDate: string;
  payMethod: string; nonCashDetail: string;
}

/** 現金(銀行振込等の金銭払)として扱う支払方法。それ以外は内容の記載が必要 */
export const CASH_METHODS = ["現金", "銀行振込", "口座振替"];

export function validateOrder(o: OrderInput): string[] {
  const e: string[] = [];
  if (!o.clientName.trim()) e.push("発注事業者の名称が未入力です");
  if (!o.freelancerName.trim()) e.push("フリーランス(受注者)の名称が未入力です");
  if (!parseDate(o.orderDate)) e.push("業務委託をした日が未入力または不正です");
  if (!o.work.trim()) e.push("給付(業務)の内容が未入力です");
  if (!parseDate(o.deliveryDate)) e.push("給付を受領する日(役務提供日)が未入力または不正です");
  if (parseDate(o.orderDate) && parseDate(o.deliveryDate) && o.deliveryDate < o.orderDate) e.push("受領日が業務委託をした日より前になっています");
  if (o.inspection && !parseDate(o.inspectionDate)) e.push("検査完了日が未入力または不正です");
  else if (o.inspection && parseDate(o.deliveryDate) && o.inspectionDate < o.deliveryDate) e.push("検査完了日が受領日より前になっています");
  const fee = normalizeFee(o.fee);
  if (!/^\d+$/.test(fee) || Number(fee) <= 0) e.push("報酬額は数字で入力してください(カンマ区切り可。算定方法のみの場合は別途書面で明示してください)");
  if (!parseDate(o.dueDate)) e.push("報酬の支払期日が未入力または不正です");
  if (!o.payMethod.trim()) e.push("支払方法が未入力です");
  if (o.payMethod.trim() && !CASH_METHODS.includes(o.payMethod.trim()) && !o.nonCashDetail.trim()) e.push("現金以外の支払方法の場合は、その内容を記載してください");
  if (parseDate(o.deliveryDate) && parseDate(o.dueDate)) {
    const r = checkPayment(o.deliveryDate, o.dueDate);
    if ("error" in r) e.push(r.error);
    else if (!r.ok) e.push(r.message);
  }
  return e;
}

export function renderOrder(o: OrderInput): string {
  const fee = Number(normalizeFee(o.fee)).toLocaleString("ja-JP");
  const lines = [
    "【取引条件明示書(業務委託)】", "",
    `発注事業者: ${o.clientName}`, `受注者(フリーランス): ${o.freelancerName}`,
    `業務委託をした日: ${o.orderDate}`, "",
    `1. 給付の内容: ${o.work}`,
    `2. 給付を受領する日(役務の提供を受ける日): ${o.deliveryDate}`,
    `3. 給付を受領する場所(役務の提供を受ける場所): ${o.place || "(未記載)"}`,
    `4. 検査: ${o.inspection ? `あり(検査完了日 ${o.inspectionDate})` : "なし"}`,
    `5. 報酬の額: ${fee}円(${o.feeIncludesTax})`,
    `6. 報酬の支払期日: ${o.dueDate}`,
    `7. 支払方法: ${o.payMethod}${o.nonCashDetail.trim() ? `(${o.nonCashDetail.trim()})` : ""}`,
  ];
  return lines.join("\n");
}
