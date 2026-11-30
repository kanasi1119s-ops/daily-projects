/** 日付は "YYYY-MM-DD" 文字列で扱い、UTC基準で加減算してタイムゾーンずれを避ける。 */
export function parseYmd(s: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) return null;
  return d;
}
export function fmtYmd(d: Date): string {
  return d.toISOString().slice(0, 10);
}
export function addDays(ymd: string, n: number): string {
  const d = parseYmd(ymd);
  if (!d) throw new Error('invalid date: ' + ymd);
  d.setUTCDate(d.getUTCDate() + n);
  return fmtYmd(d);
}
export function diffDays(a: string, b: string): number {
  const da = parseYmd(a), db = parseYmd(b);
  if (!da || !db) throw new Error('invalid date');
  return Math.round((da.getTime() - db.getTime()) / 86400000);
}
const WD = ['日', '月', '火', '水', '木', '金', '土'];
export function label(ymd: string): string {
  const d = parseYmd(ymd)!;
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}(${WD[d.getUTCDay()]})`;
}
export function todayLocal(): string {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
}
