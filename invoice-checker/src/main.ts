import { checkTNumber, summarize, REQUIRED_ITEMS, RETAIL_NOTE, type Line, type Rounding } from "./lib";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

// 1. T番号
$("tin").addEventListener("input", () => {
  const v = ($("tin") as HTMLInputElement).value;
  const el = $("tres");
  if (v.trim() === "") { el.textContent = ""; el.className = ""; return; }
  const r = checkTNumber(v);
  el.textContent = r.ok ? `✔ ${r.note}` : `✖ ${r.reason}`;
  el.className = r.ok ? "ok" : "ng";
});

// 2. 要件
const list = $("reqlist");
REQUIRED_ITEMS.forEach((t, i) => {
  const li = document.createElement("li");
  const id = `req${i}`;
  li.innerHTML = `<input type="checkbox" id="${id}"><label for="${id}"></label>`;
  (li.querySelector("label") as HTMLLabelElement).textContent = t;
  list.appendChild(li);
});
$("retail").textContent = RETAIL_NOTE;
const updateReq = () => {
  const boxes = Array.from(list.querySelectorAll<HTMLInputElement>("input"));
  const missing = boxes.filter((b) => !b.checked).length;
  $("reqres").textContent = missing === 0 ? "✔ 必須項目がすべて確認済みです。" : `未確認の項目が${missing}件あります。`;
  $("reqres").className = missing === 0 ? "ok" : "ng";
};
list.addEventListener("change", updateReq);
updateReq();

// 3. 計算
const tbody = $("lines").querySelector("tbody") as HTMLTableSectionElement;
function addRow(amount = "", rate = "10") {
  const tr = document.createElement("tr");
  tr.innerHTML = `<td><input type="number" class="amt" min="0" step="1" inputmode="numeric" aria-label="金額"></td>
  <td><select class="rate" aria-label="税率"><option value="10">10%</option><option value="8">8%(軽減)</option></select></td>
  <td><button type="button" class="del" aria-label="行を削除">×</button></td>`;
  (tr.querySelector(".amt") as HTMLInputElement).value = amount;
  (tr.querySelector(".rate") as HTMLSelectElement).value = rate;
  tbody.appendChild(tr);
}
function recalc() {
  const lines: Line[] = [];
  let invalid = 0;
  tbody.querySelectorAll("tr").forEach((tr) => {
    const raw = (tr.querySelector(".amt") as HTMLInputElement).value;
    const n = Number(raw);
    const input = tr.querySelector(".amt") as HTMLInputElement;
    const bad = raw !== "" && !(Number.isInteger(n) && n >= 0 && n <= 999_999_999_999);
    input.setAttribute("aria-invalid", String(bad));
    if (bad) invalid++;
    else if (raw !== "") lines.push({ amount: n, rate: Number((tr.querySelector(".rate") as HTMLSelectElement).value) as 10 | 8 });
  });
  const w = $("calcwarn");
  w.textContent = invalid ? `⚠ ${invalid}行は「0〜999,999,999,999の整数」ではないため集計から除外しています。` : "";
  const res = summarize(lines, ($("mode") as HTMLSelectElement).value as "excl" | "incl", ($("round") as HTMLSelectElement).value as Rounding);
  const body = $("sum").querySelector("tbody") as HTMLTableSectionElement;
  body.innerHTML = "";
  const yen = (n: number) => n.toLocaleString("ja-JP") + "円";
  for (const r of res) {
    const tr = document.createElement("tr");
    [`${r.rate}%`, yen(r.base), yen(r.tax), yen(r.total)].forEach((t) => {
      const td = document.createElement("td"); td.textContent = t; tr.appendChild(td);
    });
    body.appendChild(tr);
  }
  if (res.length > 1) {
    const tr = document.createElement("tr");
    ["合計", yen(res.reduce((a, r) => a + r.base, 0)), yen(res.reduce((a, r) => a + r.tax, 0)), yen(res.reduce((a, r) => a + r.total, 0))]
      .forEach((t) => { const td = document.createElement("td"); td.textContent = t; tr.appendChild(td); });
    tr.className = "total"; body.appendChild(tr);
  }
}
$("add").addEventListener("click", () => { addRow(); });
tbody.addEventListener("input", recalc);
tbody.addEventListener("click", (e) => {
  if ((e.target as HTMLElement).classList.contains("del")) { (e.target as HTMLElement).closest("tr")?.remove(); recalc(); }
});
$("mode").addEventListener("change", recalc);
$("round").addEventListener("change", recalc);
addRow(); addRow();
recalc();
