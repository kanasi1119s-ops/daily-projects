// 按分メモ: 計算コア（DOM非依存・副作用なし）
export const METHODS = {
  area: '面積按分',
  time: '時間按分',
  areaTime: '面積×時間按分',
  distance: '走行距離按分',
  custom: '任意の割合',
};

const num = (v) => {
  if (v === '' || v === null || v === undefined) return NaN; // 空欄は0扱いにしない
  const n = typeof v === 'string' ? Number(v.replace(/,/g, '')) : Number(v);
  return Number.isFinite(n) ? n : NaN;
};

export function areaRatio(workArea, totalArea) {
  const w = num(workArea), t = num(totalArea);
  if (!(t > 0) || !(w >= 0) || w > t) return NaN;
  return w / t;
}

// 1日あたり業務時間 × 週あたり稼働日数。生活時間は24h/日・7日/週で換算。
export function timeRatio(hoursPerDay, daysPerWeek) {
  const h = num(hoursPerDay), d = num(daysPerWeek);
  if (!(h >= 0) || h > 24 || !(d >= 0) || d > 7) return NaN;
  return (h * d) / (24 * 7);
}

export function distanceRatio(businessKm, totalKm) {
  const b = num(businessKm), t = num(totalKm);
  if (!(t > 0) || !(b >= 0) || b > t) return NaN;
  return b / t;
}

export function ratioFor(item) {
  const p = item.params || {};
  switch (item.method) {
    case 'area': return areaRatio(p.workArea, p.totalArea);
    case 'time': return timeRatio(p.hoursPerDay, p.daysPerWeek);
    case 'areaTime': {
      const a = areaRatio(p.workArea, p.totalArea), t = timeRatio(p.hoursPerDay, p.daysPerWeek);
      return a * t;
    }
    case 'distance': return distanceRatio(p.businessKm, p.totalKm);
    case 'custom': {
      const pct = num(p.percent);
      return pct >= 0 && pct <= 100 ? pct / 100 : NaN;
    }
    default: return NaN;
  }
}

// 年額 = 月額 × 計上月数（annualAmount直接指定も可）。端数は切り捨て（保守的）。
export function annualAmount(item) {
  if (item.annualAmount !== undefined && item.annualAmount !== '' && item.annualAmount !== null) {
    return num(item.annualAmount);
  }
  const m = num(item.monthlyAmount), months = item.months === undefined ? 12 : num(item.months);
  if (!(months >= 0) || months > 12) return NaN;
  return m * months;
}

export function calcItem(item) {
  const amount = annualAmount(item);
  const ratio = ratioFor(item);
  const errors = [];
  if (!item.name || !String(item.name).trim()) errors.push('項目名が未入力です');
  if (!(amount >= 0)) errors.push('金額が不正です');
  if (!(ratio >= 0 && ratio <= 1)) errors.push('按分割合を計算できません（入力値を確認してください）');
  const ok = errors.length === 0;
  return {
    name: item.name,
    method: item.method,
    amount: ok ? Math.round(amount) : null,
    ratio: ok ? ratio : null,
    deductible: ok ? Math.floor(amount * ratio) : null,
    errors,
    warnings: ok ? warningsFor(item, ratio) : [],
  };
}

export function warningsFor(item, ratio) {
  const w = [];
  if (ratio > 0.5) w.push('割合が50%を超えています。業務使用の実態を示す資料（間取り図・稼働記録など）を厚めに残してください。');
  if (item.method === 'custom') w.push('任意の割合は根拠メモ欄に算出根拠を必ず記載してください。');
  return w;
}

export function summarize(items) {
  const rows = items.map(calcItem);
  const valid = rows.filter((r) => r.errors.length === 0);
  return {
    rows,
    totalAmount: valid.reduce((s, r) => s + r.amount, 0),
    totalDeductible: valid.reduce((s, r) => s + r.deductible, 0),
    hasErrors: rows.some((r) => r.errors.length > 0),
  };
}

export const yen = (n) => (n === null || n === undefined ? '-' : '¥' + Math.round(n).toLocaleString('ja-JP'));
export const pct = (r) => (r === null || r === undefined ? '-' : (Math.round(r * 10000) / 100).toFixed(2) + '%');

export function describeBasis(item) {
  const p = item.params || {};
  switch (item.method) {
    case 'area': return `仕事部屋 ${p.workArea}㎡ ÷ 住居全体 ${p.totalArea}㎡`;
    case 'time': return `1日 ${p.hoursPerDay}時間 × 週 ${p.daysPerWeek}日 ÷ (24時間 × 7日)`;
    case 'areaTime': return `面積(${p.workArea}㎡/${p.totalArea}㎡) × 時間(1日${p.hoursPerDay}h × 週${p.daysPerWeek}日 ÷ 168h)`;
    case 'distance': return `業務走行 ${p.businessKm}km ÷ 総走行 ${p.totalKm}km`;
    case 'custom': return `任意設定 ${p.percent}%`;
    default: return '';
  }
}

export const DISCLAIMER = [
  '本資料は自己管理用の計算メモであり、税務上の正しさを保証するものではありません。',
  '按分割合に唯一の正解はなく、事業の実態に即した合理的な根拠が必要です。',
  '持ち家の場合は住宅ローン控除等への影響があり得ます。最終判断は税務署・税理士にご確認ください。',
];

const esc = (v) => String(v ?? '').replace(/[\r\n]+/g, ' ').replace(/\|/g, '\\|');

export function buildMemo({ title, fiscalYear, note, items, now = new Date() }) {
  const s = summarize(items);
  const lines = [];
  lines.push(`# ${title || '家事按分 根拠メモ'}（${fiscalYear || '----'}年分）`);
  lines.push(`作成日: ${now.toISOString().slice(0, 10)}`);
  lines.push('');
  lines.push('| 項目 | 年額 | 方法 | 事業割合 | 経費算入額 |');
  lines.push('|---|---:|---|---:|---:|');
  for (const r of s.rows) {
    if (r.errors.length) { lines.push(`| ${esc(r.name) || '(未入力)'} | - | - | - | ※入力エラー |`); continue; }
    lines.push(`| ${esc(r.name)} | ${yen(r.amount)} | ${METHODS[r.method]} | ${pct(r.ratio)} | ${yen(r.deductible)} |`);
  }
  lines.push(`| **合計** | ${yen(s.totalAmount)} | | | **${yen(s.totalDeductible)}** |`);
  lines.push('');
  lines.push('## 算出根拠');
  items.forEach((it, i) => {
    const r = s.rows[i];
    if (r.errors.length) return;
    lines.push(`- ${esc(it.name)}: ${describeBasis(it)} = ${pct(r.ratio)}（端数は切り捨て）`);
    r.warnings.forEach((w) => lines.push(`  - 注意: ${w}`));
  });
  if (note && note.trim()) { lines.push(''); lines.push('## 補足（按分の考え方）'); lines.push(note.trim()); }
  lines.push('');
  lines.push('## 免責');
  DISCLAIMER.forEach((d) => lines.push(`- ${d}`));
  return lines.join('\n');
}
