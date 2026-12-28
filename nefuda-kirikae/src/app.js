(function () {
  'use strict';
  const C = window.Core;
  const KEY = 'nefuda-kirikae.v1';
  const $ = (id) => document.getElementById(id);
  const form = $('form');
  let state = { items: [], rounding: 'floor' };
  let editing = null; // 編集中の商品そのもの
  let removed = null;

  function el(tag, props, ...children) {
    const n = Object.assign(document.createElement(tag), props || {});
    n.append(...children);
    return n;
  }
  const money = (n) => n.toLocaleString('ja-JP') + '円';
  const say = (text) => { $('message').textContent = text; };

  function load() {
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { say('この端末では保存できません。CSVで書き出して残してください。'); return; }
    if (raw === null) return;
    const data = C.restore(raw);
    if (data) { state = data; return; }
    try { localStorage.setItem(KEY + '.broken', raw); } catch (e) { /* 退避できなくても続ける */ }
    say('保存データが読めませんでした。元のデータは別の名前で端末に残しています。');
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (e) { say('保存できませんでした。画面を閉じる前にCSVを書き出してください。'); }
  }

  function today() {
    const d = new Date();
    const z = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
  }
  const date = () => (C.isDate($('date').value) ? $('date').value : today());

  const PHASES = {
    before: 'レジは8%です。1%の値札への貼り替えは2月1日からです。今のうちに一覧と値札を準備できます。',
    early: 'レジは8%です。特例により、掲示をすれば1%の値札を先に出せます。',
    late: 'レジは1%です。特例により、掲示をすれば5月31日まで8%の値札を残せます。',
    after: 'レジは1%です。値札も1%の税込価格にします。',
    ended: '1%の期間を過ぎています。最新の制度を確認してください。',
  };

  function renderRows() {
    const body = $('rows');
    body.textContent = '';
    const sorted = [...state.items].sort((a, b) => a.shelf.localeCompare(b.shelf, 'ja'));
    for (const it of sorted) {
      const p = C.prices(it, state.rounding);
      const box = el('input', { type: 'checkbox', checked: it.switched, ariaLabel: `${it.name}を貼替済にする` });
      box.addEventListener('change', () => { it.switched = box.checked; save(); renderStatus(); });
      const edit = el('button', { type: 'button', textContent: '編集' });
      edit.addEventListener('click', () => startEdit(it));
      const del = el('button', { type: 'button', textContent: '削除' });
      del.addEventListener('click', () => {
        const index = state.items.indexOf(it);
        state.items.splice(index, 1);
        removed = { it, index };
        if (editing === it) endEdit();
        save(); render(); say(`「${it.name}」を削除しました。`);
      });
      body.append(el('tr', null,
        el('td', null, box),
        el('td', { className: 'name', textContent: it.shelf }),
        el('td', { className: 'name', textContent: it.name }),
        el('td', { className: 'num', textContent: money(p.old) }),
        el('td', { className: 'num', textContent: money(p.new) + (it.fixed == null ? '' : '(指定)') }),
        el('td', { className: 'num', textContent: (p.diff > 0 ? '+' : '') + money(p.diff) }),
        el('td', { className: 'num', textContent: p.eat == null ? '―' : money(p.eat) }),
        el('td', null, edit, del)));
    }
    if (!state.items.length) body.append(el('tr', null, el('td', { colSpan: 8, textContent: 'まだ商品がありません。' })));
    $('undo').hidden = !removed;
  }

  function renderStatus() {
    $('phase').textContent = PHASES[C.phase(date())];
    const list = C.shelfStatus(state.items, date(), state.rounding);
    const total = list.reduce((s, x) => s + x.total, 0);
    const done = list.reduce((s, x) => s + x.done, 0);
    $('progress').textContent = `商品 ${state.items.length}件 / 価格が変わる ${total}件のうち貼替済 ${done}件`;
    const box = $('shelves');
    box.textContent = '';
    for (const s of list) {
      const card = el('div', { className: 'shelf ' + s.state },
        el('h3', { textContent: `${s.shelf}(貼替 ${s.done}/${s.total})` }),
        el('p', { textContent: s.message }));
      if (s.sign) card.append(el('blockquote', { textContent: s.sign }));
      box.append(card);
    }
    if (state.items.some((it) => it.eatIn)) {
      box.append(el('p', { className: 'note', textContent: '店内飲食(10%)と持ち帰りで税率が違う商品があります。違いが分かる表示や掲示をしてください。' }));
    }
    $('print-signs').disabled = !list.some((s) => s.sign);
  }

  function renderShelfSelect() {
    const sel = $('tag-shelf');
    const current = sel.value;
    const names = [...new Set(state.items.map((i) => i.shelf))].sort((a, b) => a.localeCompare(b, 'ja'));
    sel.textContent = '';
    sel.append(el('option', { value: '', textContent: 'すべて' }), ...names.map((n) => el('option', { value: n, textContent: n })));
    sel.value = names.includes(current) ? current : '';
  }

  function render() { renderRows(); renderShelfSelect(); renderStatus(); }

  function startEdit(it) {
    editing = it;
    const f = form.elements;
    f.shelf.value = it.shelf;
    f.name.value = it.name;
    f.basis.value = it.basis;
    f.amount.value = String(it.cents / 100);
    f.fixed.value = it.fixed == null ? '' : String(it.fixed);
    f.eatIn.checked = it.eatIn;
    $('submit').textContent = '変更を保存';
    $('cancel').hidden = false;
    f.name.focus();
  }

  function endEdit() {
    editing = null;
    form.reset();
    $('submit').textContent = '追加';
    $('cancel').hidden = true;
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = form.elements;
    const res = C.makeItem({
      shelf: f.shelf.value, name: f.name.value, basis: f.basis.value, amount: f.amount.value,
      fixed: f.fixed.value, eatIn: f.eatIn.checked,
    });
    if (res.error) { say(res.error); return; }
    if (editing) {
      // 価格が変わったら値札は作り直しになるので、貼替済を外す
      const before = C.prices(editing, state.rounding);
      const after = C.prices(res.item, state.rounding);
      const same = before.new === after.new && before.old === after.old && before.eat === after.eat && editing.name === res.item.name;
      res.item.switched = same && editing.switched;
      const reset = editing.switched && !same;
      state.items[state.items.indexOf(editing)] = res.item;
      endEdit();
      say(reset ? '変更しました。値札の内容が変わったので、貼替済を外しました。' : '変更しました。');
    } else {
      if (state.items.length >= C.MAX_ITEMS) { say(`登録は${C.MAX_ITEMS}件までです。`); return; }
      state.items.push(res.item);
      const { shelf, basis } = res.item;
      endEdit();
      f.shelf.value = shelf === '未分類' ? '' : shelf;
      f.basis.value = basis;
      f.name.focus();
      say(`「${res.item.name}」を追加しました。`);
    }
    save(); render();
  });
  $('cancel').addEventListener('click', endEdit);

  $('undo').addEventListener('click', () => {
    if (!removed) return;
    if (state.items.length >= C.MAX_ITEMS) { say(`登録は${C.MAX_ITEMS}件までです。`); return; }
    state.items.splice(removed.index, 0, removed.it);
    removed = null;
    save(); render(); say('元に戻しました。');
  });

  $('rounding').addEventListener('change', () => {
    const next = $('rounding').value;
    // 端数処理で価格が変わる商品は貼り直しになる
    let reset = 0;
    for (const it of state.items) {
      const a = C.prices(it, state.rounding), b = C.prices(it, next);
      if (it.switched && (a.new !== b.new || a.eat !== b.eat || a.old !== b.old)) { it.switched = false; reset++; }
    }
    state.rounding = next;
    removed = null; // 削除した商品は古い端数処理のままなので戻さない
    save(); render();
    say(reset ? `価格が変わった${reset}件の貼替済を外しました。` : '');
  });
  $('date').addEventListener('change', renderStatus);

  async function readText(file) {
    const buf = await file.arrayBuffer();
    try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); }
    catch (e) { return new TextDecoder('shift_jis').decode(buf); } // Excelの既定の保存形式
  }

  $('file').addEventListener('change', async () => {
    const file = $('file').files[0];
    if (!file) return;
    if (file.size > 1024 * 1024) { say('ファイルは1MBまでです。'); $('file').value = ''; return; }
    let text;
    try { text = await readText(file); } catch (e) { say('ファイルを読めませんでした。'); return; }
    finally { $('file').value = ''; }
    const { items, errors } = C.fromCsv(text);
    const detail = errors.slice(0, 10).join('\n') + (errors.length > 10 ? `\nほか${errors.length - 10}件` : '');
    if (!items.length) { say('取り込めた商品はありません。\n' + detail); return; }
    const replace = $('replace').checked;
    const base = replace ? [] : state.items;
    const known = new Set(base.map((it) => JSON.stringify([it.shelf, it.name])));
    const dup = items.filter((it) => known.has(JSON.stringify([it.shelf, it.name]))).length;
    if (base.length + items.length > C.MAX_ITEMS) { say(`登録は${C.MAX_ITEMS}件までです。取り込みを中止しました。`); return; }
    if (replace && state.items.length && !confirm(`今の${state.items.length}件を消して置き換えます。よろしいですか?`)) return;
    state.items = base.concat(items);
    removed = null;
    endEdit();
    $('replace').checked = false;
    save(); render();
    say(`${items.length}件を取り込みました。` + (dup ? `\n同じ売場・商品名がすでにあった行が${dup}件あります。二重になっていないか確かめてください。` : '') +
      (errors.length ? `\n読めなかった行が${errors.length}件あります。\n${detail}` : ''));
  });

  $('export').addEventListener('click', () => {
    if (!state.items.length) { say('書き出す商品がありません。'); return; }
    const url = URL.createObjectURL(new Blob([C.toCsv(state.items, state.rounding)], { type: 'text/csv' }));
    const a = el('a', { href: url, download: `nefuda-${today()}.csv` });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  function tag(it, rate) {
    const p = C.prices(it, state.rounding);
    const price = rate === 1 ? p.new : p.old;
    const node = el('div', { className: 'tag' + (p.eat == null ? '' : ' eat') }, el('div', { className: [...it.name].length > 28 ? 'n long' : 'n', textContent: it.name }));
    if (p.eat == null) {
      node.append(el('div', { className: 'p', textContent: money(price) }),
        el('div', { className: 's', textContent: `税込(税率${rate}%)` }));
    } else {
      node.append(el('div', { className: 'p', textContent: `持ち帰り ${money(price)}` }),
        el('div', { className: 's', textContent: `税込(税率${rate}%)` }),
        el('div', { className: 'p', textContent: `店内 ${money(p.eat)}` }),
        el('div', { className: 's', textContent: '税込(税率10%)' }));
    }
    return node;
  }

  // ボタンからの印刷だけ中身を差し替える。Ctrl+P では画面がそのまま出る。
  function print(node) {
    $('print-area').replaceChildren(...node);
    document.body.classList.add('printing');
    window.print();
  }
  // afterprint は印刷の前に発火する端末があるので使わず、次の操作で片付ける
  function endPrint(e) {
    if (e.type === 'keydown' && (e.ctrlKey || e.metaKey || e.key === 'Control' || e.key === 'Meta')) return;
    if (!document.body.classList.contains('printing')) return;
    document.body.classList.remove('printing');
    $('print-area').replaceChildren();
  }
  document.addEventListener('pointerdown', endPrint);
  document.addEventListener('keydown', endPrint);

  // 別のタブで変更されたら読み直す(古い内容で上書きしないように)
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return;
    state = { items: [], rounding: 'floor' };
    load();
    removed = null;
    endEdit();
    $('rounding').value = state.rounding;
    render();
    say('別のタブで変更されたので、一覧を読み直しました。');
  });

  $('print-tags').addEventListener('click', () => {
    const rate = $('tag-rate').value === 'old' ? 8 : 1;
    const shelf = $('tag-shelf').value;
    const list = state.items.filter((it) => (!shelf || it.shelf === shelf) && (!$('tag-pending').checked || !it.switched));
    if (!list.length) { say('印刷する商品がありません。'); return; }
    if (rate === 1 && C.phase(today()) === 'before') say('1%の値札を店頭に出せるのは2027年2月1日からです。今は準備用にしてください。');
    print([el('div', { className: 'tags' }, ...list.map((it) => tag(it, rate)))]);
  });

  $('print-signs').addEventListener('click', () => {
    const list = C.shelfStatus(state.items, date(), state.rounding).filter((s) => s.sign);
    if (!list.length) return;
    print(list.map((s) => el('div', { className: 'sign' }, el('small', { textContent: s.shelf }), s.sign)));
  });

  load();
  $('date').value = today();
  $('rounding').value = state.rounding;
  render();
})();
