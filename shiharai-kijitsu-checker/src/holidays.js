import { formatDate, weekday } from './dates.js';

// 国民の祝日（振替休日・国民の休日を含む）。内閣府の公表値との照合は未実施（docs/LEGAL.md）。
const HOLIDAYS = {
  2025: '01-01 01-13 02-11 02-23 02-24 03-20 04-29 05-03 05-04 05-05 05-06 07-21 08-11 09-15 09-23 10-13 11-03 11-23 11-24',
  2026: '01-01 01-12 02-11 02-23 03-20 04-29 05-03 05-04 05-05 05-06 07-20 08-11 09-21 09-22 09-23 10-12 11-03 11-23',
  2027: '01-01 01-11 02-11 02-23 03-21 03-22 04-29 05-03 05-04 05-05 07-19 08-11 09-20 09-23 10-11 11-03 11-23',
};

export function hasHolidayData(n) {
  return formatDate(n).slice(0, 4) in HOLIDAYS;
}

/** 土日・祝日・年末年始（12/31〜1/3） */
export function isBankHoliday(n) {
  const iso = formatDate(n);
  const md = iso.slice(5);
  const w = weekday(n);
  if (w === 0 || w === 6) return true;
  if (md === '12-31' || md === '01-01' || md === '01-02' || md === '01-03') return true;
  return (HOLIDAYS[iso.slice(0, 4)] || '').split(' ').includes(md);
}

export function nextBusinessDay(n) {
  let d = n;
  while (isBankHoliday(d)) d += 1;
  return d;
}
