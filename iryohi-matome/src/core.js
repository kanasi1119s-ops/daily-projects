// 検証・集計・控除計算・CSV。DOM に依存しない。
export const TARGET_YEAR = 2026;
export const MAX_ROWS = 3000;
export const MAX_AMOUNT = 99999999;
export const CATEGORIES = ['診療・治療', '医薬品購入', '介護保険サービス', 'その他の医療費'];
export const HEADERS = ['支払日', '受けた人', '支払先', '区分', '支払額', '補填額', 'セルフメディ対象'];
export const FIELDS = ['date', 'person', 'payee', 'category', 'amount', 'reimbursed', 'selfmed'];

/** 全角数字・カンマ・円記号を許して整数にする。不正なら NaN。 */
export function parseYen(value) {
  const s = String(value ?? '').normalize('NFKC').trim().replace(/^[¥\\]/, '').replace(/円$/, '').trim();
  if (s === '') return 0;
  if (!/^(\d+|\d{1,3}(,\d{3})+)$/.test(s)) return NaN;
  return Number(s.replace(/,/g, ''));
}

/** YYYY-MM-DD にそろえる。空は ''、不正は null。 */
export function normalizeDate(value) {
  const s = String(value ?? '').normalize('NFKC').trim();
  if (s === '') return '';
  const m = /^(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})日?$/.exec(s);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = new Date(Date.UTC(y, mo - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d) return null;
  return `${m[1]}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function normalizeRow(row) {
  const text = (k) => String(row?.[k] ?? '').trim().slice(0, 100);
  const date = normalizeDate(row?.date);
  return {
    date: date === null ? text('date') : date,
    person: text('person'),
    payee: text('payee'),
    category: text('category') || CATEGORIES[0],
    amount: text('amount'),
    reimbursed: text('reimbursed'),
    selfmed: /^(1|○|〇|はい|対象|yes|true|★)$/i.test(text('selfmed')) ? '1' : '',
  };
}

/** errors があれば集計に含めない。 */
export function checkRow(row) {
  const errors = [];
  const warnings = [];
  const date = normalizeDate(row.date);
  if (date === null) errors.push('支払日の形式が違います');
  else if (date === '') warnings.push('支払日が空欄です（2026年中の支払いか確認）');
  else if (!date.startsWith(`${TARGET_YEAR}-`)) errors.push(`${TARGET_YEAR}年の支払いではありません`);
  if (!row.person) errors.push('受けた人が空欄です');
  if (!row.payee) errors.push('支払先が空欄です');
  if (!CATEGORIES.includes(row.category)) errors.push('区分が違います');
  const amount = parseYen(row.amount);
  const reimbursed = parseYen(row.reimbursed);
  if (!(amount >= 1 && amount <= MAX_AMOUNT)) errors.push('支払額は1円以上の整数で入力してください');
  if (!(reimbursed >= 0 && reimbursed <= MAX_AMOUNT)) errors.push('補填額は0以上の整数で入力してください');
  else if (reimbursed > amount) warnings.push('補填額が支払額を超えています（超過分は他の医療費から引きません）');
  return { errors, warnings, amount, reimbursed };
}

export function analyze(rows) {
  const checks = rows.map(checkRow);
  const seen = new Map();
  rows.forEach((r, i) => {
    if (checks[i].errors.length) return;
    const key = JSON.stringify([r.date, r.person, r.payee, checks[i].amount]);
    if (seen.has(key)) checks[i].warnings.push(`${seen.get(key) + 1}行目と同じ内容です（二重入力か確認）`);
    else seen.set(key, i);
  });
  return checks;
}

/**
 * income: 総所得金額等（空欄は200万円以上として扱う）, rate: 所得税率(%), checkup: 健診などの取組
 */
export function summarize(rows, settings = {}) {
  const checks = analyze(rows);
  let paid = 0, reimbursed = 0, selfNet = 0, excluded = 0;
  const groups = new Map();
  rows.forEach((r, i) => {
    const c = checks[i];
    if (c.errors.length) { excluded += 1; return; }
    const covered = Math.min(c.reimbursed, c.amount);
    paid += c.amount;
    reimbursed += covered;
    if (r.selfmed === '1') selfNet += c.amount - covered;
    const key = JSON.stringify([r.person, r.payee]);
    const g = groups.get(key) ?? { person: r.person, payee: r.payee, amount: 0, reimbursed: 0, count: 0 };
    g.amount += c.amount;
    g.reimbursed += covered;
    g.count += 1;
    groups.set(key, g);
  });
  const incomeText = String(settings.income ?? '').trim();
  const income = parseYen(incomeText);
  const incomeError = Number.isNaN(income);
  const threshold = incomeText === '' || incomeError ? 100000 : Math.min(100000, Math.floor(income * 0.05));
  const net = paid - reimbursed;
  const medical = Math.min(2000000, Math.max(0, net - threshold));
  const selfAmount = Math.min(88000, Math.max(0, selfNet - 12000));
  const selfmed = settings.checkup ? selfAmount : 0;
  // 小数の誤差で1円ずれないよう、整数で計算する
  const rate = Number(settings.rate ?? 10) || 0;
  const saving = (d) => Math.floor((d * rate * 1021) / 100000) + Math.floor(d / 10);
  let better = 'none';
  if (medical > selfmed) better = 'medical';
  else if (selfmed > medical) better = 'selfmed';
  else if (medical > 0) better = 'same';
  return {
    checks, excluded, paid, reimbursed, net, threshold, incomeError, medical, selfNet, selfmed,
    selfmedIfCheckup: selfAmount, medicalSaving: saving(medical), selfmedSaving: saving(selfmed), better,
    groups: [...groups.values()].sort((a, b) => a.person.localeCompare(b.person, 'ja') || a.payee.localeCompare(b.payee, 'ja')),
  };
}

// --- CSV ---
export function parseDelimited(text, delimiter = ',') {
  const out = [];
  let row = [], cell = '', quoted = false;
  const s = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quoted) {
      if (ch === '"' && s[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell === '') quoted = true;
    else if (ch === delimiter) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && s[i + 1] === '\n') i++;
      row.push(cell); out.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (quoted) throw new Error('引用符（"）が閉じていません');
  if (cell !== '' || row.length) { row.push(cell); out.push(row); }
  return out.filter((r) => r.some((c) => c.trim() !== ''));
}

// 表計算ソフトで数式として実行されないようにする
const guard = (v) => (/^[=+\-@\t]/.test(v) ? `'${v}` : v);
const unguard = (v) => (/^'[=+\-@\t]/.test(v) ? v.slice(1) : v);
const quote = (v) => (/[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

export function rowsToCsv(rows) {
  const lines = [HEADERS, ...rows.map((r) => FIELDS.map((f) => guard(f === 'selfmed' ? (r[f] ? '○' : '') : r[f])))];
  return `\uFEFF${lines.map((l) => l.map(quote).join(',')).join('\r\n')}\r\n`;
}

export function csvToRows(text) {
  const table = parseDelimited(text);
  if (!table.length) throw new Error('CSVが空です');
  const header = table[0].map((h) => h.trim());
  const index = HEADERS.map((h) => header.indexOf(h));
  const missing = ['受けた人', '支払先', '支払額'].filter((h) => !header.includes(h));
  if (missing.length) throw new Error(`見出しがありません: ${missing.join('、')}`);
  if (table.length - 1 > MAX_ROWS) throw new Error(`一度に扱えるのは${MAX_ROWS}件までです`);
  return table.slice(1).map((cells) =>
    normalizeRow(Object.fromEntries(FIELDS.map((f, i) => [f, unguard(index[i] < 0 ? '' : (cells[index[i]] ?? ''))]))));
}

/** 集計フォームへ貼り付けるためのタブ区切り。列順は未照合。エラー行は含めない。 */
export function toFormTsv(rows) {
  const checks = analyze(rows);
  const clean = (v) => guard(v.replace(/[\t\r\n]+/g, ' ')).replace(/"/g, '”');
  return rows.flatMap((r, i) => {
    const c = checks[i];
    if (c.errors.length) return [];
    return [[
      clean(r.person), clean(r.payee),
      ...CATEGORIES.map((k) => (r.category === k ? '該当する' : '')),
      String(c.amount), c.reimbursed ? String(Math.min(c.reimbursed, c.amount)) : '',
      r.date.replace(/-/g, '/'),
    ].join('\t')];
  }).join('\r\n');
}
