import type { Rules } from "./rules";

export interface Input {
  salesStd: number; // 課税売上(税抜) 10%
  salesRed: number; // 課税売上(税抜) 8%
  purchasesStd: number; // 課税仕入(税抜) 10%
  purchasesRed: number; // 課税仕入(税抜) 8%
  businessType: number; // 簡易課税 事業区分 1-6
  b2bShare: number; // 売上のうち課税事業者向けの割合 0-1
  discountRate: number; // 免税のままの場合に課税事業者の取引先から求められる値引き率 0-1
  adminCost: number; // 登録後の事務負担(年額・円)
}

export interface Option {
  key: "exempt" | "honsoku" | "simplified" | "special";
  label: string;
  tax: number; // 納付(マイナスは還付)
  extraCost: number; // 値引き損失 or 事務コスト
  total: number; // tax + extraCost (小さいほど有利)
  note?: string;
}

const yen = (n: number) => Math.floor(n);

function check(i: Input): void {
  const nums = [i.salesStd, i.salesRed, i.purchasesStd, i.purchasesRed, i.adminCost];
  if (nums.some((n) => !Number.isFinite(n) || n < 0)) throw new Error("金額は0以上の数値で入力してください");
  if (nums.some((n) => n > 1e13)) throw new Error("金額が大きすぎます(上限10兆円)");
  if (![1, 2, 3, 4, 5, 6].includes(i.businessType)) throw new Error("事業区分は1〜6です");
  for (const r of [i.b2bShare, i.discountRate]) {
    if (!Number.isFinite(r) || r < 0 || r > 1) throw new Error("割合は0〜100%の範囲で入力してください");
  }
}

export function simulate(i: Input, r: Rules): Option[] {
  check(i);
  const salesTax = yen(i.salesStd * r.rateStandard + i.salesRed * r.rateReduced);
  const purchaseTax = yen(i.purchasesStd * r.rateStandard + i.purchasesRed * r.rateReduced);
  const sales = i.salesStd + i.salesRed;
  const discountLoss = yen(sales * i.b2bShare * i.discountRate);

  const opts: Option[] = [
    {
      key: "exempt",
      label: "登録しない(免税のまま)",
      tax: 0,
      extraCost: discountLoss,
      total: discountLoss,
      note: "課税事業者の取引先から値引きを求められた場合の想定損失を含む",
    },
    {
      key: "honsoku",
      label: "登録+本則課税",
      tax: salesTax - purchaseTax,
      extraCost: i.adminCost,
      total: salesTax - purchaseTax + i.adminCost,
      note: "マイナスは還付",
    },
    {
      key: "simplified",
      label: `登録+簡易課税(第${i.businessType}種)`,
      tax: yen(salesTax * (1 - (r.deemedPurchaseRates[i.businessType] ?? 0))),
      extraCost: i.adminCost,
      total: 0,
      note: "事前の届出が必要。適用条件は要確認",
    },
  ];
  opts[2].total = opts[2].tax + opts[2].extraCost;
  if (r.specialEnabled) {
    const t = yen(salesTax * r.specialRatio);
    opts.push({
      key: "special",
      label: `登録+${r.specialLabel}`,
      tax: t,
      extraCost: i.adminCost,
      total: t + i.adminCost,
      note: "適用期間・対象は要確認",
    });
  }
  return opts;
}

export function best(opts: Option[]): Option {
  return opts.reduce((a, b) => (b.total < a.total ? b : a));
}

/** 登録した方が有利になる最小の値引き率(0-1)。値引き率に関わらず登録が不利ならnull */
export function breakEvenDiscount(i: Input, r: Rules): number | null {
  const sales = i.salesStd + i.salesRed;
  const base = sales * i.b2bShare;
  if (base <= 0) return null;
  const registered = best(simulate(i, r).filter((o) => o.key !== "exempt")).total;
  if (registered <= 0) return 0;
  const d = registered / base;
  return d > 1 ? null : d;
}

/** 入力に対する注意表示(計算は続行する) */
export function warnings(i: Input): string[] {
  const w: string[] = [];
  const sales = i.salesStd + i.salesRed;
  if (sales === 0) w.push("課税売上が0円です。売上を入力してください。");
  if (sales > 50_000_000) w.push("売上が5,000万円を超えており、簡易課税・特例は適用できない可能性が高いです(基準期間の売上で判定されます)。");
  if (sales > 10_000_000) w.push("売上が1,000万円を超えている場合、すでに課税事業者である可能性があります。");
  return w;
}
