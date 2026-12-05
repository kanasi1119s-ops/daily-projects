// SubAudit core logic (pure functions, no DOM). Dates are 'YYYY-MM-DD' strings handled in UTC.

export const CYCLES = { weekly: '週', monthly: '月', quarterly: '3か月', yearly: '年' };
export const CATEGORIES = ['動画', '音楽', 'ゲーム', '仕事・開発', '学習', 'ニュース・書籍', 'ストレージ', 'その他'];

const MONTHS_PER_CYCLE = { monthly: 1, quarterly: 3, yearly: 12 };

export function parseDate(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '').trim());
  if (!m) return null;
  const [y, mo, d] = [+m[1], +m[2], +m[3]];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return dt;
}

export function fmtDate(dt) {
  return dt.toISOString().slice(0, 10);
}

function addMonthsClamped(anchor, n) {
  const y = anchor.getUTCFullYear();
  const m = anchor.getUTCMonth() + n;
  const day = anchor.getUTCDate();
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(day, last)));
}

export function monthlyCost(sub) {
  const a = Number(sub.amount) || 0;
  switch (sub.cycle) {
    case 'weekly': return (a * 52) / 12;
    case 'quarterly': return a / 3;
    case 'yearly': return a / 12;
    default: return a;
  }
}

export const yearlyCost = (sub) => monthlyCost(sub) * 12;

/** Next billing date on/after `today`, rolled forward from the recorded date. Returns 'YYYY-MM-DD' or null. */
export function nextBilling(sub, today) {
  const anchor = parseDate(sub.nextDate);
  const t = parseDate(today);
  if (!anchor || !t) return null;
  if (anchor >= t) return fmtDate(anchor);
  if (sub.cycle === 'weekly') {
    const diffDays = Math.ceil((t - anchor) / 86400000);
    return fmtDate(new Date(anchor.getTime() + Math.ceil(diffDays / 7) * 7 * 86400000));
  }
  const step = MONTHS_PER_CYCLE[sub.cycle] || 1;
  let n = Math.max(0, Math.floor(((t.getUTCFullYear() - anchor.getUTCFullYear()) * 12 + t.getUTCMonth() - anchor.getUTCMonth()) / step)) * step;
  let d = addMonthsClamped(anchor, n);
  while (d < t) { n += step; d = addMonthsClamped(anchor, n); }
  return fmtDate(d);
}

export function upcoming(subs, today, days = 30) {
  const t = parseDate(today);
  if (!t) return [];
  const limit = new Date(t.getTime() + days * 86400000);
  return subs
    .map((s) => ({ sub: s, date: nextBilling(s, today) }))
    .filter((x) => x.date && parseDate(x.date) <= limit)
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function totals(subs) {
  const active = subs.filter((s) => !s.paused);
  const monthly = active.reduce((sum, s) => sum + monthlyCost(s), 0);
  const byCategory = {};
  for (const s of active) {
    const c = s.category || 'その他';
    byCategory[c] = (byCategory[c] || 0) + monthlyCost(s);
  }
  return { monthly, yearly: monthly * 12, count: active.length, byCategory };
}

/** Cost per usage point: expensive + rarely used rises to the top. usage 1(ほぼ使わない)–5(毎日). */
export function reviewCandidates(subs) {
  return subs
    .filter((s) => !s.paused)
    .map((s) => {
      const usage = Math.min(5, Math.max(1, Number(s.usage) || 3));
      return { sub: s, usage, score: monthlyCost(s) / usage, saving: yearlyCost(s) };
    })
    .filter((x) => x.usage <= 2)
    .sort((a, b) => b.score - a.score);
}

export function validate(sub) {
  const errors = [];
  if (!String(sub.name || '').trim()) errors.push('サービス名を入力してください');
  const blank = sub.amount === '' || sub.amount == null || (typeof sub.amount === 'string' && !sub.amount.trim());
  const amt = Number(sub.amount);
  if (blank || !Number.isFinite(amt) || amt < 0) errors.push('金額は0以上の数値で入力してください');
  if (!CYCLES[sub.cycle]) errors.push('支払い周期が不正です');
  if (sub.nextDate && !parseDate(sub.nextDate)) errors.push('次回請求日の形式が不正です(YYYY-MM-DD)');
  return errors;
}

export function normalize(raw) {
  const usage = Math.min(5, Math.max(1, Math.round(Number(raw.usage)) || 3));
  return {
    id: raw.id || `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    name: String(raw.name || '').trim().slice(0, 100),
    amount: Math.round(Number(raw.amount) * 100) / 100,
    cycle: raw.cycle,
    nextDate: String(raw.nextDate || '').trim(),
    category: CATEGORIES.includes(raw.category) ? raw.category : 'その他',
    usage,
    note: String(raw.note || '').slice(0, 300),
    paused: !!raw.paused,
  };
}

// ---------- CSV ----------
export function parseCSV(text) {
  const rows = [];
  let row = [], cur = '', q = false;
  const src = String(text).replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (q) {
      if (c === '"') { if (src[i + 1] === '"') { cur += '"'; i++; } else q = false; }
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(cur); cur = '';
      if (row.some((x) => x !== '')) rows.push(row);
      row = [];
    } else cur += c;
  }
  row.push(cur);
  if (row.some((x) => x !== '')) rows.push(row);
  return rows;
}

const HEADERS = ['名前', '金額', '周期', '次回請求日', 'カテゴリ', '利用頻度', 'メモ', '停止中'];
const CYCLE_LABEL_TO_KEY = { 週: 'weekly', 月: 'monthly', '3か月': 'quarterly', 年: 'yearly', weekly: 'weekly', monthly: 'monthly', quarterly: 'quarterly', yearly: 'yearly' };

function csvCell(v) {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // neutralise spreadsheet formula injection
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCSV(subs) {
  const lines = [HEADERS.join(',')];
  for (const s of subs) {
    lines.push([s.name, s.amount, CYCLES[s.cycle], s.nextDate, s.category, s.usage, s.note, s.paused ? '1' : '']
      .map(csvCell).join(','));
  }
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}

const dupKey = (s) => `${s.name}|${s.amount}|${s.cycle}`;

/** Drop incoming subs that already exist (same name+amount+cycle), and duplicates within the batch. */
export function mergeImported(existing, incoming) {
  const seen = new Set(existing.map(dupKey));
  const added = [];
  for (const s of incoming) { const k = dupKey(s); if (!seen.has(k)) { seen.add(k); added.push(s); } }
  return { merged: existing.concat(added), added: added.length, skipped: incoming.length - added.length };
}

export function importCSV(text) {
  const rows = parseCSV(text);
  if (rows.length < 2) return { subs: [], errors: ['データ行がありません'] };
  const head = rows[0].map((h) => h.trim());
  const idx = (n) => head.indexOf(n);
  if (idx('名前') < 0 || idx('金額') < 0) return { subs: [], errors: ['ヘッダに「名前」「金額」列が必要です'] };
  const subs = [], errors = [];
  rows.slice(1).forEach((r, i) => {
    const get = (n) => (idx(n) >= 0 ? (r[idx(n)] ?? '').trim() : '');
    const amountText = get('金額').replace(/[,¥円]/g, '');
    const amount = amountText === '' ? '' : Number(amountText);
    const raw = {
      name: get('名前').replace(/^'/, ''), amount,
      cycle: CYCLE_LABEL_TO_KEY[get('周期')] || 'monthly',
      nextDate: get('次回請求日'), category: get('カテゴリ'),
      usage: get('利用頻度'), note: get('メモ').replace(/^'/, ''), paused: ['1', 'true', '○'].includes(get('停止中')),
    };
    const errs = validate(raw);
    if (errs.length) errors.push(`${i + 2}行目: ${errs.join(' / ')}`);
    else subs.push(normalize(raw));
  });
  return { subs, errors };
}

// ---------- ICS ----------
const icsEsc = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

export function toICS(subs, today, nowStamp = '20260101T000000Z') {
  const out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SubAudit//JA', 'CALSCALE:GREGORIAN'];
  for (const s of subs.filter((x) => !x.paused)) {
    const d = nextBilling(s, today);
    if (!d) continue;
    const ymd = d.replace(/-/g, '');
    const end = fmtDate(new Date(parseDate(d).getTime() + 86400000)).replace(/-/g, '');
    const rule = { weekly: 'FREQ=WEEKLY', monthly: 'FREQ=MONTHLY', quarterly: 'FREQ=MONTHLY;INTERVAL=3', yearly: 'FREQ=YEARLY' }[s.cycle];
    out.push('BEGIN:VEVENT', `UID:${s.id}@subaudit.local`, `DTSTAMP:${nowStamp}`,
      `DTSTART;VALUE=DATE:${ymd}`, `DTEND;VALUE=DATE:${end}`, `RRULE:${rule}`,
      `SUMMARY:${icsEsc(`【更新】${s.name} ${Math.round(s.amount)}円`)}`,
      `DESCRIPTION:${icsEsc(s.note || '継続するか見直しましょう')}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc(s.name)}の更新が3日後です`, 'TRIGGER:-P3D', 'END:VALARM', 'END:VEVENT');
  }
  out.push('END:VCALENDAR');
  return out.join('\r\n') + '\r\n';
}

export const yen = (n) => '¥' + Math.round(n).toLocaleString('ja-JP');
