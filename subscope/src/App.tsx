import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { CATEGORIES, STATUS_LABEL } from "./lib/types";
import type { IntervalUnit, Status, Subscription } from "./lib/types";
import { monthlyCost, nextBilling, summarize, trialPotentialMonthly, yen } from "./lib/calc";
import { diffDays, parseDate, todayStr } from "./lib/dates";
import { buildIcs } from "./lib/ics";
import { fromCsv, toCsv } from "./lib/csv";
import { load, mergeImported, sanitize, save } from "./lib/storage";
import { download } from "./download";

const newId = () => (crypto.randomUUID ? crypto.randomUUID() : `id-${Date.now()}-${Math.random().toString(36).slice(2)}`);
const UNIT_LABEL: Record<IntervalUnit, string> = { week: "週", month: "ヶ月", year: "年" };

interface FormState {
  id?: string;
  name: string;
  price: string;
  intervalUnit: IntervalUnit;
  intervalCount: string;
  anchorDate: string;
  category: string;
  status: Status;
  trialEnd: string;
  memo: string;
}

const emptyForm = (): FormState => ({
  name: "",
  price: "",
  intervalUnit: "month",
  intervalCount: "1",
  anchorDate: todayStr(),
  category: CATEGORIES[0],
  status: "active",
  trialEnd: "",
  memo: "",
});

function validate(f: FormState): string | null {
  if (!f.name.trim()) return "サービス名を入力してください";
  const p = Number(f.price);
  if (f.price === "" || !Number.isFinite(p) || p < 0 || p > 100_000_000) return "金額は0〜1億円の数値で入力してください";
  const c = Number(f.intervalCount);
  if (!Number.isInteger(c) || c < 1 || c > 120) return "周期は1〜120の整数で入力してください";
  if (!parseDate(f.anchorDate)) return "請求日(基準日)を入力してください";
  if (f.status === "trial" && !parseDate(f.trialEnd)) return "トライアル中の場合は終了日を入力してください";
  return null;
}

export default function App() {
  const [subs, setSubs] = useState<Subscription[]>(() => load());
  const [form, setForm] = useState<FormState>(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [leadDays, setLeadDays] = useState("3");
  const [saveFailed, setSaveFailed] = useState(false);
  const today = todayStr();

  useEffect(() => {
    setSaveFailed(!save(subs));
  }, [subs]);

  const summary = useMemo(() => summarize(subs), [subs]);
  const trialMonthly = useMemo(() => trialPotentialMonthly(subs), [subs]);

  const rows = useMemo(
    () =>
      subs
        .map((s) => ({ s, next: s.status === "cancelled" || s.status === "trial" ? null : nextBilling(s, today) }))
        .sort((a, b) => (a.next ?? "9999").localeCompare(b.next ?? "9999")),
    [subs, today],
  );

  const alerts = useMemo(() => {
    const out: string[] = [];
    for (const s of subs) {
      if (s.status === "trial" && s.trialEnd && parseDate(s.trialEnd)) {
        const d = diffDays(today, s.trialEnd);
        if (d < 0) out.push(`${s.name}: トライアル終了日を過ぎています(課金が始まっている可能性があります)`);
        else if (d <= 7) out.push(`${s.name}: トライアル終了まであと${d}日`);
      }
    }
    for (const { s, next } of rows) {
      if (next && s.status !== "cancelled" && diffDays(today, next) <= 7) out.push(`${s.name}: ${next} に ${yen(s.price)} の更新日`);
    }
    return out;
  }, [subs, rows, today]);

  function submit(e: FormEvent) {
    e.preventDefault();
    const err = validate(form);
    if (err) return setError(err);
    setError(null);
    const item: Subscription = {
      id: form.id ?? newId(),
      name: form.name.trim(),
      price: Math.round(Number(form.price)),
      intervalUnit: form.intervalUnit,
      intervalCount: Number(form.intervalCount),
      anchorDate: form.anchorDate,
      category: form.category,
      status: form.status,
      trialEnd: form.status === "trial" ? form.trialEnd : undefined,
      memo: form.memo.trim() || undefined,
    };
    setSubs((prev) => (form.id ? prev.map((x) => (x.id === form.id ? item : x)) : [...prev, item]));
    setForm(emptyForm());
  }

  function edit(s: Subscription) {
    setForm({
      id: s.id,
      name: s.name,
      price: String(s.price),
      intervalUnit: s.intervalUnit,
      intervalCount: String(s.intervalCount),
      anchorDate: s.anchorDate,
      category: s.category,
      status: s.status,
      trialEnd: s.trialEnd ?? "",
      memo: s.memo ?? "",
    });
    setError(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function remove(s: Subscription) {
    if (window.confirm(`「${s.name}」を削除しますか?`)) {
      setSubs((prev) => prev.filter((x) => x.id !== s.id));
      if (form.id === s.id) setForm(emptyForm());
    }
  }

  function exportIcs() {
    const lead = Number(leadDays);
    if (!Number.isFinite(lead) || lead < 0 || lead > 60) return setNotice("リマインドは0〜60日前で指定してください");
    download("subscope.ics", buildIcs(subs, { today, leadDays: lead, occurrences: 12 }), "text/calendar");
    setNotice("カレンダー用ファイル(.ics)を出力しました。カレンダーアプリに取り込んでください。");
  }

  async function importFile(file: File | undefined) {
    if (!file) return;
    if (file.size > 2_000_000) return setNotice("ファイルが大きすぎます(2MBまで)");
    const text = await file.text();
    try {
      if (file.name.toLowerCase().endsWith(".json")) {
        const items = sanitize(JSON.parse(text)).map((i) => ({ ...i, id: newId() }));
        if (items.length === 0) return setNotice("読み込める項目がありませんでした");
        const m = mergeImported(subs, items);
        setSubs(m.merged);
        setNotice(`${m.added}件を追加しました` + (m.skipped ? `(重複${m.skipped}件はスキップ)` : ""));
      } else {
        const r = fromCsv(text, newId);
        const m = mergeImported(subs, r.items);
        if (m.added) setSubs(m.merged);
        setNotice(`${m.added}件を追加しました` + (m.skipped ? `(重複${m.skipped}件はスキップ)` : "") + (r.errors.length ? ` / エラー ${r.errors.length}件: ${r.errors.slice(0, 3).join("、")}` : ""));
      }
    } catch {
      setNotice("ファイルを読み込めませんでした(形式を確認してください)");
    }
  }

  return (
    <main>
      <header>
        <h1>SubScope</h1>
        <p className="sub">サブスク棚卸しノート — データはこのブラウザ内にだけ保存され、外部に送信されません。</p>
      </header>

      {saveFailed && <p className="warn" role="alert">ブラウザに保存できませんでした(プライベートモード等)。JSONでバックアップしてください。</p>}

      <section aria-label="合計" className="cards">
        <div className="card"><span>月額換算の合計</span><strong data-testid="monthly">{yen(summary.monthly)}</strong></div>
        <div className="card"><span>年額換算の合計</span><strong data-testid="yearly">{yen(summary.yearly)}</strong></div>
        <div className="card"><span>解約を検討中の削減見込み(年)</span><strong data-testid="savings">{yen(summary.savingsYearly)}</strong></div>
        <div className="card"><span>トライアル終了後の追加見込み(月)</span><strong>{yen(trialMonthly)}</strong></div>
      </section>
      <p className="note">※ 集計は「利用中」と「解約を検討」が対象です。金額はあくまで入力値からの試算で、実際の請求額と異なる場合があります。</p>

      {alerts.length > 0 && (
        <section aria-label="お知らせ" className="alerts">
          <h2>7日以内の予定</h2>
          <ul>{alerts.map((a, i) => <li key={`${i}-${a}`}>{a}</li>)}</ul>
        </section>
      )}

      <section aria-label="登録フォーム">
        <h2>{form.id ? "契約を編集" : "契約を追加"}</h2>
        <form onSubmit={submit} noValidate>
          <label>サービス名<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={100} /></label>
          <label>金額(円・1回の請求額)<input type="number" inputMode="numeric" min="0" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></label>
          <div className="row">
            <label>周期<input type="number" min="1" value={form.intervalCount} onChange={(e) => setForm({ ...form, intervalCount: e.target.value })} /></label>
            <label>単位
              <select value={form.intervalUnit} onChange={(e) => setForm({ ...form, intervalUnit: e.target.value as IntervalUnit })}>
                <option value="week">週ごと</option><option value="month">ヶ月ごと</option><option value="year">年ごと</option>
              </select>
            </label>
          </div>
          <label>請求日(過去の請求日でもOK)<input type="date" value={form.anchorDate} onChange={(e) => setForm({ ...form, anchorDate: e.target.value })} /></label>
          <label>カテゴリ
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <label>状態
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as Status })}>
              {(Object.keys(STATUS_LABEL) as Status[]).map((k) => <option key={k} value={k}>{STATUS_LABEL[k]}</option>)}
            </select>
          </label>
          {form.status === "trial" && (
            <label>トライアル終了日<input type="date" value={form.trialEnd} onChange={(e) => setForm({ ...form, trialEnd: e.target.value })} /></label>
          )}
          <label>メモ<input value={form.memo} onChange={(e) => setForm({ ...form, memo: e.target.value })} maxLength={200} /></label>
          {error && <p className="warn" role="alert">{error}</p>}
          <div className="row">
            <button type="submit">{form.id ? "更新" : "追加"}</button>
            {form.id && <button type="button" className="ghost" onClick={() => { setForm(emptyForm()); setError(null); }}>キャンセル</button>}
          </div>
        </form>
      </section>

      <section aria-label="契約一覧">
        <h2>契約一覧({subs.length}件)</h2>
        {subs.length === 0 ? <p className="note">まだ登録がありません。上のフォームから追加してください。</p> : (
          <ul className="list">
            {rows.map(({ s, next }) => (
              <li key={s.id} className={s.status === "cancelled" ? "dim" : ""}>
                <div>
                  <strong>{s.name}</strong> <span className="tag">{STATUS_LABEL[s.status]}</span> <span className="tag">{s.category}</span>
                  <div className="meta">
                    {yen(s.price)} / {s.intervalCount}{UNIT_LABEL[s.intervalUnit]}ごと(月額換算 {yen(monthlyCost(s))})
                    {next && ` ・ 次回 ${next}(あと${diffDays(today, next)}日)`}
                    {s.status === "trial" && s.trialEnd && ` ・ トライアル終了 ${s.trialEnd}`}
                  </div>
                  {s.memo && <div className="meta">{s.memo}</div>}
                </div>
                <div className="actions">
                  <button className="ghost" onClick={() => edit(s)} aria-label={`${s.name}を編集`}>編集</button>
                  <button className="ghost danger" onClick={() => remove(s)} aria-label={`${s.name}を削除`}>削除</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {summary.byCategory.length > 0 && (
        <section aria-label="カテゴリ別">
          <h2>カテゴリ別(月額換算)</h2>
          <ul className="bars">
            {summary.byCategory.map((c) => (
              <li key={c.category}>
                <span>{c.category}</span>
                <span className="bar"><i style={{ width: `${Math.max(2, (c.monthly / summary.monthly) * 100)}%` }} /></span>
                <span>{yen(c.monthly)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-label="入出力">
        <h2>書き出し・読み込み</h2>
        <div className="row wrap">
          <label className="inline">更新の<input type="number" min="0" max="60" value={leadDays} onChange={(e) => setLeadDays(e.target.value)} className="narrow" />日前に通知<button onClick={exportIcs} disabled={subs.length === 0}>カレンダー(.ics)</button></label>
          <button className="ghost" disabled={subs.length === 0} onClick={() => download("subscope.csv", toCsv(subs), "text/csv")}>CSV出力</button>
          <button className="ghost" disabled={subs.length === 0} onClick={() => download("subscope-backup.json", JSON.stringify(subs, null, 2), "application/json")}>JSONバックアップ</button>
          <label className="ghost filebtn">ファイル読み込み(CSV/JSON)<input type="file" accept=".csv,.json" onChange={(e) => { void importFile(e.target.files?.[0]); e.target.value = ""; }} /></label>
        </div>
        {notice && <p className="note" role="status">{notice}</p>}
      </section>

      <footer>
        <p>本ツールは家計管理の補助を目的とした試算ツールであり、金額・日付の正確性を保証するものではありません。解約手続きは各サービスの公式ページで行ってください。</p>
      </footer>
    </main>
  );
}
