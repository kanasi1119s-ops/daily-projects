// 消費税 納税額比較ロジック(税抜入力・年額)。税制は変わるため、特例の控除率は設定値として外出ししている。
export const SIMPLIFIED_RATES = {
  1: { label: "第1種 卸売業", rate: 0.9 },
  2: { label: "第2種 小売業・農林漁業(飲食料品)", rate: 0.8 },
  3: { label: "第3種 製造業・建設業など", rate: 0.7 },
  4: { label: "第4種 その他(飲食店など)", rate: 0.6 },
  5: { label: "第5種 運輸通信業・サービス業・金融保険業", rate: 0.5 },
  6: { label: "第6種 不動産業", rate: 0.4 },
};
export const SPECIAL_RATES = { 2: 0.8, 3: 0.7 }; // 2割特例=控除80%、3割特例=控除70%(適用可否は要確認)
const TAX = { standard: 0.10, reduced: 0.08 };

const num = (v) => {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) throw new RangeError("金額は0以上の数値で入力してください");
  return n;
};

export function calculate(input) {
  const s10 = num(input.sales10 ?? 0), s8 = num(input.sales8 ?? 0);
  const p10 = num(input.purchases10 ?? 0), p8 = num(input.purchases8 ?? 0);
  const outputTax = Math.floor(s10 * TAX.standard + s8 * TAX.reduced);
  const inputTax = Math.floor(p10 * TAX.standard + p8 * TAX.reduced);
  const salesTotal = s10 + s8;
  const results = [];

  results.push({ key: "exempt", label: "免税事業者(参考)", amount: 0,
    note: salesTotal > 10_000_000 ? "課税売上1,000万円超のため原則として免税になりません(前々年基準など要確認)" : "インボイス未登録の場合。取引先から取引を見直される可能性があります" });
  results.push({ key: "standard", label: "本則課税", amount: outputTax - inputTax,
    note: "売上の消費税 − 仕入・経費の消費税。マイナスは還付" });

  const sr = SIMPLIFIED_RATES[input.businessType];
  if (sr) results.push({ key: "simplified", label: `簡易課税(${sr.label})`, amount: outputTax - Math.floor(outputTax * sr.rate),
    note: `みなし仕入率${sr.rate * 100}%。事前の届出が必要・基準期間の課税売上5,000万円以下` });

  const sp = SPECIAL_RATES[input.specialType];
  if (sp) results.push({ key: "special", label: `${input.specialType}割特例`, amount: outputTax - Math.floor(outputTax * sp),
    note: "適用期間・対象者(基準期間の課税売上1,000万円以下等)は法改正で変わります。" + (salesTotal > 10_000_000 ? "入力売上が1,000万円超のため対象外の可能性が高いです。" : "") + "必ず国税庁の最新情報で確認してください" });

  for (const r of results) r.amount = Math.trunc(r.amount); // 円未満切捨(概算)
  const payable = results.filter((r) => r.key !== "exempt");
  const best = payable.reduce((a, b) => (b.amount < a.amount ? b : a));
  return { outputTax, inputTax, results, bestKey: best.key };
}

export const yen = (n) => (n < 0 ? "▲" : "") + Math.abs(n).toLocaleString("ja-JP") + "円";
