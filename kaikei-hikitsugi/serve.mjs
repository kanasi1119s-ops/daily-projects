import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
// 公開対象のファイルだけを返す
const allowed = new Set(['/index.html', '/style.css', '/src/calc.js', '/src/data.js', '/src/app.js']);

export function start(port = 5173) {
  const server = createServer(async (req, res) => {
    let path = req.url.split('?')[0];
    if (path === '/') path = '/index.html';
    if (!allowed.has(path)) { res.writeHead(404).end('not found'); return; }
    res.writeHead(200, { 'content-type': `${types[extname(path)]}; charset=utf-8` });
    res.end(await readFile(join(root, path)));
  });
  return new Promise((ok) => server.listen(port, '127.0.0.1', () => ok(server)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await start(Number(process.env.PORT) || 5173);
  console.log(`http://localhost:${Number(process.env.PORT) || 5173}`);
}
