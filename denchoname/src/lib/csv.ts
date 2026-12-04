import type { Row } from './filename'
import { normalizeAmount, normalizeDate } from './normalize'

function esc(v: string): string {
  // CSVインジェクション対策: 先頭が = + - @ の場合は ' を付与
  const safe = /^[=+\-@\t\r]/.test(v) ? "'" + v : v
  return /[",\n\r]/.test(safe) ? '"' + safe.replace(/"/g, '""') + '"' : safe
}

/** 索引簿CSV(BOM付きUTF-8でExcel文字化け回避) */
export function indexCsv(rows: Row[], names: string[]): string {
  const head = ['取引年月日', '取引金額', '取引先', '書類種別', '新ファイル名', '元ファイル名']
  const lines = [head.join(',')]
  rows.forEach((r, i) => {
    lines.push([normalizeDate(r.date) ?? r.date, normalizeAmount(r.amount) ?? r.amount, r.partner, r.docType, names[i], r.originalName].map(esc).join(','))
  })
  return '﻿' + lines.join('\r\n') + '\r\n'
}
