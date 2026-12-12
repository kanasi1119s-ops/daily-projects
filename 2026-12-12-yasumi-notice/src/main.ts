import { PRESETS } from './lib/dates';
import { generate, validate, type Biz, type Input, type Tone } from './lib/templates';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const f = {
  name: $<HTMLInputElement>('name'), start: $<HTMLInputElement>('start'), reopen: $<HTMLInputElement>('reopen'),
  biz: $<HTMLSelectElement>('biz'), tone: $<HTMLSelectElement>('tone'), last: $<HTMLInputElement>('last'),
  contact: $<HTMLInputElement>('contact'), note: $<HTMLTextAreaElement>('note'), preset: $<HTMLSelectElement>('preset'), label: $<HTMLInputElement>('label'),
};
for (const p of PRESETS) f.preset.add(new Option(p.label, p.id));

function read(): Input {
  return { businessName: f.name.value, closeStart: f.start.value, reopen: f.reopen.value, biz: f.biz.value as Biz,
    tone: f.tone.value as Tone, lastOrder: f.last.value, contact: f.contact.value, note: f.note.value, label: f.label.value };
}

function nextYearFor(id: string): number {
  const now = new Date();
  const y = now.getFullYear();
  const p = PRESETS.find((x) => x.id === id)!;
  return new Date(p.reopen(y) + 'T23:59:59') < now ? y + 1 : y;
}

f.preset.addEventListener('change', () => {
  const p = PRESETS.find((x) => x.id === f.preset.value);
  if (!p) return;
  const y = nextYearFor(p.id);
  f.start.value = p.closeStart(y);
  f.reopen.value = p.reopen(y);
  f.label.value = p.name;
  render();
});

const LABELS: [keyof ReturnType<typeof generate>, string][] = [
  ['website', 'ホームページ・店頭ブログ用'], ['mailAuto', '自動返信メール用'], ['mailClient', '取引先へのメール用'],
  ['sns', 'SNS用'], ['poster', '店頭掲示(貼り紙)用'],
];

async function copy(text: string, btn: HTMLButtonElement) {
  try {
    await navigator.clipboard.writeText(text);
    btn.textContent = 'コピーしました';
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text; document.body.append(ta); ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
    btn.textContent = ok ? 'コピーしました' : 'コピーできませんでした(手動で選択してください)';
  }
  setTimeout(() => (btn.textContent = 'コピー'), 1800);
}

function render() {
  const i = read();
  const v = validate(i);
  const msgs = $('msgs'); msgs.replaceChildren();
  const touched = i.businessName || i.closeStart || i.reopen;
  if (touched) {
    for (const e of v.errors) { const p = document.createElement('p'); p.className = 'err'; p.textContent = e; msgs.append(p); }
    for (const w of v.warnings) { const p = document.createElement('p'); p.className = 'warn'; p.textContent = w; msgs.append(p); }
  }
  const out = $('out'); out.replaceChildren();
  if (v.errors.length) { out.textContent = '必須項目を入力すると、ここに文面が表示されます。'; return; }
  const o = generate(i);
  for (const [k, label] of LABELS) {
    const box = document.createElement('div'); box.className = 'out';
    const h = document.createElement('header');
    const t = document.createElement('h3'); t.textContent = label;
    const cnt = document.createElement('span'); cnt.className = 'cnt'; cnt.textContent = `${o[k].length}文字`;
    if (k === 'sns' && o[k].length > 140) { cnt.textContent += '(Xの140字を超えています)'; cnt.classList.add('warn'); }
    const b = document.createElement('button'); b.type = 'button'; b.textContent = 'コピー';
    b.addEventListener('click', () => copy(o[k], b));
    h.append(t, cnt, b);
    const pre = document.createElement('pre'); pre.textContent = o[k];
    box.append(h, pre); out.append(box);
  }
}

for (const el of [f.name, f.label, f.start, f.reopen, f.biz, f.tone, f.last, f.contact, f.note]) {
  el.addEventListener('input', render); el.addEventListener('change', render);
}
render();
