// 日付はすべて「1970-01-01からの日数」で扱う（タイムゾーンのずれを避けるため）
const MS = 86_400_000;
const WEEK = ['日', '月', '火', '水', '木', '金', '土'];

export function parseDay(s: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (y < 2000 || y > 2100) return null;
  const t = Date.UTC(y, mo - 1, d);
  const back = new Date(t);
  if (back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) return null;
  return t / MS;
}

export function toIso(day: number): string {
  return new Date(day * MS).toISOString().slice(0, 10);
}

export function weekday(day: number): number {
  return new Date(day * MS).getUTCDay();
}

export function formatDay(day: number): string {
  const d = new Date(day * MS);
  return `${d.getUTCMonth() + 1}月${d.getUTCDate()}日(${WEEK[d.getUTCDay()]})`;
}
