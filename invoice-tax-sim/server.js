// 動作確認用の簡易静的サーバ（依存なし）。 node server.js [port]
import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL(".", import.meta.url));
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8" };
const port = Number(process.argv[2] || 8080);
http.createServer(async (req, res) => {
  const path = new URL(req.url, "http://x").pathname;
  const rel = normalize(path === "/" ? "/index.html" : path).replace(/^(\.\.[/\\])+/, "");
  if (!/^\/(index\.html|style\.css|src\/[\w.-]+\.js)$/.test(rel.replace(/\\/g, "/"))) { res.writeHead(404); return res.end("not found"); }
  try { const b = await readFile(join(root, rel)); res.writeHead(200, { "content-type": types[extname(rel)] }); res.end(b); }
  catch { res.writeHead(404); res.end("not found"); }
}).listen(port, () => console.log(`http://localhost:${port}`));
