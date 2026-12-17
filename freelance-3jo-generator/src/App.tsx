import { useEffect, useMemo, useState } from 'react';
import { emptyForm, type FormData, type Issue } from './lib/types';
import { validate } from './lib/validate';
import { buildRows, FOOTER, SUBTITLE, TITLE, toPlainText } from './lib/render';

const STORAGE_KEY = 'freelance-3jo-draft-v1';

function loadDraft(): FormData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const base = emptyForm() as unknown as Record<string, unknown>;
      const out: Record<string, unknown> = { ...base };
      if (parsed && typeof parsed === 'object') {
        // 既知のキーかつ同じ型の値のみ採用（壊れた下書きでクラッシュさせない）
        for (const k of Object.keys(base)) {
          if (typeof (parsed as Record<string, unknown>)[k] === typeof base[k]) out[k] = (parsed as Record<string, unknown>)[k];
        }
      }
      const f = out as unknown as FormData;
      if (!['fixed', 'hourly', 'unit'].includes(f.feeType)) f.feeType = 'fixed';
      if (!['bank', 'other'].includes(f.paymentMethod)) f.paymentMethod = 'bank';
      if (!['incl', 'excl'].includes(f.taxMode)) f.taxMode = 'excl';
      return f;
    }
  } catch {
    /* storage unavailable */
  }
  return emptyForm();
}

function Field({
  k, label, children, hint, issues,
}: { k: keyof FormData; label: string; children: React.ReactNode; hint?: string; issues: Issue[] }) {
  return (
    <div className="field">
      <label htmlFor={k}>{label}</label>
      {children}
      {hint && <small className="hint">{hint}</small>}
      {issues.map((i, n) => (
        <small key={n} className={`msg ${i.level}`} role={i.level === 'error' ? 'alert' : undefined}>
          {i.message}
        </small>
      ))}
    </div>
  );
}

export default function App() {
  const [form, setForm] = useState<FormData>(loadDraft);
  const [copied, setCopied] = useState(false);
  const [showIssues, setShowIssues] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(form));
    } catch {
      /* ignore */
    }
  }, [form]);

  const issues = useMemo(() => validate(form), [form]);
  const errorCount = issues.filter((i) => i.level === 'error').length;
  const rows = useMemo(() => buildRows(form), [form]);

  const set = <K extends keyof FormData>(k: K, v: FormData[K]) => setForm((p) => ({ ...p, [k]: v }));
  const fieldIssues = (k: keyof FormData): Issue[] => (showIssues ? issues.filter((i) => i.field === k) : []);

  const guard = (fn: () => void) => () => {
    setShowIssues(true);
    if (errorCount > 0) return;
    fn();
  };

  const copy = guard(async () => {
    try {
      await navigator.clipboard.writeText(toPlainText(form));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.alert('コピーに失敗しました。テキストファイルのダウンロードをご利用ください。');
    }
  });

  const download = guard(() => {
    const blob = new Blob([toPlainText(form)], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `取引条件明示書_${form.orderDate || 'draft'}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  });

  const print = guard(() => window.print());

  const reset = () => {
    if (window.confirm('入力内容をすべて消去します。よろしいですか？')) {
      setForm(emptyForm());
      setShowIssues(false);
    }
  };

  const text = (k: keyof FormData, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <input id={k} value={form[k] as string} onChange={(e) => set(k, e.target.value as never)} {...props} />
  );

  return (
    <div className="app">
      <header className="no-print">
        <h1>フリーランス取引条件明示書メーカー</h1>
        <p className="lead">
          フリーランス新法（特定受託事業者取引適正化法）第3条の取引条件を、入力するだけで書面にします。
          入力内容はこのブラウザ内でのみ処理され、サーバーには送信されません。
        </p>
      </header>

      <main>
        <section className="form no-print" aria-label="入力フォーム">
          <fieldset>
            <legend>当事者</legend>
            <Field k="clientName" issues={fieldIssues('clientName')} label="発注事業者の名称 *">{text('clientName', { placeholder: '株式会社〇〇' })}</Field>
            <Field k="clientAddress" issues={fieldIssues('clientAddress')} label="発注事業者の住所・連絡先">{text('clientAddress')}</Field>
            <Field k="freelancerName" issues={fieldIssues('freelancerName')} label="フリーランスの名称（氏名・屋号） *">{text('freelancerName')}</Field>
            <Field k="freelancerAddress" issues={fieldIssues('freelancerAddress')} label="フリーランスの住所・連絡先">{text('freelancerAddress')}</Field>
          </fieldset>

          <fieldset>
            <legend>業務内容・納期</legend>
            <Field k="orderDate" issues={fieldIssues('orderDate')} label="業務委託をした日 *">{text('orderDate', { type: 'date' })}</Field>
            <Field k="workDescription" issues={fieldIssues('workDescription')} label="業務内容（給付の内容） *" hint="成果物・作業範囲・仕様・修正回数などを具体的に。">
              <textarea id="workDescription" rows={4} value={form.workDescription} onChange={(e) => set('workDescription', e.target.value)} />
            </Field>
            <Field k="deliveryDate" issues={fieldIssues('deliveryDate')} label="納品（給付受領・役務提供）の期日 *">{text('deliveryDate', { type: 'date' })}</Field>
            <Field k="deliveryPlace" issues={fieldIssues('deliveryPlace')} label="納品の場所・方法 *">{text('deliveryPlace', { placeholder: '例: メールで納品 / 〇〇オフィス' })}</Field>
            <div className="field check">
              <input id="hasInspection" type="checkbox" checked={form.hasInspection} onChange={(e) => set('hasInspection', e.target.checked)} />
              <label htmlFor="hasInspection">検査を行う</label>
            </div>
            {form.hasInspection && <Field k="inspectionDate" issues={fieldIssues('inspectionDate')} label="検査完了日 *" hint="検査をしても、報酬60日ルールの起算日は「納品（受領）日」のままです。">{text('inspectionDate', { type: 'date' })}</Field>}
          </fieldset>

          <fieldset>
            <legend>報酬・支払</legend>
            <Field k="feeType" issues={fieldIssues('feeType')} label="報酬の形態">
              <select id="feeType" value={form.feeType} onChange={(e) => set('feeType', e.target.value as FormData['feeType'])}>
                <option value="fixed">固定報酬</option>
                <option value="hourly">時間単価</option>
                <option value="unit">数量単価</option>
              </select>
            </Field>
            <Field k="feeAmount" issues={fieldIssues('feeAmount')} label={form.feeType === 'fixed' ? '報酬の額（円） *' : '単価（円） *'}>
              {text('feeAmount', { inputMode: 'numeric', placeholder: '300000' })}
            </Field>
            <Field k="taxMode" issues={fieldIssues('taxMode')} label="消費税">
              <select id="taxMode" value={form.taxMode} onChange={(e) => set('taxMode', e.target.value as FormData['taxMode'])}>
                <option value="excl">税別</option>
                <option value="incl">税込</option>
              </select>
            </Field>
            {form.feeType !== 'fixed' && (
              <Field k="feeCalcNote" issues={fieldIssues('feeCalcNote')} label="算定方法 *" hint="例: 稼働時間は月末に報告し、15分単位で切り上げ。">
                <textarea id="feeCalcNote" rows={2} value={form.feeCalcNote} onChange={(e) => set('feeCalcNote', e.target.value)} />
              </Field>
            )}
            <Field k="paymentDate" issues={fieldIssues('paymentDate')} label="報酬の支払期日 *" hint="納品（受領）日から60日以内、できる限り短く。">
              {text('paymentDate', { type: 'date' })}
            </Field>
            <Field k="paymentMethod" issues={fieldIssues('paymentMethod')} label="支払方法">
              <select id="paymentMethod" value={form.paymentMethod} onChange={(e) => set('paymentMethod', e.target.value as FormData['paymentMethod'])}>
                <option value="bank">銀行振込</option>
                <option value="other">現金以外の方法（電子マネー等）</option>
              </select>
            </Field>
            {form.paymentMethod === 'other' && <Field k="paymentMethodNote" issues={fieldIssues('paymentMethodNote')} label="現金以外の支払方法 *">{text('paymentMethodNote')}</Field>}
          </fieldset>

          <fieldset>
            <legend>任意項目</legend>
            <Field k="ipNote" issues={fieldIssues('ipNote')} label="知的財産権の取扱い" hint="例: 成果物の著作権は報酬の支払完了時に発注者へ譲渡する。">
              <textarea id="ipNote" rows={3} value={form.ipNote} onChange={(e) => set('ipNote', e.target.value)} />
            </Field>
          </fieldset>

          {showIssues && issues.length > 0 && (
            <div className="summary" aria-live="polite">
              <strong>{errorCount > 0 ? `未入力・要修正が${errorCount}件あります` : '必須項目はOKです（推奨事項があります）'}</strong>
              <ul>
                {issues.map((i, n) => (
                  <li key={n} className={i.level}>{i.message}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="actions">
            <button type="button" onClick={copy}>{copied ? 'コピーしました' : 'テキストをコピー'}</button>
            <button type="button" onClick={download}>.txt でダウンロード</button>
            <button type="button" onClick={print}>印刷 / PDF保存</button>
            <button type="button" className="ghost" onClick={reset}>入力を消去</button>
          </div>
        </section>

        <section className="preview" aria-label="プレビュー">
          <article className="doc" data-testid="preview">
            <h2>{TITLE}</h2>
            <p className="sub">{SUBTITLE}</p>
            <table>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.no}>
                    <th scope="row">{r.no}. {r.label}</th>
                    <td>{r.value || <span className="blank">（未入力）</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="footer">{FOOTER}</p>
          </article>
        </section>
      </main>

      <footer className="no-print disclaimer">
        <p>
          本ツールは書面作成の補助であり、法的助言ではありません。個別の取引内容に応じた最終確認は、公正取引委員会・厚生労働省の公式資料や弁護士等の専門家でご確認ください。
          報酬の減額・受領拒否など、書面の作成以外にも発注事業者に課される義務・禁止行為があります。
        </p>
      </footer>
    </div>
  );
}
