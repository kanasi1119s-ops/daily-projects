import { KINDS, buildName, dedupeNames, guessDateFromFilename, toCsv, buildZip, normalizeDate, normalizeAmount, sanitizePartner } from './core.js';

const $ = (s) => document.querySelector(s);
const rows = []; // {id,file,date,partner,amount,kind}
let seq = 0;

const kindOpts = KINDS.map((k) => `<option>${k}</option>`).join('');
$('#bulkKind').innerHTML = kindOpts;

function addFiles(list) {
  for (const f of list) {
    const g = guessDateFromFilename(f.name);
    rows.push({ id: ++seq, file: f, date: g ?? '', partner: '', amount: '', kind: '請求書' });
  }
  render(true);
}

function compute() {
  const built = rows.map((r) => buildName({ originalName: r.file.name, date: r.date, partner: r.partner, amount: r.amount, kind: r.kind }));
  const names = dedupeNames(built.map((b) => (b.ok ? b.name : null)));
  return rows.map((r, i) => ({ r, b: built[i], name: names[i] }));
}

function render(rebuild) {
  const tbody = $('#grid tbody');
  const has = rows.length > 0;
  $('#grid').hidden = !has; $('#bulk').hidden = !has;
  if (rebuild) {
    tbody.innerHTML = '';
    for (const r of rows) {
      const tr = document.createElement('tr');
      tr.dataset.id = r.id;
      tr.innerHTML = `<td class="orig"></td>
        <td><input type="text" data-f="date" placeholder="2026-12-07" aria-label="取引年月日"></td>
        <td><input type="text" data-f="partner" placeholder="株式会社〇〇" aria-label="取引先"></td>
        <td><input type="text" data-f="amount" inputmode="numeric" placeholder="11000" aria-label="金額"></td>
        <td><select data-f="kind" aria-label="書類種別">${kindOpts}</select></td>
        <td class="newname"></td>
        <td><button type="button" class="ghost" data-del aria-label="削除">✕</button></td>`;
      tr.querySelector('.orig').textContent = r.file.name; // textContentでXSS回避
      tr.querySelector('[data-f=date]').value = r.date;
      tr.querySelector('[data-f=partner]').value = r.partner;
      tr.querySelector('[data-f=amount]').value = r.amount;
      tr.querySelector('[data-f=kind]').value = r.kind;
      tbody.appendChild(tr);
    }
  }
  update();
}

function update() {
  const res = compute();
  const trs = $('#grid tbody').children;
  let okCount = 0;
  res.forEach(({ r, b, name }, i) => {
    const tr = trs[i];
    const cell = tr.querySelector('.newname');
    if (b.ok) { cell.textContent = name + (name !== b.name ? '  ※同名のため連番を付与' : ''); cell.classList.remove('err'); okCount++; }
    else { cell.textContent = b.errors.join(' / '); cell.classList.add('err'); }
    for (const [f, bad] of [['date', !normalizeDate(r.date) && r.date !== ''], ['amount', normalizeAmount(r.amount) === null && r.amount !== '']]) {
      const el = tr.querySelector(`[data-f=${f}]`);
      el.classList.toggle('bad', bad); el.setAttribute('aria-invalid', String(bad));
    }
  });
  const all = rows.length > 0 && okCount === rows.length;
  $('#dlZip').disabled = !all; $('#dlCsv').disabled = !all;
  $('#summary').textContent = rows.length ? `${rows.length}件中 ${okCount}件が出力可能${all ? '' : '(未入力・不正な行があります)'}` : '';
}

function csvRows() {
  return compute().map(({ r, b, name }) => ({
    name, date: normalizeDate(r.date), partner: sanitizePartner(r.partner), amount: normalizeAmount(r.amount), kind: r.kind, originalName: r.file.name,
  }));
}

function download(blob, filename) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

const stamp = () => new Date().toISOString().slice(0, 10).replace(/-/g, '');

$('#dlCsv').onclick = () => download(new Blob([toCsv(csvRows())], { type: 'text/csv;charset=utf-8' }), `索引簿_${stamp()}.csv`);

const ZIP_LIMIT = 500 * 1024 * 1024; // ZIP64非対応・メモリ保護のため合計500MBまで
$('#dlZip').onclick = async () => {
  if (rows.reduce((n, r) => n + r.file.size, 0) > ZIP_LIMIT) {
    alert('合計サイズが500MBを超えています。ファイルを分けて処理するか、「索引CSVのみ」をご利用ください。');
    return;
  }
  const cr = csvRows();
  const files = [];
  for (let i = 0; i < rows.length; i++) files.push({ name: cr[i].name, data: new Uint8Array(await rows[i].file.arrayBuffer()) });
  files.push({ name: `索引簿_${stamp()}.csv`, data: new TextEncoder().encode(toCsv(cr)) });
  download(new Blob([buildZip(files)], { type: 'application/zip' }), `電子取引データ_${stamp()}.zip`);
};

$('#grid tbody').addEventListener('input', (e) => {
  const f = e.target.dataset.f; if (!f) return;
  const id = +e.target.closest('tr').dataset.id;
  rows.find((r) => r.id === id)[f] = e.target.value;
  update();
});
$('#grid tbody').addEventListener('click', (e) => {
  if (!e.target.matches('[data-del]')) return;
  const id = +e.target.closest('tr').dataset.id;
  rows.splice(rows.findIndex((r) => r.id === id), 1);
  render(true);
});
$('#applyKind').onclick = () => { rows.forEach((r) => (r.kind = $('#bulkKind').value)); render(true); };
$('#clear').onclick = () => { rows.length = 0; render(true); };

const drop = $('#drop');
drop.onclick = () => $('#picker').click();
drop.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#picker').click(); } };
$('#picker').onchange = (e) => { addFiles(e.target.files); e.target.value = ''; };
['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
drop.addEventListener('drop', (e) => addFiles(e.dataTransfer.files));
