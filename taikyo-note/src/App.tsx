import { useEffect, useState } from 'react';
import { PARTS, type Cause } from './calc';
import { emptyRow, judge, letter, range, yen, type Judged, type Row } from './model';
import { initial, load, save } from './storage';

export default function App() {
  const [data, setData] = useState(load);
  const [copied, setCopied] = useState('');
  useEffect(() => save(data), [data]);

  const { stayYears, stayMonths, special, rows } = data;
  const results = rows.map((r) => judge(r, stayYears, stayMonths));
  const ok = results.filter((r): r is Judged => 'est' in r);
  const incomplete = results.length - ok.length;
  const billed = ok.reduce((s, r) => s + r.billed, 0);
  const total = { min: ok.reduce((s, r) => s + r.est.min, 0), max: ok.reduce((s, r) => s + r.est.max, 0) };
  const text = letter(ok, special);

  const patch = (id: number, p: Partial<Row>) => {
    setCopied('');
    setData((d) => ({ ...d, rows: d.rows.map((r) => (r.id === id ? { ...r, ...p } : r)) }));
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied('コピーしました');
    } catch {
      setCopied('コピーできませんでした。文面を選択してコピーしてください');
    }
  };

  return (
    <main>
      <h1>退去費用チェックノート</h1>
      <p>
        請求書の項目を入力すると、経過年数を考慮した<strong>目安</strong>を並べて表示します。入力内容は外部に送信せず、この端末のブラウザに保存します。
      </p>

      <section>
        <h2>1. 入居していた期間</h2>
        <div className="grid">
          <label>年<input inputMode="numeric" value={stayYears} onChange={(e) => setData({ ...data, stayYears: e.target.value })} /></label>
          <label>か月<input inputMode="numeric" value={stayMonths} onChange={(e) => setData({ ...data, stayMonths: e.target.value })} /></label>
        </div>
        <label className="check">
          <input type="checkbox" checked={special} onChange={(e) => setData({ ...data, special: e.target.checked })} />
          契約書に退去時の費用負担の特約がある
        </label>
      </section>

      <section>
        <h2>2. 請求の項目</h2>
        {results.map((res, i) => {
          const r = res.row;
          return (
            <fieldset key={r.id}>
              <legend>項目{i + 1}</legend>
              <div className="grid">
                <label>部位
                  <select value={r.partId} onChange={(e) => patch(r.id, { partId: e.target.value })}>
                    {PARTS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                  </select>
                </label>
                <label>請求額(円)<input inputMode="numeric" value={r.billed} onChange={(e) => patch(r.id, { billed: e.target.value })} /></label>
                <label>傷や汚れの原因
                  <select value={r.cause} onChange={(e) => patch(r.id, { cause: e.target.value as Cause })}>
                    <option value="unknown">わからない・争いがある</option>
                    <option value="fault">自分の不注意・手入れ不足</option>
                    <option value="normal">普通の使用・日焼けなどの経年</option>
                  </select>
                </label>
                {res.part.life !== null && (
                  <>
                    <label>設置・交換からの年(任意)<input inputMode="numeric" placeholder="空欄=入居期間" value={r.years} onChange={(e) => patch(r.id, { years: e.target.value })} /></label>
                    <label>同 か月(任意)<input inputMode="numeric" value={r.months} onChange={(e) => patch(r.id, { months: e.target.value })} /></label>
                  </>
                )}
              </div>
              <p className="note">{res.part.note}</p>
              {'error' in res ? (
                <p className={r.billed.trim() === '' ? 'note' : 'warn'}>{res.error}</p>
              ) : (
                <p>
                  目安: <strong>{range(res.est)}</strong>(請求 {yen(res.billed)})
                  {res.part.life !== null && res.months >= res.part.life * 12 && res.est.max > 0 && (
                    <span className="note"> 耐用年数を超えていても、使える状態のものを壊した場合は工事費などの負担を求められることがあります。</span>
                  )}
                </p>
              )}
              {rows.length > 1 && (
                <button type="button" className="no-print" onClick={() => setData({ ...data, rows: rows.filter((x) => x.id !== r.id) })}>この項目を削除</button>
              )}
            </fieldset>
          );
        })}
        <button type="button" className="no-print" onClick={() => setData({ ...data, rows: [...rows, emptyRow(Math.max(...rows.map((r) => r.id)) + 1)] })}>項目を追加</button>
      </section>

      <section aria-live="polite">
        <h2>3. 合計</h2>
        {ok.length === 0 ? (
          <p>入力すると合計が表示されます。</p>
        ) : (
          <>
            <p>請求の合計: <strong>{yen(billed)}</strong><br />目安の合計: <strong>{range(total)}</strong></p>
            {incomplete > 0 && <p className="warn">入力が不足している{incomplete}項目は合計に含まれていません。</p>}
            {special && <p className="warn">特約がある場合、内容が具体的で合意が認められれば、この目安より負担が大きくなることがあります。特約の条文を確認してください。</p>}
          </>
        )}
      </section>

      {text && (
        <section>
          <h2>4. 内訳を確認する文面</h2>
          <textarea readOnly rows={16} value={text} aria-label="確認の文面" />
          <pre className="print-only">{text}</pre>
          <div className="no-print">
            <button type="button" onClick={copy}>コピー</button>
            <button type="button" onClick={() => window.print()}>印刷 / PDF保存</button>
            <span role="status">{copied}</span>
          </div>
        </section>
      )}

      <button type="button" className="no-print" onClick={() => { if (window.confirm('入力内容をすべて消去しますか?')) { setData(initial()); setCopied(''); } }}>入力をすべて消去</button>

      <footer>
        <h2>ご利用にあたって</h2>
        <p>本ツールは一般的な考え方にもとづく目安を示すもので、請求が適切かどうかを判定するものではなく、法律相談でもありません。ガイドラインは法的な拘束力のある基準ではなく、実際の負担は契約内容と個別の事情で変わります。</p>
        <p>参考にした考え方: 国土交通省「原状回復をめぐるトラブルとガイドライン(再改訂版)」。最新の内容は原典でご確認ください。</p>
        <p>困ったときは、消費者ホットライン「188」で最寄りの消費生活センターに相談できます。法的な判断は弁護士などの専門家にご相談ください。</p>
      </footer>
    </main>
  );
}
