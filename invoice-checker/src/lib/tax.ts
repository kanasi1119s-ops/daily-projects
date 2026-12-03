export type Rate = 10 | 8;
export type Rounding = 'floor' | 'round' | 'ceil';
export type AmountMode = 'excl' | 'incl';

export function applyRounding(value: number, mode: Rounding): number {
  // 浮動小数誤差を避けるため、呼び出し側は整数演算で分子/分母を渡す
  return mode === 'floor' ? Math.floor(value) : mode === 'ceil' ? Math.ceil(value) : Math.round(value);
}

/** 税率ごとの合計金額から消費税額を1回だけ端数処理して求める（適格請求書の端数処理は税率ごとに1回）。 */
function rawTax(subtotal: number, rate: Rate, mode: AmountMode, rounding: Rounding): number {
  const num = subtotal * rate;
  const den = mode === 'excl' ? 100 : 100 + rate;
  const q = Math.trunc(num / den);
  const r = num - q * den; // 整数の剰余
  if (r === 0) return q;
  const neg = num < 0;
  const absR = Math.abs(r);
  const dir = neg ? -1 : 1;
  if (rounding === 'floor') return neg ? q - 1 : q;
  if (rounding === 'ceil') return neg ? q : q + 1;
  // 四捨五入（絶対値で判定し、0から遠ざける方向に丸める）
  return absR * 2 >= den ? q + dir : q;
}

export function taxForSubtotal(subtotal: number, rate: Rate, mode: AmountMode, rounding: Rounding): number {
  return rawTax(subtotal, rate, mode, rounding) + 0; // -0 を 0 に正規化
}
