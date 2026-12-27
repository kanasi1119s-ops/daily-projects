(function () {
  'use strict';
  const { exifDate, isDate, addDays, localStamp, sortItems, parseHeader, parseItem, BACKUP, MAX_PHOTOS, MAX_BYTES } = window.Core;
  const $ = (id) => document.getElementById(id);
  const INFO = ['property', 'moveIn', 'sent'];
  let db;
  let editing = null;
  let urls = [];
  let busy = false;

  // 保存や読み込みの途中に別の変更が割り込まないようにする。
  async function exclusive(work) {
    if (busy) return say('処理中です。終わってからもう一度操作してください。', true);
    busy = true;
    $('save').disabled = true;
    try {
      await work();
    } finally {
      busy = false;
      $('save').disabled = false;
    }
  }

  function say(text, error) {
    $('status').textContent = text;
    $('status').className = error ? 'noprint error' : 'noprint';
  }

  function open() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open('nyukyo-kiroku', 1);
      req.onupgradeneeded = () => {
        req.result.createObjectStore('items', { keyPath: 'id' });
        req.result.createObjectStore('info');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  // 1回のトランザクションにまとめ、途中で失敗したら全体を取り消す。
  function tx(mode, work) {
    return new Promise((resolve, reject) => {
      const t = db.transaction(['items', 'info'], mode);
      const req = work(t.objectStore('items'), t.objectStore('info'));
      t.oncomplete = () => resolve(req && req.result);
      t.onabort = () => reject(t.error);
    });
  }

  const allItems = () => tx('readonly', (items) => items.getAll());
  const getInfo = () => tx('readonly', (_, info) => info.get('info')).then((v) => v || {});

  // 表示と印刷には縮小した複製を使う(原本の位置情報を印刷物に含めないため)。
  async function thumbnail(blob) {
    try {
      const bmp = await createImageBitmap(blob);
      const scale = Math.min(1, 1000 / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(bmp.width * scale));
      c.height = Math.max(1, Math.round(bmp.height * scale));
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff'; // 透明な画像がJPEG化で黒くならないように白で塗る
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(bmp, 0, 0, c.width, c.height);
      bmp.close();
      return await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.8));
    } catch (e) {
      return null;
    }
  }

  async function sha256(buffer) {
    const d = await crypto.subtle.digest('SHA-256', buffer);
    return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, '0')).join('');
  }

  async function readPhoto(file) {
    const buffer = await file.arrayBuffer();
    const blob = new Blob([buffer], { type: file.type });
    return { name: file.name.slice(-300), type: file.type, blob, thumb: await thumbnail(blob),
      taken: exifDate(buffer) || '', hash: await sha256(buffer), added: localStamp(new Date()) };
  }

  function el(tag, text, attrs) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    Object.assign(node, attrs || {});
    return node;
  }

  async function render() {
    const items = sortItems(await allItems());
    urls.forEach((u) => URL.revokeObjectURL(u));
    urls = [];
    $('count').textContent = `(${items.length}件)`;
    const nodes = items.map((item, i) => {
      const a = el('article');
      a.append(el('h3', `${i + 1}. ${item.room} / ${item.place}`));
      if (item.note) a.append(el('p', item.note));
      item.photos.forEach((ph) => {
        const fig = el('figure');
        if (ph.thumb) {
          const url = URL.createObjectURL(ph.thumb);
          urls.push(url);
          fig.append(el('img', '', { src: url, alt: `${item.room} ${item.place}の写真` }));
        } else {
          fig.append(el('p', '(この形式は表示できません。原本は保存されています)'));
        }
        const cap = el('figcaption');
        cap.append(el('div', ph.name), el('div', `撮影: ${ph.taken || '情報なし'}`),
          el('div', `追加: ${ph.added}`), el('div', `SHA-256: ${ph.hash}`));
        const drop = el('button', 'この写真を削除', { type: 'button', onclick: () => exclusive(() => removePhoto(item, ph)) });
        fig.append(cap, drop);
        a.append(fig);
      });
      const edit = el('button', '編集', { type: 'button', onclick: () => (busy ? say('処理中です', true) : startEdit(item)) });
      const del = el('button', '削除', { type: 'button', onclick: () => exclusive(() => remove(item)) });
      a.append(el('div'), edit, del);
      return a;
    });
    $('list').replaceChildren(...(nodes.length ? nodes : [el('p', 'まだ記録がありません。')]));
  }

  function renderHint() {
    $('printInfo').textContent = [
      `物件: ${$('property').value || '(未記入)'}`,
      `入居日: ${$('moveIn').value || '(未記入)'}`,
      `貸主・管理会社に伝えた日: ${$('sent').value || '(未記入)'}`,
    ].join('\n');
    const d = $('moveIn').value;
    $('hint').textContent = isDate(d)
      ? `伝える期限は契約書や入居時チェックシートで確認してください。参考: 入居日の1週間後は ${addDays(d, 7)} です。`
      : '伝える期限は契約書や入居時チェックシートで確認してください。';
  }

  function resetForm() {
    editing = null;
    $('form').reset();
    $('formTitle').textContent = '傷・汚れを記録';
    $('save').textContent = '記録する';
    $('cancel').hidden = true;
  }

  function startEdit(item) {
    resetForm();
    editing = item;
    $('room').value = item.room;
    $('place').value = item.place;
    $('note').value = item.note;
    $('formTitle').textContent = '記録を編集(選んだ写真は追加されます)';
    $('save').textContent = '更新する';
    $('cancel').hidden = false;
    $('room').focus();
  }

  async function remove(item) {
    if (!confirm(`「${item.room} / ${item.place}」を写真ごと削除しますか?`)) return;
    try {
      await tx('readwrite', (items) => items.delete(item.id));
      if (editing && editing.id === item.id) resetForm();
      await render();
      say('削除しました');
    } catch (e) {
      say('削除できませんでした', true);
    }
  }

  async function removePhoto(item, photo) {
    if (!confirm(`写真「${photo.name}」を削除しますか?`)) return;
    try {
      const next = { ...item, photos: item.photos.filter((p) => p !== photo) };
      await tx('readwrite', (items) => items.put(next));
      if (editing && editing.id === item.id) resetForm();
      await render();
      say('写真を削除しました');
    } catch (e) {
      say('削除できませんでした', true);
    }
  }

  async function submit() {
    const room = $('room').value.trim();
    const place = $('place').value.trim();
    if (!room || !place) return say('部屋と箇所を入力してください', true);
    const target = editing;
    const files = Array.from($('photos').files);
    if ((target ? target.photos.length : 0) + files.length > MAX_PHOTOS) {
      return say(`写真は1つの記録につき${MAX_PHOTOS}枚までです。記録を分けてください。`, true);
    }
    const huge = files.find((f) => f.size > MAX_BYTES);
    if (huge) return say(`「${huge.name}」は20MBを超えています。`, true);
    const other = files.find((f) => f.type && !f.type.startsWith('image/'));
    if (other) return say(`「${other.name}」は画像ではないため追加できません。`, true);
    say('保存中…');
    try {
      const added = [];
      for (const f of files) added.push(await readPhoto(f));
      await tx('readwrite', (items) => items.put({
        id: target ? target.id : crypto.randomUUID(),
        createdAt: target ? target.createdAt : Date.now(),
        room, place, note: $('note').value.trim(),
        photos: (target ? target.photos : []).concat(added),
      }));
      resetForm();
      await render();
      say('保存しました');
    } catch (e) {
      say('保存できませんでした。端末の空き容量を確認してください。入力内容は残っています。', true);
    }
  }

  function saveInfo() {
    const info = {};
    INFO.forEach((k) => { info[k] = $(k).value; });
    renderHint();
    tx('readwrite', (_, store) => store.put(info, 'info')).catch(() => say('物件情報を保存できませんでした', true));
  }

  async function loadInfo() {
    const info = await getInfo();
    INFO.forEach((k) => { $(k).value = info[k] || ''; });
    renderHint();
  }

  function toBase64(blob) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result.slice(r.result.indexOf(',') + 1));
      r.onerror = () => reject(r.error);
      r.readAsDataURL(blob);
    });
  }

  async function exportBackup() {
    try {
      const items = await allItems();
      const parts = [JSON.stringify({ app: BACKUP, version: 1, count: items.length, info: await getInfo() }) + '\n'];
      for (const it of items) {
        const photos = [];
        for (const ph of it.photos) {
          photos.push({ name: ph.name, type: ph.type, hash: ph.hash, taken: ph.taken, added: ph.added, data: await toBase64(ph.blob) });
        }
        parts.push(new Blob([JSON.stringify({ ...it, photos }) + '\n']));
      }
      const url = URL.createObjectURL(new Blob(parts, { type: 'application/x-ndjson' }));
      el('a', '', { href: url, download: `nyukyo-kiroku-${localStamp(new Date()).slice(0, 10)}.jsonl` }).click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      say('バックアップを書き出しました。ファイルが保存されたか確認してください。');
    } catch (e) {
      say('書き出せませんでした', true);
    }
  }

  async function* lines(file) {
    const reader = file.stream().pipeThrough(new TextDecoderStream()).getReader();
    let pending = [];
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      const pieces = value.split('\n');
      for (let i = 0; i < pieces.length - 1; i++) {
        pending.push(pieces[i]);
        yield pending.join('');
        pending = [];
      }
      pending.push(pieces[pieces.length - 1]);
    }
    const last = pending.join('');
    if (last) yield last;
  }

  async function restorePhoto(ph) {
    const bin = atob(ph.data);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    if (await sha256(bytes.buffer) !== ph.hash) throw new Error(`写真「${ph.name}」がハッシュ値と一致しません`);
    const blob = new Blob([bytes], { type: ph.type });
    return { name: ph.name, type: ph.type, hash: ph.hash, taken: ph.taken, added: ph.added, blob, thumb: await thumbnail(blob) };
  }

  async function importBackup() {
    const file = $('import').files[0];
    if (!file) return;
    try {
      let header = null;
      const items = [];
      const ids = new Set();
      say('読み込み中…');
      for await (const line of lines(file)) {
        if (!line.trim()) continue;
        if (!header) { header = parseHeader(line); continue; }
        const it = parseItem(line, ids);
        for (let i = 0; i < it.photos.length; i++) it.photos[i] = await restorePhoto(it.photos[i]);
        items.push(it);
        say(`読み込み中… ${items.length}/${header.count}件`);
      }
      if (!header || items.length !== header.count) throw new Error('記録の件数が合いません(途中で切れている可能性があります)');
      if (!confirm(`今の記録をすべて消して、バックアップの${items.length}件に置き換えますか?`)) return say('読み込みを中止しました');
      await tx('readwrite', (store, info) => {
        store.clear();
        items.forEach((it) => store.put(it));
        info.put(header.info, 'info');
      });
      resetForm();
      await loadInfo();
      await render();
      say('読み込みました');
    } catch (e) {
      say(`読み込めませんでした。今の記録は変わっていません。${e && e.message ? '\n' + e.message : ''}`, true);
    } finally {
      $('import').value = '';
    }
  }

  async function start() {
    if (!window.isSecureContext) {
      $('save').disabled = true;
      say('この開き方では使えません。https のアドレスで開いてください。', true);
      return;
    }
    // ブラウザに保存データを自動で消さないよう依頼する(断られることもある)。
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    try {
      db = await open();
      await loadInfo();
      await render();
    } catch (e) {
      $('save').disabled = true;
      say('このブラウザでは保存領域を使えません(プライベートモードなど)。', true);
      return;
    }
    $('form').addEventListener('submit', (e) => { e.preventDefault(); exclusive(submit); });
    $('cancel').addEventListener('click', resetForm);
    INFO.forEach((k) => $(k).addEventListener('input', saveInfo));
    $('print').addEventListener('click', () => window.print());
    $('export').addEventListener('click', () => exclusive(exportBackup));
    $('import').addEventListener('change', () => exclusive(importBackup).then(() => { $('import').value = ''; }));
  }

  start();
})();
