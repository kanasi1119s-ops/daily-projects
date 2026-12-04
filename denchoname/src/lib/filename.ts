import { normalizeAmount, normalizeDate, sanitizePart } from './normalize'

export interface Row {
  id: string
  originalName: string
  date: string
  partner: string
  amount: string
  docType: string
  note: string
}

export interface Options {
  template: string // 例: {date}_{partner}_{amount}_{type}
  stripCorp: boolean
}

export const DEFAULT_OPTIONS: Options = { template: '{date}_{partner}_{amount}_{type}', stripCorp: false }
export const DOC_TYPES = ['請求書', '領収書', '見積書', '納品書', '契約書', '発注書', 'その他']

export function getExt(name: string): string {
  const m = name.match(/\.([A-Za-z0-9]{1,8})$/)
  return m ? '.' + m[1].toLowerCase() : ''
}

export interface Built { name: string; errors: string[] }

export function buildName(row: Row, opts: Options): Built {
  const errors: string[] = []
  const date = normalizeDate(row.date)
  const amount = normalizeAmount(row.amount)
  const partner = sanitizePart(row.partner, { stripCorp: opts.stripCorp })
  const type = sanitizePart(row.docType, { maxLen: 10 })
  const note = sanitizePart(row.note, { maxLen: 20 })
  if (!date) errors.push('取引年月日が不正または未入力')
  if (!amount) errors.push('取引金額が不正または未入力(整数のみ)')
  if (!partner) errors.push('取引先が未入力')
  const body = opts.template
    .replace(/\{date\}/g, date ?? '')
    .replace(/\{partner\}/g, partner)
    .replace(/\{amount\}/g, amount ?? '')
    .replace(/\{type\}/g, type)
    .replace(/\{note\}/g, note)
  const cleaned = body.replace(/_{2,}/g, '_').replace(/^_+|_+$/g, '')
  const stem = sanitizePart(cleaned, { maxLen: 120 }) || 'unnamed'
  return { name: stem + getExt(row.originalName), errors }
}

/** 全行のファイル名を生成し、重複には _2, _3 を付与 */
export function buildAll(rows: Row[], opts: Options): Built[] {
  const seen = new Map<string, number>()
  return rows.map((r) => {
    const b = buildName(r, opts)
    const key = b.name.toLowerCase()
    const n = (seen.get(key) ?? 0) + 1
    seen.set(key, n)
    if (n === 1) return b
    const ext = getExt(b.name)
    const stem = ext ? b.name.slice(0, -ext.length) : b.name
    return { name: `${stem}_${n}${ext}`, errors: b.errors }
  })
}
