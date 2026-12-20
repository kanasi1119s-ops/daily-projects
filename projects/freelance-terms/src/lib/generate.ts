import type { TermsInput } from './types'
import { parseDate } from './validate'

export function jpDate(s: string): string {
  const d = parseDate(s)
  if (!d) return '(未入力)'
  return `${d.getUTCFullYear()}年${d.getUTCMonth() + 1}月${d.getUTCDate()}日`
}

export function yen(n: string): string {
  return Number(n).toLocaleString('ja-JP') + '円'
}

export interface Line { label: string; value: string }

/** 書面の各行(ラベル/値)を返す。UIの表示・印刷・テキスト出力で共用 */
export function buildLines(i: TermsInput): Line[] {
  const tax = i.taxIncluded ? '(消費税及び地方消費税を含む)' : '(消費税及び地方消費税を別途支払う)'
  const base = i.amountMode === 'fixed' ? (i.amount ? yen(i.amount) : '') : i.amountCalc.trim()
  const amount = base ? `${base} ${tax}` : ''
  const method = i.paymentMethod === 'その他(現金以外)' ? `現金以外: ${i.paymentMethodDetail.trim()}` : i.paymentMethod
  const lines: Line[] = [
    { label: '委託事業者(発注者)', value: [i.clientName.trim(), i.clientAddress.trim()].filter(Boolean).join(' / ') },
    { label: '特定受託事業者(受注者)', value: i.contractorName.trim() },
    { label: '委託日', value: jpDate(i.orderDate) },
    { label: '給付の内容(業務内容)', value: i.workDescription.trim() },
    { label: '給付を受領する期日(役務の提供を受ける期日)', value: jpDate(i.deliveryDate) },
    { label: '給付を受領する場所(役務の提供を受ける場所)', value: i.deliveryPlace.trim() || '指定なし(オンライン納品等の場合)' },
    { label: '検査完了日', value: i.noInspection ? '検査を行わない' : jpDate(i.inspectionDate) },
    { label: '報酬の額', value: amount },
    { label: '支払期日', value: jpDate(i.paymentDate) },
    { label: '支払方法', value: method },
  ]
  if (i.ipClause && i.ipText.trim()) lines.push({ label: '知的財産権の取扱い', value: i.ipText.trim() })
  if (i.withholding) lines.push({ label: '源泉徴収', value: '報酬の支払にあたり、所得税法に基づき源泉徴収が必要な場合は、法令に従い控除して支払う。' })
  return lines
}

export function buildText(i: TermsInput): string {
  const body = buildLines(i).map(l => `■ ${l.label}\n  ${l.value}`).join('\n\n')
  return `取引条件明示書\n(特定受託事業者に係る取引の適正化等に関する法律 第3条に基づく明示)\n\n${body}\n\n※本書面は入力内容をもとに自動生成した雛形です。法的助言ではありません。`
}
