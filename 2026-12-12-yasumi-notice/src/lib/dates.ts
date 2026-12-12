/** 日付は "YYYY-MM-DD" 文字列で扱い、UTC換算で計算してタイムゾーン差を排除する。 */
const WD = ['日', '月', '火', '水', '木', '金', '土'];

export function parseDate(s: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s ?? '');
  if (!m) return null;
  const y = +m[1], mo = +m[2], d = +m[3];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return dt;
}

export function toISO(dt: Date): string {
  return dt.toISOString().slice(0, 10);
}

export function addDays(s: string, n: number): string {
  const dt = parseDate(s);
  if (!dt) throw new Error(`invalid date: ${s}`);
  dt.setUTCDate(dt.getUTCDate() + n);
  return toISO(dt);
}

export function diffDays(a: string, b: string): number {
  const da = parseDate(a), db = parseDate(b);
  if (!da || !db) throw new Error('invalid date');
  return Math.round((db.getTime() - da.getTime()) / 86400000);
}

/** 例: 12月29日(月)。baseYearと年が異なる場合は 2027年1月4日(月) の形式。 */
export function formatJa(s: string, baseYear?: number): string {
  const dt = parseDate(s);
  if (!dt) return '';
  const y = dt.getUTCFullYear();
  const head = baseYear !== undefined && y !== baseYear ? `${y}年` : '';
  return `${head}${dt.getUTCMonth() + 1}月${dt.getUTCDate()}日(${WD[dt.getUTCDay()]})`;
}

export function yearOf(s: string): number | undefined {
  return parseDate(s)?.getUTCFullYear();
}

export interface Preset { id: string; label: string; name: string; closeStart: (y: number) => string; reopen: (y: number) => string }
const p2 = (n: number) => String(n).padStart(2, '0');
const iso = (y: number, m: number, d: number) => `${y}-${p2(m)}-${p2(d)}`;

/** あくまで「よくある例」。自社の営業カレンダーに合わせて必ず編集すること。 */
export const PRESETS: Preset[] = [
  { id: 'nenmatsu', name: '年末年始', label: '年末年始(12/29〜1/3休業の例)', closeStart: (y) => iso(y, 12, 29), reopen: (y) => iso(y + 1, 1, 4) },
  { id: 'gw', name: 'ゴールデンウィーク', label: 'ゴールデンウィーク(5/3〜5/6休業の例)', closeStart: (y) => iso(y, 5, 3), reopen: (y) => iso(y, 5, 7) },
  { id: 'obon', name: 'お盆', label: 'お盆(8/13〜8/16休業の例)', closeStart: (y) => iso(y, 8, 13), reopen: (y) => iso(y, 8, 17) },
];
