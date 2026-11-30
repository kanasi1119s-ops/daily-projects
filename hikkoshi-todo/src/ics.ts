import { Task } from './tasks';

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
/** RFC5545: 75オクテット超の行は折り返す（UTF-8バイト単位、文字を分割しない）。 */
export function fold(line: string): string {
  const enc = new TextEncoder();
  const out: string[] = [];
  let cur = '', bytes = 0, limit = 75;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    if (bytes + b > limit) { out.push(cur); cur = ' '; bytes = 1; limit = 75; }
    cur += ch; bytes += b;
  }
  out.push(cur);
  return out.join('\r\n');
}
const compact = (ymd: string) => ymd.replace(/-/g, '');
function nextDay(ymd: string): string {
  const d = new Date(ymd + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}
export function buildIcs(tasks: Task[], stamp = new Date()): string {
  const dt = stamp.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//hikkoshi-todo//JP', 'CALSCALE:GREGORIAN'];
  for (const t of tasks) {
    lines.push('BEGIN:VEVENT', `UID:${t.id}-${compact(t.due)}@hikkoshi-todo`, `DTSTAMP:${dt}`,
      `DTSTART;VALUE=DATE:${compact(t.due)}`, `DTEND;VALUE=DATE:${compact(nextDay(t.due))}`,
      `SUMMARY:${esc('【引越し】' + t.title)}`, `DESCRIPTION:${esc(t.detail + '（窓口: ' + t.place + '）')}`, 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
