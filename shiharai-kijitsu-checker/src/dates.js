// 日付は時差の影響を避けるため「UTCの0時」からの日数（整数）で扱う。
const DAY = 86400000;

export function parseDate(text) {
  if (text == null) return null;
  const s = String(text).normalize('NFKC').trim();
  const m = s.match(/^(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})日?$/) || s.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = Date.UTC(y, mo - 1, d);
  const c = new Date(t);
  if (c.getUTCFullYear() !== y || c.getUTCMonth() !== mo - 1 || c.getUTCDate() !== d) return null;
  return t / DAY;
}

export function formatDate(n) {
  return new Date(n * DAY).toISOString().slice(0, 10);
}

export function weekday(n) {
  return new Date(n * DAY).getUTCDay();
}

/** 「受領後2か月以内」の末日。応当日がない月は、その月の末日。 */
export function twoMonthLimit(n) {
  const c = new Date(n * DAY);
  const y = c.getUTCFullYear();
  const m = c.getUTCMonth();
  const d = c.getUTCDate();
  const last = new Date(Date.UTC(y, m + 3, 0)).getUTCDate();
  if (d > last) return Date.UTC(y, m + 2, last) / DAY;
  return Date.UTC(y, m + 2, d) / DAY - 1;
}
