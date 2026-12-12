import { describe, expect, it } from 'vitest';
import { addDays, diffDays, formatJa, parseDate, PRESETS } from '../src/lib/dates';
import { generate, validate, type Input } from '../src/lib/templates';

const base: Input = { businessName: 'サンプル商店', closeStart: '2026-12-29', reopen: '2027-01-04', biz: 'shop', tone: 'polite', lastOrder: '', contact: '', note: '', label: '' };

describe('dates', () => {
  it('parses valid / rejects invalid', () => {
    expect(parseDate('2026-12-29')).not.toBeNull();
    expect(parseDate('2026-02-30')).toBeNull();
    expect(parseDate('abc')).toBeNull();
  });
  it('formats weekday', () => {
    expect(formatJa('2026-12-29', 2026)).toBe('12月29日(火)');
    expect(formatJa('2027-01-04', 2026)).toBe('2027年1月4日(月)');
  });
  it('adds/diffs across year', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(diffDays('2026-12-29', '2027-01-04')).toBe(6);
  });
  it('presets give valid dates', () => {
    for (const p of PRESETS) {
      expect(parseDate(p.closeStart(2026))).not.toBeNull();
      expect(diffDays(p.closeStart(2026), p.reopen(2026))).toBeGreaterThan(0);
    }
  });
});

describe('validate', () => {
  it('ok', () => expect(validate(base).errors).toEqual([]));
  it('reopen before start', () => expect(validate({ ...base, reopen: '2026-12-28' }).errors.length).toBe(1));
  it('empty name', () => expect(validate({ ...base, businessName: ' ' }).errors.length).toBe(1));
  it('lastOrder after start', () => expect(validate({ ...base, lastOrder: '2026-12-30' }).errors.length).toBe(1));
});

describe('generate', () => {
  it('includes period and reopen', () => {
    const o = generate(base);
    expect(o.website).toContain('12月29日(火)から2027年1月3日(日)まで(6日間)');
    expect(o.website).toContain('2027年1月4日(月)より再開');
    expect(o.sns).toContain('サンプル商店');
  });
  it('ec with last order', () => {
    const o = generate({ ...base, biz: 'ec', lastOrder: '2026-12-26' });
    expect(o.website).toContain('12月26日(土)までにご注文いただいた分は休業前に発送');
  });
  it('label: auto / custom', () => {
    expect(generate(base).website).toContain('年末年始休業のお知らせ');
    expect(generate({ ...base, closeStart: '2026-08-13', reopen: '2026-08-17' }).website).toContain('臨時休業のお知らせ');
    expect(generate({ ...base, label: 'お盆' }).website).toContain('お盆休業のお知らせ');
    expect(generate({ ...base, label: '夏季休業' }).website).toContain('夏季休業のお知らせ');
  });
  it('throws on invalid', () => expect(() => generate({ ...base, reopen: 'x' })).toThrow());
  it('single-day closure', () => {
    const o = generate({ ...base, closeStart: '2026-12-29', reopen: '2026-12-30' });
    expect(o.website).toContain('(1日間)');
    expect(o.website).not.toContain('から12月29日');
  });
});
