import { useMemo, useRef, useState } from 'react'
import { buildAll, DEFAULT_OPTIONS, DOC_TYPES, templateWarnings, type Options, type Row } from './lib/filename'
import { guessFromName } from './lib/normalize'
import { indexCsv } from './lib/csv'
import { makeZip } from './lib/zip'

const MAX_FILES = 200
const MAX_TOTAL = 300 * 1024 * 1024
let seq = 0

function download(data: BlobPart, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function App() {
  const [rows, setRows] = useState<Row[]>([])
  const [opts, setOpts] = useState<Options>(DEFAULT_OPTIONS)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const files = useRef(new Map<string, File>())
  const [bulk, setBulk] = useState({ partner: '', docType: '請求書' })

  const built = useMemo(() => buildAll(rows, opts), [rows, opts])
  const warns = templateWarnings(opts.template)
  const errCount = built.filter((b) => b.errors.length).length

  function addFiles(list: FileList | File[]) {
    const arr = Array.from(list)
    const total = arr.reduce((a, f) => a + f.size, 0) + Array.from(files.current.values()).reduce((a, f) => a + f.size, 0)
    if (rows.length + arr.length > MAX_FILES) return setMsg(`一度に扱えるのは${MAX_FILES}件までです。`)
    if (total > MAX_TOTAL) return setMsg('合計サイズが300MBを超えています。分割してください。')
    setMsg('')
    const add: Row[] = arr.map((f) => {
      const id = String(++seq)
      files.current.set(id, f)
      const g = guessFromName(f.name)
      return { id, originalName: f.name, date: g.date, amount: g.amount, partner: '', docType: '請求書', note: '' }
    })
    setRows((r) => [...r, ...add])
  }

  const update = (id: string, patch: Partial<Row>) => setRows((r) => r.map((x) => (x.id === id ? { ...x, ...patch } : x)))
  const remove = (id: string) => { files.current.delete(id); setRows((r) => r.filter((x) => x.id !== id)) }
  const clear = () => { files.current.clear(); setRows([]); setMsg('') }

  async function zip() {
    if (errCount) return setMsg('エラーのある行を修正してください。')
    setBusy(true)
    try {
      const entries = []
      for (let i = 0; i < rows.length; i++) {
        const f = files.current.get(rows[i].id)!
        entries.push({ name: built[i].name, data: new Uint8Array(await f.arrayBuffer()) })
      }
      entries.push({ name: '索引簿.csv', data: new TextEncoder().encode(indexCsv(rows, built.map((b) => b.name))) })
      download(makeZip(entries) as BlobPart, 'denchoname.zip', 'application/zip')
      setMsg('ZIPを作成しました。元ファイルは変更されていません。')
    } catch {
      setMsg('ZIP作成に失敗しました。ファイル数・サイズを減らして再試行してください。')
    } finally { setBusy(false) }
  }

  const csvOnly = () => download(indexCsv(rows, built.map((b) => b.name)), '索引簿.csv', 'text/csv;charset=utf-8')
  const applyBulk = () => setRows((r) => r.map((x) => ({ ...x, partner: bulk.partner || x.partner, docType: bulk.docType })))

  return (
    <main>
      <h1>DenchoNamer</h1>
      <p className="lead">電子帳簿保存法の検索要件(取引年月日・取引金額・取引先)に沿ったファイル名を一括で作ります。ファイルはブラウザ内で処理され、外部へ送信されません。</p>

      <div className="drop" onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); addFiles(e.dataTransfer.files) }}>
        <p>ここにPDF・画像をドロップ、または</p>
        <label className="btn">ファイルを選択
          <input type="file" multiple hidden onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = '' }} />
        </label>
      </div>

      {rows.length > 0 && (
        <>
          <section className="opts">
            <label>命名テンプレート
              <input value={opts.template} onChange={(e) => setOpts({ ...opts, template: e.target.value })} />
            </label>
            <small>使えるタグ: {'{date} {partner} {amount} {type} {note}'}</small>
            {warns.length > 0 && <small className="err">⚠ テンプレートに{warns.map((w) => w.replace('テンプレートに', '').replace('のタグがありません(検索要件を満たさない可能性)', '')).join('・')}のタグがありません(検索要件を満たさない可能性)</small>}
            <label className="chk"><input type="checkbox" checked={opts.stripCorp} onChange={(e) => setOpts({ ...opts, stripCorp: e.target.checked })} />「株式会社」等を除去</label>
            <div className="bulk">
              <input placeholder="取引先を全行に適用" value={bulk.partner} onChange={(e) => setBulk({ ...bulk, partner: e.target.value })} />
              <select value={bulk.docType} onChange={(e) => setBulk({ ...bulk, docType: e.target.value })}>
                {DOC_TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
              <button onClick={applyBulk}>一括適用</button>
            </div>
          </section>

          <div className="tw"><table>
            <thead><tr><th>元ファイル</th><th>取引年月日</th><th>取引先</th><th>金額(円)</th><th>種別</th><th>新ファイル名</th><th /></tr></thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.id} className={built[i].errors.length ? 'bad' : ''}>
                  <td className="o">{r.originalName}</td>
                  <td><input aria-label="取引年月日" value={r.date} placeholder="2026-12-04 / 令和8年12月4日" onChange={(e) => update(r.id, { date: e.target.value })} /></td>
                  <td><input aria-label="取引先" value={r.partner} onChange={(e) => update(r.id, { partner: e.target.value })} /></td>
                  <td><input aria-label="金額" inputMode="numeric" value={r.amount} onChange={(e) => update(r.id, { amount: e.target.value })} /></td>
                  <td><select aria-label="種別" value={r.docType} onChange={(e) => update(r.id, { docType: e.target.value })}>{DOC_TYPES.map((t) => <option key={t}>{t}</option>)}</select></td>
                  <td className="n">{built[i].name}{built[i].errors.map((e) => <div key={e} className="err">{e}</div>)}</td>
                  <td><button aria-label="削除" onClick={() => remove(r.id)}>×</button></td>
                </tr>
              ))}
            </tbody>
          </table></div>

          <div className="actions">
            <button className="primary" disabled={busy || errCount > 0} onClick={zip}>{busy ? '作成中…' : `リネーム済みZIPをダウンロード(${rows.length}件)`}</button>
            <button disabled={errCount > 0} onClick={csvOnly}>索引簿CSVのみ</button>
            <button onClick={clear}>全てクリア</button>
          </div>
        </>
      )}
      {msg && <p role="status" className="msg">{msg}</p>}

      <footer>
        <p>※本ツールは命名の補助であり、法令適合を保証するものではありません。保存要件の最終判断は税理士・所轄税務署等にご確認ください。</p>
      </footer>
    </main>
  )
}
