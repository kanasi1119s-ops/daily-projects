// 当番表の計算ロジック(DOM非依存)
export const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];
export const LIMITS = { days: 366, members: 200, perDay: 20, nameLength: 40, carry: 9999 };
const DAY = 86400000;

export function parseDate(s) {
  const m = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(s);
  if (!m) return null;
  const [y, mo, d] = [+m[1], +m[2], +m[3]];
  const t = Date.UTC(y, mo - 1, d);
  const x = new Date(t);
  return x.getUTCFullYear() === y && x.getUTCMonth() === mo - 1 && x.getUTCDate() === d ? t : null;
}
export const isoDate = (t) => new Date(t).toISOString().slice(0, 10);
export const weekdayOf = (t) => new Date(t).getUTCDay();
export const labelDate = (t) => {
  const d = new Date(t);
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}(${WEEKDAYS[d.getUTCDay()]})`;
};

const normalize = (s) => s.normalize('NFKC').replace(/[〜～]/g, '~')
  .replace(/(\d{4})年(?=\d{1,2}月)/g, '$1/').replace(/(\d{1,2})月(\d{1,2})日/g, '$1/$2').trim();

// 「火 木曜 1/15 2027-02-01~2027-02-07」のような指定を日付の集合にする
export function parseBlocked(text, days) {
  const blocked = new Set();
  const errors = [];
  const tokens = normalize(text).replace(/\s*~\s*/g, '~').split(/[\s,、・]+/).filter(Boolean);
  const matchOne = (tok) => {
    if (parseDate(tok) !== null) return { full: parseDate(tok) };
    const m = /^(\d{1,2})\/(\d{1,2})$/.exec(tok);
    // 2000年はうるう年なので 2/29 も判定できる
    if (m && parseDate(`2000/${tok}`) !== null) return { md: +m[1] * 100 + +m[2] };
    return null;
  };
  const md = (t) => (new Date(t).getUTCMonth() + 1) * 100 + new Date(t).getUTCDate();
  for (const tok of tokens) {
    // 「火」「火曜日」のほか、続けて書いた「火木」も受け付ける
    const wd = /^([日月火水木金土])曜日?$|^([日月火水木金土]+)$/.exec(tok);
    if (wd) {
      const ns = [...(wd[1] ?? wd[2])].map((c) => WEEKDAYS.indexOf(c));
      days.filter((t) => ns.includes(weekdayOf(t))).forEach((t) => blocked.add(t));
      continue;
    }
    const parts = tok.split('~');
    const a = matchOne(parts[0]);
    const b = parts.length === 2 ? matchOne(parts[1]) : a;
    if (parts.length > 2 || !a || !b || ('full' in a) !== ('full' in b) || ('full' in a && a.full > b.full)) {
      errors.push(tok);
      continue;
    }
    for (const t of days) {
      let hit;
      if ('full' in a) hit = t >= a.full && t <= b.full;
      else {
        const v = md(t);
        // 12/28~1/4 のような年またぎにも対応
        hit = a.md <= b.md ? v >= a.md && v <= b.md : v >= a.md || v <= b.md;
      }
      if (hit) blocked.add(t);
    }
  }
  return { blocked, errors };
}

// 1行 = 名前 | 不可の曜日や日付 | これまでの回数
export function parseMembers(text, days) {
  const members = [];
  const errors = [];
  const seen = new Set();
  text.split(/\r?\n/).forEach((raw, i) => {
    if (!raw.trim()) return;
    const at = `${i + 1}行目`;
    const cols = raw.split(/[|｜]/);
    const name = cols[0].trim();
    if (!name) return errors.push(`${at}: 名前がありません`);
    if (cols.length > 3) return errors.push(`${at}: 「|」が多すぎます`);
    if (name.length > LIMITS.nameLength) return errors.push(`${at}: 名前は${LIMITS.nameLength}文字までです`);
    if (seen.has(name)) return errors.push(`${at}: 「${name}」が重複しています(同姓は区別できる表記にしてください)`);
    seen.add(name);
    const { blocked, errors: bad } = parseBlocked(cols[1] ?? '', days);
    bad.forEach((t) => errors.push(`${at}: 不可の指定「${t}」を読み取れません`));
    const c = normalize(cols[2] ?? '');
    if (c && (!/^\d+$/.test(c) || +c > LIMITS.carry)) errors.push(`${at}: これまでの回数は0〜${LIMITS.carry}の整数で入力してください`);
    members.push({ name, blockedText: (cols[1] ?? '').trim(), blocked, carry: /^\d+$/.test(c) ? +c : 0 });
  });
  if (!members.length && !errors.length) errors.push('メンバーを1人以上入力してください');
  if (members.length > LIMITS.members) errors.push(`メンバーは${LIMITS.members}人までです`);
  return { members, errors };
}

export function buildDays({ start, end, weekdays, excludeText = '' }) {
  const a = parseDate(start);
  const b = parseDate(end);
  const errors = [];
  if (a === null || b === null) errors.push('開始日と終了日を入力してください');
  else if (a > b) errors.push('終了日は開始日以降にしてください');
  else if ((b - a) / DAY + 1 > LIMITS.days) errors.push(`期間は${LIMITS.days}日までです`);
  if (!weekdays.length) errors.push('当番のある曜日を1つ以上選んでください');
  if (errors.length) return { days: [], errors };
  const all = [];
  for (let t = a; t <= b; t += DAY) all.push(t);
  const { blocked, errors: bad } = parseBlocked(excludeText, all);
  bad.forEach((t) => errors.push(`休みの日の指定「${t}」を読み取れません`));
  const days = all.filter((t) => weekdays.includes(weekdayOf(t)) && !blocked.has(t));
  if (!days.length && !errors.length) errors.push('当番のある日が期間内にありません');
  return { days, errors };
}

function random(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 累計回数ができるだけ均等になるように割り当てる
export function assign(days, members, perDay, seed = 1) {
  const rand = random(seed);
  const totals = members.map((m) => m.carry);
  const onDay = days.map(() => new Set());
  const mine = members.map(() => new Set());
  const can = (p, d) => !members[p].blocked.has(days[d]) && !onDay[d].has(p);
  const gap = (p, d, skip = -1) => {
    let g = Infinity;
    for (const x of mine[p]) if (x !== skip) g = Math.min(g, Math.abs(days[x] - days[d]));
    return g;
  };
  const add = (p, d) => { onDay[d].add(p); mine[p].add(d); totals[p]++; };
  const remove = (p, d) => { onDay[d].delete(p); mine[p].delete(d); totals[p]--; };

  // 入れる人が少ない日から先に埋める
  const room = days.map((t) => members.filter((m) => !m.blocked.has(t)).length);
  const order = days.map((_, i) => i).sort((x, y) => room[x] - room[y] || x - y);
  for (const d of order) {
    while (onDay[d].size < perDay) {
      let best = null;
      for (let p = 0; p < members.length; p++) {
        if (!can(p, d)) continue;
        const key = [totals[p], -gap(p, d), rand()];
        if (!best || key[0] < best.key[0] || (key[0] === best.key[0] && (key[1] < best.key[1] || (key[1] === best.key[1] && key[2] < best.key[2])))) best = { p, key };
      }
      if (!best) break;
      add(best.p, d);
    }
  }

  // 偏りが残る場合は、担当を順に付け替えて均す(増加路の探索)
  let moved = true;
  while (moved) {
    moved = false;
    const byTotal = members.map((_, i) => i).sort((x, y) => totals[y] - totals[x]);
    for (const from of byTotal) {
      const prev = new Map([[from, null]]);
      const queue = [from];
      let goal = null;
      while (queue.length && goal === null) {
        const a = queue.shift();
        for (const d of mine[a]) {
          for (let b = 0; b < members.length && goal === null; b++) {
            if (prev.has(b) || !can(b, d)) continue;
            prev.set(b, { a, d });
            if (totals[b] <= totals[from] - 2) goal = b;
            else queue.push(b);
          }
          if (goal !== null) break;
        }
      }
      if (goal === null) continue;
      for (let b = goal; prev.get(b); b = prev.get(b).a) {
        const { a, d } = prev.get(b);
        remove(a, d);
        add(b, d);
      }
      moved = true;
      break;
    }
  }

  // 回数を変えずに担当日を交換して、続けての当番を減らす
  const near = (p, d, skip) => (mine[p].has(d - 1) && d - 1 !== skip ? 1 : 0) + (mine[p].has(d + 1) && d + 1 !== skip ? 1 : 0);
  const trySwap = (p, d) => {
    for (let e = 0; e < days.length; e++) {
      for (const q of onDay[e]) {
        if (q === p || !can(p, e) || !can(q, d)) continue;
        if (near(p, e, d) + near(q, d, e) >= near(p, d, -1) + near(q, e, -1)) continue;
        remove(p, d); remove(q, e); add(p, e); add(q, d);
        return true;
      }
    }
    return false;
  };
  let swapped = true;
  while (swapped) {
    swapped = false;
    for (let p = 0; p < members.length; p++) {
      for (const d of [...mine[p]]) {
        if (mine[p].has(d) && near(p, d, -1) && trySwap(p, d)) swapped = true;
      }
    }
  }

  const rows = days.map((t, d) => ({
    date: t,
    names: [...onDay[d]].sort((x, y) => x - y).map((p) => members[p].name),
    shortage: perDay - onDay[d].size,
  }));
  const summary = members.map((m, p) => ({
    name: m.name, count: mine[p].size, carry: m.carry, total: totals[p], blockedText: m.blockedText,
  }));
  return { rows, summary };
}

// 次の期間。月初〜月末の指定は月単位で、それ以外は同じ日数で進める
export function nextPeriod(start, end) {
  const a = new Date(parseDate(start));
  const b = parseDate(end);
  const next = b + DAY;
  const n = new Date(next);
  if (a.getUTCDate() === 1 && n.getUTCDate() === 1) {
    const months = (n.getUTCFullYear() - a.getUTCFullYear()) * 12 + n.getUTCMonth() - a.getUTCMonth();
    return { start: isoDate(next), end: isoDate(Date.UTC(n.getUTCFullYear(), n.getUTCMonth() + months, 0)) };
  }
  return { start: isoDate(next), end: isoDate(next + b - a.getTime()) };
}

export function carryOverText(summary) {
  // 次回の入力欄: 日付指定は消さずに残し、累計回数だけ更新する
  const min = Math.min(...summary.map((s) => s.total));
  return summary.map((s) => `${s.name} | ${s.blockedText} | ${s.total - min}`).join('\n');
}

const csvCell = (v) => {
  let s = String(v);
  if (/^[=+\-@\t\r＝＋－＠]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
export function toCsv(rows, perDay) {
  const head = ['日付', '曜日', ...Array.from({ length: perDay }, (_, i) => `当番${i + 1}`)];
  const body = rows.map((r) => [isoDate(r.date), WEEKDAYS[weekdayOf(r.date)], ...Array.from({ length: perDay }, (_, i) => r.names[i] ?? '')]);
  return '\ufeff' + [head, ...body].map((l) => l.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

export const toText = (title, rows) => [title, ...rows.map((r) => `${labelDate(r.date)} ${r.names.join('・') || '—'}${r.shortage ? `(${r.shortage}人不足)` : ''}`)].join('\n');

const icsText = (s) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
function fold(line) {
  const enc = new TextEncoder();
  let out = '';
  let len = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (len + n > 75) { out += '\r\n '; len = 1; }
    out += ch;
    len += n;
  }
  return out;
}
// name を指定すると、その人の当番日だけを出力する
export function toIcs(title, rows, name = '', now = new Date()) {
  const stamp = now.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const ymd = (t) => isoDate(t).replace(/-/g, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//toban-maker//JA', 'CALSCALE:GREGORIAN'];
  for (const r of rows) {
    if (name ? !r.names.includes(name) : !r.names.length) continue;
    const who = name || r.names.join('・');
    let h = 0;
    for (const ch of `${title}|${name}`) h = (Math.imul(h, 31) + ch.codePointAt(0)) >>> 0;
    lines.push('BEGIN:VEVENT', `UID:${ymd(r.date)}-${h.toString(36)}@toban-maker`, `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${ymd(r.date)}`, `DTEND;VALUE=DATE:${ymd(r.date + DAY)}`,
      `SUMMARY:${icsText(`${title}: ${who}`)}`, 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
