import { checkPayment, latestPaymentDate, monthEndCycleTable } from "./lib/payment";
import { judge } from "./lib/applicability";
import { CASH_METHODS, OrderInput, renderOrder, validateOrder } from "./lib/order";
import { OBLIGATIONS, PROHIBITED, CheckItem, score } from "./lib/checklist";

const app = document.getElementById("app")!;
const tabsEl = document.getElementById("tabs")!;
const TABS = ["order:取引条件明示書", "pay:60日チェック", "judge:対象判定", "self:セルフチェック"];
let current = "order";

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const val = (id: string) => $<HTMLInputElement>(id).value;

function renderTabs() {
  tabsEl.innerHTML = TABS.map((t) => { const [k, l] = t.split(":"); return `<button role="tab" data-k="${k}" aria-selected="${k === current}">${l}</button>`; }).join("");
  tabsEl.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { current = b.dataset.k!; show(); }));
}
function show() { renderTabs(); ({ order: viewOrder, pay: viewPay, judge: viewJudge, self: viewSelf } as Record<string, () => void>)[current](); }

function viewOrder() {
  app.innerHTML = `<div class="card noprint"><h2>取引条件明示書メーカー</h2>
  <label for="clientName">発注事業者の名称</label><input id="clientName">
  <label for="freelancerName">受注者(フリーランス)の名称</label><input id="freelancerName">
  <div class="row"><div><label for="orderDate">業務委託をした日</label><input id="orderDate" type="date"></div>
  <div><label for="deliveryDate">給付の受領日(役務提供日)</label><input id="deliveryDate" type="date"></div></div>
  <label for="work">給付の内容(業務内容)</label><textarea id="work" rows="3"></textarea>
  <label for="place">受領・提供の場所</label><input id="place">
  <label class="chk"><input type="checkbox" id="inspection">検査を行う</label>
  <div id="insp" hidden><label for="inspectionDate">検査完了日</label><input id="inspectionDate" type="date"></div>
  <div class="row"><div><label for="fee">報酬額(円・数字)</label><input id="fee" inputmode="numeric"></div>
  <div><label for="tax">税区分</label><select id="tax"><option>税込</option><option>税別</option></select></div></div>
  <label for="dueDate">報酬の支払期日</label><input id="dueDate" type="date">
  <label for="payMethod">支払方法</label><select id="payMethod">${[...["銀行振込","現金","口座振替"], "その他(現金以外)"].map((m) => `<option>${m}</option>`).join("")}</select>
  <div id="nc" hidden><label for="nonCashDetail">現金以外の支払方法の内容</label><input id="nonCashDetail"></div>
  <button class="primary" id="gen">明示書を作成</button></div><div id="out" aria-live="polite"></div>`;
  $("inspection").addEventListener("change", () => { $("insp").hidden = !$<HTMLInputElement>("inspection").checked; });
  $("payMethod").addEventListener("change", () => { $("nc").hidden = CASH_METHODS.includes(val("payMethod")); });
  $("gen").addEventListener("click", () => {
    const o: OrderInput = { clientName: val("clientName"), freelancerName: val("freelancerName"), orderDate: val("orderDate"), work: val("work"), deliveryDate: val("deliveryDate"), place: val("place"), inspection: $<HTMLInputElement>("inspection").checked, inspectionDate: val("inspectionDate"), fee: val("fee"), feeIncludesTax: val("tax") as "税込" | "税別", dueDate: val("dueDate"), payMethod: val("payMethod"), nonCashDetail: val("nonCashDetail") };
    const errs = validateOrder(o);
    const out = $("out");
    if (errs.length) { out.innerHTML = `<div class="card"><p class="ng">修正が必要です</p><ul>${errs.map((e) => `<li>${esc(e)}</li>`).join("")}</ul></div>`; return; }
    out.innerHTML = `<div class="card"><p class="ok">必須項目は揃っています</p><pre id="txt">${esc(renderOrder(o))}</pre><button class="primary" id="copy">コピー</button> <button class="primary" id="print">印刷</button><p class="hint">書面・メール等で受注者に明示してください。内容の最終確認は発注者ご自身で行ってください。</p></div>`;
    $("copy").addEventListener("click", () => { navigator.clipboard?.writeText($("txt").textContent ?? "").then(() => { $("copy").textContent = "コピーしました"; }, () => { $("copy").textContent = "コピー失敗(手動で選択してください)"; }); });
    $("print").addEventListener("click", () => window.print());
  });
}

function viewPay() {
  const year = new Date().getFullYear();
  app.innerHTML = `<div class="card"><h2>報酬支払期日 60日チェック</h2>
  <p class="hint">受領日を1日目として60日目までを「安全側」の上限として判定します。</p>
  <div class="row"><div><label for="r">受領日</label><input id="r" type="date"></div><div><label for="d">支払期日(予定)</label><input id="d" type="date"></div></div>
  <button class="primary" id="go">判定</button><div id="res"></div></div>
  <div class="card"><h3>月末締め・翌月末払いの試算(${year}年)</h3><p class="hint">各月の月初に受領した最悪ケースの経過日数です。締め日制度の扱いは公式情報でご確認ください。</p>
  <table><tr><th>受領(月初)</th><th>支払期日</th><th>経過日数</th><th></th></tr>${monthEndCycleTable(year).map((r) => `<tr><td>${r.worstReceipt}</td><td>${r.due}</td><td>${r.elapsed}</td><td class="${r.ok ? "ok" : "ng"}">${r.ok ? "OK" : "要注意"}</td></tr>`).join("")}</table></div>`;
  $("go").addEventListener("click", () => {
    const r = checkPayment(val("r"), val("d"));
    $("res").innerHTML = "error" in r ? `<p class="ng">${esc(r.error)}</p>` : `<p class="${r.ok ? "ok" : "ng"}">${esc(r.message)}</p><p class="hint">上限(60日目): ${latestPaymentDate(val("r"))}</p>`;
  });
}

function viewJudge() {
  app.innerHTML = `<div class="card"><h2>対象判定(目安)</h2>
  <label class="chk"><input type="checkbox" id="b2b" checked>事業者間の業務委託である</label>
  <label class="chk"><input type="checkbox" id="fe">受注側(フリーランス)は従業員を使用している</label>
  <label class="chk"><input type="checkbox" id="oe" checked>発注側は従業員を使用している(または役員が2名以上)</label>
  <label for="pm">委託期間(か月)</label><input id="pm" type="number" min="0" value="3">
  <button class="primary" id="go">判定</button><div id="res"></div></div>`;
  $("go").addEventListener("click", () => {
    const pm = Number(val("pm"));
    if (!Number.isFinite(pm) || pm < 0) { $("res").innerHTML = `<p class="ng">委託期間は0以上の数字で入力してください</p>`; return; }
    const j = judge({ isBusinessToBusiness: $<HTMLInputElement>("b2b").checked, freelanceHasEmployees: $<HTMLInputElement>("fe").checked, orderingHasEmployees: $<HTMLInputElement>("oe").checked, periodMonths: pm });
    $("res").innerHTML = `<p class="${j.applies ? "ok" : "ng"}">${j.applies ? "フリーランス法の対象となる可能性があります" : "対象外の可能性があります"}</p>${j.duties.length ? `<ul>${j.duties.map((d) => `<li>${esc(d)}</li>`).join("")}</ul>` : ""}<ul>${j.notes.map((n) => `<li class="hint">${esc(n)}</li>`).join("")}</ul>`;
  });
}

function viewSelf() {
  const list = (items: CheckItem[], name: string) => items.map((i) => `<label class="chk"><input type="checkbox" data-g="${name}" value="${i.id}">${esc(i.text)} <span class="hint">(${esc(i.hint)})</span></label>`).join("");
  app.innerHTML = `<div class="card"><h2>セルフチェック</h2><h3>発注者の義務</h3>${list(OBLIGATIONS, "o")}<h3>禁止行為に該当しないか</h3>${list(PROHIBITED, "p")}<button class="primary" id="go">結果を見る</button><div id="res"></div></div>`;
  $("go").addEventListener("click", () => {
    const checked = new Set(Array.from(app.querySelectorAll<HTMLInputElement>("input[data-g]:checked")).map((e) => e.value));
    const all = [...OBLIGATIONS, ...PROHIBITED]; const s = score(all, checked);
    $("res").innerHTML = `<p class="${s.missing.length ? "ng" : "ok"}">${s.done}/${s.total} 項目を確認済み</p>${s.missing.length ? `<ul>${s.missing.map((m) => `<li>${esc(m.text)}</li>`).join("")}</ul>` : "<p>全項目を確認済みです。</p>"}`;
  });
}

show();
