import { cleanRow, cleanSettings, evaluate, sortByPriority, summarize, statusText, localToday } from './calc.js';
import { toCsv, fromCsv } from './csv.js';
import { SHAPE_LABEL, METHOD, DEFAULT_SETTINGS } from './data.js';

const KEY = 'akari-tanaoroshi:v1';
const MAX_ROWS = 500;
const $ = (id) => document.getElementById(id);
const today = localToday();
let state = load();

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && Array.isArray(saved.rows)) {
      return { rows: saved.rows.map(cleanRow).filter((r) => r.model).slice(0, MAX_ROWS), settings: cleanSettings(saved.settings) };
    }
  } catch { /* 壊れた保存データは無視して初期状態にする */ }
  return { rows: [], settings: { ...DEFAULT_SETTINGS } };
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    $('save-note').textContent = '';
  } catch {
    $('save-note').textContent = 'このブラウザでは自動保存できません。CSVで保存してください。';
  }
}

function el(tag, text, attrs = {}) {
  const node = document.createElement(tag);
  if (text !== undefined && text !== null) node.textContent = text;
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
}

const yen = (n) => (n === null ? '—' : `${n.toLocaleString('ja-JP')}円`);

function render() {
  const items = sortByPriority(state.rows.map((row, i) => ({ ...evaluate(row, state.settings, today), index: i })));
  const body = $('rows');
  body.replaceChildren();
  for (const it of items) {
    const tr = el('tr', null, { class: `st-${it.status}` });
    const cell = (label, ...children) => {
      const td = el('td', null, { 'data-label': label });
      td.append(...children);
      tr.append(td);
    };
    cell('場所', it.place || '（未入力）');
    cell('型番', it.model, el('small', [SHAPE_LABEL[it.info.shape], METHOD[it.info.prefix]].filter(Boolean).join(' / ')));
    cell('本数', String(it.count));
    cell('規制の状況', el('strong', statusText(it)), el('small', it.info.note));
    cell('年間の削減額（試算）', yen(it.yenSaved),
      el('small', it.effectiveLedWatts === null ? ''
        : `${it.effectiveWatts}W → ${it.effectiveLedWatts}W${it.effectiveLedWatts > it.effectiveWatts ? '（LEDの方が大きい値です。入力を確認してください）' : ''}`));
    const edit = el('button', '編集', { type: 'button', 'aria-label': `${it.place} ${it.model} を編集` });
    edit.onclick = () => startEdit(it.index);
    const del = el('button', '削除', { type: 'button', 'aria-label': `${it.place} ${it.model} を削除` });
    del.onclick = () => {
      if (!confirm(`「${it.place || '（未入力）'} ${it.model}」を削除しますか？`)) return;
      state.rows.splice(it.index, 1);
      resetForm();
      commit();
    };
    cell('操作', edit, del);
    body.append(tr);
  }
  const t = summarize(items);
  $('s-lamps').textContent = t.lamps.toLocaleString('ja-JP');
  $('s-banned').textContent = t.banned.toLocaleString('ja-JP');
  $('s-upcoming').textContent = t.upcoming.toLocaleString('ja-JP');
  $('s-check').textContent = t.unconfirmed.toLocaleString('ja-JP');
  $('s-yen').textContent = yen(t.yenSaved);
  $('empty').hidden = items.length > 0;
  $('table').hidden = items.length === 0;
}

function commit() { save(); render(); }

let editing = null;
const form = $('form');
const FIELDS = ['place', 'model', 'count', 'hours', 'days', 'watts', 'ledWatts'];

function startEdit(i) {
  editing = i;
  for (const f of FIELDS) form.elements[f].value = state.rows[i][f];
  $('submit').textContent = '更新する';
  $('cancel').hidden = false;
  form.elements.model.focus();
}

function resetForm() {
  editing = null;
  const keep = { place: form.elements.place.value, hours: form.elements.hours.value, days: form.elements.days.value };
  form.reset();
  for (const [k, v] of Object.entries(keep)) form.elements[k].value = v;
  $('submit').textContent = '台帳に追加';
  $('cancel').hidden = true;
  preview();
}

function preview() {
  const model = form.elements.model.value;
  if (!model.trim()) { $('preview').textContent = ''; return; }
  const it = evaluate({ model }, state.settings, today);
  $('preview').textContent = `${SHAPE_LABEL[it.info.shape]}：${statusText(it)}`;
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const row = cleanRow(Object.fromEntries(FIELDS.map((f) => [f, form.elements[f].value.trim()])));
  if (!row.model) return;
  if (editing === null) {
    if (state.rows.length >= MAX_ROWS) { alert(`登録できるのは${MAX_ROWS}行までです`); return; }
    state.rows.push(row);
  } else state.rows[editing] = row;
  resetForm();
  commit();
  form.elements.model.focus();
});
form.elements.model.addEventListener('input', preview);
$('cancel').onclick = resetForm;

for (const key of ['yenPerKwh', 'ledRatio']) {
  const input = $(key);
  const scale = key === 'ledRatio' ? 100 : 1;
  input.value = Math.round(state.settings[key] * scale * 100) / 100;
  input.addEventListener('change', () => {
    const value = input.value === '' ? '' : Number(input.value) / scale;
    state.settings = cleanSettings({ ...state.settings, [key]: value });
    input.value = Math.round(state.settings[key] * scale * 100) / 100;
    commit();
  });
}

$('export').onclick = () => {
  const csv = toCsv(state.rows, [['規制の状況', (r) => statusText(evaluate(r, state.settings, today))]]);
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = el('a', null, { href: url, download: `akari-daicho-${today}.csv` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

// ExcelのCSVはShift_JISのことがあるため、UTF-8で読めなければShift_JISで読む
async function readText(file) {
  const buf = await file.arrayBuffer();
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); }
  catch { return new TextDecoder('shift_jis').decode(buf); }
}

$('import').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const all = fromCsv(await readText(file));
    const rows = all.filter((r) => r.model.trim());
    const skipped = all.length - rows.length;
    if (!rows.length) throw new Error('読み込める行がありません');
    if (rows.length > MAX_ROWS) throw new Error(`${MAX_ROWS}行を超えています`);
    if (!state.rows.length || confirm('現在の台帳を読み込んだ内容に置き換えますか？')) {
      state.rows = rows;
      resetForm();
      commit();
      if (skipped) alert(`型番が空の${skipped}行は読み込みませんでした`);
    }
  } catch (err) {
    alert(`読み込めませんでした: ${err.message}`);
  }
  e.target.value = '';
});

$('print').onclick = () => window.print();
$('today').textContent = today;
render();
