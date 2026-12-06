(function () {
  'use strict';
  var yen = new Intl.NumberFormat('ja-JP');
  var $ = function (id) { return document.getElementById(id); };
  function readNum(id) { var v = $(id).value.trim(); return v === '' ? undefined : Number(v); }
  function run(e) {
    if (e) e.preventDefault();
    $('err').textContent = '';
    try {
      var sales = readNum('sales'), purchases = readNum('purchases'), ratio = readNum('ratio'), base = readNum('base');
      if (ratio !== undefined && (ratio < 0 || ratio > 100)) throw new RangeError('適格請求書割合は0〜100%で入力してください');
      if (sales === undefined) throw new RangeError('課税売上を入力してください');
      var r = Calc.compare({ sales: sales, purchases: purchases === undefined ? 0 : purchases,
        category: $('category').value, period: $('period').value, invoiceRatio: ratio === undefined ? 1 : ratio / 100, baseSales: base });
      var rows = $('rows'); rows.textContent = '';
      r.options.forEach(function (o) {
        var tr = document.createElement('tr');
        if (!o.eligible) tr.className = 'na'; else if (o.key === r.best) tr.className = 'best';
        var a = document.createElement('td'); a.textContent = o.label + (o.key === r.best ? ' ★最少' : '');
        if (o.note) { var s = document.createElement('div'); s.className = 'note'; s.textContent = o.note; a.appendChild(s); }
        var b = document.createElement('td'); b.className = 'n'; b.textContent = o.eligible ? yen.format(o.tax) + ' 円' : '選択不可';
        tr.appendChild(a); tr.appendChild(b); rows.appendChild(tr);
      });
      var best = r.options.filter(function (o) { return o.key === r.best; })[0];
      var gen = r.options[0];
      $('sum').textContent = '最少は「' + best.label + '」。本則課税との差は約 ' + yen.format(gen.tax - best.tax) + ' 円（概算）。';
      $('warn').textContent = [r.taxableWarning, r.baseUnknown ? '基準期間の売上が未入力のため、2割・3割特例の適用可否（基準期間1,000万円以下）は判定していません。' : ''].join(' ');
      $('res').hidden = false;
    } catch (ex) { $('res').hidden = true; $('err').textContent = ex.message; }
  }
  $('f').addEventListener('submit', run);
})();
