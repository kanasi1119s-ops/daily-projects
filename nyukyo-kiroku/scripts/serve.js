const http = require('http');
const fs = require('fs');
const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = { '/': 'index.html', '/index.html': 'index.html', '/core.js': 'core.js', '/app.js': 'app.js', '/style.css': 'style.css' };
const types = { html: 'text/html', js: 'text/javascript', css: 'text/css' };
http.createServer((req, res) => {
  const name = files[req.url.split('?')[0]];
  if (!name) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': `${types[name.split('.')[1]]}; charset=utf-8` });
  fs.createReadStream(path.join(dir, name)).pipe(res);
}).listen(8080, '127.0.0.1', () => console.log('http://localhost:8080'));
