import { checkRow, summarize, STATUS } from './rules.js';
import { parseCsv, toRecords, toCsv, decodeBytes, COLUMNS } from './csv.js';
import { formatDate } from './dates.js';

const $ = (id) => document.getElementById(id);
let results = [];

function localToday() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
$('today').value = localToday();

const SAMPLE_ROWS = [
  COLUMNS.map(([, label]) => label),
  ['サンプル商事', 'ロゴ制作', '取適法', '2026-10-01', '2026-11-30', '2026-11-30', '110000', 'はい', 'いいえ', '振込', ''],
  ['サンプル工業', '部品加工', '取適法', '2026-09-05', '2026-11-30', '2026-11-30', '550000', 'いいえ', 'いいえ', '振込', ''],
  ['個人A', '記事執筆', 'フリーランス法', '2026-12-01', '2027-01-29', '', '33000', 'いいえ', 'いいえ', '振込', ''],
  ['個人B', '撮影（再委託）', '再委託', '', '2026-12-25', '', '80000', 'いいえ', 'いいえ', '振込', '2026-11-30'],
];

function td(text) {
  const el = document.createElement('td');
  el.textContent = text;
  return el;
}

const HEADINGS = ['判定', '取引先・案件', '区分', '受領日', '支払期日', '支払日', '上限日', '内容'];

function render() {
  const s = summarize(results);
  $('summary').textContent = `基準日 ${$('today').value}・全${s.total}件: 違反の可能性 ${s.ng}件 / 要確認 ${s.warn}件 / 問題なし ${s.ok}件 / 入力エラー ${s.error}件`
    + (s.interest ? ` / 遅延利息の概算合計 ${s.interest.toLocaleString('ja-JP')}円` : '');
  const order = { ng: 0, error: 1, warn: 2, ok: 3 };
  const hideOk = $('only').checked;
  const list = results.filter((r) => !(hideOk && r.status === 'ok'))
    .sort((a, b) => order[a.status] - order[b.status]);
  $('rows').replaceChildren(...list.map((r) => {
    const tr = document.createElement('tr');
    tr.className = r.status;
    const i = r.input;
    const name = [i.partner, i.title].filter(Boolean).join(' / ') || `${r.no}件目`;
    tr.append(td(STATUS[r.status]), td(name), td(r.lawLabel), td(i.received || '—'), td(i.due || '—'), td(i.paid || '—'),
      td(r.limit === null ? '—' : formatDate(r.limit)));
    const cell = document.createElement('td');
    if (r.messages.length) {
      const ul = document.createElement('ul');
      for (const m of r.messages) {
        const li = document.createElement('li');
        li.textContent = m;
        ul.append(li);
      }
      cell.append(ul);
    }
    tr.append(cell);
    // スマホ表示で各項目の見出しに使う
    [...tr.children].forEach((c, n) => { c.dataset.label = HEADINGS[n]; });
    return tr;
  }));
  $('result').hidden = false;
}

function clearResults() {
  results = [];
  $('result').hidden = true;
  $('error').textContent = '';
}

function show(records) {
  const today = $('today').value;
  results = records.map((rec, n) => ({ ...checkRow(rec, today), no: n + 1 }));
  render();
  $('result').scrollIntoView({ block: 'start' });
}

function runCsv() {
  clearResults();
  try {
    if (!$('today').value) throw new Error('基準日を入力してください');
    show(toRecords(parseCsv($('csv').value)));
  } catch (e) {
    $('error').textContent = e.message;
  }
}

$('run').addEventListener('click', runCsv);
$('sample').addEventListener('click', () => {
  $('csv').value = toCsv(SAMPLE_ROWS);
  clearResults();
});
$('file').addEventListener('change', async (ev) => {
  const file = ev.target.files[0];
  if (!file) return;
  clearResults();
  if (file.size > 2_000_000) {
    $('error').textContent = 'ファイルは2MBまでです';
  } else {
    $('csv').value = decodeBytes(await file.arrayBuffer());
    runCsv();
  }
  ev.target.value = '';
});
$('one').addEventListener('submit', (ev) => {
  ev.preventDefault();
  clearResults();
  const f = new FormData(ev.target);
  const rec = Object.fromEntries(COLUMNS.map(([key]) => [key, f.get(key) ?? '']));
  rec.monthly = f.has('monthly') ? 'はい' : 'いいえ';
  rec.holidayAgreed = f.has('holidayAgreed') ? 'はい' : 'いいえ';
  if (!$('today').value) { $('error').textContent = '基準日を入力してください'; return; }
  $('only').checked = false;
  show([rec]);
});
$('only').addEventListener('change', render);
// 入力を直したら、古い結果は残さない
for (const id of ['csv', 'today', 'one']) $(id).addEventListener('input', clearResults);
$('print').addEventListener('click', () => window.print());
$('download').addEventListener('click', () => {
  const rows = [
    ['判定', ...COLUMNS.map(([, l]) => l), '上限日', '遅延利息概算', '内容'],
    ...results.map((r) => [STATUS[r.status], ...COLUMNS.map(([k]) => r.input[k]),
      r.limit === null ? '' : formatDate(r.limit), r.interest ?? '', r.messages.join(' / ')]),
  ];
  const url = URL.createObjectURL(new Blob(['\uFEFF', toCsv(rows)], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `shiharai-check-${$('today').value}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
