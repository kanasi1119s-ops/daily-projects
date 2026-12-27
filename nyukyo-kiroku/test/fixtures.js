// 撮影日時だけを持つ最小の EXIF を JPEG の先頭に入れる。
function jpegWithDate(date, le, body = Buffer.from([0xff, 0xd9])) {
  const t = Buffer.alloc(64);
  const u16 = (o, v) => (le ? t.writeUInt16LE(v, o) : t.writeUInt16BE(v, o));
  const u32 = (o, v) => (le ? t.writeUInt32LE(v, o) : t.writeUInt32BE(v, o));
  t.write(le ? 'II' : 'MM', 0);
  u16(2, 42); u32(4, 8);
  u16(8, 1); u16(10, 0x8769); u16(12, 4); u32(14, 1); u32(18, 26);
  u16(26, 1); u16(28, 0x9003); u16(30, 2); u32(32, 20); u32(36, 44);
  t.write(date + '\0', 44, 'ascii');
  const head = Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0, 0]);
  head.writeUInt16BE(2 + 6 + t.length, 4);
  return Buffer.concat([head, Buffer.from('Exif\0\0'), t, body]);
}
module.exports = { jpegWithDate };
