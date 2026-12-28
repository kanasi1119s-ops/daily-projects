// src の CSS と JS を1つの dist/index.html にまとめる(ファイルを開くだけで動く)
const fs = require('fs');
const path = require('path');
const src = path.join(__dirname, '..', 'src');
const out = path.join(__dirname, '..', 'dist');
const read = (f) => fs.readFileSync(path.join(src, f), 'utf8');
let html = read('index.html');
const put = (mark, body) => {
  if (!html.includes(mark)) throw new Error('not found: ' + mark);
  html = html.replace(mark, () => body);
};
put('<link rel="stylesheet" href="style.css">', `<style>\n${read('style.css')}</style>`);
for (const f of ['core.js', 'app.js']) put(`<script src="${f}"></script>`, `<script>\n${read(f)}</script>`);
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'index.html'), html);
console.log('dist/index.html', Buffer.byteLength(html), 'bytes');
