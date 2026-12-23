export const LIMITS = { bytes: 20 * 1024 * 1024, rows: 1048576, cols: 16384, cell: 32767, totalCells: 3000000 };

export function detectEncoding(bytes) {
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) return 'utf-8';
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return 'utf-16le';
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return 'utf-16be';
  if (tryDecode(bytes, 'utf-8') !== null) return 'utf-8';
  const sjis = tryDecode(bytes, 'shift_jis');
  const euc = tryDecode(bytes, 'euc-jp');
  if (euc === null) return 'shift_jis';
  if (sjis === null) return 'euc-jp';
  // EUC-JPのかなはShift_JISとしても読めてしまうため、かなの割合で見分ける
  const wide = euc.match(/[^\x00-\x7f]/g)?.length ?? 0;
  const kana = euc.match(/[\u3041-\u30f6]/g)?.length ?? 0;
  return kana > 0 && kana >= wide * 0.2 ? 'euc-jp' : 'shift_jis';
}

function tryDecode(bytes, encoding) {
  try {
    return new TextDecoder(encoding, { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

export function decode(bytes, encoding) {
  return new TextDecoder(encoding).decode(bytes);
}

/** 先頭10行の引用符の外にある区切り文字を数える */
export function detectDelimiter(text) {
  let lines = 0;
  const counts = { ',': 0, '\t': 0, ';': 0 };
  let quoted = false;
  for (let i = 0; i < text.length && i < 10000; i++) {
    const c = text[i];
    if (c === '"') quoted = !quoted;
    else if (!quoted && c in counts) counts[c]++;
    else if (!quoted && c === '\n' && ++lines >= 10) break;
  }
  return Object.keys(counts).reduce((a, b) => (counts[b] > counts[a] ? b : a), ',');
}

export function parseCSV(text, delimiter, maxCells = LIMITS.totalCells) {
  const rows = [];
  let cells = 0;
  const count = () => {
    if (++cells > maxCells) throw new RangeError('セル数が多すぎます');
  };
  let row = [], field = '', quoted = false, opened = false, i = 0;
  while (i < text.length) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else quoted = false;
      } else field += c;
    } else if (c === '"' && field === '' && !opened) quoted = opened = true;
    else if (c === delimiter) { count(); row.push(field); field = ''; opened = false; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      count();
      row.push(field); rows.push(row); row = []; field = ''; opened = false;
    } else field += c;
    i++;
  }
  if (field !== '' || row.length || opened) { row.push(field); rows.push(row); }
  return { rows, unterminated: quoted };
}

/** Excelで直接開くと値が変わるおそれのある理由。問題なければ null */
export function riskOf(value) {
  if (/^0\d+$/.test(value)) return '先頭の0が消える';
  if (/^\d{12,}$/.test(value)) return value.length > 15 ? '16桁目以降が0になる' : '指数表示になる';
  if (/^\d{1,2}[-/]\d{1,2}$/.test(value)) return '日付に変わる';
  if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(value)) return '日付の表示形式が変わる';
  if (/^\d+(\.\d+)?[eE][+-]?\d+$/.test(value)) return '指数の数値に変わる';
  if (/^[=+\-@\t\r＝＋－＠]/.test(value) && !/^[-+－]+$/.test(value) && !/^[+\-＋－]?[\d,]+(\.\d+)?%?$/.test(value)) return '数式として扱われる';
  return null;
}

export function analyze(rows) {
  const summary = {};
  let total = 0;
  for (const row of rows) {
    for (const v of row) {
      const r = riskOf(v);
      if (r) { summary[r] = (summary[r] || 0) + 1; total++; }
    }
  }
  return { total, summary };
}

export function toCSV(rows, { guardFormulas = false } = {}) {
  return rows.map((row) => row.map((v) => {
    if (guardFormulas && riskOf(v) === '数式として扱われる') v = "'" + v;
    return /[",\r\n]/.test(v) ? '"' + v.replaceAll('"', '""') + '"' : v;
  }).join(',')).join('\r\n') + (rows.length ? '\r\n' : '');
}

let sjisTable;
function getSjisTable() {
  if (sjisTable) return sjisTable;
  sjisTable = new Map();
  const dec = new TextDecoder('shift_jis', { fatal: true });
  const add = (bytes) => {
    try {
      const ch = dec.decode(new Uint8Array(bytes));
      const code = ch.codePointAt(0);
      const privateUse = code >= 0xe000 && code <= 0xf8ff;
      if (ch.length === 1 && !privateUse && !sjisTable.has(ch)) sjisTable.set(ch, bytes);
    } catch { /* 未定義の符号 */ }
  };
  for (let b = 0; b < 0x80; b++) sjisTable.set(String.fromCharCode(b), [b]);
  for (let b = 0xa1; b <= 0xdf; b++) add([b]);
  // NEC選定IBM拡張(ED/EE)は後回しにして、Windowsと同じIBM拡張(FA-FC)を優先する
  const leads = [];
  for (let h = 0x81; h <= 0xfc; h++) {
    if ((h <= 0x9f || h >= 0xe0) && h !== 0xed && h !== 0xee) leads.push(h);
  }
  leads.push(0xed, 0xee);
  for (const h of leads) {
    for (let l = 0x40; l <= 0xfc; l++) if (l !== 0x7f) add([h, l]);
  }
  return sjisTable;
}

/** Shift_JIS(CP932)へ変換。表せない文字は ? にして bad に列挙する */
export function encodeSjis(text) {
  const table = getSjisTable();
  const out = [];
  const bad = new Set();
  for (const ch of text) {
    const b = table.get(ch);
    if (b) out.push(...b);
    else { out.push(0x3f); bad.add(ch); }
  }
  return { bytes: new Uint8Array(out), bad: [...bad] };
}

export function checkLimits(rows) {
  if (rows.length > LIMITS.rows) return `行数がExcelの上限(${LIMITS.rows}行)を超えています`;
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].length > LIMITS.cols) return `${i + 1}行目の列数がExcelの上限を超えています`;
    if (rows[i].some((v) => v.length > LIMITS.cell)) return `${i + 1}行目に${LIMITS.cell}文字を超えるセルがあります`;
  }
  return null;
}
