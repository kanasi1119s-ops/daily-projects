/** ファイル名などの文字列から取引日・金額を推測する純粋関数群 */

export function toHalfWidth(s: string): string {
  return s
    .replace(/[０-９Ａ-Ｚａ-ｚ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[，]/g, ",")
    .replace(/[．]/g, ".")
    .replace(/[－ー−]/g, "-")
    .replace(/　/g, " ");
}

const ERA_BASE: Record<string, number> = { R: 2018, H: 1988, S: 1925, 令和: 2018, 平成: 1988, 昭和: 1925 };

function validYmd(y: number, m: number, d: number): boolean {
  if (y < 1990 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** 日付を YYYYMMDD で返す。見つからなければ null */
export function guessDate(raw: string): string | null {
  const s = toHalfWidth(raw);
  const out = (y: number, m: number, d: number) =>
    validYmd(y, m, d) ? `${y}${String(m).padStart(2, "0")}${String(d).padStart(2, "0")}` : null;
  let m: RegExpMatchArray | null;
  // 和暦 令和8年12月19日 / R8.12.19
  m = s.match(/(令和|平成|昭和)\s*(\d{1,2}|元)\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日?/);
  if (m) {
    const n = m[2] === "元" ? 1 : Number(m[2]);
    const r = out(ERA_BASE[m[1]] + n, Number(m[3]), Number(m[4]));
    if (r) return r;
  }
  m = s.match(/(?<![A-Za-z])([RHS])\s?(\d{1,2})[.\-/_](\d{1,2})[.\-/_](\d{1,2})(?!\d)/);
  if (m) {
    const r = out(ERA_BASE[m[1]] + Number(m[2]), Number(m[3]), Number(m[4]));
    if (r) return r;
  }
  // 2026年12月19日 / 2026-12-19 / 2026.12.19 / 2026_12_19
  m = s.match(/(?<!\d)(\d{4})\s*[年\-./_]\s*(\d{1,2})\s*[月\-./_]\s*(\d{1,2})\s*日?(?!\d)/);
  if (m) {
    const r = out(Number(m[1]), Number(m[2]), Number(m[3]));
    if (r) return r;
  }
  // 20261219
  m = s.match(/(?<!\d)(\d{4})(\d{2})(\d{2})(?!\d)/);
  if (m) {
    const r = out(Number(m[1]), Number(m[2]), Number(m[3]));
    if (r) return r;
  }
  return null;
}

/** 金額（円・整数）を推測。¥/円/JPY が付いたものを優先。見つからなければ null */
export function guessAmount(raw: string): number | null {
  const s = toHalfWidth(raw);
  const withMark =
    s.match(/[¥￥]\s*(\d{1,3}(?:,\d{3})+|\d+)/) ||
    s.match(/(\d{1,3}(?:,\d{3})+|\d+)\s*円/) ||
    s.match(/(\d{1,3}(?:,\d{3})+|\d+)\s*JPY/i);
  if (withMark) return Number(withMark[1].replace(/,/g, ""));
  return null;
}

/** 金額入力文字列（全角・カンマ・¥・円対応）を整数に。不正なら null */
export function parseAmountInput(raw: string): number | null {
  const s = toHalfWidth(raw).replace(/[¥￥円,\s]/g, "");
  if (!/^\d+$/.test(s)) return null;
  const n = Number(s);
  return Number.isSafeInteger(n) ? n : null;
}

/** 日付入力（YYYYMMDD / YYYY-MM-DD / 和暦など）を YYYYMMDD に。不正なら null */
export function normalizeDateInput(raw: string): string | null {
  return guessDate(raw.trim());
}
