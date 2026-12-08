// 消費税 納税額の概算ロジック（消費税＋地方消費税の合計税率 10% / 8% で計算）
// 注意: 概算です。税務判断は税理士・税務署に確認してください。

export const RATES = { standard: 0.10, reduced: 0.08 };

// 簡易課税のみなし仕入率（事業区分）
export const DEEMED_RATIOS = {
  1: { label: "第1種 卸売業", ratio: 0.90 },
  2: { label: "第2種 小売業・農林水産業(飲食料品)", ratio: 0.80 },
  3: { label: "第3種 製造業・建設業等", ratio: 0.70 },
  4: { label: "第4種 飲食店業等", ratio: 0.60 },
  5: { label: "第5種 サービス業・運輸通信業等", ratio: 0.50 },
  6: { label: "第6種 不動産業", ratio: 0.40 },
};

// 特例の控除率設定。3割特例は制度改正の確認が必要なため既定では無効扱い（UIで切替）。
export const SPECIAL = {
  twentyPercent: { label: "2割特例", payRatio: 0.20 },
  thirtyPercent: { label: "3割特例（要確認）", payRatio: 0.30 },
};

const MAX_AMOUNT = 1e13; // 10兆円（入力の上限）

function num(v, name) {
  const bad = () => new RangeError(`${name} は0以上${MAX_AMOUNT.toLocaleString("ja-JP")}以下の数値で入力してください`);
  if (typeof v === "boolean" || v === null || (typeof v === "string" && v.trim() === "")) throw bad();
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > MAX_AMOUNT) throw bad();
  return n;
}

export function salesTax({ sales10 = 0, sales8 = 0 }) {
  return num(sales10, "売上(10%)") * RATES.standard + num(sales8, "売上(8%)") * RATES.reduced;
}

export function purchaseTax({ purchases10 = 0, purchases8 = 0 }) {
  return num(purchases10, "仕入・経費(10%)") * RATES.standard + num(purchases8, "仕入・経費(8%)") * RATES.reduced;
}

const yen = (n) => Math.floor(n + 1e-9);

/**
 * 各方式の納税額を計算。マイナス（還付）は本則のみ許容し、簡易・特例は0円下限。
 * @returns {{ sales: number, methods: Array<{key,label,tax,note}> , cheapest: string }}
 */
export function compare(input, { deemedCategory = 5, includeThirty = false } = {}) {
  const st = salesTax(input);
  const pt = purchaseTax(input);
  const methods = [];

  methods.push({ key: "standard", label: "本則課税", tax: yen(st - pt), note: "売上税額 − 仕入税額" });

  const d = DEEMED_RATIOS[deemedCategory];
  if (!d) throw new RangeError("事業区分が不正です");
  methods.push({
    key: "simplified",
    label: `簡易課税（${d.label}）`,
    tax: yen(st * (1 - d.ratio)),
    note: `売上税額 × (1 − ${d.ratio * 100}%)`,
  });

  methods.push({ key: "twenty", label: SPECIAL.twentyPercent.label, tax: yen(st * SPECIAL.twentyPercent.payRatio), note: "売上税額 × 20%" });
  if (includeThirty) {
    methods.push({ key: "thirty", label: SPECIAL.thirtyPercent.label, tax: yen(st * SPECIAL.thirtyPercent.payRatio), note: "売上税額 × 30%（制度の適用可否を要確認）" });
  }

  const cheapest = methods.reduce((a, b) => (b.tax < a.tax ? b : a)).key;
  return { sales: yen(st), purchases: yen(pt), methods, cheapest };
}
