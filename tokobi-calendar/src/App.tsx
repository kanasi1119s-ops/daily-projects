import { useState } from 'react';
import { formatDay, parseDay, weekday } from './date';
import { Audience, DISEASES, DiseaseId, Values, calculate, contactText } from './rules';

const AUDIENCES: { id: Audience; label: string }[] = [
  { id: 'preschool', label: '保育園・幼稚園' },
  { id: 'school', label: '小学生以上の学校' },
  { id: 'adult', label: '社会人（参考）' },
];

function Calendar({ from, back }: { from: number; back: number }) {
  // 入力ミスで期間が極端に長いときは省略する
  if (back - from > 41) return null;
  const start = from - weekday(from);
  const end = back + (6 - weekday(back));
  const cells: number[] = [];
  for (let d = start; d <= end; d++) cells.push(d);
  return (
    <div className="calendar">
      {['日', '月', '火', '水', '木', '金', '土'].map((w) => <div key={w} className="head">{w}</div>)}
      {cells.map((d) => {
        const kind = d === back ? 'back' : d >= from && d < back ? 'rest' : 'out';
        const label = d === back ? '最短' : kind === 'rest' ? (d === from ? '起点' : '休み') : '';
        return (
          <div key={d} className={`cell ${kind}`}>
            <span>{formatDay(d).replace(/\(.\)/, '').replace('月', '/').replace('日', '')}</span>
            <small>{label}</small>
          </div>
        );
      })}
    </div>
  );
}

export default function App() {
  const [id, setId] = useState<DiseaseId>('influenza');
  const [audience, setAudience] = useState<Audience>('school');
  const [values, setValues] = useState<Values>({});
  const [copied, setCopied] = useState<'' | 'ok' | 'ng'>('');

  const disease = DISEASES.find((d) => d.id === id)!;
  const result = calculate(id, audience, values);
  const starts = disease.fields
    .map((f) => parseDay(values[f.key] ?? ''))
    .filter((d): d is number => d !== null);
  const message = result.status === 'ok' ? contactText(disease.name, audience, result.back) : '';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied('ok');
    } catch {
      setCopied('ng');
    }
  };

  return (
    <main>
      <header>
        <h1>とうこう日チェッカー</h1>
        <p>出席停止の基準から、登校・登園できる<strong>最短の日の目安</strong>を計算します。入力した内容は送信も保存もされません。</p>
      </header>

      <form onSubmit={(e) => e.preventDefault()}>
        <label>病気
          <select value={id} onChange={(e) => { setId(e.target.value as DiseaseId); setValues({}); setCopied(''); }}>
            {DISEASES.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </label>
        <fieldset>
          <legend>通っている場所</legend>
          {AUDIENCES.map((a) => (
            <label key={a.id} className="radio">
              <input type="radio" name="audience" checked={audience === a.id}
                onChange={() => { setAudience(a.id); setCopied(''); }} />
              {a.label}
            </label>
          ))}
        </fieldset>
        {disease.fields.map((f) => (
          <label key={`${id}-${f.key}`}>{f.label}
            <input type="date" min="2000-01-01" max="2100-12-31" value={values[f.key] ?? ''}
              onChange={(e) => { setValues({ ...values, [f.key]: e.target.value }); setCopied(''); }} />
            <small>{f.help}</small>
          </label>
        ))}
      </form>

      {audience === 'adult' && (
        <p className="warn">社会人には法律で決まった出勤停止の基準がありません（就業制限のある一部の感染症を除く）。下の結果は学校の基準を当てはめた参考値です。勤務先の規定を確認してください。</p>
      )}

      <section aria-live="polite">
        <h2>結果</h2>
        <p className="rule">基準: {disease.rule(audience)}</p>
        {result.status === 'error' && <p className="error">{result.message}</p>}
        {result.status === 'incomplete' && (
          <>
            <p>{result.message}</p>
            {result.earliestPossible !== undefined && (
              <p>どんなに早く良くなっても、<strong>{formatDay(result.earliestPossible)}</strong>より前にはなりません。</p>
            )}
            {result.table && (
              <table>
                <thead><tr><th>{disease.fields[1].label}</th><th>最短の日</th></tr></thead>
                <tbody>
                  {result.table.map((row) => (
                    <tr key={row.recovery}><td>{formatDay(row.recovery)}</td><td>{formatDay(row.back)}</td></tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        )}
        {result.status === 'ok' && (
          <>
            <p className="print-only">
              {disease.name}（{AUDIENCES.find((a) => a.id === audience)!.label}）
              {disease.fields.map((f) => {
                const d = parseDay(values[f.key] ?? '');
                return d === null ? '' : `／${f.label}: ${formatDay(d)}`;
              }).join('')}
            </p>
            <p className="big"><span>最短で</span> <strong>{formatDay(result.back)}</strong> <span>から</span></p>
            {result.notice && <p className="warn">{result.notice}</p>}
            {(weekday(result.back) === 0 || weekday(result.back) === 6) && (
              <p>この日は土日です。祝日・休園日は考慮していません。</p>
            )}
            <ul>
              {result.conditions.map((c) => <li key={c.label}>{c.label} → <span className="nowrap">{formatDay(c.day)}以降</span></li>)}
            </ul>
            {starts.length > 0 && <Calendar from={Math.min(...starts)} back={result.back} />}
            <h3>連絡文のひな形</h3>
            <p className="message">{message}</p>
            <div className="actions">
              <button type="button" onClick={copy}>コピーする</button>
              <button type="button" onClick={() => window.print()}>印刷する</button>
              <span role="status">{copied === 'ok' ? 'コピーしました' : copied === 'ng' ? 'コピーできませんでした。文章を選択してコピーしてください' : ''}</span>
            </div>
          </>
        )}
      </section>

      <footer>
        <p><strong>このツールは目安です。診断や登校許可ではありません。</strong>医師や学校医が感染のおそれがないと認めた場合などは期間が変わります。園・学校・自治体の案内を優先してください。登園届や治癒証明書が必要な場合があります。</p>
        <p>基準の出典: 学校保健安全法施行規則 第19条（2023年5月改正後の内容）。幼児のインフルエンザは解熱後3日。</p>
      </footer>
    </main>
  );
}
