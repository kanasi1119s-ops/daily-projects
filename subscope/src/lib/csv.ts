import { CATEGORIES } from "./types";
import type { Status, Subscription } from "./types";
import { parseDate } from "./dates";

const HEADER = ["name", "price", "intervalUnit", "intervalCount", "anchorDate", "category", "status", "trialEnd", "memo"];

/** CSVインジェクション対策: 表計算ソフトで式として解釈される先頭文字を無害化 */
function safe(v: string): string {
  return /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
}
function cell(v: string): string {
  const t = safe(v);
  return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}

export function toCsv(subs: Subscription[]): string {
  const rows = subs.map((s) =>
    [s.name, String(s.price), s.intervalUnit, String(s.intervalCount), s.anchorDate, s.category, s.status, s.trialEnd ?? "", s.memo ?? ""].map(cell).join(","),
  );
  return "\ufeff" + [HEADER.join(","), ...rows].join("\r\n") + "\r\n";
}

export function parseCsv(text: string): string[][] {
  const t = text.replace(/^\ufeff/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = "";
  let inQ = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (inQ) {
      if (c === '"') {
        if (t[i + 1] === '"') {
          cur += '"';
          i++;
        } else inQ = false;
      } else cur += c;
    } else if (c === '"') inQ = true;
    else if (c === ",") {
      row.push(cur);
      cur = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && t[i + 1] === "\n") i++;
      row.push(cur);
      cur = "";
      if (row.some((x) => x !== "")) rows.push(row);
      row = [];
    } else cur += c;
  }
  row.push(cur);
  if (row.some((x) => x !== "")) rows.push(row);
  return rows;
}

const STATUSES: Status[] = ["active", "trial", "considering", "cancelled"];
const UNITS = ["week", "month", "year"] as const;

export interface ImportResult {
  items: Subscription[];
  errors: string[];
}

export function fromCsv(text: string, newId: () => string): ImportResult {
  const rows = parseCsv(text);
  const errors: string[] = [];
  const items: Subscription[] = [];
  if (rows.length === 0) return { items, errors: ["CSVが空です"] };
  const head = rows[0].map((h) => h.trim());
  const idx = (k: string) => head.indexOf(k);
  for (const k of ["name", "price", "intervalUnit", "intervalCount", "anchorDate"]) {
    if (idx(k) < 0) return { items, errors: [`必須列がありません: ${k}`] };
  }
  const get = (r: string[], k: string) => (idx(k) >= 0 ? (r[idx(k)] ?? "").trim() : "");
  rows.slice(1).forEach((r, i) => {
    const line = i + 2;
    const name = get(r, "name").replace(/^'(?=[=+\-@])/, "");
    const price = Number(get(r, "price"));
    const unit = get(r, "intervalUnit") as (typeof UNITS)[number];
    const count = Number(get(r, "intervalCount"));
    const anchor = get(r, "anchorDate");
    const status = (get(r, "status") || "active") as Status;
    const trialEnd = get(r, "trialEnd");
    if (!name) return void errors.push(`${line}行目: 名前が空です`);
    if (!Number.isFinite(price) || price < 0 || price > 100_000_000) return void errors.push(`${line}行目: 金額が不正です`);
    if (!UNITS.includes(unit)) return void errors.push(`${line}行目: intervalUnit は week/month/year のいずれか`);
    if (!Number.isInteger(count) || count < 1 || count > 120) return void errors.push(`${line}行目: intervalCount は1〜120の整数`);
    if (!parseDate(anchor)) return void errors.push(`${line}行目: anchorDate は YYYY-MM-DD 形式`);
    if (!STATUSES.includes(status)) return void errors.push(`${line}行目: status が不正です`);
    if (trialEnd && !parseDate(trialEnd)) return void errors.push(`${line}行目: trialEnd は YYYY-MM-DD 形式`);
    const category = get(r, "category");
    items.push({
      id: newId(),
      name,
      price: Math.round(price),
      intervalUnit: unit,
      intervalCount: count,
      anchorDate: anchor,
      category: CATEGORIES.includes(category) ? category : "その他",
      status,
      trialEnd: trialEnd || undefined,
      memo: get(r, "memo") || undefined,
    });
  });
  return { items, errors };
}
