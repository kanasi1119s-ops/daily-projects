import { toHalfWidth } from "./parse";

export type DocType = "" | "請求書" | "領収書" | "見積書" | "納品書" | "契約書" | "注文書" | "その他";
export const DOC_TYPES: DocType[] = ["", "請求書", "領収書", "見積書", "納品書", "契約書", "注文書", "その他"];

export interface Entry {
  id: number;
  originalName: string;
  date: string; // YYYYMMDD or ""
  partner: string;
  amount: number | null;
  docType: DocType;
}

export interface NameOptions {
  includeDocType: boolean;
  separator: string; // "_" など
  maxPartnerLength: number;
}

export const DEFAULT_OPTIONS: NameOptions = { includeDocType: true, separator: "_", maxPartnerLength: 30 };

const FORBIDDEN = /[\\/:*?"<>|\u0000-\u001f]/g;

export function sanitizePart(s: string, maxLen = 60): string {
  let t = toHalfWidth(s).normalize("NFC").replace(FORBIDDEN, "").replace(/\s+/g, "").replace(/^\.+/, "");
  const chars = Array.from(t);
  if (chars.length > maxLen) t = chars.slice(0, maxLen).join("");
  return t;
}

export function splitExt(name: string): { base: string; ext: string } {
  const i = name.lastIndexOf(".");
  if (i <= 0 || i === name.length - 1) return { base: name, ext: "" };
  return { base: name.slice(0, i), ext: name.slice(i).toLowerCase() };
}

/** 必須項目が欠けているときは欠けた項目名を返す */
export function missingFields(e: Entry): string[] {
  const m: string[] = [];
  if (!/^\d{8}$/.test(e.date)) m.push("取引日");
  if (!sanitizePart(e.partner)) m.push("取引先");
  if (e.amount === null) m.push("金額");
  return m;
}

export function buildName(e: Entry, opt: NameOptions = DEFAULT_OPTIONS): string | null {
  if (missingFields(e).length) return null;
  const sep = sanitizePart(opt.separator, 3) || "_";
  const parts = [e.date, sanitizePart(e.partner, opt.maxPartnerLength), String(e.amount)];
  if (opt.includeDocType && e.docType) parts.push(sanitizePart(e.docType));
  const { ext } = splitExt(e.originalName);
  const safeExt = ext.replace(FORBIDDEN, "").replace(/[\s.]+$/g, "").slice(0, 12);
  return parts.join(sep) + safeExt;
}

/** 重複名に _2, _3 … を付与。確定できない（欠落）エントリは null のまま */
export function resolveNames(entries: Entry[], opt: NameOptions = DEFAULT_OPTIONS): (string | null)[] {
  const used = new Map<string, number>();
  return entries.map((e) => {
    const n = buildName(e, opt);
    if (n === null) return null;
    const key = n.toLowerCase();
    const c = (used.get(key) ?? 0) + 1;
    used.set(key, c);
    if (c === 1) return n;
    const { base, ext } = splitExt(n);
    return `${base}_${c}${ext}`;
  });
}

export function formatDate(d: string): string {
  return /^\d{8}$/.test(d) ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}` : "";
}

/** 連番が付与される前の名前が重複している行のインデックス（二重計上の疑い） */
export function findDuplicates(entries: Entry[], opt: NameOptions = DEFAULT_OPTIONS): Set<number> {
  const seen = new Map<string, number[]>();
  entries.forEach((e, i) => {
    const n = buildName(e, opt);
    if (n) seen.set(n.toLowerCase(), [...(seen.get(n.toLowerCase()) ?? []), i]);
  });
  const out = new Set<number>();
  for (const v of seen.values()) if (v.length > 1) v.forEach((i) => out.add(i));
  return out;
}
