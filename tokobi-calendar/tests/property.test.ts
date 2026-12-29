import { describe, expect, it } from 'vitest';
import { parseDay, toIso } from '../src/date';
import { calculate } from '../src/rules';

// 「起点日を0日目として N日を経過するまで休む」を1日ずつ数える素朴な実装と突き合わせる
function brute(onset: number, rec: number, a: number, b: number) {
  for (let day = onset; ; day++) if (day - onset > a && day - rec > b) return day;
}

describe('総当たりとの突き合わせ', () => {
  it('インフル・コロナを発症日400日×解熱までの0〜14日で確認', () => {
    const base = parseDay('2027-01-01')!;
    for (let i = 0; i < 400; i++) {
      for (let gap = 0; gap <= 14; gap++) {
        const o = base + i;
        const values = { onset: toIso(o), recovery: toIso(o + gap) };
        for (const [id, audience, n] of [
          ['influenza', 'school', 2], ['influenza', 'preschool', 3], ['covid19', 'school', 1],
        ] as const) {
          const r = calculate(id, audience, values);
          expect(r.status === 'ok' && r.back).toBe(brute(o, o + gap, 5, n));
        }
      }
    }
  });
});
