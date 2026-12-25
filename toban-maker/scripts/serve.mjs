import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const root = new URL('../public/', import.meta.url);
const types = { html: 'text/html', js: 'text/javascript', css: 'text/css' };
const port = process.env.PORT || 5173;
createServer(async (req, res) => {
  const name = req.url.split('?')[0].slice(1) || 'index.html';
  if (!/^[\w-]+\.(html|js|css)$/.test(name)) return res.writeHead(404).end();
  try {
    const body = await readFile(new URL(name, root));
    res.writeHead(200, { 'content-type': `${types[name.split('.').pop()]}; charset=utf-8` }).end(body);
  } catch { res.writeHead(404).end(); }
}).listen(port, () => console.log(`http://localhost:${port}`));
