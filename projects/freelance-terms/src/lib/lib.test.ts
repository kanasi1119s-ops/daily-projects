import { describe, it, expect } from 'vitest'
import { validate, daysBetween, parseDate, hasErrors, normalizeAmount } from './validate'
import { buildText, buildLines } from './generate'
import { emptyInput, type TermsInput } from './types'

const ok = (o: Partial<TermsInput> = {}): TermsInput => ({
  ...emptyInput(), clientName: '株式会社A', contractorName: '山田太郎',
  orderDate: '2026-12-01', workDescription: 'ロゴ制作', deliveryDate: '2026-12-20',
  inspectionDate: '2026-12-25', amount: '100000', paymentDate: '2027-01-31', ...o,
})

describe('parseDate', () => {
  it('accepts valid', () => expect(parseDate('2026-02-28')).not.toBeNull())
  it('rejects rollover', () => expect(parseDate('2026-02-30')).toBeNull())
  it('rejects garbage', () => expect(parseDate('abc')).toBeNull())
})
describe('daysBetween', () => {
  it('counts', () => expect(daysBetween('2026-12-20', '2027-01-31')).toBe(42))
  it('null on bad', () => expect(daysBetween('', '2027-01-31')).toBeNull())
})
describe('validate', () => {
  it('passes valid input', () => expect(hasErrors(validate(ok()))).toBe(false))
  it('flags empty', () => expect(validate(emptyInput()).filter(i => i.level === 'error').length).toBeGreaterThan(5))
  it('60 day boundary ok', () => {
    expect(hasErrors(validate(ok({ deliveryDate: '2026-12-01', inspectionDate: '2026-12-05', paymentDate: '2027-01-30' })))).toBe(false)
  })
  it('61 days is error', () => {
    const r = validate(ok({ deliveryDate: '2026-12-01', inspectionDate: '2026-12-05', paymentDate: '2027-01-31' }))
    expect(r.some(i => i.field === 'paymentDate' && i.level === 'error')).toBe(true)
  })
  it('rejects non-integer amount', () => expect(hasErrors(validate(ok({ amount: '1.5' })))).toBe(true))
  it('calc mode needs formula', () => expect(hasErrors(validate(ok({ amountMode: 'calc', amountCalc: '' })))).toBe(true))
  it('noInspection skips inspection date', () => expect(hasErrors(validate(ok({ noInspection: true, inspectionDate: '' })))).toBe(false))
  it('non-cash needs detail', () => expect(hasErrors(validate(ok({ paymentMethod: 'その他(現金以外)' })))).toBe(true))
})
describe('generate', () => {
  it('formats amount and dates', () => {
    const t = buildText(ok())
    expect(t).toContain('100,000円')
    expect(t).toContain('2027年1月31日')
    expect(t).toContain('法的助言ではありません')
  })
  it('empty amount is not rendered as 0円', () => {
    expect(buildLines(emptyInput()).find(l => l.label === '報酬の額')!.value).toBe('')
  })
  it('includes withholding only when set', () => {
    expect(buildLines(ok()).some(l => l.label === '源泉徴収')).toBe(false)
    expect(buildLines(ok({ withholding: true })).some(l => l.label === '源泉徴収')).toBe(true)
  })
})

describe('normalizeAmount', () => {
  it('full-width and commas', () => expect(normalizeAmount('１００，０００')).toBe('100000'))
})
