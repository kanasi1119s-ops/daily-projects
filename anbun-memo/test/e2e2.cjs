const { chromium, devices } = require('playwright');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const BAD = require('node:path').join(fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(), 'anbun-')), 'bad.json');
(async () => {
  const srv = spawn('node', ['scripts/serve.js'], { env: { ...process.env, PORT: '5198' } });
  await new Promise((r) => setTimeout(r, 800));
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 13'], acceptDownloads: true });
  const p = await ctx.newPage(); const fail = []; const ck = (c, m) => { if (!c) fail.push(m); };
  const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
  p.on('dialog', (d) => d.accept());
  await p.goto('http://localhost:5198/');
  const sw = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ck(sw <= 0, 'no horizontal scroll on mobile: ' + sw);
  // XSS name
  await p.locator('.item').first().locator('input').first().fill('<img src=x onerror=window.__x=1>');
  ck(!(await p.evaluate(() => window.__x)), 'no xss');
  // export -> import roundtrip
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#export')]);
  const path = await dl.path(); const data = JSON.parse(fs.readFileSync(path, 'utf8'));
  ck(data.items.length === 4, 'export has items');
  await p.click('#reset');
  ck((await p.locator('.item').first().locator('input').first().inputValue()) === '家賃', 'reset restores presets');
  await p.setInputFiles('#import', path);
  ck((await p.locator('.item').first().locator('input').first().inputValue()).startsWith('<img'), 'import restores');
  // bad json
  fs.writeFileSync(BAD, '{"x":1}');
  await p.setInputFiles('#import', BAD);
  ck((await p.locator('.item').count()) === 4, 'bad import keeps state');
  // markdown download
  const [md] = await Promise.all([p.waitForEvent('download'), p.click('#dl')]);
  ck(fs.readFileSync(await md.path(), 'utf8').includes('# '), 'md download');
  await p.screenshot({ path: process.argv[2] || '/tmp/m.png', fullPage: true });
  console.log(fail.length || errs.length ? 'FAIL ' + JSON.stringify({ fail, errs }) : 'E2E2 OK');
  await b.close(); srv.kill(); process.exit(fail.length || errs.length ? 1 : 0);
})();
