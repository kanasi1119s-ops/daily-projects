import { Children, cloneElement, isValidElement, useId, useMemo, useState } from 'react'
import { emptyInput, type TermsInput, type Issue } from './lib/types'
import { validate, hasErrors, normalizeAmount } from './lib/validate'
import { buildLines, buildText } from './lib/generate'

type Setter = <K extends keyof TermsInput>(k: K, v: TermsInput[K]) => void

function Field(p: { label: string; hint?: string; issues: Issue[]; name: keyof TermsInput; children: React.ReactNode }) {
  const mine = p.issues.filter(i => i.field === p.name)
  const id = useId()
  const kids = Children.toArray(p.children).map((c, n) =>
    n === 0 && isValidElement<{ id?: string }>(c) ? cloneElement(c, { id }) : c)
  return (
    <div className="field">
      <label htmlFor={id}>{p.label}</label>
      {kids}
      {p.hint && <small>{p.hint}</small>}
      {mine.map((m, k) => <div key={k} className={m.level === 'error' ? 'msg err' : 'msg warn'} role="alert">{m.message}</div>)}
    </div>
  )
}

export default function App() {
  const [v, setV] = useState<TermsInput>(emptyInput())
  const [copied, setCopied] = useState(false)
  const [showIssues, setShowIssues] = useState(false)
  const set: Setter = (k, val) => setV(p => ({ ...p, [k]: val }))
  const issues = useMemo(() => validate(v), [v])
  const blocked = hasErrors(issues)
  // 入力途中で赤字だらけにならないよう、生成ボタン押下後に全エラーを表示
  const shown = showIssues ? issues : issues.filter(i => i.level === 'warn' && v[i.field as keyof TermsInput] !== '')

  const text = () => buildText(v)
  const copy = async () => {
    setShowIssues(true)
    if (blocked) return
    try { await navigator.clipboard.writeText(text()); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { alert('コピーに失敗しました。プレビューから手動で選択してください') }
  }
  const download = () => {
    setShowIssues(true)
    if (blocked) return
    const url = URL.createObjectURL(new Blob([text()], { type: 'text/plain;charset=utf-8' }))
    const a = document.createElement('a'); a.href = url; a.download = '取引条件明示書.txt'; a.click(); URL.revokeObjectURL(url)
  }
  const print = () => { setShowIssues(true); if (!blocked) window.print() }

  return (
    <div className="wrap">
      <header className="no-print">
        <h1>取引条件ジェネレーター</h1>
        <p>フリーランス法(特定受託事業者に係る取引の適正化等に関する法律)第3条の明示事項を、入力するだけで書面化します。<strong>入力内容は端末内でのみ処理され、サーバーへ送信・保存されません。</strong></p>
      </header>
      <main>
        <section className="form no-print" aria-label="入力フォーム">
          <h2>当事者</h2>
          <Field label="委託事業者(発注者)の名称 *" name="clientName" issues={shown}><input value={v.clientName} onChange={e => set('clientName', e.target.value)} /></Field>
          <Field label="発注者の住所・連絡先" name="clientAddress" issues={shown}><input value={v.clientAddress} onChange={e => set('clientAddress', e.target.value)} /></Field>
          <Field label="特定受託事業者(受注者)の名称 *" name="contractorName" issues={shown}><input value={v.contractorName} onChange={e => set('contractorName', e.target.value)} /></Field>
          <h2>業務内容</h2>
          <Field label="委託日 *" name="orderDate" issues={shown}><input type="date" value={v.orderDate} onChange={e => set('orderDate', e.target.value)} /></Field>
          <Field label="給付の内容(業務内容) *" name="workDescription" issues={shown} hint="例: ECサイト用バナー画像3点の制作(仕様は別紙のとおり)"><textarea rows={3} value={v.workDescription} onChange={e => set('workDescription', e.target.value)} /></Field>
          <Field label="受領・提供を受ける期日 *" name="deliveryDate" issues={shown}><input type="date" value={v.deliveryDate} onChange={e => set('deliveryDate', e.target.value)} /></Field>
          <Field label="受領・提供を受ける場所" name="deliveryPlace" issues={shown} hint="オンライン納品なら空欄でも可"><input value={v.deliveryPlace} onChange={e => set('deliveryPlace', e.target.value)} /></Field>
          <Field label="検査完了日" name="inspectionDate" issues={shown}>
            <input type="date" disabled={v.noInspection} value={v.inspectionDate} onChange={e => set('inspectionDate', e.target.value)} />
            <label className="check"><input type="checkbox" checked={v.noInspection} onChange={e => set('noInspection', e.target.checked)} />検査を行わない</label>
          </Field>
          <h2>報酬・支払</h2>
          <Field label="報酬の指定方法" name="amountMode" issues={shown}>
            <select value={v.amountMode} onChange={e => set('amountMode', e.target.value as TermsInput['amountMode'])}>
              <option value="fixed">金額を確定して記載</option><option value="calc">算定方法を記載(金額未確定)</option>
            </select>
          </Field>
          {v.amountMode === 'fixed'
            ? <Field label="報酬額(円) *" name="amount" issues={shown}><input inputMode="numeric" value={v.amount} onChange={e => set('amount', normalizeAmount(e.target.value))} /></Field>
            : <Field label="算定方法 *" name="amountCalc" issues={shown} hint="例: 1時間あたり5,000円 × 作業時間(月次で報告)"><textarea rows={2} value={v.amountCalc} onChange={e => set('amountCalc', e.target.value)} /></Field>}
          <label className="check"><input type="checkbox" checked={v.taxIncluded} onChange={e => set('taxIncluded', e.target.checked)} />上記は消費税込み</label>
          <Field label="支払期日 *" name="paymentDate" issues={shown} hint="受領日から60日以内で、できる限り短く設定"><input type="date" value={v.paymentDate} onChange={e => set('paymentDate', e.target.value)} /></Field>
          <Field label="支払方法" name="paymentMethod" issues={shown}>
            <select value={v.paymentMethod} onChange={e => set('paymentMethod', e.target.value as TermsInput['paymentMethod'])}>
              <option>銀行振込</option><option>現金</option><option>その他(現金以外)</option>
            </select>
          </Field>
          {v.paymentMethod === 'その他(現金以外)' && <Field label="現金以外の支払方法の詳細 *" name="paymentMethodDetail" issues={shown}><input value={v.paymentMethodDetail} onChange={e => set('paymentMethodDetail', e.target.value)} /></Field>}
          <h2>任意の記載</h2>
          <label className="check"><input type="checkbox" checked={v.ipClause} onChange={e => set('ipClause', e.target.checked)} />知的財産権の取扱いを記載する</label>
          {v.ipClause && <Field label="知的財産権の取扱い" name="ipText" issues={shown}><textarea rows={2} value={v.ipText} onChange={e => set('ipText', e.target.value)} /></Field>}
          <label className="check"><input type="checkbox" checked={v.withholding} onChange={e => set('withholding', e.target.checked)} />源泉徴収に関する一文を記載する</label>
        </section>

        <section className="preview" aria-label="プレビュー">
          <div className="no-print actions">
            <button onClick={copy}>{copied ? 'コピーしました' : 'テキストをコピー'}</button>
            <button onClick={download}>.txt保存</button>
            <button onClick={print}>印刷 / PDF保存</button>
          </div>
          {showIssues && blocked && <div className="msg err no-print" role="alert">未入力・不正な項目があります。赤字の項目を修正してください。</div>}
          <article className="doc">
            <h2>取引条件明示書</h2>
            <p className="sub">特定受託事業者に係る取引の適正化等に関する法律 第3条に基づく明示</p>
            <dl>{buildLines(v).map(l => <div key={l.label}><dt>{l.label}</dt><dd>{l.value || '(未入力)'}</dd></div>)}</dl>
            <p className="note">※本書面は入力内容をもとに自動生成した雛形です。法的助言ではありません。</p>
          </article>
        </section>
      </main>
      <footer className="no-print">
        <p>本ツールは一般的な情報提供を目的とした雛形作成ツールであり、法的助言ではありません。個別の取引については公正取引委員会・厚生労働省の公表資料や専門家にご確認ください。</p>
      </footer>
    </div>
  )
}
