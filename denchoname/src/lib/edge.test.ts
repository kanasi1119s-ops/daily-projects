import { it, expect } from 'vitest'
import { buildName, buildAll, templateWarnings, DEFAULT_OPTIONS, type Row } from './filename'
const r = (o: Partial<Row> = {}): Row => ({ id: '1', originalName: 'a.pdf', date: '20261204', partner: 'CON', amount: '1', docType: '請求書', note: '', ...o })
it('windows reserved', () => { expect(buildName(r(), { ...DEFAULT_OPTIONS, template: '{partner}' }).name).toBe('_CON.pdf') })
it('template warnings', () => {
  expect(templateWarnings('foo').length).toBe(3)
  expect(templateWarnings(DEFAULT_OPTIONS.template)).toEqual([])
})
it('empty template', () => { expect(buildName(r(), { ...DEFAULT_OPTIONS, template: '' }).name).toBe('unnamed.pdf') })
it('no ext', () => { expect(buildName(r({ originalName: 'noext' }), DEFAULT_OPTIONS).name).toBe('20261204_CON_1_請求書') })
it('dedupe never collides with existing names', () => {
  const t = { ...DEFAULT_OPTIONS, template: '{partner}' }
  const n = buildAll([r({ partner: 'A' }), r({ partner: 'A_2' }), r({ partner: 'A' })], t).map((x) => x.name)
  expect(new Set(n.map((x) => x.toLowerCase())).size).toBe(3)
})
