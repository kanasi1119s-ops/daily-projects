(function (root) {
  'use strict';

  // JPEG の EXIF から撮影日時を読む。読めなければ null。
  function exifDate(buffer) {
    const v = new DataView(buffer);
    if (v.byteLength < 4 || v.getUint16(0) !== 0xffd8) return null;
    let p = 2;
    while (p + 4 <= v.byteLength) {
      const marker = v.getUint16(p);
      if ((marker & 0xff00) !== 0xff00 || marker === 0xffda) return null;
      const size = v.getUint16(p + 2);
      if (marker === 0xffe1 && p + 10 <= v.byteLength && v.getUint32(p + 4) === 0x45786966) {
        return fromTiff(v, p + 10, Math.min(p + 2 + size, v.byteLength));
      }
      p += 2 + size;
    }
    return null;
  }

  function fromTiff(v, base, end) {
    if (base + 8 > end) return null;
    const order = v.getUint16(base);
    if (order !== 0x4949 && order !== 0x4d4d) return null;
    const le = order === 0x4949;
    const u16 = (o) => v.getUint16(o, le);
    const u32 = (o) => v.getUint32(o, le);
    const find = (ifd, tag) => {
      if (ifd < base || ifd + 2 > end) return null;
      const n = u16(ifd);
      for (let i = 0; i < n; i++) {
        const e = ifd + 2 + i * 12;
        if (e + 12 > end) return null;
        if (u16(e) === tag) return e;
      }
      return null;
    };
    const ifd0 = base + u32(base + 4);
    const sub = find(ifd0, 0x8769);
    if (sub === null) return null;
    const entry = find(base + u32(sub + 8), 0x9003);
    if (entry === null) return null;
    const at = base + u32(entry + 8);
    if (at + 19 > end) return null;
    let s = '';
    for (let i = 0; i < 19; i++) s += String.fromCharCode(v.getUint8(at + i));
    const m = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(s);
    if (!m || !isDate(`${m[1]}-${m[2]}-${m[3]}`)) return null;
    return `${m[1]}-${m[2]}-${m[3]} ${m[4]}:${m[5]}`;
  }

  function isDate(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (!m) return false;
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
  }

  function addDays(date, n) {
    if (!isDate(date)) return '';
    const d = new Date(date + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }

  function localStamp(d) {
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  function sortItems(items) {
    return items.slice().sort((a, b) => a.room.localeCompare(b.room, 'ja') || a.createdAt - b.createdAt);
  }

  const BACKUP = 'nyukyo-kiroku';
  const str = (x, max) => typeof x === 'string' && x.length <= max;

  // バックアップは1行目が見出し、2行目以降が1行1記録。
  // 全体を1つの文字列にすると、写真が多い場合にブラウザの上限を超えるため。
  const MAX_PHOTOS = 20;
  const MAX_BYTES = 20 * 1024 * 1024;

  function json(line) {
    try { return JSON.parse(line); } catch (e) { throw new Error('ファイルが壊れているか、途中で切れています'); }
  }

  function parseHeader(line) {
    const data = json(line);
    if (!data || data.app !== BACKUP || data.version !== 1 || !Number.isInteger(data.count) || data.count < 0) {
      throw new Error('このアプリのバックアップではありません');
    }
    const info = data.info || {};
    return {
      count: data.count,
      info: {
        property: str(info.property, 100) ? info.property : '',
        moveIn: str(info.moveIn, 10) && isDate(info.moveIn) ? info.moveIn : '',
        sent: str(info.sent, 10) && isDate(info.sent) ? info.sent : '',
      },
    };
  }

  // 記録を1件検査し、既知の項目だけを取り出す。不正なら例外。
  function parseItem(line, ids) {
    const it = json(line);
    if (!it || !str(it.id, 64) || !it.id || ids.has(it.id) || !str(it.room, 50) || !str(it.place, 100) ||
        !str(it.note, 1000) || !Number.isFinite(it.createdAt) || !Array.isArray(it.photos) || it.photos.length > MAX_PHOTOS) {
      throw new Error('記録の形式が壊れています');
    }
    ids.add(it.id);
    const photos = it.photos.map((ph) => {
      if (!ph || !str(ph.name, 300) || !/^(image\/[\w.+-]+)?$/.test(ph.type) || !/^[0-9a-f]{64}$/.test(ph.hash) ||
          typeof ph.data !== 'string' || ph.data.length % 4 !== 0 || /[^A-Za-z0-9+/=]/.test(ph.data)) {
        throw new Error('写真の形式が壊れています');
      }
      return { name: ph.name, type: ph.type, hash: ph.hash, data: ph.data,
        taken: str(ph.taken, 16) ? ph.taken : '', added: str(ph.added, 16) ? ph.added : '' };
    });
    return { id: it.id, room: it.room, place: it.place, note: it.note, createdAt: it.createdAt, photos };
  }

  const api = { exifDate, isDate, addDays, localStamp, sortItems, parseHeader, parseItem, BACKUP, MAX_PHOTOS, MAX_BYTES };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Core = api;
})(this);
