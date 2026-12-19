import "./style.css";
import { guessAmount, guessDate, normalizeDateInput, parseAmountInput } from "./lib/parse";
import { DOC_TYPES, type DocType, type Entry, type NameOptions, formatDate, findDuplicates, missingFields, resolveNames, splitExt } from "./lib/namer";
import { buildIndexCsv } from "./lib/csv";
import { buildZip } from "./lib/zip";

const MAX_FILES = 500;
const MAX_TOTAL_BYTES = 500 * 1024 * 1024;

interface Row { entry: Entry; file: File }
let rows: Row[] = [];
let nextId = 1;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const tbl = $<HTMLTableElement>("tbl"), tbody = tbl.querySelector("tbody")!;
const msg = $("msg");

function say(t: string, err = false) { msg.textContent = t; msg.className = err ? "err" : ""; }

function opts(): NameOptions {
  return { includeDocType: $<HTMLInputElement>("useType").checked, separator: $<HTMLSelectElement>("sep").value, maxPartnerLength: 30 };
}

function guessType(name: string): DocType {
  for (const t of ["請求書", "領収書", "見積書", "納品書", "契約書", "注文書"] as const) if (name.includes(t)) return t;
  return "";
}

function addFiles(list: FileList | File[]) {
  const incoming = Array.from(list);
  let total = rows.reduce((a, r) => a + r.file.size, 0);
  let skipped = 0;
  for (const f of incoming) {
    if (rows.length >= MAX_FILES || total + f.size > MAX_TOTAL_BYTES) { skipped++; continue; }
    total += f.size;
    const base = splitExt(f.name).base;
    rows.push({ file: f, entry: { id: nextId++, originalName: f.name, date: guessDate(base) ?? "", partner: "", amount: guessAmount(base), docType: guessType(base) } });
  }
  say(skipped ? `${skipped}件は上限（${MAX_FILES}件 / 合計500MB）のため追加しませんでした。` : "", skipped > 0);
  render();
}

function render() {
  const names = resolveNames(rows.map((r) => r.entry), opts());
  const dups = findDuplicates(rows.map((r) => r.entry), opts());
  tbl.hidden = rows.length === 0;
  $("actions").hidden = rows.length === 0;
  tbody.textContent = "";
  rows.forEach((r, i) => {
    const e = r.entry;
    const tr = document.createElement("tr");
    const td = (cls = "") => { const c = document.createElement("td"); if (cls) c.className = cls; tr.append(c); return c; };
    const orig = td("orig"); orig.textContent = e.originalName;
    const mk = (value: string, label: string, onCommit: (v: string) => void, valid: boolean, type = "text") => {
      const inp = document.createElement("input");
      inp.type = type; inp.value = value; inp.setAttribute("aria-label", `${label}（${e.originalName}）`);
      if (!valid) inp.classList.add("invalid");
      inp.addEventListener("change", () => { say(""); onCommit(inp.value); render(); });
      return inp;
    };
    td().append(mk(formatDate(e.date), "取引日", (v) => { e.date = v.trim() === "" ? "" : normalizeDateInput(v) ?? "INVALID"; if (e.date === "INVALID") { e.date = ""; say("取引日の形式が正しくありません（例: 2026-12-19, 20261219, 令和8年12月19日）", true); } }, /^\d{8}$/.test(e.date)));
    td().append(mk(e.partner, "取引先", (v) => { e.partner = v.trim(); }, missingFields(e).indexOf("取引先") < 0));
    td().append(mk(e.amount === null ? "" : String(e.amount), "金額", (v) => { e.amount = v.trim() === "" ? null : parseAmountInput(v); if (v.trim() !== "" && e.amount === null) say("金額は0以上の整数で入力してください", true); }, e.amount !== null));
    const sel = document.createElement("select");
    sel.setAttribute("aria-label", `書類種別（${e.originalName}）`);
    for (const t of DOC_TYPES) { const o = document.createElement("option"); o.value = t; o.textContent = t || "（なし）"; sel.append(o); }
    sel.value = e.docType;
    sel.addEventListener("change", () => { e.docType = sel.value as DocType; render(); });
    td().append(sel);
    const nn = td("new");
    if (names[i]) { nn.textContent = names[i]!; if (dups.has(i)) { nn.textContent += "　⚠ 同名の行あり（二重計上でないか確認。連番を付与します）"; nn.classList.add("bad"); } } else { nn.textContent = "未確定: " + missingFields(e).join("・") + "を入力"; nn.classList.add("bad"); }
    const del = document.createElement("button"); del.type = "button"; del.textContent = "削除"; del.setAttribute("aria-label", `${e.originalName} を一覧から削除`);
    del.addEventListener("click", () => { rows = rows.filter((x) => x !== r); render(); });
    td().append(del);
    tbody.append(tr);
  });
  const ok = names.filter((n) => n).length;
  $("summary").textContent = rows.length ? `${rows.length}件中 ${ok}件が確定、${rows.length - ok}件が未確定（未確定のファイルはZIPに含まれません）${dups.size ? `／⚠ 同名になる行が${dups.size}件あります` : ""}` : "";
  ($("dlZip") as HTMLButtonElement).disabled = ok === 0;
}

function download(blob: Blob, name: string) {
  const a = document.createElement("a");
  const url = URL.createObjectURL(blob);
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function stamp() { const d = new Date(); return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`; }

$("dlCsv").addEventListener("click", () => {
  const names = resolveNames(rows.map((r) => r.entry), opts());
  const idx = rows.map((_, i) => i).filter((i) => names[i]);
  if (!idx.length) return say("確定済みの行がありません。", true);
  const csv = buildIndexCsv(idx.map((i) => rows[i].entry), idx.map((i) => names[i]));
  download(new Blob([csv], { type: "text/csv;charset=utf-8" }), `索引簿_${stamp()}.csv`);
});

$("dlZip").addEventListener("click", async () => {
  const names = resolveNames(rows.map((r) => r.entry), opts());
  const idx = rows.map((_, i) => i).filter((i) => names[i]);
  if (!idx.length) return say("確定済みの行がありません。", true);
  try {
    say("ZIPを作成中…");
    const files = [];
    for (const i of idx) files.push({ name: names[i]!, data: new Uint8Array(await rows[i].file.arrayBuffer()), date: new Date(rows[i].file.lastModified) });
    const csv = buildIndexCsv(idx.map((i) => rows[i].entry), idx.map((i) => names[i]));
    files.push({ name: "索引簿.csv", data: new TextEncoder().encode(csv) });
    download(new Blob([buildZip(files) as BlobPart], { type: "application/zip" }), `電帳リネーム_${stamp()}.zip`);
    say(`${idx.length}件をZIPにまとめました。内容を確認のうえ保存してください。`);
  } catch (err) {
    say("ZIPの作成に失敗しました: " + (err instanceof Error ? err.message : String(err)), true);
  }
});

$("clear").addEventListener("click", () => { rows = []; say(""); render(); });
$("bulkApply").addEventListener("click", () => { const v = $<HTMLInputElement>("bulkPartner").value.trim(); if (!v) return; rows.forEach((r) => (r.entry.partner = v)); render(); });
$("sep").addEventListener("change", render);
$("useType").addEventListener("change", render);

const drop = $("drop"), picker = $<HTMLInputElement>("picker");
drop.addEventListener("click", () => picker.click());
drop.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); picker.click(); } });
picker.addEventListener("change", () => { if (picker.files) addFiles(picker.files); picker.value = ""; });
drop.addEventListener("dragover", (ev) => { ev.preventDefault(); drop.classList.add("over"); });
drop.addEventListener("dragleave", () => drop.classList.remove("over"));
drop.addEventListener("drop", (ev) => { ev.preventDefault(); drop.classList.remove("over"); if (ev.dataTransfer?.files) addFiles(ev.dataTransfer.files); });
render();
