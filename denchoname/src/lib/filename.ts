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

const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i

/** 検索要件(日付・金額・取引先)のタグが揃っていないテンプレートを検出 */
export function templateWarnings(t: string): string[] {
  const need: [string, string][] = [['{date}', '取引年月日'], ['{amount}', '取引金額'], ['{partner}', '取引先']]
  return need.filter(([tag]) => !t.includes(tag)).map(([, label]) => `テンプレートに${label}のタグがありません(検索要件を満たさない可能性)`)
}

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
  let stem = sanitizePart(cleaned, { maxLen: 120 }) || 'unnamed'
  if (RESERVED.test(stem)) stem = '_' + stem
  return { name: stem + getExt(row.originalName), errors }
}

/** 全行のファイル名を生成し、重複には _2, _3 を付与 */
export function buildAll(rows: Row[], opts: Options): Built[] {
  const used = new Set<string>()
  return rows.map((r) => {
    const b = buildName(r, opts)
    let name = b.name
    if (used.has(name.toLowerCase())) {
      const ext = getExt(name)
      const stem = ext ? name.slice(0, -ext.length) : name
      let n = 2
      while (used.has(`${stem}_${n}${ext}`.toLowerCase())) n++
      name = `${stem}_${n}${ext}`
    }
    used.add(name.toLowerCase())
    return { name, errors: b.errors }
  })
}
