import type { Subscription } from "./types";
import { upcomingBillings } from "./calc";
import { addDays, parseDate } from "./dates";

function esc(t: string): string {
  return t.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** RFC5545: 75オクテット超は折り返し(UTF-8のバイト境界を壊さない) */
export function fold(line: string): string {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const parts: string[] = [];
  let cur = "";
  let curBytes = 0;
  let limit = 75;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    if (curBytes + b > limit) {
      parts.push(cur);
      cur = "";
      curBytes = 0;
      limit = 74; // 継続行は先頭の空白1バイト分を差し引く
    }
    cur += ch;
    curBytes += b;
  }
  parts.push(cur);
  return parts.join("\r\n ");
}

const compact = (d: string) => d.replace(/-/g, "");

export interface IcsOptions {
  today: string;
  /** 何日前にリマインドするか */
  leadDays: number;
  /** 何回先の請求日まで出力するか */
  occurrences: number;
  now?: Date;
}

export function buildIcs(subs: Subscription[], opt: IcsOptions): string {
  const now = opt.now ?? new Date();
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const lines: string[] = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//SubScope//JA", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  const lead = Math.max(0, Math.floor(opt.leadDays));
  const targets = subs.filter((s) => s.status === "active" || s.status === "considering");

  for (const s of targets) {
    for (const d of upcomingBillings(s, opt.today, opt.occurrences)) {
      lines.push(...event(`${s.id}-${compact(d)}@subscope`, stamp, d, `【更新日】${s.name} ¥${s.price.toLocaleString("ja-JP")}`, s.memo ?? "", lead));
    }
  }
  for (const s of subs.filter((x) => x.status === "trial" && x.trialEnd && parseDate(x.trialEnd))) {
    lines.push(...event(`${s.id}-trial@subscope`, stamp, s.trialEnd as string, `【トライアル終了】${s.name}(課金前に要確認)`, s.memo ?? "", lead));
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

function event(uid: string, stamp: string, date: string, summary: string, desc: string, leadDays: number): string[] {
  const out = [
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${compact(date)}`,
    `DTEND;VALUE=DATE:${compact(addDays(date, 1))}`,
    `SUMMARY:${esc(summary)}`,
  ];
  if (desc) out.push(`DESCRIPTION:${esc(desc)}`);
  if (leadDays > 0) {
    out.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(summary)}`, `TRIGGER:-P${leadDays}D`, "END:VALARM");
  }
  out.push("END:VEVENT");
  return out;
}
