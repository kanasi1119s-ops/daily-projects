const ERA_BASE: Record<string, number> = { R: 2018, 令和: 2018, H: 1988, 平成: 1988, S: 1925, 昭和: 1925 }

export function toHalfWidth(s: string): string {
  return s
    .replace(/[！-～]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/　/g, ' ')
}

function pad(n: number, w = 2) {
  return String(n).padStart(w, '0')
}

function validYmd(y: number, m: number, d: number): boolean {
  if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1) return false
  const dt = new Date(Date.UTC(y, m - 1, d))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
}

/** 日付文字列を YYYYMMDD に正規化。解釈できなければ null。 */
export function normalizeDate(input: string): string | null {
  const s = toHalfWidth(input).trim()
  if (!s) return null
  let m = s.match(/^(令和|平成|昭和|[RHS])\s*(\d{1,2}|元)\s*[年./-]\s*(\d{1,2})\s*[月./-]\s*(\d{1,2})\s*日?$/)
  if (m) {
    const y = ERA_BASE[m[1]] + (m[2] === '元' ? 1 : Number(m[2]))
    return validYmd(y, +m[3], +m[4]) ? `${y}${pad(+m[3])}${pad(+m[4])}` : null
  }
  m = s.match(/^(\d{4})\s*[年./-]\s*(\d{1,2})\s*[月./-]\s*(\d{1,2})\s*日?$/)
  if (m) return validYmd(+m[1], +m[2], +m[3]) ? `${m[1]}${pad(+m[2])}${pad(+m[3])}` : null
  m = s.match(/^(\d{4})(\d{2})(\d{2})$/)
  if (m) return validYmd(+m[1], +m[2], +m[3]) ? s : null
  return null
}

/** 金額を整数の文字列に正規化(カンマ・円記号除去)。負数・小数は不可。 */
export function normalizeAmount(input: string): string | null {
  const s = toHalfWidth(input).replace(/[,¥￥円\s]/g, '')
  if (!/^\d+$/.test(s)) return null
  const n = s.replace(/^0+(?=\d)/, '')
  return n.length > 13 ? null : n
}

const FORBIDDEN = /[\\/:*?"<>|\u0000-\u001f\u007f]/g
const CORP = /(株式会社|有限会社|合同会社|一般社団法人|\(株\)|（株）|\(有\)|（有）)/g

export function sanitizePart(input: string, opts: { stripCorp?: boolean; maxLen?: number } = {}): string {
  let s = input.normalize('NFC').replace(FORBIDDEN, '')
  if (opts.stripCorp) s = s.replace(CORP, '')
  s = s.replace(/\s+/g, ' ').trim().replace(/[. ]+$/g, '').replace(/^\.+/, '')
  const max = opts.maxLen ?? 40
  return Array.from(s).slice(0, max).join('')
}

/** 元ファイル名から日付・金額を推測 */
export function guessFromName(name: string): { date: string; amount: string } {
  const base = toHalfWidth(name).replace(/\.[^.]+$/, '')
  let date = ''
  const d = base.match(/(20\d{2})[-_./年]?(\d{1,2})[-_./月]?(\d{1,2})/)
  if (d) date = normalizeDate(`${d[1]}-${d[2]}-${d[3]}`) ?? ''
  let amount = ''
  const a = base.match(/(\d{1,3}(?:,\d{3})+|\d+)\s*円/)
  if (a) amount = normalizeAmount(a[1]) ?? ''
  return { date, amount }
}
