import { LIMITS, detectEncoding, decode, detectDelimiter, parseCSV, riskOf, analyze, toCSV, encodeSjis, checkLimits } from './core.js';
import { buildXlsx } from './xlsx.js';

const $ = (id) => document.getElementById(id);
const PREVIEW_ROWS = 100, PREVIEW_COLS = 50;
let bytes = null, baseName = 'data', rows = [], generation = 0;

function showError(message) {
  $('error').textContent = message;
  $('error').hidden = !message;
}

function reset() {
  bytes = null;
  rows = [];
  $('result').hidden = true;
  $('warnings').replaceChildren();
}

async function load(file) {
  const current = ++generation;
  reset();
  showError('');
  if (!file) return;
  if (file.size > LIMITS.bytes) return showError('ファイルが20MBを超えています。分割してください。');
  let data;
  try {
    data = new Uint8Array(await file.arrayBuffer());
  } catch {
    return showError('ファイルを読み込めませんでした。');
  }
  if (current !== generation) return;
  if (!data.length) return showError('ファイルが空です。');
  if (data[0] === 0x50 && data[1] === 0x4b && data[2] === 3) return showError('これはCSVではなく、xlsxなどの圧縮ファイルのようです。');
  bytes = data;
  baseName = file.name.replace(/\.[^.]*$/, '') || 'data';
  $('encoding').value = detectEncoding(bytes);
  const d = detectDelimiter(decode(bytes.subarray(0, 20000), $('encoding').value));
  $('delimiter').value = d === '\t' ? 'tab' : d;
  render();
}

function render() {
  if (!bytes) return;
  const text = decode(bytes, $('encoding').value);
  const delimiter = $('delimiter').value === 'tab' ? '\t' : $('delimiter').value;
  let parsed;
  try {
    parsed = parseCSV(text, delimiter);
  } catch {
    rows = [];
    $('result').hidden = true;
    bytes = null;
    return showError(`セル数が${LIMITS.totalCells / 10000}万を超えるため扱えません。ファイルを分割してください。`);
  }
  rows = parsed.rows;
  const cols = rows.reduce((m, r) => Math.max(m, r.length), 0);
  $('info').textContent = `${rows.length}行 × ${cols}列（プレビューは先頭${PREVIEW_ROWS}行・${PREVIEW_COLS}列まで）`;

  const warnings = [];
  if (text.includes('\ufffd')) warnings.push('読めない文字があります。文字コードを切り替えて確認してください。');
  if (text.includes('\0')) warnings.push('制御文字が含まれています。文字コードを確認してください。');
  if (parsed.unterminated) warnings.push('閉じられていない引用符（"）があります。行の区切りが崩れている可能性があります。');
  const risk = analyze(rows);
  if (risk.total) {
    warnings.push(`CSVのまま直接開くと変わる可能性がある値: ${risk.total}件（` +
      Object.entries(risk.summary).map(([k, v]) => `${k} ${v}件`).join('、') + '）。黄色のセルです。');
  }
  $('warnings').replaceChildren(...warnings.map((w) => Object.assign(document.createElement('li'), { textContent: w })));

  $('preview').replaceChildren(...rows.slice(0, PREVIEW_ROWS).map((row) => {
    const tr = document.createElement('tr');
    for (const v of row.slice(0, PREVIEW_COLS)) {
      const td = document.createElement('td');
      td.textContent = v;
      const reason = riskOf(v);
      if (reason) { td.className = 'risk'; td.title = reason; }
      tr.append(td);
    }
    return tr;
  }));
  $('result').hidden = false;
}

function save(data, name, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

const csvText = () => toCSV(rows, { guardFormulas: $('guard').checked });

$('file').addEventListener('change', (e) => {
  load(e.target.files[0]);
  e.target.value = '';
});
$('encoding').addEventListener('change', () => { showError(''); render(); });
$('delimiter').addEventListener('change', () => { showError(''); render(); });

$('xlsx').addEventListener('click', async () => {
  showError('');
  const problem = checkLimits(rows);
  if (problem) return showError(problem);
  const name = `${baseName}.xlsx`;
  $('xlsx').disabled = true;
  try {
    save(await buildXlsx(rows), name, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  } catch {
    showError('変換できませんでした。ブラウザを最新版にするか、ファイルを分割してください。');
  } finally {
    $('xlsx').disabled = false;
  }
});
$('utf8').addEventListener('click', () => {
  showError('');
  save('\ufeff' + csvText(), `${baseName}_utf8.csv`, 'text/csv');
});
$('sjis').addEventListener('click', () => {
  showError('');
  const { bytes: out, bad } = encodeSjis(csvText());
  if (bad.length && !confirm(`Shift_JISで表せない文字が${bad.length}種類あり、「?」になります: ${bad.slice(0, 20).join(' ')}\n保存しますか？`)) return;
  save(out, `${baseName}_sjis.csv`, 'text/csv');
});

const drop = $('drop');
for (const type of ['dragover', 'drop']) {
  window.addEventListener(type, (e) => {
    e.preventDefault();
    drop.classList.toggle('over', type === 'dragover');
    if (type === 'drop' && e.dataTransfer.files.length) load(e.dataTransfer.files[0]);
  });
}
window.addEventListener('dragleave', () => drop.classList.remove('over'));
