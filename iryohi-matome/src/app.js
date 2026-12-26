import { CATEGORIES, FIELDS, MAX_ROWS, normalizeDate, normalizeRow, checkRow, summarize, rowsToCsv, csvToRows, toFormTsv } from './core.js';

const KEY = 'iryohi-matome/v1';
const PAGE = 100;
const RATES = ['0', '5', '10', '20', '23', '33', '40', '45'];
const $ = (id) => document.getElementById(id);
const yen = (n) => `${n.toLocaleString('ja-JP')}円`;

let state = { settings: { income: '', rate: '10', checkup: false }, rows: [] };
let editing = -1;
let page = 0;
let deleted = [];
let canSave = true;
let badDate = ''; // 編集中の行の、読めなかった支払日

function message(text, isError = false) {
  $('message').textContent = text;
  $('message').className = isError ? 'error' : '';
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    if (!Array.isArray(data?.rows)) throw new Error('形式が違います');
    state = {
      settings: {
        income: String(data.settings?.income ?? ''),
        rate: RATES.includes(String(data.settings?.rate)) ? String(data.settings.rate) : '10',
        checkup: data.settings?.checkup === true,
      },
      rows: data.rows.slice(0, MAX_ROWS).map(normalizeRow),
    };
  } catch {
    canSave = false; // 読めないデータは上書きしない
    message('保存データを読み込めませんでした。この状態では保存しません。「すべて削除」で初期化できます。', true);
  }
}

function save() {
  if (!canSave) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    message('ブラウザに保存できません。「CSVで保存」で控えを取ってください。', true);
  }
}

function cell(tr, text, cls) {
  const td = tr.insertCell();
  td.textContent = text;
  if (cls) td.className = cls;
  return td;
}

function button(parent, label, onClick) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  b.addEventListener('click', onClick);
  parent.append(b);
}

function options(id, values) {
  $(id).replaceChildren(...[...new Set(values.filter(Boolean))].map((v) => new Option(v)));
}

function render() {
  const s = summarize(state.rows, state.settings);
  const pages = Math.max(1, Math.ceil(state.rows.length / PAGE));
  page = Math.min(page, pages - 1);
  $('rows').replaceChildren();
  state.rows.slice(page * PAGE, (page + 1) * PAGE).forEach((r, n) => {
    const i = page * PAGE + n;
    const tr = $('rows').insertRow();
    const c = s.checks[i];
    const first = cell(tr, r.date);
    for (const [list, cls] of [[c.errors, 'error'], [c.warnings, 'warn']]) {
      for (const text of list) {
        const div = document.createElement('div');
        div.className = cls;
        div.textContent = text;
        first.append(div);
      }
    }
    cell(tr, r.person);
    cell(tr, r.payee);
    cell(tr, r.category);
    cell(tr, r.amount, 'num');
    cell(tr, r.reimbursed, 'num');
    cell(tr, r.selfmed ? '○' : '');
    const ops = cell(tr, '');
    button(ops, '編集', () => startEdit(i));
    button(ops, '削除', () => remove(i));
  });
  $('pager').hidden = pages === 1;
  $('pageInfo').textContent = ` ${page + 1} / ${pages} `;
  $('prev').disabled = page === 0;
  $('next').disabled = page === pages - 1;
  $('undoBtn').hidden = deleted.length === 0;
  options('people', state.rows.map((r) => r.person));
  options('payees', state.rows.map((r) => r.payee));

  $('excluded').textContent = s.excluded ? `エラーのある${s.excluded}件は、下の金額に含めていません。` : '';
  if (s.incomeError) $('excluded').textContent += ' 総所得金額等は整数で入力してください（今は200万円以上として計算）。';
  $('medical').textContent = yen(s.medical);
  $('medicalDetail').textContent = `支払 ${yen(s.paid)} − 補填 ${yen(s.reimbursed)} − 足切り ${yen(s.threshold)}／軽減の目安 ${yen(s.medicalSaving)}`;
  $('selfResult').textContent = yen(s.selfmed);
  $('selfDetail').textContent = state.settings.checkup
    ? `対象医薬品 ${yen(s.selfNet)} − 12,000円（上限88,000円）／軽減の目安 ${yen(s.selfmedSaving)}`
    : `健康診断などの取組にチェックがないため対象外（取組があれば ${yen(s.selfmedIfCheckup)}）`;
  $('medicalCard').classList.toggle('best', s.better === 'medical');
  $('selfCard').classList.toggle('best', s.better === 'selfmed');
  $('verdict').textContent = {
    medical: '入力内容では、医療費控除の控除額のほうが大きくなります。',
    selfmed: '入力内容では、セルフメディケーション税制の控除額のほうが大きくなります。',
    same: '入力内容では、控除額は同じです。',
    none: '入力内容では、どちらの控除額も0円です。',
  }[s.better];
  $('groups').replaceChildren();
  for (const g of s.groups) {
    const tr = $('groups').insertRow();
    cell(tr, g.person);
    cell(tr, g.payee);
    cell(tr, String(g.count), 'num');
    cell(tr, yen(g.amount), 'num');
    cell(tr, yen(g.reimbursed), 'num');
  }
}

function resetForm() {
  editing = -1;
  badDate = '';
  for (const id of ['amount', 'reimbursed', 'payee']) $(id).value = '';
  $('selfmed').checked = false;
  $('submit').textContent = '追加';
  $('cancel').hidden = true;
}

function startEdit(i) {
  editing = i;
  const r = state.rows[i];
  for (const f of FIELDS) if (f !== 'selfmed') $(f).value = r[f];
  // 日付欄は読めない値を空にするので、入力し直してもらう
  badDate = normalizeDate(r.date) === null ? r.date : '';
  const fix = [];
  if (badDate) fix.push(`支払日「${badDate}」は読めないため、入力し直してください`);
  if (!CATEGORIES.includes(r.category)) fix.push(`区分「${r.category}」はないため、選び直してください`);
  message(fix.join('／'), fix.length > 0);
  $('selfmed').checked = r.selfmed === '1';
  if (!CATEGORIES.includes(r.category)) $('category').value = CATEGORIES[0];
  $('submit').textContent = '更新';
  $('cancel').hidden = false;
  $('person').focus();
}

function remove(i) {
  deleted.push({ index: i, row: state.rows[i] });
  state.rows.splice(i, 1);
  resetForm();
  save();
  render();
}

function download(name, content) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

$('category').replaceChildren(...CATEGORIES.map((c) => new Option(c)));
$('form').addEventListener('submit', (e) => {
  e.preventDefault();
  if ($('date').validity.badInput) return message('支払日を最後まで入力するか、空欄にしてください。', true);
  if (badDate && !$('date').value) return message(`支払日「${badDate}」を入力し直してください。`, true);
  const row = normalizeRow(Object.fromEntries(FIELDS.map((f) => [f, f === 'selfmed' ? ($(f).checked ? '1' : '') : $(f).value])));
  const { errors } = checkRow(row);
  if (errors.length) return message(errors.join('／'), true);
  if (editing < 0) {
    if (state.rows.length >= MAX_ROWS) return message(`一度に扱えるのは${MAX_ROWS}件までです`, true);
    state.rows.push(row);
    page = Math.floor((state.rows.length - 1) / PAGE);
  } else state.rows[editing] = row;
  message(editing < 0 ? '追加しました。' : '更新しました。');
  resetForm();
  save();
  render();
});
$('cancel').addEventListener('click', resetForm);
$('undoBtn').addEventListener('click', () => {
  if (state.rows.length >= MAX_ROWS) return message('件数の上限のため元に戻せません。', true);
  const d = deleted.pop();
  state.rows.splice(d.index, 0, d.row);
  resetForm();
  save();
  render();
});
$('clearBtn').addEventListener('click', () => {
  if (!confirm('入力した明細と条件をすべて削除します。よろしいですか？')) return;
  try { localStorage.removeItem(KEY); } catch { /* 保存できない環境 */ }
  location.reload();
});
$('importBtn').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', async () => {
  const file = $('file').files[0];
  $('file').value = '';
  if (!file) return;
  try {
    if (file.size > 2 * 1024 * 1024) throw new Error('ファイルが大きすぎます（2MBまで）');
    const buf = await file.arrayBuffer();
    let text;
    try { text = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { text = new TextDecoder('shift_jis').decode(buf); }
    const rows = csvToRows(text);
    if (state.rows.length && !confirm(`今の${state.rows.length}件を、CSVの${rows.length}件に置き換えます。よろしいですか？`)) return;
    state.rows = rows;
    deleted = [];
    page = 0;
    resetForm();
    message(`${rows.length}件を読み込みました。`);
    if (!canSave) message(`${rows.length}件を読み込みましたが、保存していません。「すべて削除」で初期化してから読み込み直してください。`, true);
    save();
    render();
  } catch (e) {
    message(e.message, true);
  }
});
$('exportBtn').addEventListener('click', () => download('iryohi-2026.csv', rowsToCsv(state.rows)));
$('sampleBtn').addEventListener('click', () => download('iryohi-sample.csv', rowsToCsv([
  normalizeRow({ date: '2026-03-10', person: '山田花子', payee: 'さくら内科', amount: '3200' }),
  normalizeRow({ date: '2026-04-02', person: '山田花子', payee: 'みどり薬局', category: '医薬品購入', amount: '1480', selfmed: '1' }),
])));
$('tsvBtn').addEventListener('click', () => {
  const tsv = toFormTsv(state.rows);
  if (!tsv) return message('出力できる明細がありません。', true);
  download('iryohi-form.tsv', `\uFEFF${tsv}\r\n`);
});
$('prev').addEventListener('click', () => { page -= 1; render(); });
$('next').addEventListener('click', () => { page += 1; render(); });
for (const id of ['income', 'rate', 'checkup']) {
  $(id).addEventListener('input', () => {
    state.settings[id] = id === 'checkup' ? $(id).checked : $(id).value;
    save();
    render();
  });
}

function show() {
  $('income').value = state.settings.income;
  $('rate').value = state.settings.rate;
  $('checkup').checked = state.settings.checkup;
  render();
}

// 別のタブで変更されたら読み直す（古い内容で上書きしないため）
addEventListener('storage', (e) => {
  if (e.key !== null && e.key !== KEY) return;
  state = { settings: { income: '', rate: '10', checkup: false }, rows: [] };
  canSave = true;
  deleted = [];
  resetForm();
  message('別のタブでの変更を反映しました。');
  load();
  show();
});

load();
show();
