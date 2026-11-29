import { describe, it, expect } from 'vitest';
import { emptyForm, validate, hasErrors, maxPaymentDate, parseDate, renderText, type OrderForm } from '../src/logic';

const ok = (): OrderForm => ({
  ...emptyForm(), clientName: '株式会社A', freelancerName: '山田太郎', orderDate: '2026-04-01',
  content: 'LP制作', deliveryDate: '2026-04-30', amount: '100,000円(税別)', paymentDate: '2026-05-31',
});

describe('日付', () => {
  it('不正な日付はnull', () => {
    expect(parseDate('2026-02-30')).toBeNull();
    expect(parseDate('2026/02/10')).toBeNull();
    expect(parseDate('2024-02-29')).not.toBeNull();
  });
  it('60日上限は受領日算入(4/1→5/30)', () => {
    expect(maxPaymentDate('2026-04-01')).toBe('2026-05-30');
    expect(maxPaymentDate('2026-12-31')).toBe('2027-02-28');
    expect(maxPaymentDate('bad')).toBeNull();
  });
});

describe('validate', () => {
  it('正常系はエラー無し', () => {
    expect(hasErrors(validate(ok()))).toBe(false);
  });
  it('空フォームは必須エラー', () => {
    const e = validate(emptyForm()).filter(i => i.level === 'error');
    expect(e.length).toBeGreaterThanOrEqual(7);
  });
  it('60日超過はエラー', () => {
    const f = { ...ok(), paymentDate: '2026-07-01' };
    expect(validate(f).some(i => i.field === 'paymentDate' && i.level === 'error')).toBe(true);
  });
  it('60日目ちょうどはOK、翌日はNG', () => {
    expect(hasErrors(validate({ ...ok(), deliveryDate: '2026-04-01', paymentDate: '2026-05-30' }))).toBe(false);
    expect(hasErrors(validate({ ...ok(), deliveryDate: '2026-04-01', paymentDate: '2026-05-31' }))).toBe(true);
  });
  it('検査ありで検査完了日なしはエラー', () => {
    expect(validate({ ...ok(), inspects: true }).some(i => i.field === 'inspectionDate')).toBe(true);
  });
  it('検査完了日が受領期日より前は警告', () => {
    const i = validate({ ...ok(), inspects: true, inspectionDate: '2026-04-02' });
    expect(i.some(x => x.field === 'inspectionDate' && x.level === 'warn')).toBe(true);
  });
  it('受領期日が委託日より前はエラー', () => {
    expect(validate({ ...ok(), deliveryDate: '2026-03-01' }).some(i => i.field === 'deliveryDate')).toBe(true);
  });
  it('空白だけの入力は未入力扱い', () => {
    expect(validate({ ...ok(), content: '   ' }).some(i => i.field === 'content')).toBe(true);
  });
});

describe('renderText', () => {
  it('未入力は【未入力】と表示', () => {
    const t = renderText({ ...emptyForm(), inspects: true });
    expect(t).not.toMatch(/: *$/m);
    expect(t).toContain('【未入力】');
  });
  it('主要項目が含まれる', () => {
    const t = renderText({ ...ok(), inspects: true, inspectionDate: '2026-05-10' });
    expect(t).toContain('2026年4月1日');
    expect(t).toContain('検査完了日');
    expect(t).toContain('山田太郎');
  });
});
