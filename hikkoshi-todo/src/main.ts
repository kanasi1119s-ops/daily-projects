import { generate, defaultInput, Input, Task, Phase } from './tasks';
import { buildIcs } from './ics';
import { label, diffDays, todayLocal, parseYmd, addDays } from './dates';

const KEY = 'hikkoshi-todo:v1';
const $ = <T extends HTMLElement>(s: string) => document.querySelector(s) as T;
const form = $<HTMLFormElement>('#form');
const BOOLS = ['rental', 'worker', 'selfEmployed', 'kids', 'school', 'infant', 'car', 'bike', 'dog', 'mynumber'] as const;

interface Saved { input: Input; done: string[] }
function load(): Saved {
  const fallback: Saved = { input: defaultInput(addDays(todayLocal(), 30)), done: [] };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return fallback;
    const s = JSON.parse(raw) as Saved;
    if (!s?.input || !parseYmd(s.input.moveDate) || !Array.isArray(s.done)) return fallback;
    return { input: { ...fallback.input, ...s.input }, done: s.done.filter(x => typeof x === 'string') };
  } catch { return fallback; }
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* 保存不可でも動作継続 */ } }

let state = load();

function readForm(): Input | null {
  const f = new FormData(form);
  const moveDate = String(f.get('moveDate') ?? '');
  if (!parseYmd(moveDate)) return null;
  const inp: any = { moveDate, moveType: f.get('moveType') };
  for (const k of BOOLS) inp[k] = f.get(k) !== null;
  return inp as Input;
}
function writeForm(i: Input) {
  (form.elements.namedItem('moveDate') as HTMLInputElement).value = i.moveDate;
  (form.elements.namedItem('moveType') as HTMLSelectElement).value = i.moveType;
  for (const k of BOOLS) (form.elements.namedItem(k) as HTMLInputElement).checked = i[k];
}

const PH: Record<Phase, string> = { before: '引越し前', day: '引越し当日', after: '引越し後' };
function say(m: string) { $('#msg').textContent = m; }

function render() {
  const tasks = generate(state.input);
  const today = todayLocal();
  const done = new Set(state.done);
  const doneCount = tasks.filter(t => done.has(t.id)).length;
  const past = diffDays(state.input.moveDate, today) < 0;
  say(past ? '引越し日が過去の日付です。期限超過の表示は目安です。' : '');
  $('#progress').textContent = `（${doneCount}/${tasks.length} 完了）`;
  const list = $('#list');
  list.replaceChildren();
  for (const ph of ['before', 'day', 'after'] as Phase[]) {
    const items = tasks.filter(t => t.phase === ph);
    if (!items.length) continue;
    const h = document.createElement('h3'); h.textContent = PH[ph]; list.append(h);
    for (const t of items) list.append(card(t, done.has(t.id), today));
  }
}
function card(t: Task, isDone: boolean, today: string): HTMLElement {
  const el = document.createElement('div'); el.className = 'card' + (isDone ? ' done' : '');
  const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = isDone; cb.id = 'c-' + t.id;
  cb.setAttribute('aria-label', t.title + ' を完了にする');
  cb.addEventListener('change', () => {
    const s = new Set(state.done); cb.checked ? s.add(t.id) : s.delete(t.id);
    state.done = [...s]; save(); render(); document.getElementById('c-' + t.id)?.focus();
  });
  const body = document.createElement('div');
  const title = document.createElement('div'); title.className = 't'; title.textContent = t.title;
  if (t.legal) title.append(tag('期限あり', 'legal'));
  if (t.needsCheck) title.append(tag('要確認', 'chk2'));
  const late = !isDone && diffDays(t.due, today) < 0;
  if (late) title.append(tag('期限超過', 'late'));
  const meta = document.createElement('div'); meta.className = 'm';
  meta.textContent = `目安: ${label(t.due)} ／ ${t.place}`;
  const d = document.createElement('div'); d.className = 'd'; d.textContent = t.detail;
  body.append(title, meta, d); el.append(cb, body);
  return el;
}
function tag(text: string, cls: string) {
  const s = document.createElement('span'); s.className = 'tag ' + cls; s.textContent = text; return s;
}

form.addEventListener('change', () => {
  const i = readForm();
  if (!i) { say('引越し日を正しく入力してください。'); return; }
  state.input = i; save(); render();
});
form.addEventListener('submit', e => e.preventDefault());

function toText(tasks: Task[]): string {
  return tasks.map(t => `□ ${label(t.due)} ${t.title}（${t.place}）${t.needsCheck ? ' ※要確認' : ''}`).join('\n');
}
$('#ics').addEventListener('click', () => {
  const tasks = generate(state.input);
  const blob = new Blob([buildIcs(tasks)], { type: 'text/calendar;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'hikkoshi-todo.ics';
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  say('カレンダーファイルを書き出しました。');
});
$('#copy').addEventListener('click', async () => {
  const text = toText(generate(state.input));
  try { await navigator.clipboard.writeText(text); say('コピーしました。'); }
  catch { say('コピーできませんでした。ブラウザの権限をご確認ください。'); }
});
$('#print').addEventListener('click', () => window.print());
$('#reset').addEventListener('click', () => { state.done = []; save(); render(); say('チェックをリセットしました。'); });

writeForm(state.input);
render();
