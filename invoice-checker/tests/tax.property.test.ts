import { describe, expect, it } from 'vitest';
import { taxForSubtotal, type Rounding } from '../src/lib/tax';

// 参照実装: BigInt有理数演算（符号は0から遠ざかる方向で四捨五入）
function ref(sub: number, rate: 10 | 8, incl: boolean, mode: Rounding): number {
  const n = BigInt(sub) * BigInt(rate), d = BigInt(incl ? 100 + rate : 100);
  const fl = (n >= 0n ? n / d : -((-n + d - 1n) / d));
  const rem = n - fl * d;
  if (rem === 0n) return Number(fl);
  if (mode === 'floor') return Number(fl);
  if (mode === 'ceil') return Number(fl + 1n);
  const twice = rem * 2n;
  if (twice > d) return Number(fl + 1n);
  if (twice < d) return Number(fl);
  return Number(n >= 0n ? fl + 1n : fl); // 半端: 0から遠ざける
}

describe('taxForSubtotal vs reference', () => {
  it('matches for many values', () => {
    for (let sub = -5000; sub <= 5000; sub += 7)
      for (const rate of [10, 8] as const)
        for (const incl of [false, true])
          for (const mode of ['floor', 'round', 'ceil'] as Rounding[])
            expect(taxForSubtotal(sub, rate, incl ? 'incl' : 'excl', mode), `${sub} ${rate} ${incl} ${mode}`).toBe(ref(sub, rate, incl, mode));
  });
});
