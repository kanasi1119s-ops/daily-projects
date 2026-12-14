import { validate, buildNotice } from './src/logic.js';

const form = document.getElementById('form');
const preview = document.getElementById('preview');
const messages = document.getElementById('messages');
const btns = ['copy', 'download', 'print'].map(id => document.getElementById(id));

const data = () => Object.fromEntries(new FormData(form).entries());
const show = (id, on) => { document.getElementById(id).hidden = !on; };

function render() {
  const f = data();
  show('inspectionDateRow', f.inspection === 'yes');
  show('amountRow', f.amountMode !== 'formula');
  show('taxRow', f.amountMode !== 'formula');
  show('formulaRow', f.amountMode === 'formula');
  show('nonCashRow', f.nonCash === 'yes');
  const v = validate(f);
  messages.replaceChildren(
    ...v.errors.map(t => Object.assign(document.createElement('li'), { textContent: t, className: 'err' })),
    ...v.warnings.map(t => Object.assign(document.createElement('li'), { textContent: t, className: 'warn' })),
  );
  if (v.ok) {
    preview.textContent = buildNotice(f);
  } else {
    preview.textContent = '必須項目を入力すると、ここに明示書が表示されます。';
  }
  btns.forEach(b => { b.disabled = !v.ok; });
}

form.addEventListener('input', render);
form.addEventListener('change', render);

document.getElementById('copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(preview.textContent); alert('コピーしました'); }
  catch { alert('コピーに失敗しました。プレビューを手動で選択してください。'); }
});
document.getElementById('download').addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([preview.textContent], { type: 'text/plain;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: '取引条件明示書.txt' });
  a.click();
  URL.revokeObjectURL(url);
});
document.getElementById('print').addEventListener('click', () => window.print());
render();
