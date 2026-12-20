import type { Issue, TermsInput } from './types'

const DAY = 86400000

/** 全角数字・全角カンマ・空白を半角数字のみに正規化 */
export function normalizeAmount(s: string): string {
  return s.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/[,，、\s]/g, '')
}

/** YYYY-MM-DD を UTC の日付として解釈。不正なら null */
export function parseDate(s: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null
  const d = new Date(s + 'T00:00:00Z')
  if (isNaN(d.getTime())) return null
  // 2/30 のようなロールオーバーを弾く
  return d.toISOString().slice(0, 10) === s ? d : null
}

export function daysBetween(from: string, to: string): number | null {
  const a = parseDate(from), b = parseDate(to)
  if (!a || !b) return null
  return Math.round((b.getTime() - a.getTime()) / DAY)
}

export function validate(i: TermsInput): Issue[] {
  const out: Issue[] = []
  const req = (field: keyof TermsInput, v: string, label: string) => {
    if (!v.trim()) out.push({ level: 'error', field, message: `${label}は必須の明示事項です` })
  }
  req('clientName', i.clientName, '委託事業者(発注者)の名称')
  req('contractorName', i.contractorName, '特定受託事業者(受注者)の名称')
  req('workDescription', i.workDescription, '給付の内容(業務内容)')

  const dateFields: [keyof TermsInput, string, string][] = [
    ['orderDate', i.orderDate, '委託日'],
    ['deliveryDate', i.deliveryDate, '受領・提供を受ける期日'],
    ['paymentDate', i.paymentDate, '支払期日'],
  ]
  for (const [f, v, l] of dateFields) {
    if (!v) out.push({ level: 'error', field: f, message: `${l}は必須の明示事項です` })
    else if (!parseDate(v)) out.push({ level: 'error', field: f, message: `${l}の日付が正しくありません` })
  }
  if (!i.noInspection) {
    if (!i.inspectionDate) out.push({ level: 'error', field: 'inspectionDate', message: '検査完了日を入力するか「検査しない」を選択してください' })
    else if (!parseDate(i.inspectionDate)) out.push({ level: 'error', field: 'inspectionDate', message: '検査完了日の日付が正しくありません' })
  }

  if (i.amountMode === 'fixed') {
    if (!/^\d+$/.test(i.amount) || Number(i.amount) <= 0) {
      out.push({ level: 'error', field: 'amount', message: '報酬額は1円以上の整数で入力してください' })
    }
  } else if (!i.amountCalc.trim()) {
    out.push({ level: 'error', field: 'amountCalc', message: '報酬額を確定できない場合は具体的な算定方法を記載してください' })
  }

  if (i.paymentMethod === 'その他(現金以外)' && !i.paymentMethodDetail.trim()) {
    out.push({ level: 'error', field: 'paymentMethodDetail', message: '現金以外の支払方法は具体的に記載が必要です' })
  }

  // 日付の前後関係
  const o = parseDate(i.orderDate), d = parseDate(i.deliveryDate)
  if (o && d && d < o) out.push({ level: 'warn', field: 'deliveryDate', message: '受領期日が委託日より前になっています' })
  if (!i.noInspection) {
    const dv = daysBetween(i.deliveryDate, i.inspectionDate)
    if (dv !== null && dv < 0) out.push({ level: 'warn', field: 'inspectionDate', message: '検査完了日が受領期日より前になっています' })
  }

  // 60日ルール: 受領日(提供を受けた日)から起算して60日以内の、できる限り短い期間で支払期日を定める
  const gap = daysBetween(i.deliveryDate, i.paymentDate)
  if (gap !== null) {
    if (gap < 0) out.push({ level: 'warn', field: 'paymentDate', message: '支払期日が受領期日より前になっています(前払いでなければ確認してください)' })
    else if (gap > 60) out.push({ level: 'error', field: 'paymentDate', message: `支払期日が受領期日から${gap}日後です。フリーランス法は受領日から起算して60日以内に支払期日を定めることを求めています` })
    else if (gap > 45) out.push({ level: 'warn', field: 'paymentDate', message: `受領期日から${gap}日後です。60日以内であっても「できる限り短い期間内」が求められます` })
  }
  return out
}

export const hasErrors = (issues: Issue[]) => issues.some(i => i.level === 'error')
