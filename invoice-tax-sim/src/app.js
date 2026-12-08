import { compare, DEEMED_RATIOS } from "./calc.js";
import { checkInvoice, REQUIRED_FIELDS } from "./checker.js";

const $ = (id) => document.getElementById(id);
const fmt = (n) => n.toLocaleString("ja-JP") + " 円";

function initCategories() {
  const sel = $("category");
  for (const [k, v] of Object.entries(DEEMED_RATIOS)) {
    const o = document.createElement("option");
    o.value = k;
    o.textContent = `${v.label}（${v.ratio * 100}%）`;
    sel.appendChild(o);
  }
  sel.value = "5";
}

function renderSim() {
  const out = $("sim-result");
  const err = $("sim-error");
  err.textContent = "";
  try {
    const val = (id) => ($(id).value === "" ? 0 : Number($(id).value));
    const r = compare(
      { sales10: val("sales10"), sales8: val("sales8"), purchases10: val("purchases10"), purchases8: val("purchases8") },
      { deemedCategory: Number($("category").value), includeThirty: $("thirty").checked }
    );
    out.innerHTML = "";
    const head = document.createElement("p");
    head.textContent = `売上に係る消費税額（概算）: ${fmt(r.sales)} ／ 仕入に係る消費税額（概算）: ${fmt(r.purchases)}`;
    out.appendChild(head);
    const table = document.createElement("table");
    table.innerHTML = "<thead><tr><th>方式</th><th>納税額（概算）</th><th>計算式</th></tr></thead>";
    const tb = document.createElement("tbody");
    for (const m of r.methods) {
      const tr = document.createElement("tr");
      if (m.key === r.cheapest) tr.className = "best";
      for (const t of [m.label + (m.key === r.cheapest ? " ★最小" : ""), m.tax < 0 ? `還付 ${fmt(-m.tax)}` : fmt(m.tax), m.note]) {
        const td = document.createElement("td");
        td.textContent = t;
        tr.appendChild(td);
      }
      tb.appendChild(tr);
    }
    table.appendChild(tb);
    out.appendChild(table);
  } catch (e) {
    out.innerHTML = "";
    err.textContent = e.message;
  }
}

function initChecker() {
  const box = $("fields");
  for (const f of REQUIRED_FIELDS) {
    const wrap = document.createElement("label");
    wrap.textContent = f.label;
    const input = document.createElement("input");
    input.type = "text";
    input.id = "f-" + f.key;
    wrap.appendChild(input);
    box.appendChild(wrap);
  }
  $("check-btn").addEventListener("click", () => {
    const values = {};
    for (const f of REQUIRED_FIELDS) values[f.key] = $("f-" + f.key).value;
    const { results, allOk } = checkInvoice(values);
    const ul = $("check-result");
    ul.innerHTML = "";
    for (const r of results) {
      const li = document.createElement("li");
      li.className = r.ok ? "ok" : "ng";
      li.textContent = `${r.ok ? "✔" : "✘"} ${r.label}：${r.message}`;
      ul.appendChild(li);
    }
    $("check-summary").textContent = allOk ? "必須項目はすべて記載されています。" : "未記載・不備の項目があります。";
  });
}

initCategories();
initChecker();
for (const id of ["sales10", "sales8", "purchases10", "purchases8", "category", "thirty"]) {
  $(id).addEventListener("input", renderSim);
}
renderSim();
