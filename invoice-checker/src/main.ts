import './style.css';
import { checkInvoice, type InvoiceInput, type Line, type StatedTax } from './lib/requirements';
import type { AmountMode, Rate, Rounding } from './lib/tax';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const linesEl = $('lines');
const statedEl = $('stated');

function addLine(init?: Partial<Line>) {
  const div = document.createElement('div');
  div.className = 'line';
  div.innerHTML = `
    <label>取引内容<input class="l-desc" type="text" placeholder="例: Webサイト制作費" /></label>
    <label>金額（円）<input class="l-amount" type="number" step="1" inputmode="numeric" /></label>
    <label>税率<select class="l-rate"><option value="10">10%</option><option value="8">8%</option></select></label>
    <label class="chk"><input class="l-mark" type="checkbox" />※軽減税率表示あり</label>
    <button type="button" class="remove" aria-label="この明細を削除">削除</button>`;
  (div.querySelector('.l-desc') as HTMLInputElement).value = init?.description ?? '';
  if (init?.amount !== undefined) (div.querySelector('.l-amount') as HTMLInputElement).value = String(init.amount);
  (div.querySelector('.l-rate') as HTMLSelectElement).value = String(init?.rate ?? 10);
  (div.querySelector('.l-mark') as HTMLInputElement).checked = init?.reducedMarked ?? false;
  div.querySelector('.remove')!.addEventListener('click', () => div.remove());
  linesEl.appendChild(div);
}

function buildStated() {
  for (const rate of [10, 8] as Rate[]) {
    const d = document.createElement('div');
    d.className = 'stated';
    d.dataset.rate = String(rate);
    d.innerHTML = `<strong>${rate}%</strong>
      <label>消費税額（円）<input class="s-tax" type="number" step="1" inputmode="numeric" placeholder="未記載なら空欄" /></label>
      <label class="chk"><input class="s-listed" type="checkbox" checked />税率ごとの合計額を区分記載</label>`;
    statedEl.appendChild(d);
  }
}

function readLines(): Line[] {
  return Array.from(linesEl.querySelectorAll('.line')).map((el) => {
    const raw = (el.querySelector('.l-amount') as HTMLInputElement).value;
    return {
      description: (el.querySelector('.l-desc') as HTMLInputElement).value,
      amount: raw === '' ? NaN : Number(raw),
      rate: Number((el.querySelector('.l-rate') as HTMLSelectElement).value) as Rate,
      reducedMarked: (el.querySelector('.l-mark') as HTMLInputElement).checked,
    };
  });
}

function readStated(): StatedTax[] {
  return Array.from(statedEl.querySelectorAll('.stated')).map((el) => {
    const raw = (el.querySelector('.s-tax') as HTMLInputElement).value;
    return {
      rate: Number((el as HTMLElement).dataset.rate) as Rate,
      tax: raw === '' ? null : Number(raw),
      subtotalListed: (el.querySelector('.s-listed') as HTMLInputElement).checked,
    };
  });
}

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

function render() {
  const input: InvoiceInput = {
    type: $<HTMLSelectElement>('type').value as InvoiceInput['type'],
    issuerName: $<HTMLInputElement>('issuerName').value,
    registrationNumber: $<HTMLInputElement>('registrationNumber').value,
    date: $<HTMLInputElement>('date').value,
    recipientName: $<HTMLInputElement>('recipientName').value,
    amountMode: $<HTMLSelectElement>('amountMode').value as AmountMode,
    rounding: $<HTMLSelectElement>('rounding').value as Rounding,
    lines: readLines(),
    stated: readStated(),
  };
  const r = checkInvoice(input);
  const label = { error: 'NG', warn: '要確認', info: 'OK' } as const;
  const issues = r.issues
    .map((i) => `<div class="issue ${i.severity}"><span class="badge">${label[i.severity]}</span>${esc(i.message)}</div>`)
    .join('');
  const rows = r.summaries
    .map((s) => `<tr><td>${s.rate}%</td><td>${s.subtotal.toLocaleString('ja-JP')}</td><td>${s.computedTax.toLocaleString('ja-JP')}</td></tr>`)
    .join('');
  const table = rows
    ? `<h3>税率ごとの計算値（${input.amountMode === 'excl' ? '税抜' : '税込'}入力）</h3><table><thead><tr><th>税率</th><th>合計額</th><th>消費税額（計算値）</th></tr></thead><tbody>${rows}</tbody></table>`
    : '';
  const el = $('result');
  el.innerHTML = `<h2>チェック結果：NG ${r.errorCount}件 / 要確認 ${r.warnCount}件</h2>${issues}${table}`;
  el.hidden = false;
  el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

$<HTMLSelectElement>('type').addEventListener('change', () => {
  $('recipientLabel').style.display = $<HTMLSelectElement>('type').value === 'simplified' ? 'none' : '';
});
$('addLine').addEventListener('click', () => addLine());
$('form').addEventListener('submit', (e) => {
  e.preventDefault();
  render();
});

buildStated();
addLine();
