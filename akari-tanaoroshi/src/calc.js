import { parseModel } from './parse.js';
import { DEFAULT_SETTINGS } from './data.js';

export function clampNumber(value, min, max, fallback) {
  if (value === '' || value === null || value === undefined) return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function cleanRow(input) {
  const row = input ?? {};
  const optional = (v) => {
    const n = clampNumber(v, 0, 1000, null);
    return n === null ? '' : n;
  };
  return {
    place: String(row.place ?? '').slice(0, 60),
    model: String(row.model ?? '').slice(0, 60),
    count: Math.floor(clampNumber(row.count, 0, 99999, 1)),
    hours: clampNumber(row.hours, 0, 24, 8),
    days: Math.floor(clampNumber(row.days, 0, 366, 250)),
    watts: optional(row.watts),
    ledWatts: optional(row.ledWatts),
  };
}

export function cleanSettings(input) {
  const s = input ?? {};
  return {
    yenPerKwh: clampNumber(s.yenPerKwh, 0, 1000, DEFAULT_SETTINGS.yenPerKwh),
    ledRatio: clampNumber(s.ledRatio, 0.1, 1, DEFAULT_SETTINGS.ledRatio),
  };
}

const DAY = 86400000;
export function daysUntil(date, today) {
  return Math.round((Date.parse(date + 'T00:00:00Z') - Date.parse(today + 'T00:00:00Z')) / DAY);
}

export function localToday(now = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

export function evaluate(row, settings, today) {
  const r = cleanRow(row);
  const s = cleanSettings(settings);
  const info = parseModel(r.model);
  let status = 'check';
  // 区分が判別できないものは「禁止期間」に数えず、要確認にする
  if (info.banDate && info.certainty !== 'unknown') status = info.banDate <= today ? 'banned' : 'upcoming';
  else if (info.shape === 'led') status = 'exempt';

  const watts = r.watts !== '' ? r.watts : info.watts;
  let ledWatts = null;
  let kwhSaved = null;
  let yenSaved = null;
  if (status !== 'exempt' && info.shape !== 'special' && watts !== null) {
    ledWatts = r.ledWatts !== '' ? r.ledWatts : Math.round(watts * s.ledRatio * 10) / 10;
    kwhSaved = ((watts - ledWatts) * r.count * r.hours * r.days) / 1000;
    yenSaved = Math.round(kwhSaved * s.yenPerKwh);
  }
  return {
    ...r, info, status, effectiveWatts: watts, effectiveLedWatts: ledWatts, kwhSaved, yenSaved,
    remaining: info.banDate ? daysUntil(info.banDate, today) : null,
    annualHours: r.hours * r.days,
  };
}

// 交換の優先順: 禁止済み → 期限が近い → 要確認 → LED。同順なら年間点灯時間×本数が多い順。
export function sortByPriority(items) {
  const rank = { banned: 0, upcoming: 1, check: 2, exempt: 3 };
  return [...items].sort((a, b) =>
    rank[a.status] - rank[b.status]
    || (a.info.banDate ?? '9999').localeCompare(b.info.banDate ?? '9999')
    || b.annualHours * b.count - a.annualHours * a.count);
}

export function summarize(items) {
  const total = { lamps: 0, banned: 0, upcoming: 0, check: 0, exempt: 0, unconfirmed: 0, kwhSaved: 0, yenSaved: 0 };
  for (const it of items) {
    total.lamps += it.count;
    total[it.status] += it.count;
    if (it.info.certainty !== 'confirmed' && it.status !== 'exempt') total.unconfirmed += it.count;
    total.kwhSaved += it.kwhSaved ?? 0;
    total.yenSaved += it.yenSaved ?? 0;
  }
  return total;
}

export function statusText(it) {
  const mark = it.info.certainty === 'confirmed' ? '' : '・要確認';
  if (it.status === 'banned') return `製造・輸出入の禁止期間（${it.info.banDate}〜）${mark}`;
  if (it.status === 'upcoming') return `${it.info.banDate}から禁止（あと${it.remaining}日）${mark}`;
  if (it.status === 'exempt') return '対象外';
  return it.info.banDate ? `要確認（蛍光体により早ければ${it.info.banDate}から禁止）` : '要確認';
}
