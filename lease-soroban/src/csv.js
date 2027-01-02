import { validateContract, LIMITS } from './calc.js';

export const HEADER = ['契約名', '開始年月', '期間(月)', '月額(税抜)', '支払', '年利率(%)', '購入オプション'];

export function parseCsv(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  const s = String(text).replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quoted) {
      if (ch === '"' && s[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"' && field === '') quoted = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && s[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += ch;
  }
  if (quoted) throw new Error('引用符(")が閉じていません');
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((f) => f.trim() !== ''));
}

// 表計算ソフトで数式として実行されないようにする
function cell(v) {
  let s = String(v);
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows) {
  return '\uFEFF' + rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}

const half = (s) => String(s ?? '').normalize('NFKC').trim();

export function toNumber(s) {
  const t = half(s).replace(/[,円%\s]/g, '');
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
}

const EN_MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

export function toMonth(s) {
  // Excelで開いて保存し直すと「Apr-27」の形になることがある
  const en = /^([a-z]{3})-(\d{2})$/i.exec(half(s));
  const no = en ? EN_MONTHS.indexOf(en[1].toLowerCase()) + 1 : 0;
  if (no) return `20${en[2]}-${String(no).padStart(2, '0')}`;
  const m = /^(\d{4})\s*[-/.年]\s*(\d{1,2})(?:\s*月|\s*[-/.]\s*\d{1,2})?$/.exec(half(s));
  return m ? `${m[1]}-${m[2].padStart(2, '0')}` : half(s);
}

export function contractsToCsv(list) {
  return toCsv([HEADER, ...list.map((c) => [c.name, c.start, c.term, c.payment,
    c.timing === 'advance' ? '前払' : '後払', c.rate, c.purchaseOption ? '有' : '無'])]);
}

// 1行でも誤りがあれば全体を取り込まない
export function csvToContracts(text) {
  const rows = parseCsv(text);
  if (!rows.length || HEADER.some((h, i) => half(rows[0][i]) !== half(h))) {
    return { contracts: [], errors: [`1行目は見出し「${HEADER.join(',')}」にしてください`] };
  }
  if (rows.length - 1 > LIMITS.contracts) return { contracts: [], errors: [`契約は${LIMITS.contracts}件までです`] };
  const contracts = [], errors = [];
  rows.slice(1).forEach((r, i) => {
    const timing = half(r[4]), option = half(r[6]);
    const c = {
      // 書き出し時に付けた数式対策の ' を外す
      name: String(r[0] ?? '').trim().replace(/^'(?=[=+\-@])/, ''),
      start: toMonth(r[1]),
      term: toNumber(r[2]),
      payment: toNumber(r[3]),
      timing: timing === '前払' ? 'advance' : timing === '後払' ? 'arrears' : timing,
      rate: toNumber(r[5]),
      purchaseOption: option === '有' ? true : option === '無' || option === '' ? false : option,
    };
    const e = validateContract(c);
    if (r.slice(HEADER.length).some((f) => f.trim())) e.push('列が多すぎます(桁区切りのある数字は "" で囲んでください)');
    if (e.length) errors.push(`${i + 2}行目: ${e.join('、')}`);
    else contracts.push(c);
  });
  return { contracts: errors.length ? [] : contracts, errors };
}

// Excelが日本語環境で保存するShift_JISにも対応する
export function decodeText(buffer) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder('shift_jis').decode(buffer);
  }
}
