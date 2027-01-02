import { evaluate, summarize, validateContract, monthIndex, monthLabel, STATUS_LABEL, LIMITS } from './calc.js';
import { toCsv, contractsToCsv, csvToContracts, decodeText, toNumber, toMonth } from './csv.js';

const KEY = 'lease-soroban-v1';
const $ = (id) => document.getElementById(id);
const yen = (n) => n.toLocaleString('ja-JP');
const DEFAULTS = { applyStart: '2027-04', useShort: true, useLow: true, lowLimit: 3000000 };
const state = { settings: { ...DEFAULTS }, contracts: [] };
let editing = null, selected = null, results = [], years = [];

function validSettings(s) {
  return s && monthIndex(s.applyStart) !== null && typeof s.useShort === 'boolean' && typeof s.useLow === 'boolean'
    && Number.isInteger(s.lowLimit) && s.lowLimit >= 0;
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    if (validSettings(data.settings)) state.settings = data.settings;
    state.contracts = data.contracts.filter((c) => c && !validateContract(c).length).slice(0, LIMITS.contracts);
    if (state.contracts.length !== data.contracts.length) throw new Error('broken');
  } catch {
    // 読めなかった元データは上書き前に退避する
    try { localStorage.setItem(`${KEY}-backup`, localStorage.getItem(KEY)); } catch { /* 保存不可 */ }
    $('notice').textContent = '保存データの一部を読み込めませんでした。元のデータは端末内に退避しています。';
  }
}

function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch { $('notice').textContent = 'この端末に保存できません。契約一覧をCSVで保存してください。'; }
}

function el(tag, text, attrs = {}) {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
}

function table(target, head, rows) {
  const t = $(target);
  t.replaceChildren();
  const thead = t.createTHead().insertRow();
  head.forEach((h) => thead.append(el('th', h, h === '操作' ? { class: 'actions' } : {})));
  const body = t.createTBody();
  for (const cells of rows) {
    const tr = body.insertRow();
    for (const c of cells) {
      if (c instanceof Node) tr.append(c);
      else tr.append(el('td', c));
    }
  }
}

const YEAR_HEAD = ['年度', 'リース負債 期首', '新規計上', '利息', '支払', 'リース負債 期末', 'うち1年内', 'うち1年超',
  '使用権資産 期首', '償却費', '使用権資産 期末', '簡便扱いの費用', '新基準の費用', '支払額ベースの費用', '費用の差'];
const yearValues = (y) => [y.opening, y.additions, y.interest, y.payments, y.closing, y.current, y.noncurrent,
  y.assetOpening, y.depreciation, y.assetClosing, y.exempt, y.newExpense, y.oldExpense, y.difference];
const yearName = (y) => `${monthLabel(y.from)}〜${monthLabel(y.to)}`;
const SCHEDULE_HEAD = ['年月', '負債の期首', '支払', '利息', '負債の期末', '償却費', '使用権資産の期末'];
const scheduleValues = (r) => [r.opening, r.payment, r.interest, r.closing, r.depreciation, r.asset];

function render() {
  results = state.contracts.map((c) => evaluate(c, state.settings));
  years = summarize(results, state.settings);

  table('contracts', ['契約名', '開始', '月数', '月額', 'リース料総額', '判定', '計上額', '操作'], results.map((r, i) => {
    const actions = el('td', undefined, { class: 'actions' });
    const add = (label, fn) => {
      const b = el('button', label, { type: 'button', 'aria-label': `${r.contract.name}を${label}` });
      b.addEventListener('click', fn);
      actions.append(b);
    };
    if (r.status === 'onbs') add('表示', () => { selected = i; renderDetail(); $('detail').scrollIntoView(); });
    add('編集', () => startEdit(i));
    add('削除', () => {
      if (!confirm(`「${r.contract.name}」を削除しますか?`)) return;
      state.contracts.splice(i, 1);
      selected = null; stopEdit(); persist(); render();
    });
    return [r.contract.name, r.contract.start, String(r.contract.term), yen(r.contract.payment), yen(r.total),
      STATUS_LABEL[r.status], r.status === 'onbs' ? yen(r.liability) : '—', actions];
  }));
  $('notes').replaceChildren(...results.flatMap((r) => r.notes.map((n) => el('li', `${r.contract.name}: ${n}`))));
  const excluded = results.filter((r) => r.status === 'unsupported').map((r) => r.contract.name);
  $('excluded').hidden = !excluded.length;
  $('excluded').textContent = `次の${excluded.length}件は下の集計に含まれていません(個別に検討してください): ${excluded.join('、')}`;
  table('years', YEAR_HEAD, years.map((y) => [yearName(y), ...yearValues(y).map(yen)]));
  renderDetail();
}

function renderDetail() {
  const r = selected === null ? null : results[selected];
  $('detail').hidden = !r || r.status !== 'onbs';
  if ($('detail').hidden) return;
  $('detailName').textContent = r.contract.name;
  table('schedule', SCHEDULE_HEAD, r.rows.map((row) => [monthLabel(row.month), ...scheduleValues(row).map(yen)]));
}

function startEdit(i) {
  const c = state.contracts[i];
  editing = i;
  for (const k of ['name', 'start', 'term', 'payment', 'timing', 'rate']) $(k).value = c[k];
  $('purchaseOption').checked = c.purchaseOption;
  $('save').textContent = '更新';
  $('cancel').hidden = false;
  $('formError').textContent = '';
  $('name').focus();
}

function stopEdit() {
  editing = null;
  $('form').reset();
  $('save').textContent = '追加';
  $('cancel').hidden = true;
  $('formError').textContent = '';
}

$('form').addEventListener('submit', (e) => {
  e.preventDefault();
  const c = {
    name: $('name').value.trim(), start: toMonth($('start').value), term: toNumber($('term').value),
    payment: toNumber($('payment').value), timing: $('timing').value, rate: toNumber($('rate').value),
    purchaseOption: $('purchaseOption').checked,
  };
  const errors = validateContract(c);
  if (editing === null && state.contracts.length >= LIMITS.contracts) errors.push(`契約は${LIMITS.contracts}件までです`);
  $('formError').textContent = errors.join('\n');
  if (errors.length) return;
  if (editing === null) state.contracts.push(c);
  else state.contracts[editing] = c;
  $('notice').textContent = '';
  stopEdit(); persist(); render();
});
$('cancel').addEventListener('click', stopEdit);

function showSettings() {
  const s = state.settings;
  $('applyStart').value = s.applyStart;
  $('useShort').checked = s.useShort;
  $('useLow').checked = s.useLow;
  $('lowLimit').value = yen(s.lowLimit);
}

$('settings').addEventListener('submit', (e) => e.preventDefault());
$('settings').addEventListener('change', () => {
  const next = {
    applyStart: toMonth($('applyStart').value), useShort: $('useShort').checked, useLow: $('useLow').checked,
    lowLimit: toNumber($('lowLimit').value),
  };
  if (!validSettings(next)) {
    $('settingsError').textContent = '期首(2027-04の形式)と少額の目安(0以上の整数)を確認してください。直前の値で計算しています。';
    return;
  }
  $('settingsError').textContent = '';
  state.settings = next;
  persist(); render();
});

function download(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  const a = el('a', undefined, { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

$('exportContracts').addEventListener('click', () => download('lease-contracts.csv', contractsToCsv(state.contracts)));
$('exportYears').addEventListener('click', () => download('lease-years.csv',
  toCsv([YEAR_HEAD, ...years.map((y) => [yearName(y), ...yearValues(y)])])));
$('exportSchedule').addEventListener('click', () => download('lease-schedule.csv',
  toCsv([SCHEDULE_HEAD, ...results[selected].rows.map((r) => [monthLabel(r.month), ...scheduleValues(r)])])));
$('print').addEventListener('click', () => print());

$('import').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    if (file.size > 1e6) throw new Error('ファイルが大きすぎます(1MBまで)');
    const { contracts, errors } = csvToContracts(decodeText(await file.arrayBuffer()));
    if (errors.length) throw new Error(errors.slice(0, 10).join('\n'));
    if (state.contracts.length && !confirm(`今の${state.contracts.length}件を、CSVの${contracts.length}件に置き換えますか?`)) return;
    state.contracts = contracts;
    selected = null; stopEdit(); persist(); render();
    $('notice').textContent = `${contracts.length}件を取り込みました。`;
  } catch (err) {
    $('notice').textContent = '';
    $('formError').textContent = `取り込めませんでした\n${err.message}`;
  }
});

$('sample').addEventListener('click', () => {
  if (state.contracts.length && !confirm('今の一覧を記入例に置き換えますか?')) return;
  const c = (name, start, term, payment, timing, rate) => ({ name, start, term, payment, timing, rate, purchaseOption: false });
  state.contracts = [
    c('本社事務所', '2025-04', 60, 450000, 'advance', 1.5),
    c('営業車', '2027-07', 60, 55000, 'arrears', 2),
    c('複合機', '2027-04', 60, 18000, 'arrears', 2),
    c('催事スペース', '2027-10', 6, 200000, 'advance', 1.5),
  ];
  selected = null; stopEdit(); persist(); render();
});

$('clear').addEventListener('click', () => {
  if (!confirm('契約をすべて消しますか?')) return;
  state.contracts = [];
  selected = null; stopEdit(); persist(); render();
  $('notice').textContent = '';
});

load();
showSettings();
render();
