import { PURCHASE_PERIODS, INDIVIDUAL_SPECIAL, SIMPLIFIED_CATEGORIES } from "./rules";

export type TaxRate = 10 | 8;

/** 税込金額から消費税額(国税+地方税合計)を切り捨てで算出 */
export function taxFromGross(gross: number, rate: TaxRate): number {
  if (!Number.isFinite(gross) || gross <= 0) return 0;
  return Math.floor((gross * rate) / (100 + rate));
}

/** 取引日(YYYY-MM-DD)に対する控除割合。範囲外(終了後/開始前)は0 */
export function purchaseDeductionRate(date: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return NaN;
  if (date < PURCHASE_PERIODS[0]!.from) return 1; // インボイス制度開始前は従来どおり全額控除
  for (const p of PURCHASE_PERIODS) if (date >= p.from && date <= p.to) return p.rate;
  return 0;
}

export interface PurchaseRow { date: string; gross: number; rate: TaxRate }
export interface PurchaseResult { tax: number; deductRate: number; deductible: number; notDeductible: number }

export function calcPurchase(row: PurchaseRow): PurchaseResult {
  const tax = taxFromGross(row.gross, row.rate);
  const deductRate = purchaseDeductionRate(row.date);
  if (Number.isNaN(deductRate)) return { tax, deductRate: NaN, deductible: 0, notDeductible: tax };
  const deductible = Math.floor(tax * deductRate);
  return { tax, deductRate, deductible, notDeductible: tax - deductible };
}

export function sumPurchases(rows: PurchaseRow[]) {
  return rows.reduce(
    (a, r) => {
      const c = calcPurchase(r);
      return { tax: a.tax + c.tax, deductible: a.deductible + c.deductible, notDeductible: a.notDeductible + c.notDeductible };
    },
    { tax: 0, deductible: 0, notDeductible: 0 },
  );
}

export interface SellerInput {
  sales10: number; sales8: number;       // 課税売上(税込)
  purchase10: number; purchase8: number; // 課税仕入(税込、適格請求書ベース)
  year: number;                          // 申告年(個人事業者の暦年)
  isIndividual: boolean;
  fromExempt: boolean;                   // 免税事業者から登録した(特例の要件)
  categoryId: number;                    // 簡易課税の事業区分
}
export interface SellerResult {
  salesTax: number; purchaseTax: number;
  standard: number; simplified: number;
  special: { name: string; rate: number; amount: number } | null;
  specialNote: string;
  best: "standard" | "simplified" | "special";
}


export function calcSeller(i: SellerInput): SellerResult {
  const salesTax = taxFromGross(i.sales10, 10) + taxFromGross(i.sales8, 8);
  const purchaseTax = taxFromGross(i.purchase10, 10) + taxFromGross(i.purchase8, 8);
  const standard = salesTax - purchaseTax; // マイナスは還付
  const cat = SIMPLIFIED_CATEGORIES.find((c) => c.id === i.categoryId) ?? SIMPLIFIED_CATEGORIES[4];
  const simplified = salesTax - Math.floor(salesTax * cat.rate);

  let special: SellerResult["special"] = null;
  let specialNote = "";
  const sp = INDIVIDUAL_SPECIAL.find((s) => s.year === i.year);
  if (!i.isIndividual) specialNote = "法人は2割特例の延長がなく、令和8年9月30日までに開始する課税期間までです（3割特例は個人事業者のみ）。";
  else if (!sp) specialNote = "この年分には個人事業者向けの2割/3割特例はありません。";
  else if (!i.fromExempt) specialNote = "特例は「免税事業者から登録した事業者」などの要件があります。要件に該当しない場合は適用できません。";
  else {
    special = { name: sp.name, rate: sp.rate, amount: Math.floor(salesTax * sp.rate) };
  }
  const candidates: [SellerResult["best"], number][] = [["standard", standard], ["simplified", simplified]];
  if (special) candidates.push(["special", special.amount]);
  candidates.sort((a, b) => a[1] - b[1]);
  return { salesTax, purchaseTax, standard, simplified, special, specialNote, best: candidates[0]![0] };
}
