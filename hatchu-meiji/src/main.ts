import { emptyForm, validate, renderText, maxPaymentDate, toJapaneseDate, type OrderForm, type Issue } from './logic';

const KEY = 'hatchu-meiji:v1';
const form = document.getElementById('form') as HTMLFormElement;
const issuesEl = document.getElementById('issues')!;
const previewEl = document.getElementById('preview')!;
const statusEl = document.getElementById('status')!;
const limitEl = document.getElementById('limit')!;
const inspectionRow = document.getElementById('inspectionRow') as HTMLElement;

function read(): OrderForm {
  const f = emptyForm();
  for (const k of Object.keys(f) as (keyof OrderForm)[]) {
    const el = form.elements.namedItem(k) as HTMLInputElement | null;
    if (!el) continue;
    if (k === 'inspects') f.inspects = el.checked;
    else (f[k] as string) = el.value;
  }
  return f;
}

function write(f: OrderForm) {
  for (const k of Object.keys(f) as (keyof OrderForm)[]) {
    const el = form.elements.namedItem(k) as HTMLInputElement | null;
    if (!el) continue;
    if (k === 'inspects') el.checked = f.inspects;
    else el.value = f[k] as string;
  }
}

function save(f: OrderForm) { try { localStorage.setItem(KEY, JSON.stringify(f)); } catch { /* 保存不可でも動作継続 */ } }
function load(): OrderForm | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...emptyForm(), ...JSON.parse(raw) } : null;
  } catch { return null; }
}

function show(messages: Issue[], touched: boolean) {
  issuesEl.replaceChildren();
  if (messages.length === 0) {
    const li = document.createElement('li'); li.className = 'ok'; li.textContent = '指摘事項はありません(最終確認は人の目で行ってください)';
    issuesEl.append(li);
  }
  for (const i of messages) {
    const li = document.createElement('li');
    li.className = i.level;
    li.textContent = (i.level === 'error' ? '【要修正】' : '【確認】') + i.message;
    issuesEl.append(li);
  }
  for (const el of Array.from(form.elements) as HTMLInputElement[]) {
    if (!el.name) continue;
    el.setAttribute('aria-invalid', String(touched && messages.some(m => m.level === 'error' && m.field === el.name)));
  }
}

function update() {
  const f = read();
  inspectionRow.hidden = !f.inspects;
  const max = maxPaymentDate(f.deliveryDate);
  limitEl.textContent = max ? `支払期日の上限(受領日から60日): ${toJapaneseDate(max)}` : '受領(提供)期日を入力すると、支払期日の上限を表示します。';
  // 空のフォームでは赤字を出し過ぎないよう、何か入力された後にのみ詳細を表示
  const touched = JSON.stringify(f) !== JSON.stringify(emptyForm());
  show(touched ? validate(f) : [], touched);
  if (!touched) { const li = document.createElement('li'); li.className = 'ok'; li.textContent = '項目を入力すると自動でチェックします'; issuesEl.replaceChildren(li); }
  previewEl.textContent = touched ? renderText(f) : '';
  save(f);
}

form.addEventListener('input', update);
form.addEventListener('change', update);
document.getElementById('reset')!.addEventListener('click', () => { write(emptyForm()); statusEl.textContent = ''; update(); });
document.getElementById('print')!.addEventListener('click', () => window.print());
document.getElementById('copy')!.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(renderText(read()));
    statusEl.textContent = 'コピーしました';
  } catch {
    statusEl.textContent = 'コピーに失敗しました。プレビューを選択して手動でコピーしてください';
  }
});

const saved = load();
if (saved) write(saved);
update();
