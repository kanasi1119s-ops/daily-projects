import { describe, expect, it } from 'vitest';
import { validateRegistrationNumber, corporateCheckDigit } from '../src/lib/registration';
import { taxForSubtotal } from '../src/lib/tax';
import { checkInvoice, type InvoiceInput } from '../src/lib/requirements';

describe('registration', () => {
  it('accepts a number with valid check digit (NTA sample 7000012050002)', () => {
    expect(validateRegistrationNumber('T7000012050002').status).toBe('ok');
  });
  it('normalizes full-width and hyphens', () => {
    expect(validateRegistrationNumber('ｔ７０００−０１２０５０００２').status).toBe('ok');
  });
  it('detects check digit mismatch', () => {
    expect(validateRegistrationNumber('T1000012050002').status).toBe('check-digit-mismatch');
  });
  it('detects bad format / empty', () => {
    expect(validateRegistrationNumber('7000012050002').status).toBe('bad-format');
    expect(validateRegistrationNumber('T123').status).toBe('bad-format');
    expect(validateRegistrationNumber('  ').status).toBe('empty');
  });
  it('computes check digit', () => {
    expect(corporateCheckDigit('000012050002')).toBe(7);
  });
});

describe('tax', () => {
  it('excl: 10% rounding modes', () => {
    expect(taxForSubtotal(1005, 10, 'excl', 'floor')).toBe(100);
    expect(taxForSubtotal(1005, 10, 'excl', 'round')).toBe(101);
    expect(taxForSubtotal(1001, 10, 'excl', 'ceil')).toBe(101);
  });
  it('incl: internal tax', () => {
    expect(taxForSubtotal(1100, 10, 'incl', 'floor')).toBe(100);
    expect(taxForSubtotal(1080, 8, 'incl', 'round')).toBe(80);
    expect(taxForSubtotal(1000, 10, 'incl', 'floor')).toBe(90);
  });
  it('negatives (discounts)', () => {
    expect(taxForSubtotal(-1005, 10, 'excl', 'floor')).toBe(-101);
    expect(taxForSubtotal(-1005, 10, 'excl', 'round')).toBe(-101);
  });
});

const base: InvoiceInput = {
  type: 'standard', issuerName: '株式会社テスト', registrationNumber: 'T7000012050002', date: '2026-12-01',
  recipientName: '株式会社受領', amountMode: 'excl', rounding: 'floor',
  lines: [{ description: 'コンサル', amount: 10000, rate: 10, reducedMarked: false }],
  stated: [{ rate: 10, tax: 1000, subtotalListed: true }],
};

describe('checkInvoice', () => {
  it('passes a valid invoice', () => {
    const r = checkInvoice(base);
    expect(r.errorCount).toBe(0);
    expect(r.issues[0].code).toBe('ALL_OK');
  });
  it('requires recipient only for standard', () => {
    expect(checkInvoice({ ...base, recipientName: '' }).issues.some((i) => i.code === 'RECIPIENT')).toBe(true);
    expect(checkInvoice({ ...base, type: 'simplified', recipientName: '' }).issues.some((i) => i.code === 'RECIPIENT')).toBe(false);
  });
  it('flags missing reduced-rate mark', () => {
    const r = checkInvoice({ ...base, lines: [{ description: '食品', amount: 1000, rate: 8, reducedMarked: false }], stated: [{ rate: 8, tax: 80, subtotalListed: true }] });
    expect(r.issues.some((i) => i.code === 'REDUCED_MARK')).toBe(true);
  });
  it('flags tax mismatch (per-line rounding)', () => {
    const r = checkInvoice({
      ...base,
      lines: [
        { description: 'A', amount: 105, rate: 10, reducedMarked: false },
        { description: 'B', amount: 105, rate: 10, reducedMarked: false },
      ],
      stated: [{ rate: 10, tax: 20, subtotalListed: true }],
    });
    expect(r.summaries[0].computedTax).toBe(21);
    expect(r.issues.some((i) => i.code === 'TAX_MISMATCH')).toBe(true);
  });
  it('flags missing tax / subtotal', () => {
    const r = checkInvoice({ ...base, stated: [{ rate: 10, tax: null, subtotalListed: false }] });
    expect(r.issues.map((i) => i.code)).toEqual(expect.arrayContaining(['TAX_MISSING', 'SUBTOTAL_LISTED']));
  });
  it('flags empty lines and non-integer', () => {
    expect(checkInvoice({ ...base, lines: [] }).issues.some((i) => i.code === 'LINES')).toBe(true);
    const r = checkInvoice({ ...base, lines: [{ description: 'x', amount: 10.5, rate: 10, reducedMarked: false }] });
    expect(r.issues.some((i) => i.code === 'LINE_AMOUNT')).toBe(true);
  });
  it('distinguishes empty amount from non-integer', () => {
    const r = checkInvoice({ ...base, lines: [{ description: 'x', amount: NaN, rate: 10, reducedMarked: false }] });
    expect(r.issues.some((i) => i.code === 'LINE_AMOUNT_EMPTY')).toBe(true);
  });
  it('warns on stated tax without lines of that rate', () => {
    const r = checkInvoice({ ...base, stated: [...base.stated, { rate: 8, tax: 80, subtotalListed: true }] });
    expect(r.issues.some((i) => i.code === 'TAX_WITHOUT_LINES')).toBe(true);
  });
  it('flags non-integer stated tax', () => {
    const r = checkInvoice({ ...base, stated: [{ rate: 10, tax: 1000.5, subtotalListed: true }] });
    expect(r.issues.some((i) => i.code === 'TAX_NOT_INTEGER')).toBe(true);
  });
});
