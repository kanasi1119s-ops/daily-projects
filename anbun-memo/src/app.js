import { METHODS, calcItem, summarize, buildMemo, yen, pct } from './core.js';

const KEY = 'anbun-memo:v1';
const $ = (id) => document.getElementById(id);
const FIELDS = {
  area: [['workArea', '仕事部屋の面積(㎡)'], ['totalArea', '住居全体の面積(㎡)']],
  time: [['hoursPerDay', '1日の業務時間(h)'], ['daysPerWeek', '週の稼働日数']],
  areaTime: [['workArea', '仕事部屋の面積(㎡)'], ['totalArea', '住居全体の面積(㎡)'], ['hoursPerDay', '1日の業務時間(h)'], ['daysPerWeek', '週の稼働日数']],
  distance: [['businessKm', '業務走行(km/年)'], ['totalKm', '総走行(km/年)']],
  custom: [['percent', '事業割合(%)']],
};
const PRESETS = [
  { name: '家賃', method: 'area' }, { name: '電気代', method: 'time' },
  { name: '通信費', method: 'time' }, { name: 'ガソリン・車両費', method: 'distance' },
];
let state = load();

function blank(p = {}) { return { name: '', method: 'area', monthlyAmount: '', months: 12, params: {}, ...p }; }
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && Array.isArray(s.items)) return s;
  } catch { /* 破損・不可の場合は初期値 */ }
  return { title: '家事按分 根拠メモ', fy: new Date().getFullYear(), note: '', items: PRESETS.map(blank) };
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* 保存不可でも動作継続 */ } }

function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (k === 'class') e.className = v; else e[k] = v; }
  kids.forEach((c) => e.append(c));
  return e;
}

function field(label, value, onInput, type = 'text', extra = {}) {
  const i = el('input', { type, value: value ?? '', ...extra });
  if (type === 'number') i.inputMode = 'decimal';
  i.addEventListener('input', () => { onInput(i.value); update(); });
  return el('label', {}, label, i);
}

function renderItems() {
  const box = $('items'); box.replaceChildren();
  state.items.forEach((it, idx) => {
    const sel = el('select');
    for (const [k, v] of Object.entries(METHODS)) sel.append(el('option', { value: k, textContent: v, selected: it.method === k }));
    sel.addEventListener('change', () => { it.method = sel.value; it.params = {}; renderItems(); update(); });
    const rm = el('button', { type: 'button', textContent: '削除', ariaLabel: `${it.name || '項目'}を削除` });
    rm.addEventListener('click', () => { state.items.splice(idx, 1); renderItems(); update(); });
    const grid = el('div', { class: 'grid' },
      field('項目名', it.name, (v) => (it.name = v)),
      el('label', {}, '按分方法', sel),
      field('月額(円)', it.monthlyAmount, (v) => (it.monthlyAmount = v), 'number', { min: 0 }),
      field('計上月数', it.months, (v) => (it.months = v), 'number', { min: 0, max: 12 }),
      ...FIELDS[it.method].map(([k, l]) => field(l, it.params[k], (v) => (it.params[k] = v), 'number', { min: 0, step: 'any' })));
    const out = el('div', { class: 'row-result', id: `r${idx}` });
    box.append(el('div', { class: 'item' }, grid, out, rm));
  });
}

function update() {
  state.title = $('title').value; state.fy = $('fy').value; state.note = $('note').value;
  const s = summarize(state.items);
  s.rows.forEach((r, i) => {
    const o = $(`r${i}`); if (!o) return;
    o.replaceChildren();
    if (r.errors.length) o.append(...r.errors.map((e) => el('div', { class: 'err', textContent: e })));
    else {
      o.append(el('div', { textContent: `年額 ${yen(r.amount)} × ${pct(r.ratio)} = 経費算入 ${yen(r.deductible)}` }));
      r.warnings.forEach((w) => o.append(el('div', { class: 'warn', textContent: w })));
    }
  });
  const tbl = el('table', {}, el('thead', {}, el('tr', {}, ...['項目', '年額', '割合', '経費算入額'].map((t) => el('th', { textContent: t })))));
  const tb = el('tbody');
  s.rows.forEach((r) => tb.append(el('tr', {}, el('td', { textContent: r.name || '(未入力)' }), el('td', { textContent: yen(r.amount) }), el('td', { textContent: pct(r.ratio) }), el('td', { textContent: yen(r.deductible) }))));
  tb.append(el('tr', {}, el('td', { textContent: '合計' }), el('td', { textContent: yen(s.totalAmount) }), el('td'), el('td', { textContent: yen(s.totalDeductible) })));
  tbl.append(tb);
  $('result').replaceChildren(tbl);
  $('memo').textContent = buildMemo({ title: state.title, fiscalYear: state.fy, note: state.note, items: state.items });
  save();
}

function download(name, text, type) {
  const a = el('a', { href: URL.createObjectURL(new Blob([text], { type })), download: name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function init() {
  $('title').value = state.title; $('fy').value = state.fy; $('note').value = state.note;
  ['title', 'fy', 'note'].forEach((id) => $(id).addEventListener('input', update));
  $('add').addEventListener('click', () => { state.items.push(blank()); renderItems(); update(); });
  $('copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('memo').textContent); $('copy').textContent = 'コピーしました'; }
    catch { $('copy').textContent = 'コピー不可（下のメモを選択してください）'; }
    setTimeout(() => ($('copy').textContent = 'メモをコピー'), 2000);
  });
  $('dl').addEventListener('click', () => download(`anbun-memo-${state.fy || 'memo'}.md`, $('memo').textContent, 'text/markdown'));
  $('print').addEventListener('click', () => window.print());
  $('export').addEventListener('click', () => download('anbun-memo-data.json', JSON.stringify(state, null, 2), 'application/json'));
  $('import').addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const s = JSON.parse(await f.text());
      if (!s || !Array.isArray(s.items)) throw new Error('形式が不正です');
      state = { title: String(s.title ?? ''), fy: s.fy ?? '', note: String(s.note ?? ''), items: s.items.map((i) => blank({ ...i, params: { ...(i.params || {}) } })) };
      init2();
    } catch (err) { alert('読み込めませんでした: ' + err.message); }
    e.target.value = '';
  });
  $('reset').addEventListener('click', () => {
    if (!confirm('入力内容をすべて消去します。よろしいですか？')) return;
    try { localStorage.removeItem(KEY); } catch { /* noop */ }
    state = { title: '家事按分 根拠メモ', fy: new Date().getFullYear(), note: '', items: PRESETS.map(blank) };
    init2();
  });
  renderItems(); update();
}
function init2() { $('title').value = state.title; $('fy').value = state.fy; $('note').value = state.note; renderItems(); update(); }
init();
