(function () {
  'use strict';
  var C = window.NengaCore;
  var KEY = 'nenga-kuji:v1';
  var $ = function (id) { return document.getElementById(id); };
  var broken = false;
  var state = load();
  var removed = null;

  function load() {
    var raw = null;
    try {
      raw = localStorage.getItem(KEY);
      if (raw === null) return C.defaultState();
      var s = C.sanitizeState(JSON.parse(raw));
      if (s) return s;
    } catch (e) { /* 下で控えを残す */ }
    if (raw !== null) {
      broken = true;
      try { localStorage.setItem(KEY + ':broken', raw); } catch (e) { /* 容量不足なら残せない */ }
    }
    return C.defaultState();
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (e) { say('このブラウザでは保存できません。閉じる前にバックアップを保存してください。'); }
  }
  function say(t) { $('add-msg').textContent = t; }
  function el(tag, text) { var e = document.createElement(tag); if (text != null) e.textContent = text; return e; }

  function renderPrizes() {
    var box = $('prizes');
    box.textContent = '';
    state.prizes.forEach(function (p, i) {
      var row = el('div'); row.className = 'prize';
      var name = el('input'); name.value = p.name; name.maxLength = 20; name.setAttribute('aria-label', '等級名 ' + (i + 1));
      var digits = el('select'); digits.setAttribute('aria-label', 'けた数 ' + (i + 1));
      for (var d = 1; d <= 6; d++) { var o = el('option', d === 6 ? '6けた' : '下' + d + 'けた'); o.value = d; digits.appendChild(o); }
      digits.value = p.digits;
      var nums = el('input'); nums.value = p.numbers; nums.inputMode = 'text'; nums.maxLength = 200;
      nums.placeholder = '当せん番号'; nums.setAttribute('aria-label', '当せん番号 ' + (i + 1));
      var err = el('p'); err.className = 'error';
      var showErr = function () {
        var bad = C.parseWinning(p.numbers, p.digits).errors;
        err.textContent = bad.length ? 'けた数が合わないため使いません: ' + bad.join(' ') : '';
      };
      var update = function () {
        p.name = name.value; p.digits = Number(digits.value); p.numbers = nums.value;
        save(); showErr(); renderList();
      };
      name.addEventListener('input', update);
      nums.addEventListener('input', update);
      digits.addEventListener('change', update);
      row.append(name, digits, nums, err);
      showErr();
      box.appendChild(row);
    });
  }

  function renderList() {
    var rules = C.activeRules(state.prizes);
    var body = $('list'); body.textContent = '';
    var missing = state.prizes.some(function (p) { return !C.parseWinning(p.numbers, p.digits).numbers.length; });
    var wins = 0, checks = 0, only = $('only-hit').checked;
    state.cards.forEach(function (c, i) {
      var j = C.judge(c.number, rules);
      if (j.win) wins++;
      if (j.check.length) checks++;
      if (only && !j.win && !j.check.length) return;
      var tr = el('tr');
      if (j.win) tr.className = 'win'; else if (j.check.length) tr.className = 'check';
      var parts = [];
      if (j.win) parts.push(j.win + ' 当せん');
      if (j.check.length) parts.push('番号のけたを増やして入力し直してください(' + j.check.join('・') + 'の可能性)');
      var done = el('input'); done.type = 'checkbox'; done.checked = !!c.done; done.setAttribute('aria-label', c.number + ' 引き換え済み');
      done.addEventListener('change', function () { c.done = done.checked; save(); });
      var edit = el('button', '直す'); edit.type = 'button'; edit.setAttribute('aria-label', c.number + ' を直す');
      edit.addEventListener('click', function () {
        var v = window.prompt('はがきの番号(下2〜6けた)', c.number);
        if (v === null) return;
        var n = C.normalizeNumber(v);
        if (!n) { window.alert('2〜6けたの数字を入力してください。'); return; }
        c.number = n; save(); renderList();
      });
      var del = el('button', '削除'); del.type = 'button'; del.setAttribute('aria-label', c.number + ' を削除');
      del.addEventListener('click', function () {
        removed = { card: c, index: state.cards.indexOf(c) };
        state.cards.splice(removed.index, 1); $('undo').hidden = false; save(); renderList();
      });
      var td = function (child) { var t = el('td'); if (typeof child === 'string') t.textContent = child; else t.append.apply(t, [].concat(child)); return t; };
      tr.append(td(c.number), td(c.memo), td(rules.length ? (parts.join(' / ') || (missing ? '未確定' : 'はずれ')) : '番号待ち'), td(j.win ? done : ''), td([edit, del]));
      body.appendChild(tr);
    });
    $('summary').textContent = state.cards.length + '枚' + (rules.length ? ' / 当せん ' + wins + '枚 / 要確認 ' + checks + '枚' + (missing ? '(未入力の等級があります)' : '') : ' / 当せん番号は未入力です');
  }

  $('add-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var n = C.normalizeNumber($('number').value);
    if (!n) { say('番号は2〜6けたの数字で入力してください。'); $('number').focus(); return; }
    var dup = state.cards.some(function (c) { return c.number === n; });
    state.cards.unshift({ number: n, memo: $('memo').value.trim(), done: false });
    var j = C.judge(n, C.activeRules(state.prizes));
    say(n + ' を追加しました。' + (j.win ? j.win + ' 当せんです。' : '') +
      (j.check.length ? 'けたを増やして確認してください。' : '') + (dup ? '(同じ番号がすでにあります)' : ''));
    $('number').value = ''; $('memo').value = ''; $('number').focus();
    save(); renderList();
  });

  /* 日本語変換を確定するEnterで送信しない */
  $('add-form').addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && (e.isComposing || e.keyCode === 229)) e.preventDefault();
  });

  $('bulk-add').addEventListener('click', function () {
    var r = C.parseBulk($('bulk').value);
    r.cards.forEach(function (c) { state.cards.unshift({ number: c.number, memo: c.memo.slice(0, 100), done: false }); });
    $('bulk').value = r.errors.map(function (x) { return x.text; }).join('\n');
    say(r.cards.length + '枚を追加しました。' + (r.errors.length ? '読めない' + r.errors.length + '行は欄に残しています。' : ''));
    save(); renderList();
  });

  $('add-prize').addEventListener('click', function () {
    if (state.prizes.length >= 10) return;
    state.prizes.push({ name: '特別賞', digits: 6, numbers: '' }); save(); renderPrizes(); renderList();
  });
  $('only-hit').addEventListener('change', renderList);
  $('undo').addEventListener('click', function () {
    if (!removed) return;
    state.cards.splice(removed.index, 0, removed.card); removed = null; $('undo').hidden = true; save(); renderList();
  });
  $('clear').addEventListener('click', function () {
    if (!window.confirm('はがきの番号と当せん番号をすべて消します。元に戻せません。')) return;
    try { localStorage.removeItem(KEY + ':broken'); } catch (e) { /* 保存が使えない環境 */ }
    state = C.defaultState(); removed = null; $('undo').hidden = true; save(); renderPrizes(); renderList(); say('すべて消しました。');
  });
  $('print').addEventListener('click', function () { window.print(); });

  function download(name, text, type) {
    var url = URL.createObjectURL(new Blob([text], { type: type }));
    var a = el('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }
  $('csv').addEventListener('click', function () { download('nenga-kuji.csv', C.toCsv(state.cards, C.activeRules(state.prizes)), 'text/csv'); });
  $('backup').addEventListener('click', function () { download('nenga-kuji-backup.json', JSON.stringify(state), 'application/json'); });
  $('restore').addEventListener('change', function () {
    var f = this.files[0], input = this;
    if (!f) return;
    f.text().then(function (t) {
      var s = null;
      try { s = C.sanitizeState(JSON.parse(t)); } catch (e) { /* 下で案内する */ }
      input.value = '';
      if (!s) { say('このファイルは読み込めません。'); return; }
      if (state.cards.length && !window.confirm('いまの内容をバックアップの内容に置き換えます。')) return;
      state = s; removed = null; $('undo').hidden = true; save(); renderPrizes(); renderList(); say('読み込みました。');
    });
  });

  /* 別のタブでの変更を取り込む(古い内容で上書きしないため) */
  window.addEventListener('storage', function (e) {
    if (e.key !== KEY && e.key !== null) return;
    state = load(); removed = null; $('undo').hidden = true; renderPrizes(); renderList();
  });

  renderPrizes();
  renderList();
  if (broken) say('保存データを読み込めなかったため、空の状態で開きました。バックアップがあれば読み込んでください。');
})();
