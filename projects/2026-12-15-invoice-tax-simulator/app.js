import { calculate, yen, SIMPLIFIED_RATES } from "./calc.js";
const $ = (id) => document.getElementById(id);
$("businessType").innerHTML = '<option value="">使わない</option>' +
  Object.entries(SIMPLIFIED_RATES).map(([k, v]) => `<option value="${k}">${v.label}(${v.rate * 100}%)</option>`).join("");
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
function render() {
  const g = (id) => ($(id).value === "" ? 0 : $(id).value);
  try {
    const r = calculate({ sales10: g("sales10"), sales8: g("sales8"), purchases10: g("purchases10"), purchases8: g("purchases8"),
      businessType: Number($("businessType").value) || 0, specialType: Number($("specialType").value) || 0 });
    $("err").textContent = "";
    $("out").innerHTML = "<tr><th>方式</th><th>納税額(概算)</th></tr>" + r.results.map((x) =>
      `<tr class="${x.key === r.bestKey ? "best" : ""}"><td>${esc(x.label)}${x.key === r.bestKey ? " ★最小" : ""}<div class="note">${esc(x.note)}</div></td><td>${yen(x.amount)}</td></tr>`).join("");
  } catch (e) { $("err").textContent = e.message; $("out").innerHTML = ""; }
}
$("f").addEventListener("input", render); render();
