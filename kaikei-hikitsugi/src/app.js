import { MAX_AMOUNT, parseAmount, isValidDate, yen, ledger, summarize, reconcile, warnings } from './calc.js';
import { MAX_CATEGORIES, MAX_ENTRIES, emptyState, validate, toCsv, nextYear, newId } from './data.js';

const KEY = 'kaikei-hikitsugi:v1';
const BROKEN_KEY = `${KEY}:broken`;
const $ = (s) => document.querySelector(s);
const basic = $('#basic');
const entryForm = $('#entry');
const actualForm = $('#actual');
let editing = null;
let state = load();

/** 要素を作る。文字はすべて textContent で入れる(HTMLとして解釈しない)。 */
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'aria-label') node.setAttribute(k, v);
    else node[k] = v;
  }
  node.append(...children);
  return node;
}
const td = (text, className = '') => el('td', { textContent: text, className });

function showAlert(message) {
  $('#alert').textContent = message;
  $('#alert').hidden = !message;
}

function load() {
  let raw = null;
  try {
    raw = localStorage.getItem(KEY);
    if (raw === null) return emptyState();
    return validate(JSON.parse(raw));
  } catch {
    // 壊れたデータは上書きせず別の場所に退避する
    try {
      if (raw === null) throw new Error('storage unavailable');
      localStorage.setItem(BROKEN_KEY, raw);
      queueMicrotask(() => showAlert('保存データを読み込めなかったため、空の帳簿を表示しています。元のデータはブラウザ内に退避しました。ひきつぎファイルがあれば読み込んでください。'));
    } catch {
      queueMicrotask(() => showAlert('このブラウザでは保存できません。閉じる前にひきつぎファイルを保存してください。'));
    }
    return emptyState();
  }
}

function save() {
  try {
    validate(state); // 読み戻せない内容は保存しない(前回の保存を残す)
  } catch (e) {
    showAlert(`保存できない内容があります: ${e.message}`);
    return;
  }
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    showAlert('ブラウザに保存できませんでした。閉じる前にひきつぎファイルを保存してください。');
  }
}

function update() {
  save();
  render();
}

function fillForms() {
  for (const name of ['org', 'treasurer', 'start', 'end']) basic.elements[name].value = state[name];
  basic.elements.carry.value = state.carry;
  actualForm.elements.cash.value = state.actual.cash ?? '';
  actualForm.elements.bank.value = state.actual.bank ?? '';
}

function fillCategoryOptions(selected) {
  const select = entryForm.elements.categoryId;
  const type = entryForm.elements.type.value;
  const keep = selected ?? select.value;
  select.replaceChildren(...state.categories.filter((c) => c.type === type)
    .map((c) => el('option', { value: c.id, textContent: c.name })));
  if ([...select.options].some((o) => o.value === keep)) select.value = keep;
}

function renderCategories() {
  $('#cats').replaceChildren(...state.categories.map((c) => {
    const name = el('input', { value: c.name, maxLength: 40, 'aria-label': `${c.name}の費目名` });
    name.addEventListener('change', () => {
      const v = name.value.trim();
      if (!v || state.categories.some((o) => o !== c && o.type === c.type && o.name === v)) {
        name.value = c.name;
        showAlert('費目名は空欄や重複にできません。');
        return;
      }
      c.name = v;
      showAlert('');
      save();
      renderDerived();
      name.setAttribute('aria-label', `${v}の費目名`);
      budget.setAttribute('aria-label', `${v}の予算`);
      del.setAttribute('aria-label', `${v}を削除`);
    });
    const budget = el('input', { value: c.budget, inputMode: 'numeric', 'aria-label': `${c.name}の予算` });
    budget.addEventListener('change', () => {
      const n = budget.value.trim() === '' ? 0 : parseAmount(budget.value);
      if (n === null) {
        budget.value = c.budget;
        showAlert('予算は0以上の整数で入力してください。');
        return;
      }
      c.budget = n;
      budget.value = n;
      showAlert('');
      save();
      renderDerived();
    });
    const del = el('button', { type: 'button', textContent: '削除', 'aria-label': `${c.name}を削除` });
    del.addEventListener('click', () => {
      if (state.entries.some((e) => e.categoryId === c.id)) {
        showAlert(`「${c.name}」は出納帳で使われているため削除できません。`);
        return;
      }
      state.categories = state.categories.filter((o) => o !== c);
      showAlert('');
      update();
    });
    return el('tr', {}, td(c.type === 'income' ? '収入' : '支出'), el('td', {}, name), el('td', {}, budget), el('td', {}, del));
  }));
}

function renderLedger() {
  const names = new Map(state.categories.map((c) => [c.id, c.name]));
  const rows = ledger(state).map((e) => {
    const edit = el('button', { type: 'button', textContent: '編集', 'aria-label': `${e.date} ${e.memo}を編集` });
    edit.addEventListener('click', () => startEdit(e.id));
    const del = el('button', { type: 'button', textContent: '削除', 'aria-label': `${e.date} ${e.memo}を削除` });
    del.addEventListener('click', () => {
      if (!confirm(`${e.date} ${names.get(e.categoryId)} ${yen(e.amount)} を削除しますか?`)) return;
      state.entries = state.entries.filter((o) => o.id !== e.id);
      if (editing === e.id) stopEdit();
      update();
    });
    return el('tr', {},
      td(e.date), td(names.get(e.categoryId), 'wrap'), td(e.memo, 'wrap'),
      td(e.type === 'income' ? yen(e.amount) : '', 'num'), td(e.type === 'expense' ? yen(e.amount) : '', 'num'),
      td(yen(e.balance), 'num'), td(e.receipt, 'wrap'), el('td', {}, edit, ' ', del));
  });
  $('#rows').replaceChildren(...(rows.length ? rows : [el('tr', {}, el('td', { colSpan: 8, textContent: 'まだ記録がありません。' }))]));
}

function reportTable(title, section, extraFirst) {
  const row = (cells, className = '') => el('tr', { className },
    td(cells[0], 'wrap'), ...cells.slice(1).map((c) => td(c, 'num')));
  const body = el('tbody');
  let { budget, actual } = section;
  if (extraFirst !== undefined) {
    body.append(row(['前年度繰越金', yen(extraFirst), yen(extraFirst), yen(0)]));
    budget += extraFirst;
    actual += extraFirst;
  }
  for (const r of section.rows) body.append(row([r.name, yen(r.budget), yen(r.actual), yen(r.diff)]));
  body.append(row(['合計', yen(budget), yen(actual), yen(actual - budget)], 'total'));
  const head = el('thead', {}, el('tr', {}, ...['費目', '予算', '決算', '差額(決算−予算)'].map((t) => el('th', { textContent: t }))));
  return el('div', {}, el('h3', { textContent: title }), el('div', { className: 'scroll' }, el('table', {}, head, body)));
}

function ledgerAppendix() {
  const names = new Map(state.categories.map((c) => [c.id, c.name]));
  const head = el('tr', {}, ...['日付', '費目', '摘要', '収入', '支出', '残高', '領収書'].map((t) => el('th', { textContent: t })));
  const body = ledger(state).map((e) => el('tr', {},
    td(e.date), td(names.get(e.categoryId), 'wrap'), td(e.memo, 'wrap'),
    td(e.type === 'income' ? yen(e.amount) : '', 'num'), td(e.type === 'expense' ? yen(e.amount) : '', 'num'),
    td(yen(e.balance), 'num'), td(e.receipt, 'wrap')));
  return el('div', { className: 'appendix' },
    el('h3', { textContent: `出納帳(前年度繰越金 ${yen(state.carry)})` }),
    el('div', { className: 'scroll' }, el('table', {}, el('thead', {}, head), el('tbody', {}, ...body))));
}

function renderReport() {
  const s = summarize(state);
  const r = reconcile(state);
  const parts = [
    el('h2', { id: 'h-report', textContent: '収支報告書' }),
    el('p', { textContent: `団体名: ${state.org || '(未入力)'}` }),
    el('p', { textContent: `会計期間: ${state.start || '—'} 〜 ${state.end || '—'}` }),
    reportTable('収入の部', s.income, s.carry),
    reportTable('支出の部', s.expense),
    el('p', { id: 'next-carry', textContent: `次年度繰越金: ${yen(s.totalIncome)} − ${yen(s.expense.actual)} = ${yen(s.nextCarry)}` }),
  ];
  if (r) {
    parts.push(el('p', { textContent: `繰越金の内訳: 現金 ${yen(state.actual.cash ?? 0)}、預金 ${yen(state.actual.bank ?? 0)}${r.diff ? `(帳簿との差額 ${yen(r.diff)})` : ''}` }));
  }
  const outside = state.entries.filter((e) => (state.start && e.date < state.start) || (state.end && e.date > state.end)).length;
  if (outside) parts.push(el('p', { textContent: `※会計期間外の日付の明細が${outside}件含まれています。` }));
  parts.push(el('div', { className: 'sign' },
    el('p', { textContent: `上記のとおり報告します。　　　年　　月　　日　会計 ${state.treasurer}　　　　　　印` }),
    el('p', { textContent: '監査の結果、適正であると認めます。　　　年　　月　　日　監査　　　　　　　　　印' })));
  // 署名欄は収支報告書のページに残し、出納帳はその後ろに付ける
  if ($('#with-ledger').checked) parts.push(ledgerAppendix());
  $('#report').replaceChildren(...parts);
}

/** 入力欄を作り直さない部分の再描画(費目表の入力中にフォーカスを保つ)。 */
function renderDerived() {
  fillCategoryOptions();
  renderLedger();
  renderReport();
  const r = reconcile(state);
  $('#recon').textContent = !r ? '現金と預金の残高を入れると、帳簿と合うか確認します。'
    : r.diff === 0 ? `帳簿残高 ${yen(r.book)} と一致しています。`
    : `帳簿残高 ${yen(r.book)} に対して実際は ${yen(r.actual)} です(差額 ${yen(r.diff)})。`;
  $('#warnings').replaceChildren(...warnings(state).map((w) => el('li', { textContent: w, className: 'wrap' })));
}

function render() {
  renderCategories();
  renderDerived();
}

function startEdit(id) {
  const e = state.entries.find((o) => o.id === id);
  editing = id;
  entryForm.elements.type.value = e.type;
  fillCategoryOptions(e.categoryId);
  for (const name of ['date', 'amount', 'memo', 'receipt']) entryForm.elements[name].value = e[name];
  $('#submit').textContent = '変更を保存';
  $('#cancel').hidden = false;
  entryForm.elements.date.focus();
}

function stopEdit() {
  editing = null;
  for (const name of ['amount', 'memo', 'receipt']) entryForm.elements[name].value = '';
  $('#submit').textContent = '追加する';
  $('#cancel').hidden = true;
  $('#entry-error').textContent = '';
}

entryForm.elements.type.addEventListener('change', () => fillCategoryOptions());
$('#cancel').addEventListener('click', stopEdit);
entryForm.addEventListener('submit', (ev) => {
  ev.preventDefault();
  const f = entryForm.elements;
  const amount = parseAmount(f.amount.value);
  const error = !isValidDate(f.date.value) ? '日付を入力してください。'
    : !f.categoryId.value ? 'この区分の費目がありません。先に費目を追加してください。'
    : !amount ? '金額は1以上100億以下の整数で入力してください。'
    : !editing && state.entries.length >= MAX_ENTRIES ? `明細は${MAX_ENTRIES}件までです。` : '';
  $('#entry-error').textContent = error;
  if (error) return;
  const data = {
    id: editing ?? newId(), date: f.date.value, type: f.type.value, categoryId: f.categoryId.value,
    amount, memo: f.memo.value.trim(), receipt: f.receipt.value.trim(),
  };
  const i = state.entries.findIndex((e) => e.id === editing);
  if (i >= 0) state.entries[i] = data;
  else state.entries.push(data);
  stopEdit();
  update();
  f.amount.focus();
});

basic.addEventListener('submit', (e) => e.preventDefault());
basic.addEventListener('change', (ev) => {
  const { name, value } = ev.target;
  if (name === 'carry') {
    const n = value.trim() === '' ? 0 : parseAmount(value);
    if (n === null) {
      showAlert('繰越金は0以上の整数で入力してください。');
      ev.target.value = state.carry;
      return;
    }
    state.carry = n;
    ev.target.value = n;
  } else if ((name === 'start' || name === 'end') && value !== '' && !isValidDate(value)) {
    showAlert('年度の日付は西暦4桁で入力してください。');
    ev.target.value = state[name];
    return;
  } else {
    state[name] = value.trim();
  }
  showAlert(state.start && state.end && state.start > state.end ? '年度の終了日が開始日より前になっています。' : '');
  save();
  renderDerived();
});

actualForm.addEventListener('submit', (e) => e.preventDefault());
actualForm.addEventListener('change', (ev) => {
  const { name, value } = ev.target;
  const n = value.trim() === '' ? null : parseAmount(value);
  if (value.trim() !== '' && n === null) {
    showAlert('残高は0以上の整数で入力してください。');
    ev.target.value = state.actual[name] ?? '';
    return;
  }
  state.actual[name] = n;
  ev.target.value = n ?? '';
  showAlert('');
  save();
  renderDerived();
});

$('#addcat').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const form = ev.target;
  const name = form.elements.name.value.trim();
  const type = form.elements.type.value;
  if (!name || state.categories.some((c) => c.type === type && c.name === name)) {
    showAlert('費目名は空欄や重複にできません。');
    return;
  }
  if (state.categories.length >= MAX_CATEGORIES) {
    showAlert(`費目は${MAX_CATEGORIES}件までです。`);
    return;
  }
  state.categories.push({ id: newId(), type, name, budget: 0 });
  form.elements.name.value = '';
  showAlert('');
  update();
});

function download(filename, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  el('a', { href: url, download: filename }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const fileBase = () => `${(state.org || '会計').replace(/[\\/:*?"<>|]/g, '_')}_${state.start.slice(0, 4) || 'nendo'}`;

$('#with-ledger').addEventListener('change', renderReport);
$('#print').addEventListener('click', () => window.print());
$('#csv').addEventListener('click', () => download(`${fileBase()}_出納帳.csv`, toCsv(state, ledger(state)), 'text/csv;charset=utf-8'));
const exportFile = () => download(`${fileBase()}_ひきつぎ.json`, JSON.stringify(state, null, 2), 'application/json');
$('#export').addEventListener('click', exportFile);

const hasData = () => state.entries.length > 0 || state.org !== '' || state.carry > 0;

function replaceState(next) {
  state = next;
  stopEdit();
  showAlert('');
  fillForms();
  update();
}

$('#import').addEventListener('change', async (ev) => {
  const file = ev.target.files[0];
  ev.target.value = '';
  if (!file) return;
  try {
    if (file.size > 5_000_000) throw new Error('ファイルが大きすぎます');
    let raw;
    try {
      raw = JSON.parse((await file.text()).replace(/^\uFEFF/, ''));
    } catch {
      throw new Error('JSONとして読めません');
    }
    const next = validate(raw);
    if (hasData() && !confirm('今の帳簿を、読み込んだ内容に置き換えます。よろしいですか?')) return;
    replaceState(next);
  } catch (e) {
    showAlert(`読み込めませんでした: ${e.message}`);
  }
});

$('#demo').addEventListener('click', () => {
  if (hasData() && !confirm('今の帳簿を消して記入例に置き換えます。よろしいですか?')) return;
  const d = emptyState();
  const y = d.start.slice(0, 4);
  const id = (name) => d.categories.find((c) => c.name === name).id;
  d.org = 'さくら町内会(記入例)';
  d.treasurer = '山田 花子';
  d.carry = 52000;
  for (const [name, budget] of [['会費', 120000], ['補助金・助成金', 30000], ['行事費', 100000], ['消耗品費', 15000]]) {
    d.categories.find((c) => c.name === name).budget = budget;
  }
  const add = (date, type, cname, memo, amount, receipt = '') =>
    d.entries.push({ id: newId(), date, type, categoryId: id(cname), memo, amount, receipt });
  add(`${y}-04-20`, 'income', '会費', '年会費 40世帯', 120000);
  add(`${y}-06-05`, 'income', '補助金・助成金', '市の地域活動補助金', 30000);
  add(`${y}-07-28`, 'expense', '行事費', '夏祭り 飲み物・景品', 68400, '1');
  add(`${y}-09-10`, 'expense', '消耗品費', 'コピー用紙・ごみ袋', 8250, '2');
  add(`${y}-10-18`, 'expense', '行事費', '防災訓練', 21000, '3');
  replaceState(d);
});

$('#next').addEventListener('click', () => {
  const carry = summarize(state).nextCarry;
  if (carry < 0) {
    showAlert('帳簿残高がマイナスのため、次年度の帳簿を作れません。記録を見直してください。');
    return;
  }
  if (carry > MAX_AMOUNT) {
    showAlert('繰越金が上限(100億円)を超えるため、次年度の帳簿を作れません。');
    return;
  }
  if (!confirm(`繰越金 ${yen(carry)} で次年度の帳簿を作ります。今年度の明細は画面から消えます。\n今年度分のひきつぎファイルを自動で保存してから作ります。`)) return;
  exportFile();
  replaceState(nextYear(state, carry));
});

$('#reset').addEventListener('click', () => {
  if (!confirm('すべての記録を消します。元に戻せません。よろしいですか?')) return;
  try { localStorage.removeItem(BROKEN_KEY); } catch { /* 保存できない環境 */ }
  replaceState(emptyState());
});

// 別のタブで変更されたら読み直す(古い画面で上書きしないように)
window.addEventListener('storage', (e) => {
  if (e.key !== KEY) return;
  state = load();
  stopEdit();
  fillForms();
  render();
});

fillForms();
render();
