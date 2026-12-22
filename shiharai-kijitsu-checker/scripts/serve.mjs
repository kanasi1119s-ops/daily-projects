import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

// ローカル確認用。公開する3種類のファイルだけを返す。
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };
const root = new URL('../', import.meta.url);

export function start(port = 4173) {
  const server = createServer(async (req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname;
    const name = path === '/' ? 'index.html' : path.slice(1);
    const ok = /^(index\.html|styles\.css|src\/[a-z]+\.js)$/.test(name);
    try {
      if (!ok) throw new Error('not found');
      const body = await readFile(new URL(name, root));
      res.writeHead(200, { 'content-type': `${TYPES[name.slice(name.lastIndexOf('.'))]}; charset=utf-8` });
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end('not found');
    }
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server)));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await start();
  console.log('http://127.0.0.1:4173');
}
