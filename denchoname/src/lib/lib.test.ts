import { describe, expect, it } from 'vitest'
import { normalizeAmount, normalizeDate, sanitizePart, guessFromName } from './normalize'
import { buildAll, buildName, DEFAULT_OPTIONS, type Row } from './filename'
import { indexCsv } from './csv'
import { crc32, makeZip } from './zip'

const row = (o: Partial<Row> = {}): Row => ({ id: '1', originalName: 'scan.PDF', date: '2026-12-04', partner: '株式会社テスト', amount: '1,234円', docType: '請求書', note: '', ...o })

describe('normalizeDate', () => {
  it('handles formats', () => {
    expect(normalizeDate('2026-12-04')).toBe('20261204')
    expect(normalizeDate('２０２６/1/5')).toBe('20260105')
    expect(normalizeDate('令和8年12月4日')).toBe('20261204')
    expect(normalizeDate('R元.5.1')).toBe('20190501')
    expect(normalizeDate('20261204')).toBe('20261204')
  })
  it('rejects invalid', () => {
    expect(normalizeDate('2026-02-30')).toBeNull()
    expect(normalizeDate('abc')).toBeNull()
    expect(normalizeDate('')).toBeNull()
    expect(normalizeDate('20261301')).toBeNull()
  })
})
describe('normalizeAmount', () => {
  it('works', () => {
    expect(normalizeAmount('¥1,234,567')).toBe('1234567')
    expect(normalizeAmount('１２３円')).toBe('123')
    expect(normalizeAmount('007')).toBe('7')
    expect(normalizeAmount('0')).toBe('0')
    expect(normalizeAmount('-5')).toBeNull()
    expect(normalizeAmount('1.5')).toBeNull()
    expect(normalizeAmount('')).toBeNull()
  })
})
describe('sanitizePart', () => {
  it('removes forbidden chars and dots', () => {
    expect(sanitizePart('a/b:c*d?"e<f>g|h')).toBe('abcdefgh')
    expect(sanitizePart('..hidden. ')).toBe('hidden')
    expect(sanitizePart('株式会社テスト', { stripCorp: true })).toBe('テスト')
  })
})
describe('guessFromName', () => {
  it('guesses', () => {
    expect(guessFromName('invoice_2026-03-05_12,000円.pdf')).toEqual({ date: '20260305', amount: '12000' })
    expect(guessFromName('foo.pdf')).toEqual({ date: '', amount: '' })
  })
})
describe('buildName', () => {
  it('builds', () => {
    const b = buildName(row(), DEFAULT_OPTIONS)
    expect(b.name).toBe('20261204_株式会社テスト_1234_請求書.pdf')
    expect(b.errors).toEqual([])
  })
  it('reports errors', () => {
    expect(buildName(row({ date: 'x', partner: '' }), DEFAULT_OPTIONS).errors.length).toBe(2)
  })
  it('dedupes', () => {
    const r = buildAll([row({ id: 'a' }), row({ id: 'b' })], DEFAULT_OPTIONS)
    expect(r[1].name).toBe('20261204_株式会社テスト_1234_請求書_2.pdf')
  })
})
describe('csv/zip', () => {
  it('escapes formulas', () => {
    const c = indexCsv([row({ partner: '=cmd' })], ['x.pdf'])
    expect(c).toContain("'=cmd")
    expect(c.startsWith('﻿')).toBe(true)
  })
  it('index uses normalized date/amount', () => {
    const c = indexCsv([row({ date: '令和8年12月4日', amount: '¥5,000' })], ['x.pdf'])
    expect(c).toContain('20261204,5000,')
  })
  it('crc32 known value', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926)
  })
  it('zip structure', () => {
    const z = makeZip([{ name: 'a.txt', data: new TextEncoder().encode('hi') }])
    const dv = new DataView(z.buffer)
    expect(dv.getUint32(0, true)).toBe(0x04034b50)
    expect(dv.getUint32(z.length - 22, true)).toBe(0x06054b50)
  })
})
