import { describe, expect, it } from 'vitest';
import { PARTS, estimate, faultShare, parseMonths, parseYen } from './calc';
import { emptyRow, judge, letter, type Judged } from './model';
import { restore } from './storage';

const part = (id: string) => PARTS.find((p) => p.id === id)!;

describe('parse', () => {
  it('全角・カンマ・円', () => expect(parseYen('４５，０００円')).toBe(45000));
  it('不正値', () => ['', '-1', '1.5', 'abc', '100000001'].forEach((v) => expect(parseYen(v)).toBeNull()));
  it('年月', () => {
    expect(parseMonths('3', '')).toBe(36);
    expect(parseMonths('', '6')).toBe(6);
    expect(parseMonths('', '')).toBeNull();
    expect(parseMonths('1', '12')).toBeNull();
    expect(parseMonths('101', '0')).toBeNull();
  });
});

describe('計算', () => {
  it('6年の半分', () => expect(faultShare(60000, 6, 36)).toBe(30000));
  it('入居直後は全額', () => expect(faultShare(60000, 6, 0)).toBe(60000));
  it('耐用年数以上は1円', () => {
    expect(faultShare(60000, 6, 72)).toBe(1);
    expect(faultShare(60000, 6, 200)).toBe(1);
  });
  it('0円は0円', () => expect(faultShare(0, 6, 80)).toBe(0));
  it('考慮しない部位は全額', () => expect(faultShare(5000, null, 120)).toBe(5000));
  it('原因別', () => {
    expect(estimate(60000, part('cross'), 36, 'normal')).toEqual({ min: 0, max: 0 });
    expect(estimate(60000, part('cross'), 36, 'unknown')).toEqual({ min: 0, max: 30000 });
  });
});

describe('judge / letter', () => {
  const row = { ...emptyRow(1), billed: '60000', cause: 'fault' as const };
  it('空欄なら入居期間を使う', () => expect((judge(row, '3', '') as Judged).est.max).toBe(30000));
  it('項目の年数を優先', () => expect((judge({ ...row, years: '6' }, '3', '') as Judged).est.max).toBe(1));
  it('年数不足はエラー', () => expect(judge(row, '', '')).toHaveProperty('error'));
  it('考慮しない部位は年数不要', () => expect(judge({ ...row, partId: 'tatami' }, '', '')).toHaveProperty('est'));
  it('文面', () => {
    expect(letter([])).toBe('');
    expect(letter([judge(row, '3', '') as Judged])).toContain('30,000円');
  });
});

describe('保存データの復元', () => {
  it('壊れたデータでも落ちない', () => {
    for (const bad of [null, 'zzz', 'null', '{"rows":[]}', '{"rows":[null]}', '{"rows":[{}]}', '{"rows":[{"id":1}],"stayYears":5}']) {
      const d = restore(bad);
      expect(d.rows.length).toBeGreaterThan(0);
      expect(() => d.rows.map((r) => judge(r, d.stayYears, d.stayMonths))).not.toThrow();
    }
  });
});

describe('文面の根拠', () => {
  const base = { ...emptyRow(1), billed: '60000' };
  const text = (cause: 'fault' | 'normal' | 'unknown', special = false) =>
    letter([judge({ ...base, cause }, '3', '') as Judged], special);
  it('原因ごとに根拠が変わる', () => {
    expect(text('normal')).toContain('0円としています');
    expect(text('unknown')).toContain('幅で示しています');
    expect(text('fault')).not.toContain('幅で示して');
  });
  it('特約の有無', () => {
    expect(text('fault', true)).toContain('特約を適用する項目');
    expect(text('fault')).not.toContain('特約を適用する項目');
  });
});
