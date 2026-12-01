// 消費税 方式別 概算ロジック(標準税率10%のみ・軽減税率は未対応)
export const RATE = 0.10; // 表示用。計算は整数(%)で行い浮動小数誤差を避ける
const RATE_PCT = 10;

export const BUSINESS_TYPES = {
  1: { label: '第1種(卸売業)', deemed: 90 },
  2: { label: '第2種(小売業・農林水産業[飲食料品])', deemed: 80 },
  3: { label: '第3種(製造業・建設業等)', deemed: 70 },
  4: { label: '第4種(飲食店業・その他)', deemed: 60 },
  5: { label: '第5種(サービス業・運輸通信業等)', deemed: 50 },
  6: { label: '第6種(不動産業)', deemed: 40 },
};

function assertNonNeg(name, v) {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) {
    throw new RangeError(`${name}は0以上の数値で入力してください`);
  }
}

/** 本則課税: 売上税額 − 課税仕入等の税額 (マイナスは還付) */
export function general({ sales, purchasesTaxIncl }) {
  assertNonNeg('課税売上', sales); assertNonNeg('課税仕入', purchasesTaxIncl);
  const out = Math.floor((sales * RATE_PCT) / 100);
  const inTax = Math.floor((purchasesTaxIncl * RATE_PCT) / (100 + RATE_PCT));
  return out - inTax;
}

/** 簡易課税: 売上税額 × (1 − みなし仕入率) */
export function simplified({ sales, type }) {
  assertNonNeg('課税売上', sales);
  const t = BUSINESS_TYPES[type];
  if (!t) throw new RangeError('事業区分が不正です');
  const out = Math.floor((sales * RATE_PCT) / 100);
  return out - Math.floor((out * t.deemed) / 100);
}

/** 売上税額に対する特例(2割/3割) */
export function ratioSpecial({ sales, ratio }) {
  assertNonNeg('課税売上', sales);
  if (!(ratio > 0 && ratio <= 1)) throw new RangeError('ratio は0より大きく1以下');
  const out = Math.floor((sales * RATE_PCT) / 100);
  return Math.floor((out * Math.round(ratio * 100)) / 100);
}

/** 全方式を比較。納付額が小さい順に並べる */
export function compare({ sales, purchasesTaxIncl, type, includeSpecial30 = false }) {
  const rows = [
    { key: 'general', label: '本則課税', tax: general({ sales, purchasesTaxIncl }) },
    { key: 'simplified', label: `簡易課税 ${BUSINESS_TYPES[type]?.label ?? '?'}`, tax: simplified({ sales, type }) },
  ];
  if (includeSpecial30) {
    rows.push({ key: 'special30', label: '3割特例(※要確認)', tax: ratioSpecial({ sales, ratio: 0.3 }) });
  }
  rows.sort((a, b) => a.tax - b.tax);
  return rows;
}

/** 参考: 2026年分までの2割特例 */
export function special20({ sales }) {
  return ratioSpecial({ sales, ratio: 0.2 });
}

/** 簡易課税の届出期限(適用開始課税期間の前日まで) */
export function simplifiedFilingDeadline(year) {
  return `${year - 1}-12-31`;
}

/** 簡易課税は基準期間の課税売上高5,000万円以下が要件 */
export const SIMPLIFIED_LIMIT = 50_000_000;
