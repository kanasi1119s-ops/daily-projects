(function () {
  'use strict';
  var C = window.InvoiceCalc;
  var tbody = document.querySelector('#items tbody');
  var yen = function (n) { return Number(n).toLocaleString('ja-JP') + '円'; };
  var today = new Date(); 
  var todayStr = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');

  function el(tag, props, children) {
    var e = document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) { e[k] = props[k]; });
    (children || []).forEach(function (c) { e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function td(child, cls) { var t = el('td', cls ? { className: cls } : {}); if (child) t.appendChild(typeof child === 'string' ? document.createTextNode(child) : child); return t; }

  function addRow(v) {
    v = v || {};
    var tr = el('tr');
    var name = el('input', { type: 'text', value: v.name || '', placeholder: '例: 外注費', ariaLabel: '摘要' });
    var date = el('input', { type: 'date', value: v.date || todayStr, ariaLabel: '取引日' });
    var gross = el('input', { type: 'number', min: '0', step: '1', value: v.gross == null ? '' : v.gross, placeholder: '110000', ariaLabel: '税込金額' });
    var rate = el('select', { ariaLabel: '税率' }, [el('option', { value: '10', textContent: '10%' }), el('option', { value: '8', textContent: '8%(軽減)' })]);
    rate.value = v.taxRate || '10';
    var sup = el('select', { ariaLabel: '取引先区分' }, [
      el('option', { value: 'exempt', textContent: '免税事業者等(未登録)' }),
      el('option', { value: 'qualified', textContent: '登録事業者' }),
      el('option', { value: 'unknown', textContent: '不明' })]);
    sup.value = v.supplier || 'exempt';
    var del = el('button', { type: 'button', className: 'secondary', textContent: '削除', ariaLabel: '行を削除' });
    del.addEventListener('click', function () { tr.remove(); render(); });
    [name, date, gross, rate, sup].forEach(function (i) { i.addEventListener('input', render); i.addEventListener('change', render); });
    [name, date, gross, rate, sup, del].forEach(function (i) { tr.appendChild(td(i)); });
    tr._get = function () { return { name: name.value, date: date.value, gross: gross.value === '' ? NaN : Number(gross.value), taxRate: Number(rate.value), supplier: sup.value }; };
    tbody.appendChild(tr);
  }

  function items() { return Array.prototype.map.call(tbody.children, function (tr) { return tr._get(); }); }
  function opts() { return { smallAmountSpecial: document.getElementById('small').checked }; }
  function fill(sel, rows) {
    var b = document.querySelector(sel + ' tbody'); b.textContent = '';
    rows.forEach(function (r) { var tr = el('tr'); r.forEach(function (c) { tr.appendChild(td(c.v, c.n ? 'num' : '')); }); b.appendChild(tr); });
  }

  function render() {
    document.getElementById('simple-note').hidden = !document.getElementById('simple').checked;
    var list = items();
    var valid = list.filter(function (it) { return !isNaN(it.gross); });
    var skipped = list.length - valid.length;
    document.getElementById('skip-note').hidden = skipped === 0;
    var calc = C.calcAll(valid, opts());
    var s = document.getElementById('summary'); s.textContent = '';
    var ref = document.getElementById('simple').checked ? '(参考値)' : '';
    [['消費税額 合計', calc.total.tax], ['控除できる額' + ref, calc.total.deductible], ['控除できない額' + ref, calc.total.lost]].forEach(function (p) {
      s.appendChild(el('div', { className: 'card' }, [p[0], el('b', { textContent: yen(p[1]) })]));
    });
    fill('#detail', valid.map(function (it, i) {
      var r = calc.rows[i];
      return r.error ? [{ v: it.name || '' }, { v: '' }, { v: '' }, { v: '' }, { v: r.error }] :
        [{ v: it.name || '(無題)' }, { v: yen(r.tax), n: 1 }, { v: yen(r.deductible), n: 1 }, { v: yen(r.lost), n: 1 }, { v: r.basis }];
    }));
    fill('#scenario', C.scenarioByPeriod(valid.filter(function (it) { return C.isValidDate(it.date); }), opts()).map(function (p) {
      return [{ v: p.label + (p.from ? '(' + p.from + '〜' + (p.to || '') + ')' : '') }, { v: yen(p.deductible), n: 1 }, { v: yen(p.lost), n: 1 }];
    }));
    fill('#be', valid.map(function (it, i) {
      var r = calc.rows[i];
      if (r.error || it.supplier === 'qualified' || r.ratio === 1) return [{ v: it.name || '(無題)' }, { v: isNaN(it.gross) ? '' : yen(it.gross), n: 1 }, { v: '調整不要' , n: 1}];
      return [{ v: it.name || '(無題)' }, { v: yen(it.gross), n: 1 }, { v: yen(C.breakEvenGross(it.gross, it.taxRate, r.ratio)), n: 1 }];
    }));
  }

  function clearAll() { tbody.textContent = ''; addRow({ gross: 110000, name: '例: 外注費' }); render(); }

  document.getElementById('add').addEventListener('click', function () { addRow(); render(); });
  document.getElementById('clear').addEventListener('click', clearAll);
  document.getElementById('small').addEventListener('change', render);
  document.getElementById('simple').addEventListener('change', render);
  document.getElementById('csv').addEventListener('click', function () {
    var list = items().filter(function (it) { return !isNaN(it.gross); });
    var csv = '﻿' + C.toCsv(list, C.calcAll(list, opts()));
    var a = el('a', { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })), download: 'invoice-transition.csv' });
    document.body.appendChild(a); a.click(); a.remove();
  });
  var reg = document.getElementById('reg'), out = document.getElementById('reg-out');
  reg.addEventListener('input', function () {
    if (reg.value === '') { out.textContent = ''; out.className = 'result'; return; }
    var r = C.checkRegistrationNumber(reg.value);
    out.textContent = r.message; out.className = 'result' + (r.ok ? '' : ' err');
  });
  addRow({ gross: 110000, name: '例: 外注費' }); render();
})();
