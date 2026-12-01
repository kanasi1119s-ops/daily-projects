import { SIMPLIFIED_LIMIT, BUSINESS_TYPES, compare, special20, simplifiedFilingDeadline } from './calc.js';
const $ = (id) => document.getElementById(id);
const yen = (n) => (n < 0 ? '−' : '') + Math.abs(n).toLocaleString('ja-JP') + '円' + (n < 0 ? '(還付)' : '');
$('type').innerHTML = Object.entries(BUSINESS_TYPES).map(([k, v]) => `<option value="${k}" ${k === '5' ? 'selected' : ''}>${v.label}(みなし${v.deemed}%)</option>`).join('');
$('dl').textContent = simplifiedFilingDeadline(2027);
function render() {
  const sales = Number($('sales').value), purch = Number($('purch').value);
  $('err').textContent = '';
  try {
    if ($('sales').value === '' || $('purch').value === '') throw new RangeError('金額を入力してください');
    const rows = compare({ sales, purchasesTaxIncl: purch, type: Number($('type').value), includeSpecial30: $('s30').checked });
    $('rows').innerHTML = rows.map((r, i) => `<tr><td class="${i ? '' : 'best'}">${i ? '' : '★ '}${r.label}</td><td class="n ${i ? '' : 'best'}">${yen(r.tax)}</td></tr>`).join('');
    $('ref').textContent = (sales > SIMPLIFIED_LIMIT ? '※売上が5,000万円超の場合、簡易課税・特例は基準期間の売上次第で使えません。' : '') + ` 参考: 2割特例(2026年分まで)なら ${yen(special20({ sales }))}`;
  } catch (e) { $('err').textContent = e.message; $('rows').innerHTML = ''; $('ref').textContent = ''; }
}
['sales', 'purch', 'type', 's30'].forEach((id) => $(id).addEventListener('input', render));
render();
