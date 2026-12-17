import { describe, expect, it } from 'vitest';
import { emptyForm, type FormData } from './types';
import { toDay, validate } from './validate';
import { buildRows, toPlainText, formatDate } from './render';

const valid = (): FormData => ({
  ...emptyForm(),
  clientName: '株式会社サンプル',
  clientAddress: '東京都千代田区1-1-1',
  freelancerName: '山田 太郎',
  orderDate: '2026-12-01',
  workDescription: 'Webサイトのデザイン制作',
  deliveryDate: '2026-12-25',
  deliveryPlace: 'メールにて納品',
  feeAmount: '300000',
  paymentDate: '2027-01-31',
  ipNote: '著作権は納品・支払完了時に発注者へ譲渡する。',
});

const errors = (f: FormData) => validate(f).filter((i) => i.level === 'error');

describe('toDay', () => {
  it('rejects invalid dates', () => {
    expect(toDay('2026-02-30')).toBeNaN();
    expect(toDay('2026/12/01')).toBeNaN();
    expect(toDay('')).toBeNaN();
  });
  it('computes differences', () => {
    expect(toDay('2026-12-31') - toDay('2026-12-01')).toBe(30);
  });
});

describe('validate', () => {
  it('passes a valid form without errors', () => {
    expect(errors(valid())).toEqual([]);
  });
  it('flags missing required fields', () => {
    const e = errors(emptyForm());
    const fields = e.map((i) => i.field);
    for (const k of ['clientName', 'freelancerName', 'orderDate', 'workDescription', 'deliveryDate', 'deliveryPlace', 'feeAmount', 'paymentDate']) {
      expect(fields).toContain(k);
    }
  });
  it('enforces the 60-day payment rule (boundary)', () => {
    const f = valid();
    f.deliveryDate = '2026-12-01';
    f.paymentDate = '2026-01-30'; // placeholder, replaced below
    f.paymentDate = '2027-01-30'; // 60 days later
    expect(errors(f).find((i) => i.field === 'paymentDate')).toBeUndefined();
    f.paymentDate = '2027-01-31'; // 61 days
    expect(errors(f).find((i) => i.field === 'paymentDate')).toBeDefined();
  });
  it('requires inspection date when inspection is on', () => {
    const f = { ...valid(), hasInspection: true };
    expect(errors(f).map((i) => i.field)).toContain('inspectionDate');
    f.inspectionDate = '2026-12-28';
    expect(errors(f).map((i) => i.field)).not.toContain('inspectionDate');
  });
  it('requires calc note for hourly/unit fees', () => {
    const f: FormData = { ...valid(), feeType: 'hourly' };
    expect(errors(f).map((i) => i.field)).toContain('feeCalcNote');
  });
  it('requires a note for non-cash payment', () => {
    const f: FormData = { ...valid(), paymentMethod: 'other' };
    expect(errors(f).map((i) => i.field)).toContain('paymentMethodNote');
  });
  it('rejects zero / negative / non-numeric amounts', () => {
    for (const v of ['0', '-5', 'abc']) {
      expect(errors({ ...valid(), feeAmount: v }).map((i) => i.field)).toContain('feeAmount');
    }
  });
  it('warns (not errors) on fractional amounts', () => {
    const f = { ...valid(), feeAmount: '1000.5' };
    expect(errors(f)).toEqual([]);
    expect(validate(f).some((i) => i.field === 'feeAmount' && i.level === 'warn')).toBe(true);
  });
  it('does not claim a 60-day issue twice for inspection', () => {
    const f = { ...valid(), hasInspection: true, inspectionDate: '2026-12-28', paymentDate: '2027-03-31' };
    expect(validate(f).filter((i) => i.field === 'inspectionDate')).toEqual([]);
  });
  it('accepts comma-formatted amounts', () => {
    expect(errors({ ...valid(), feeAmount: '300,000' })).toEqual([]);
  });
});

describe('render', () => {
  it('formats dates in Japanese', () => {
    expect(formatDate('2026-12-01')).toBe('2026年12月1日');
    expect(formatDate('bad')).toBe('');
  });
  it('includes all mandatory items', () => {
    const labels = buildRows(valid()).map((r) => r.label).join('|');
    for (const k of ['発注事業者', 'フリーランス', '業務委託をした日', '業務内容', '納品', '検査', '報酬の額', '支払期日', '支払方法']) {
      expect(labels).toContain(k);
    }
  });
  it('omits IP row when empty and renumbers none', () => {
    const f = { ...valid(), ipNote: '' };
    expect(buildRows(f).length).toBe(9);
  });
  it('leaves fee blank when amount is empty', () => {
    expect(buildRows(emptyForm()).find((r) => r.no === '7')!.value).toBe('');
  });
  it('renders plain text with amount', () => {
    const t = toPlainText(valid());
    expect(t).toContain('300,000円');
    expect(t).toContain('取引条件明示書');
  });
});
