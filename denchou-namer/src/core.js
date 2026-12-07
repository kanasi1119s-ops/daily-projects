// 電帳ファイル名ツール: コアロジック(ブラウザ/Node共通・依存なし)

const ZEN = '０１２３４５６７８９';
const toHalf = (s) =>
  String(s ?? '')
    .replace(/[０-９]/g, (c) => String(ZEN.indexOf(c)))
    .replace(/[／]/g, '/')
    .replace(/[－−ー]/g, '-')
    .replace(/[．]/g, '.')
    .replace(/[，]/g, ',')
    .trim();

const ERAS = { R: 2018, 令和: 2018, H: 1988, 平成: 1988 };

function validYmd(y, m, d) {
  if (y < 1990 || y > 2100) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return `${String(y).padStart(4, '0')}${String(m).padStart(2, '0')}${String(d).padStart(2, '0')}`;
}

/** 多様な日付表記を YYYYMMDD に正規化。不正なら null */
export function normalizeDate(input) {
  const s = toHalf(input);
  if (!s) return null;
  let m;
  if ((m = s.match(/^(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})日?$/))) return validYmd(+m[1], +m[2], +m[3]);
  if ((m = s.match(/^(\d{4})(\d{2})(\d{2})$/))) return validYmd(+m[1], +m[2], +m[3]);
  if ((m = s.match(/^(令和|平成|R|H)\s*(\d{1,2}|元)[-/.年](\d{1,2})[-/.月](\d{1,2})日?$/i))) {
    const base = ERAS[m[1].toUpperCase()] ?? ERAS[m[1]];
    const yr = m[2] === '元' ? 1 : +m[2];
    return validYmd(base + yr, +m[3], +m[4]);
  }
  return null;
}

/** 金額表記を整数文字列に。不正/負/空は null */
export function normalizeAmount(input) {
  const s = toHalf(input).replace(/[¥￥円,\s]/g, '');
  if (!/^\d{1,13}$/.test(s)) return null;
  return String(Number(s));
}

const FORBIDDEN = /[\\/:*?"<>|\u0000-\u001f]/g;

/** 取引先名をファイル名に安全な形へ */
export function sanitizePartner(input, max = 40) {
  let s = String(input ?? '').normalize('NFKC').replace(FORBIDDEN, '').replace(/\s+/g, '').replace(/_/g, '');
  s = s.replace(/^\.+|\.+$/g, '');
  return Array.from(s).slice(0, max).join('');
}

export const KINDS = ['請求書', '領収書', '見積書', '納品書', '契約書', '注文書', 'その他'];

export function getExt(filename) {
  const m = String(filename).match(/\.([A-Za-z0-9]{1,8})$/);
  return m ? m[1].toLowerCase() : '';
}

/** ファイル名から日付(8桁)らしきものを推測 */
export function guessDateFromFilename(name) {
  const m = String(name).match(/(20\d{2})[-_.]?(\d{2})[-_.]?(\d{2})/);
  return m ? validYmd(+m[1], +m[2], +m[3]) : null;
}

/**
 * 1行から新ファイル名を生成。
 * @returns {{ok:boolean, name?:string, errors:string[]}}
 */
export function buildName({ originalName, date, partner, amount, kind }) {
  const errors = [];
  const d = normalizeDate(date);
  const p = sanitizePartner(partner);
  const a = normalizeAmount(amount);
  if (!d) errors.push('日付が不正です');
  if (!p) errors.push('取引先が空です');
  if (a === null) errors.push('金額が不正です(0以上の整数)');
  const k = KINDS.includes(kind) ? kind : 'その他';
  if (errors.length) return { ok: false, errors };
  const ext = getExt(originalName);
  return { ok: true, errors, name: `${d}_${p}_${a}_${k}${ext ? '.' + ext : ''}` };
}

/** 重複名に _2, _3 を付与(拡張子の前)。入力順を維持。null はそのまま */
export function dedupeNames(names) {
  const seen = new Map();
  return names.map((n) => {
    if (n == null) return n;
    const key = n.toLowerCase();
    const c = (seen.get(key) ?? 0) + 1;
    seen.set(key, c);
    if (c === 1) return n;
    const dot = n.lastIndexOf('.');
    const [stem, ext] = dot > 0 ? [n.slice(0, dot), n.slice(dot)] : [n, ''];
    let cand = `${stem}_${c}${ext}`;
    while (seen.has(cand.toLowerCase())) cand = `${stem}_${c}_${Math.random().toString(36).slice(2, 5)}${ext}`;
    seen.set(cand.toLowerCase(), 1);
    return cand;
  });
}

function csvCell(v) {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // CSV数式インジェクション対策
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** 索引簿CSV(Excel向けBOM付き)。rows: {name,date,partner,amount,kind,originalName} */
export function toCsv(rows) {
  const head = ['取引年月日', '取引先', '取引金額', '書類種別', '保存ファイル名', '元ファイル名'];
  const lines = [head, ...rows.map((r) => [r.date, r.partner, r.amount, r.kind, r.name, r.originalName])];
  return '﻿' + lines.map((l) => l.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

// ---- 最小ZIP(無圧縮/STORE, UTF-8ファイル名) ----
let CRC_TABLE;
export function crc32(bytes) {
  if (!CRC_TABLE) {
    CRC_TABLE = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      CRC_TABLE[n] = c >>> 0;
    }
  }
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** files: [{name:string, data:Uint8Array}] -> Uint8Array(ZIP) */
export function buildZip(files, now = new Date()) {
  const enc = new TextEncoder();
  const dosTime = ((now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)) & 0xffff;
  const dosDate = (((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()) & 0xffff;
  const chunks = [];
  const central = [];
  let offset = 0;
  const push = (u8) => { chunks.push(u8); offset += u8.length; };
  for (const f of files) {
    const nameB = enc.encode(f.name);
    const crc = crc32(f.data);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true);
    lh.setUint16(8, 0, true); lh.setUint16(10, dosTime, true); lh.setUint16(12, dosDate, true);
    lh.setUint32(14, crc, true); lh.setUint32(18, f.data.length, true); lh.setUint32(22, f.data.length, true);
    lh.setUint16(26, nameB.length, true); lh.setUint16(28, 0, true);
    const localOffset = offset;
    push(new Uint8Array(lh.buffer)); push(nameB); push(f.data);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true);
    ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true); ch.setUint16(12, dosTime, true);
    ch.setUint16(14, dosDate, true); ch.setUint32(16, crc, true); ch.setUint32(20, f.data.length, true);
    ch.setUint32(24, f.data.length, true); ch.setUint16(28, nameB.length, true);
    ch.setUint32(42, localOffset, true);
    central.push(new Uint8Array(ch.buffer), nameB);
  }
  const cdStart = offset;
  for (const c of central) push(c);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, offset - cdStart, true); end.setUint32(16, cdStart, true);
  push(new Uint8Array(end.buffer));
  const out = new Uint8Array(offset);
  let p = 0;
  for (const c of chunks) { out.set(c, p); p += c.length; }
  return out;
}
