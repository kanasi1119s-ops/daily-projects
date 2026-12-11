import type { Subscription } from "./types";
import { addDays, addMonths, diffDays } from "./dates";

/** 月額換算(円)。週は 52/12 週/月で計算 */
export function monthlyCost(s: Pick<Subscription, "price" | "intervalUnit" | "intervalCount">): number {
  const n = Math.max(1, s.intervalCount);
  switch (s.intervalUnit) {
    case "week":
      return (s.price * (52 / 12)) / n;
    case "month":
      return s.price / n;
    case "year":
      return s.price / (12 * n);
  }
}

export function yearlyCost(s: Pick<Subscription, "price" | "intervalUnit" | "intervalCount">): number {
  return monthlyCost(s) * 12;
}

function nthBilling(s: Subscription, k: number): string {
  const n = Math.max(1, s.intervalCount);
  switch (s.intervalUnit) {
    case "week":
      return addDays(s.anchorDate, 7 * n * k);
    case "month":
      return addMonths(s.anchorDate, n * k);
    case "year":
      return addMonths(s.anchorDate, 12 * n * k);
  }
}

/** today 以降(当日含む)で最も近い請求日。基準日からの倍数で計算するので月末ドリフトしない */
export function nextBilling(s: Subscription, today: string): string {
  if (diffDays(s.anchorDate, today) <= 0) return s.anchorDate;
  const n = Math.max(1, s.intervalCount);
  // 大きめに見積もってから前後調整
  const days = diffDays(s.anchorDate, today);
  const approxDaysPerCycle = s.intervalUnit === "week" ? 7 * n : s.intervalUnit === "month" ? 30.4375 * n : 365.25 * n;
  let k = Math.max(0, Math.floor(days / approxDaysPerCycle) - 1);
  while (diffDays(nthBilling(s, k), today) > 0) k++;
  return nthBilling(s, k);
}

/** today 以降の請求日を count 件返す */
export function upcomingBillings(s: Subscription, today: string, count: number): string[] {
  const first = nextBilling(s, today);
  const n = Math.max(1, s.intervalCount);
  const unitDays = s.intervalUnit === "week" ? 7 * n : s.intervalUnit === "month" ? 30.4375 * n : 365.25 * n;
  let k = Math.max(0, Math.floor(diffDays(s.anchorDate, first) / unitDays) - 1);
  while (nthBilling(s, k) !== first) k++;
  const out: string[] = [];
  for (let i = 0; i < count; i++) out.push(nthBilling(s, k + i));
  return out;
}

export interface Summary {
  monthly: number;
  yearly: number;
  savingsMonthly: number;
  savingsYearly: number;
  count: number;
  byCategory: { category: string; monthly: number }[];
}

/** 集計対象は 利用中 / 解約を検討。トライアル中は無料期間なので含めない(trialPotential で別集計) */
export function summarize(subs: Subscription[]): Summary {
  const counted = subs.filter((s) => s.status === "active" || s.status === "considering");
  const monthly = counted.reduce((a, s) => a + monthlyCost(s), 0);
  const savingsMonthly = counted.filter((s) => s.status === "considering").reduce((a, s) => a + monthlyCost(s), 0);
  const map = new Map<string, number>();
  for (const s of counted) map.set(s.category, (map.get(s.category) ?? 0) + monthlyCost(s));
  const byCategory = [...map.entries()].map(([category, m]) => ({ category, monthly: m })).sort((a, b) => b.monthly - a.monthly);
  return {
    monthly,
    yearly: monthly * 12,
    savingsMonthly,
    savingsYearly: savingsMonthly * 12,
    count: counted.length,
    byCategory,
  };
}

/** トライアルが終わった後に発生する月額の見込み */
export function trialPotentialMonthly(subs: Subscription[]): number {
  return subs.filter((s) => s.status === "trial").reduce((a, s) => a + monthlyCost(s), 0);
}

export function yen(n: number): string {
  return `¥${Math.round(n).toLocaleString("ja-JP")}`;
}
