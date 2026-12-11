/** 日付はすべて "YYYY-MM-DD" 文字列で扱い、UTC計算でタイムゾーンずれを避ける */

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function parseDate(s: string): Date | null {
  if (!DATE_RE.test(s)) return null;
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return dt;
}

export function formatDate(dt: Date): string {
  const y = dt.getUTCFullYear().toString().padStart(4, "0");
  const m = (dt.getUTCMonth() + 1).toString().padStart(2, "0");
  const d = dt.getUTCDate().toString().padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function todayStr(now: Date = new Date()): string {
  const y = now.getFullYear().toString().padStart(4, "0");
  const m = (now.getMonth() + 1).toString().padStart(2, "0");
  const d = now.getDate().toString().padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDays(s: string, days: number): string {
  const dt = parseDate(s);
  if (!dt) throw new Error(`invalid date: ${s}`);
  dt.setUTCDate(dt.getUTCDate() + days);
  return formatDate(dt);
}

/** 月加算。存在しない日は月末に丸める(1/31 + 1ヶ月 = 2/28) */
export function addMonths(s: string, months: number): string {
  const dt = parseDate(s);
  if (!dt) throw new Error(`invalid date: ${s}`);
  const day = dt.getUTCDate();
  const target = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(day, lastDay));
  return formatDate(target);
}

export function diffDays(a: string, b: string): number {
  const da = parseDate(a);
  const db = parseDate(b);
  if (!da || !db) throw new Error("invalid date");
  return Math.round((db.getTime() - da.getTime()) / 86400000);
}
