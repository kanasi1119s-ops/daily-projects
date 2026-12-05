import { CYCLES, CATEGORIES, monthlyCost, yearlyCost, nextBilling, upcoming, totals, reviewCandidates,
  validate, normalize, mergeImported, toCSV, importCSV, toICS, yen } from './lib.js';

const KEY = 'subaudit.v1';
const $ = (id) => document.getElementById(id);
let subs = load();

function load() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(v) ? v.map(normalize).filter((s) => validate(s).length === 0) : [];
  } catch { return []; }
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(subs)); } catch { msg('保存に失敗しました(ブラウザの保存設定を確認してください)'); } }
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function msg(t) { $('msg').textContent = t; }

function el(tag, text, cls) { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; }
function fill(ul, items, build, emptyText) {
  ul.replaceChildren();
  if (!items.length) { ul.append(el('li', emptyText, 'empty')); return; }
  items.forEach((it) => ul.append(build(it)));
}
function row(title, meta, right) {
  const li = el('li'); const left = el('div'); left.append(el('div', title), el('div', meta, 'meta')); li.append(left);
  if (right) li.append(right); return li;
}

function render() {
  const t = totals(subs), td = today();
  $('sum-month').textContent = yen(t.monthly); $('sum-year').textContent = yen(t.yearly); $('sum-count').textContent = t.count;
  fill($('upcoming'), upcoming(subs.filter((s) => !s.paused), td, 30),
    ({ sub, date }) => row(sub.name, date, el('strong', yen(sub.amount))), '30日以内の更新はありません');
  fill($('review'), reviewCandidates(subs),
    ({ sub, usage, saving }) => row(sub.name, `利用頻度 ${usage}/5 ・ 解約すると年 ${yen(saving)} 節約の目安`, el('strong', yen(monthlyCost(sub)) + '/月')),
    '見直し候補はありません(利用頻度1〜2のものが対象)');
  fill($('bycat'), Object.entries(t.byCategory).sort((a, b) => b[1] - a[1]),
    ([c, v]) => row(c, '', el('strong', yen(v))), 'データがありません');
  fill($('list'), subs, (s) => {
    const acts = el('div', null, 'acts');
    const mk = (label, fn, cls) => { const b = el('button', label, cls); b.type = 'button'; b.addEventListener('click', fn); return b; };
    acts.append(mk('編集', () => edit(s)), mk(s.paused ? '再開' : '停止', () => { s.paused = !s.paused; save(); render(); }),
      mk('削除', () => { subs = subs.filter((x) => x.id !== s.id); save(); render(); }, 'danger'));
    const nb = nextBilling(s, td);
    const li = row(s.name, `${yen(s.amount)} / ${CYCLES[s.cycle]} ・ ${s.category} ・ 次回 ${nb || '未設定'}${s.note ? ' ・ ' + s.note : ''}`, acts);
    if (s.paused) li.classList.add('paused'); return li;
  }, 'まだ登録がありません');
}

function edit(s) {
  $('f-id').value = s.id; $('f-name').value = s.name; $('f-amount').value = s.amount; $('f-cycle').value = s.cycle;
  $('f-date').value = s.nextDate; $('f-category').value = s.category; $('f-usage').value = s.usage; $('f-note').value = s.note;
  $('f-submit').textContent = '更新'; $('f-cancel').hidden = false; $('f-name').focus();
}
function resetForm() { $('form').reset(); $('f-id').value = ''; $('f-submit').textContent = '追加'; $('f-cancel').hidden = true; $('errors').replaceChildren(); }

function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

for (const [k, v] of Object.entries(CYCLES)) { const o = el('option', v + '払い'); o.value = k; $('f-cycle').append(o); }
$('f-cycle').value = 'monthly';
CATEGORIES.forEach((c) => { const o = el('option', c); o.value = c; $('f-category').append(o); });

$('form').addEventListener('submit', (e) => {
  e.preventDefault();
  const raw = { id: $('f-id').value || undefined, name: $('f-name').value, amount: $('f-amount').value, cycle: $('f-cycle').value,
    nextDate: $('f-date').value, category: $('f-category').value, usage: $('f-usage').value, note: $('f-note').value };
  const errs = validate(raw);
  const ul = $('errors'); ul.replaceChildren(...errs.map((x) => el('li', x)));
  if (errs.length) return;
  const s = normalize(raw);
  const i = subs.findIndex((x) => x.id === s.id);
  if (i >= 0) { s.paused = subs[i].paused; subs[i] = s; } else subs.push(s);
  save(); resetForm(); render(); msg('保存しました');
});
$('f-cancel').addEventListener('click', resetForm);
$('btn-csv').addEventListener('click', () => download('subaudit.csv', toCSV(subs), 'text/csv;charset=utf-8'));
$('btn-ics').addEventListener('click', () => download('subaudit.ics', toICS(subs, today(), new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')), 'text/calendar;charset=utf-8'));
$('file-csv').addEventListener('change', async (e) => {
  const f = e.target.files[0]; if (!f) return;
  if (f.size > 1_000_000) { msg('ファイルが大きすぎます(1MBまで)'); e.target.value = ''; return; }
  const { subs: added, errors } = importCSV(await f.text());
  const r = mergeImported(subs, added); subs = r.merged; save(); render();
  msg(`${r.added}件取り込みました` + (r.skipped ? `(重複${r.skipped}件はスキップ)` : '') + (errors.length ? `。エラー: ${errors.slice(0, 3).join(' / ')}` : ''));
  e.target.value = '';
});
$('btn-clear').addEventListener('click', () => { if (confirm('登録データをすべて削除します。よろしいですか?')) { subs = []; save(); render(); } });
render();
