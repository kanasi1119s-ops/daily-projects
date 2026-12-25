import { WEEKDAYS, LIMITS, buildDays, parseMembers, assign, carryOverText, nextPeriod, toCsv, toText, toIcs, labelDate, isoDate } from './core.js';

const $ = (id) => document.getElementById(id);
const KEY = 'toban-maker:v1';
const FIELDS = ['title', 'start', 'end', 'perDay', 'exclude', 'members'];
let seed = 1;
let current = null;

WEEKDAYS.forEach((w, i) => {
  const label = document.createElement('label');
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.value = String(i);
  label.append(box, ` ${w}`);
  $('weekdays').append(label);
});
const boxes = [...$('weekdays').querySelectorAll('input')];
const selected = () => boxes.filter((b) => b.checked).map((b) => +b.value);

function defaults() {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  FIELDS.forEach((f) => { $(f).value = ''; });
  $('title').value = '当番表';
  $('perDay').value = '1';
  // 翌月1日から3か月間
  $('start').value = isoDate(Date.UTC(y, m + 1, 1));
  $('end').value = isoDate(Date.UTC(y, m + 4, 0));
  boxes.forEach((b) => { b.checked = +b.value >= 1 && +b.value <= 5; });
}

function save() {
  const data = Object.fromEntries(FIELDS.map((f) => [f, $(f).value]));
  data.weekdays = selected();
  data.seed = seed;
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* 保存できない環境では何もしない */ }
}

function load() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY));
    if (!data) return;
    FIELDS.forEach((f) => { if (typeof data[f] === 'string') $(f).value = data[f]; });
    if (Array.isArray(data.weekdays)) boxes.forEach((b) => { b.checked = data.weekdays.includes(+b.value); });
    if (Number.isInteger(data.seed)) seed = data.seed;
  } catch { /* 壊れた保存データは無視 */ }
}

function fill(table, head, rows) {
  table.replaceChildren();
  const tr = table.createTHead().insertRow();
  head.forEach((h) => { const th = document.createElement('th'); th.textContent = h; tr.append(th); });
  const body = table.createTBody();
  rows.forEach(({ cells, className }) => {
    const r = body.insertRow();
    if (className) r.className = className;
    cells.forEach((c) => { r.insertCell().textContent = c; });
  });
}

function hideResult() {
  current = null;
  $('result').hidden = true;
  $('status').textContent = '';
}

function make() {
  hideResult();
  $('errors').replaceChildren();
  const perDay = Number($('perDay').value);
  const { days, errors } = buildDays({ start: $('start').value, end: $('end').value, weekdays: selected(), excludeText: $('exclude').value });
  if (!Number.isInteger(perDay) || perDay < 1 || perDay > LIMITS.perDay) errors.push(`1日の人数は1〜${LIMITS.perDay}の整数にしてください`);
  const parsed = parseMembers($('members').value, days);
  errors.push(...parsed.errors);
  save();
  if (errors.length) {
    errors.forEach((e) => { const li = document.createElement('li'); li.textContent = e; $('errors').append(li); });
    return;
  }
  const { rows, summary } = assign(days, parsed.members, perDay, seed);
  const title = $('title').value.trim() || '当番表';
  current = { title, perDay, rows, summary };

  $('result').hidden = false;
  $('resultTitle').textContent = `${title}(${$('start').value.replace(/-/g, '/')}〜${$('end').value.replace(/-/g, '/')})`;
  const short = rows.filter((r) => r.shortage).length;
  $('warning').textContent = short ? `人数が足りない日が${short}日あります。不可日や1日の人数を見直してください。` : '';
  fill($('schedule'), ['日付', '当番'], rows.map((r) => ({
    cells: [labelDate(r.date), r.names.join('・') + (r.shortage ? `(${r.shortage}人不足)` : '')],
    className: r.shortage ? 'short' : '',
  })));
  fill($('summary'), ['名前', '今回', 'これまで', '累計'], summary.map((s) => ({ cells: [s.name, s.count, s.carry, s.total] })));
  $('who').replaceChildren(new Option('全員', ''), ...summary.map((s) => new Option(s.name, s.name)));
  $('status').textContent = `${rows.length}日分の当番表を作りました。`;
}

function download(name, type, content) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

$('form').addEventListener('submit', (e) => { e.preventDefault(); make(); });
// 入力が変わったら古い表は消す(古い内容を配ってしまわないように)
$('form').addEventListener('input', () => { hideResult(); save(); });
$('reshuffle').addEventListener('click', () => { seed += 1; make(); });
$('sample').addEventListener('click', () => {
  if ($('members').value.trim() && !confirm('今のメンバー欄を入力例で置き換えますか?')) return;
  $('members').value = '佐藤\n鈴木 | 火 木\n高橋 | 金\n田中\n伊藤 | 月\n渡辺';
  make();
});
$('clear').addEventListener('click', () => {
  if (!confirm('入力内容と保存データを消しますか?')) return;
  try { localStorage.removeItem(KEY); } catch { /* 何もしない */ }
  defaults();
  seed = 1;
  hideResult();
  $('errors').replaceChildren();
});
$('print').addEventListener('click', () => window.print());
$('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(toText(current.title, current.rows));
    $('status').textContent = 'コピーしました。';
  } catch {
    $('status').textContent = 'コピーできませんでした。CSVの保存をご利用ください。';
  }
});
$('csv').addEventListener('click', () => download('toban.csv', 'text/csv;charset=utf-8', toCsv(current.rows, current.perDay)));
$('ics').addEventListener('click', () => {
  const name = $('who').value;
  if (!current.rows.some((r) => (name ? r.names.includes(name) : r.names.length))) {
    $('status').textContent = 'カレンダーに入れる当番日がありません。';
    return;
  }
  download('toban.ics', 'text/calendar;charset=utf-8', toIcs(current.title, current.rows, name));
});
$('carry').addEventListener('click', () => {
  if (!confirm('メンバー欄の回数を今回を含む累計(最少の人を0とした差)に書き換え、期間を次に進めますか? 同じ表から2回引き継がないでください。')) return;
  $('members').value = carryOverText(current.summary);
  const next = nextPeriod($('start').value, $('end').value);
  $('start').value = next.start;
  $('end').value = next.end;
  hideResult();
  save();
  $('status').textContent = '次の期間の入力欄を用意しました。期間と休みの日を確認してください。';
});

defaults();
load();
