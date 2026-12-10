export interface ApplicabilityInput {
  freelanceHasEmployees: boolean; // 受注側が従業員を使用しているか(使用していれば特定受託事業者に当たらない)
  orderingHasEmployees: boolean;  // 発注側が従業員を使用 or 役員2名以上
  periodMonths: number;           // 業務委託の期間(月)
  isBusinessToBusiness: boolean;  // 事業者間の業務委託か(消費者向けでない)
}
export interface Applicability { applies: boolean; duties: string[]; notes: string[] }

export function judge(i: ApplicabilityInput): Applicability {
  const notes: string[] = [];
  if (!i.isBusinessToBusiness) return { applies: false, duties: [], notes: ["事業者間の業務委託でない場合、フリーランス法の対象外です。"] };
  if (i.freelanceHasEmployees) return { applies: false, duties: [], notes: ["受注側が従業員を使用している場合は「特定受託事業者」に当たらず、下請法など別の法令が問題になり得ます。"] };
  const duties = ["取引条件の明示(第3条)"];
  if (i.orderingHasEmployees) {
    duties.push("報酬の支払期日の設定と期日内払い(第4条)");
    duties.push("募集情報の的確表示(第12条)", "ハラスメント対策の体制整備(第14条)", "育児介護等との両立への配慮(第13条)");
    if (i.periodMonths >= 1) duties.push("禁止行為の遵守: 受領拒否・減額・返品・買いたたき・購入強制・不当な利益提供要請・不当なやり直し(第5条)");
    if (i.periodMonths >= 6) duties.push("中途解除・不更新の30日前予告(第16条)");
  } else {
    notes.push("発注側が従業員を使用せず役員も1名以下の場合、第3条の明示義務が中心になります。");
  }
  notes.push("条文番号・要件は施行後の改正で変わり得ます。公式情報で最終確認してください。");
  return { applies: true, duties, notes };
}
