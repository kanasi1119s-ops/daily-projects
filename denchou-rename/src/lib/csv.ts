import { type Entry, formatDate } from "./namer";

/** CSVインジェクション対策: 先頭が = + - @ タブ CR のセルは ' を前置 */
export function csvCell(v: string | number | null): string {
  let s = v === null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  if (/[",\r\n]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
  return s;
}

/** 索引簿CSV（Excel向けにBOM付きUTF-8、CRLF） */
export function buildIndexCsv(entries: Entry[], names: (string | null)[]): string {
  const head = ["取引年月日", "取引先", "取引金額", "書類種別", "保存ファイル名", "元のファイル名"];
  const rows = entries.map((e, i) =>
    [formatDate(e.date), e.partner, e.amount, e.docType, names[i] ?? "", e.originalName].map(csvCell).join(","),
  );
  return "\uFEFF" + [head.join(","), ...rows].join("\r\n") + "\r\n";
}
