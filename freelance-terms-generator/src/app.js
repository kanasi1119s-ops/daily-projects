(function () {
  'use strict';
  var form = document.getElementById('form');
  var preview = document.getElementById('preview');
  var messages = document.getElementById('messages');
  var buttons = ['copy', 'download', 'print'].map(function (id) { return document.getElementById(id); });

  function read() {
    var d = {};
    Array.prototype.forEach.call(form.elements, function (el) { if (el.name) d[el.name] = el.value; });
    return d;
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function update() {
    var d = read();
    document.getElementById('inspectionDateRow').hidden = d.inspection !== 'yes';
    document.getElementById('amountRow').hidden = d.amountMode === 'calc';
    document.getElementById('taxRow').hidden = d.amountMode === 'calc';
    document.getElementById('calcRow').hidden = d.amountMode !== 'calc';
    document.getElementById('pmOtherRow').hidden = d.paymentMethod !== 'other';
    var r = TermsLib.validate(d);
    var html = '';
    if (r.errors.length) html += '<ul class="err">' + r.errors.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') + '</ul>';
    if (r.warnings.length) html += '<ul class="warn">' + r.warnings.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') + '</ul>';
    messages.innerHTML = html;
    preview.textContent = TermsLib.render(d);
    buttons.forEach(function (b) { b.disabled = !r.ok; });
  }

  form.addEventListener('input', update);
  form.addEventListener('change', update);
  form.addEventListener('submit', function (e) { e.preventDefault(); });

  document.getElementById('copy').addEventListener('click', function () {
    var t = preview.textContent;
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).catch(function () { alert('コピーに失敗しました'); });
    else alert('お使いのブラウザではコピーできません。プレビューを選択してコピーしてください。');
  });
  document.getElementById('download').addEventListener('click', function () {
    var blob = new Blob([preview.textContent], { type: 'text/plain;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'torihiki-joken-meijisho.txt';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  });
  document.getElementById('print').addEventListener('click', function () { window.print(); });
  update();
})();
