import "./style.css";
import { calcPurchase, sumPurchases, calcSeller, type PurchaseRow, type TaxRate } from "./calc";
import { SIMPLIFIED_CATEGORIES, RULES_SOURCE, RULES_VERIFIED } from "./rules";

const yen = (n: number) => (n < 0 ? "-" : "") + "¥" + Math.abs(n).toLocaleString("ja-JP");
const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;

$("#src").setAttribute("href", RULES_SOURCE);
if (!RULES_VERIFIED) $("#verify").textContent = " 制度データは最終確認前（ベータ版）です。";

// ---- ① 仕入 ----
const tbody = $<HTMLTableSectionElement>("#buy tbody");
function addRow(date = "2026-10-01") {
  const tr = document.createElement("tr");
  tr.innerHTML = `<td><input type="date" value="${date}" aria-label="取引日"></td>
  <td><input type="number" min="0" step="1" value="0" aria-label="税込金額"></td>
  <td><select aria-label="税率"><option value="10">10%</option><option value="8">軽減8%</option></select></td>
  <td class="c-tax"></td><td class="c-rate"></td><td class="c-ded"></td>
  <td><button type="button" aria-label="行を削除">×</button></td>`;
  tr.addEventListener("input", renderBuy);
  tr.querySelector("button")!.addEventListener("click", () => { tr.remove(); renderBuy(); });
  tbody.append(tr);
  renderBuy();
}
function rows(): PurchaseRow[] {
  return [...tbody.rows].map((tr) => ({
    date: tr.querySelectorAll("input")[0]!.value,
    gross: Math.max(0, Math.floor(Number(tr.querySelectorAll("input")[1]!.value) || 0)),
    rate: Number(tr.querySelector("select")!.value) as TaxRate,
  }));
}
function renderBuy() {
  const rs = rows();
  [...tbody.rows].forEach((tr, i) => {
    const c = calcPurchase(rs[i]!);
    tr.querySelector(".c-tax")!.textContent = yen(c.tax);
    tr.querySelector(".c-rate")!.textContent = Number.isNaN(c.deductRate) ? "日付を入力" : c.deductRate === 1 ? "制度開始前(100%)" : c.deductRate === 0 ? "控除不可(0%)" : `${Math.round(c.deductRate * 100)}%`;
    tr.querySelector(".c-ded")!.textContent = yen(c.deductible);
  });
  const t = sumPurchases(rs);
  $("#buyTotal").textContent = `合計: 消費税額 ${yen(t.tax)} / 控除できる額 ${yen(t.deductible)} / 控除できない額 ${yen(t.notDeductible)}`;
}
$("#addRow").addEventListener("click", () => addRow());

// ---- ② 売手 ----
const form = $<HTMLFormElement>("#sell");
const sel = form.elements.namedItem("categoryId") as HTMLSelectElement;
SIMPLIFIED_CATEGORIES.forEach((c) => sel.add(new Option(`${c.name} ${c.rate * 100}%`, String(c.id))));
sel.value = "5";
function renderSell() {
  const v = (n: string) => (form.elements.namedItem(n) as HTMLInputElement | HTMLSelectElement).value;
  const num = (n: string) => Math.max(0, Math.floor(Number(v(n)) || 0));
  const r = calcSeller({
    sales10: num("sales10"), sales8: num("sales8"), purchase10: num("purchase10"), purchase8: num("purchase8"),
    year: Number(v("year")), isIndividual: v("isIndividual") === "1", fromExempt: v("fromExempt") === "1", categoryId: Number(v("categoryId")),
  });
  const line = (k: string, label: string, amt: number | null) =>
    amt === null ? `<tr><th>${label}</th><td>適用不可</td></tr>` : `<tr class="${r.best === k ? "best" : ""}"><th>${label}</th><td>${yen(amt)}${amt < 0 ? "（還付）" : ""}</td></tr>`;
  $("#sellRes").innerHTML = `<tr><th>売上に係る消費税額</th><td>${yen(r.salesTax)}</td></tr><tr><th>仕入に係る消費税額</th><td>${yen(r.purchaseTax)}</td></tr>`
    + line("standard", "本則課税", r.standard) + line("simplified", "簡易課税", r.simplified)
    + line("special", r.special ? `${r.special.name}（売上税額の${r.special.rate * 100}%）` : "2割/3割特例", r.special ? r.special.amount : null);
  $("#sellNote").textContent = (r.specialNote ? r.specialNote + " " : "") + "簡易課税は事前の届出が必要、本則課税の還付は届出状況により異なります。最小額を「有利」として緑で示します（参考）。";
}
form.addEventListener("input", renderSell);
addRow(); renderSell();
