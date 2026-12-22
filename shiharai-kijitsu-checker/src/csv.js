export const COLUMNS = [
  ['partner', '取引先'],
  ['title', '案件名'],
  ['law', '区分'],
  ['received', '受領日'],
  ['due', '支払期日'],
  ['paid', '支払日'],
  ['amount', '金額'],
  ['monthly', '月締め'],
  ['holidayAgreed', '順延合意'],
  ['method', '支払方法'],
  ['originalDue', '元委託支払期日'],
];
export const MAX_ROWS = 5000;

/** カンマまたはタブ区切り。引用符内の区切り・改行に対応。 */
export function parseCsv(text) {
  const src = String(text).replace(/^\uFEFF/, '');
  const firstLine = src.split(/\r?\n/, 1)[0];
  const sep = firstLine.includes('\t') ? '\t' : ',';
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i += 1) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { cell += '"'; i += 1; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i += 1;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (quoted) throw new Error('引用符（"）が閉じていません');
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((v) => v.trim() !== ''));
}

export function toRecords(rows) {
  if (rows.length < 2) throw new Error('見出し行と、1件以上のデータ行が必要です');
  const header = rows[0].map((h) => h.normalize('NFKC').trim());
  const index = {};
  for (const [key, label] of COLUMNS) {
    const i = header.indexOf(label);
    if (i >= 0) index[key] = i;
  }
  const missing = [['received', '受領日'], ['due', '支払期日']].filter(([k]) => !(k in index));
  if (missing.length) throw new Error(`見出しに「${missing.map(([, l]) => l).join('」「')}」がありません`);
  if (rows.length - 1 > MAX_ROWS) throw new Error(`一度に読めるのは${MAX_ROWS}件までです`);
  return rows.slice(1).map((r) => Object.fromEntries(
    COLUMNS.map(([key]) => [key, key in index ? (r[index[key]] ?? '').trim() : '']),
  ));
}

/** 表計算ソフトで数式として実行されないようにしてから出力する */
export function csvCell(value) {
  let s = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows) {
  return rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

export function decodeBytes(buffer) {
  // Excelの「Unicodeテキスト」はUTF-16（BOM付き）
  const head = new Uint8Array(buffer.slice(0, 2));
  if (head[0] === 0xff && head[1] === 0xfe) return new TextDecoder('utf-16le').decode(buffer);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder('shift_jis').decode(buffer);
  }
}
