import { simulate, best, breakEvenDiscount, warnings, type Input } from "./calc";
import { DEFAULT_RULES, type Rules } from "./rules";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const num = (id: string) => ($<HTMLInputElement>(id).value.trim() === "" ? NaN : Number($<HTMLInputElement>(id).value));
const fmt = (n: number) => `${n < 0 ? "−" : ""}${Math.abs(n).toLocaleString("ja-JP")}円`;

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function render(): void {
  const input: Input = {
    salesStd: num("salesStd"), salesRed: num("salesRed"),
    purchasesStd: num("purchasesStd"), purchasesRed: num("purchasesRed"),
    businessType: num("businessType"), adminCost: num("adminCost"),
    b2bShare: num("b2bShare") / 100, discountRate: num("discountRate") / 100,
  };
  const ratio = num("specialRatio") / 100;
  const rules: Rules = {
    ...DEFAULT_RULES,
    specialEnabled: $<HTMLInputElement>("specialEnabled").checked,
    specialRatio: ratio,
    specialLabel: `特例(${Math.round(ratio * 100)}%)`,
  };
  try {
    if (!Number.isFinite(ratio) || ratio < 0 || ratio > 1) throw new Error("特例の納付割合は0〜100%で入力してください");
    const opts = simulate(input, rules);
    const b = best(opts);
    const be = breakEvenDiscount(input, rules);
    $("err").textContent = "";
    const warn = warnings(input).map((w) => `<p class="err">⚠ ${esc(w)}</p>`).join("");
    $("out").innerHTML = warn +
      `<h2>比較結果(年額・概算)</h2><table><thead><tr><th>選択肢</th><th>納税額</th><th>追加コスト</th><th>合計</th></tr></thead><tbody>` +
      opts.map((o) => `<tr class="${o === b ? "best" : ""}"><td>${esc(o.label)}${o.note ? `<br><span class="small">${esc(o.note)}</span>` : ""}</td><td>${fmt(o.tax)}</td><td>${fmt(o.extraCost)}</td><td>${fmt(o.total)}</td></tr>`).join("") +
      `</tbody></table><p>この入力条件で合計負担が最小の選択肢: <strong>${esc(b.label)}</strong></p>` +
      `<p class="small">${be === null ? "課税事業者向け売上が無い、または値引きがどれだけ大きくても登録が有利にならない条件です。" : `課税事業者の取引先から約${(be * 100).toFixed(1)}%以上の値引き(または同等の取引喪失)が見込まれる場合、登録の方が有利になります。`}</p>`;
  } catch (e) {
    $("err").textContent = e instanceof Error ? e.message : "入力を確認してください";
    $("out").innerHTML = "";
  }
}

$("f").addEventListener("input", render);
$("f").addEventListener("submit", (e) => e.preventDefault());
render();
