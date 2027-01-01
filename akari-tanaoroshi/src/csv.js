import { cleanRow } from './calc.js';

export const COLUMNS = [
  ['place', '場所'], ['model', '型番'], ['count', '本数'], ['hours', '1日の点灯時間'],
  ['days', '年間点灯日数'], ['watts', '消費電力W'], ['ledWatts', 'LED消費電力W'],
];

// 表計算ソフトで数式として実行されないようにする
function escapeCell(value) {
  let s = String(value ?? '');
  if (/^[=+\-@\t\r']/.test(s)) s = "'" + s;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows, extra = []) {
  const header = [...COLUMNS.map((c) => c[1]), ...extra.map((c) => c[0])];
  const lines = rows.map((row) => [
    ...COLUMNS.map((c) => escapeCell(row[c[0]])),
    ...extra.map((c) => escapeCell(c[1](row))),
  ].join(','));
  return '\uFEFF' + [header.join(','), ...lines].join('\r\n') + '\r\n';
}

export function parseCsv(text) {
  const out = [];
  let row = [];
  let cell = '';
  let quoted = false;
  const src = String(text).replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(cell); out.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); out.push(row); }
  return out;
}

export function fromCsv(text) {
  const table = parseCsv(text).filter((r) => r.some((c) => c.trim() !== ''));
  if (!table.length) throw new Error('CSVが空です');
  const header = table[0].map((h) => h.trim());
  const index = COLUMNS.map(([, label]) => header.indexOf(label));
  if (index[1] === -1) throw new Error('見出し行に「型番」がありません');
  return table.slice(1).map((cells, line) => {
    const row = {};
    COLUMNS.forEach(([key], i) => {
      if (index[i] === -1) return;
      row[key] = (cells[index[i]] ?? '').replace(/^'(?=[=+\-@\t\r'])/, '');
    });
    // 「10本」「１０」「1,000」は数値に直し、直せないものは黙って置き換えずにエラーにする
    for (const [key, label] of COLUMNS.slice(2)) {
      if (row[key] === undefined) continue;
      const text = row[key].normalize('NFKC').trim().replace(/,/g, '').replace(/(本|時間|日|W)$/i, '');
      if (text !== '' && !Number.isFinite(Number(text))) {
        throw new Error(`${line + 2}行目の「${label}」が数値ではありません: ${row[key]}`);
      }
      row[key] = text;
    }
    return cleanRow(row);
  });
}
