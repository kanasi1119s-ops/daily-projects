// 制度データ。出典: 令和8年度税制改正（国税庁「令和8年度税制改正特集」等）。
// ★公開前に必ず国税庁の最新資料と照合すること（docs/legal-review.md 参照）。
export const RULES_VERIFIED = false;
export const RULES_SOURCE = "https://www.nta.go.jp/taxes/shiraberu/zeimokubetsu/shohi/keigenzeiritsu/invoice-review/index.htm";

export interface PurchasePeriod { from: string; to: string; rate: number; label: string }

/** 免税事業者等からの課税仕入れに係る経過措置（控除できる割合） */
export const PURCHASE_PERIODS: PurchasePeriod[] = [
  { from: "2023-10-01", to: "2026-09-30", rate: 0.8, label: "〜令和8年9月30日: 80%" },
  { from: "2026-10-01", to: "2028-09-30", rate: 0.7, label: "令和8年10月〜令和10年9月: 70%" },
  { from: "2028-10-01", to: "2030-09-30", rate: 0.5, label: "令和10年10月〜令和12年9月: 50%" },
  { from: "2030-10-01", to: "2031-09-30", rate: 0.3, label: "令和12年10月〜令和13年9月: 30%" },
];

/** 売手側（小規模事業者の納税額軽減特例） */
export interface SellerSpecial { year: number; rate: number; name: string }
export const INDIVIDUAL_SPECIAL: SellerSpecial[] = [
  { year: 2026, rate: 0.2, name: "2割特例" },
  { year: 2027, rate: 0.3, name: "3割特例" },
  { year: 2028, rate: 0.3, name: "3割特例" },
];
// 法人: 2割特例は令和8年9月30日までに開始する課税期間まで（改正で延長なし）。MVPでは適用外として案内する。

/** 簡易課税のみなし仕入率 */
export const SIMPLIFIED_CATEGORIES = [
  { id: 1, name: "第1種（卸売業）", rate: 0.9 },
  { id: 2, name: "第2種（小売業・農林漁業(食用)）", rate: 0.8 },
  { id: 3, name: "第3種（製造業・建設業など）", rate: 0.7 },
  { id: 4, name: "第4種（飲食店業など）", rate: 0.6 },
  { id: 5, name: "第5種（サービス業・運輸通信業など）", rate: 0.5 },
  { id: 6, name: "第6種（不動産業）", rate: 0.4 },
] as const;
