import { describe, expect, it } from 'vitest';
import { parseDay, toIso } from '../src/date';
import { Audience, DiseaseId, Values, calculate } from '../src/rules';

const back = (id: DiseaseId, a: Audience, v: Values) => {
  const r = calculate(id, a, v);
  return r.status === 'ok' ? toIso(r.back) : r.status;
};

describe('インフルエンザ', () => {
  it('解熱が早ければ発症後6日目', () => {
    expect(back('influenza', 'school', { onset: '2027-01-10', recovery: '2027-01-11' })).toBe('2027-01-16');
  });
  it('解熱が遅ければ解熱後3日目（学校）', () => {
    expect(back('influenza', 'school', { onset: '2027-01-10', recovery: '2027-01-15' })).toBe('2027-01-18');
  });
  it('幼児は解熱後4日目', () => {
    expect(back('influenza', 'preschool', { onset: '2027-01-10', recovery: '2027-01-15' })).toBe('2027-01-19');
  });
  it('年またぎ', () => {
    expect(back('influenza', 'school', { onset: '2026-12-29', recovery: '2026-12-30' })).toBe('2027-01-04');
  });
  it('解熱日が発症前ならエラー', () => {
    expect(back('influenza', 'school', { onset: '2027-01-10', recovery: '2027-01-09' })).toBe('error');
  });
  it('解熱日が未入力なら早見表', () => {
    const r = calculate('influenza', 'school', { onset: '2027-01-10' });
    expect(r.status).toBe('incomplete');
    if (r.status !== 'incomplete') return;
    expect(toIso(r.earliestPossible!)).toBe('2027-01-16');
    expect(toIso(r.table![6].back)).toBe('2027-01-20');
  });
});

describe('その他の病気', () => {
  it('新型コロナ', () => {
    expect(back('covid19', 'school', { onset: '2027-01-10', recovery: '2027-01-15' })).toBe('2027-01-17');
  });
  it('おたふく: 腫れ後5日と全身状態の遅い方', () => {
    expect(back('mumps', 'school', { onset: '2027-01-10', recovery: '2027-01-12' })).toBe('2027-01-16');
    expect(back('mumps', 'school', { onset: '2027-01-10', recovery: '2027-01-20' })).toBe('2027-01-20');
  });
  it('はしか・プール熱・風しん・水ぼうそう', () => {
    const v = { recovery: '2027-01-10' };
    expect(back('measles', 'school', v)).toBe('2027-01-14');
    expect(back('pcf', 'school', v)).toBe('2027-01-13');
    expect(back('rubella', 'school', v)).toBe('2027-01-10');
    expect(back('varicella', 'school', v)).toBe('2027-01-10');
  });
  it('百日咳はどちらか早い方', () => {
    expect(back('pertussis', 'school', { antibiotic: '2027-01-10' })).toBe('2027-01-15');
    expect(back('pertussis', 'school', { antibiotic: '2027-01-10', recovery: '2027-01-12' })).toBe('2027-01-12');
    expect(back('pertussis', 'school', {})).toBe('incomplete');
  });
});

describe('デバッグ1回目の修正', () => {
  it('2週間以上離れていたら注意を出す', () => {
    const r = calculate('influenza', 'school', { onset: '2027-01-10', recovery: '2027-12-15' });
    expect(r.status === 'ok' && r.notice).toBeTruthy();
  });
  it('年の入力途中はエラーにしない', () => {
    expect(back('influenza', 'school', { onset: '0002-01-10' })).toBe('incomplete');
  });
  it('確認日ベースの病気は医師確認の注意を出す', () => {
    const r = calculate('rubella', 'school', { recovery: '2027-01-10' });
    expect(r.status === 'ok' && r.notice).toContain('医師');
  });
});

describe('日付', () => {
  it('存在しない日付を拒否する', () => {
    expect(parseDay('2027-02-29')).toBeNull();
    expect(parseDay('2028-02-29')).not.toBeNull();
    expect(parseDay('abc')).toBeNull();
    expect(parseDay('0202-01-01')).toBeNull();
  });
});
