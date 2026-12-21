// 制度パラメータ。法改正で変わるため設定として分離。公開前に必ず国税庁の最新情報で確認すること。
export interface Rules {
  rateStandard: number; // 標準税率(国税+地方税) 10%
  rateReduced: number; // 軽減税率 8%
  specialEnabled: boolean; // 小規模事業者の負担軽減特例(2割/3割特例)を適用可能として扱うか
  specialRatio: number; // 売上税額に対する納付割合 (2割特例=0.2 / 3割特例=0.3)
  specialLabel: string;
  deemedPurchaseRates: Record<number, number>; // 簡易課税の事業区分→みなし仕入率
  verifiedAt: string; // 要人間確認: 最終確認日
}

export const DEFAULT_RULES: Rules = {
  rateStandard: 0.1,
  rateReduced: 0.08,
  specialEnabled: false,
  specialRatio: 0.2,
  specialLabel: "2割特例",
  deemedPurchaseRates: { 1: 0.9, 2: 0.8, 3: 0.7, 4: 0.6, 5: 0.5, 6: 0.4 },
  verifiedAt: "未確認(要人間確認)",
};
