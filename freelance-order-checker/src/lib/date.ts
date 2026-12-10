/** 日付は "YYYY-MM-DD" 文字列で扱い、UTC基準で計算してタイムゾーン差を排除する */
export function parseDate(s: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return dt;
}
export function fmt(d: Date): string {
  return d.toISOString().slice(0, 10);
}
export function addDays(s: string, n: number): string {
  const d = parseDate(s);
  if (!d) throw new Error("invalid date: " + s);
  d.setUTCDate(d.getUTCDate() + n);
  return fmt(d);
}
export function diffDays(from: string, to: string): number {
  const a = parseDate(from), b = parseDate(to);
  if (!a || !b) throw new Error("invalid date");
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}
export function endOfMonth(y: number, m: number): string {
  return fmt(new Date(Date.UTC(y, m, 0)));
}
