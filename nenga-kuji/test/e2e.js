// ブラウザでの通し確認: node test/e2e.js (Playwright が必要)
const { chromium } = require('playwright');
const assert = require('node:assert');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  const name = req.url === '/' ? 'index.html' : path.basename(req.url);
  fs.readFile(path.join(root, name), (e, data) => {
    if (e) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': types[path.extname(name)] || 'text/plain' });
    res.end(data);
  });
});

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 360, height: 740 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => m.type() === 'error' && !m.text().includes('favicon') && errors.push(m.text()));
  page.on('response', r => r.status() >= 400 && !r.url().endsWith('favicon.ico') && errors.push(r.url()));
  await page.goto(url);
  const add = async (n, memo = '') => {
    await page.fill('#number', n); await page.fill('#memo', memo); await page.press('#number', 'Enter');
  };
  await add('１２３４５６', '<img src=x onerror=alert(1)>');
  await add('56', '短い番号');
  await add('000000');
  await add('abc');
  assert.strictEqual(await page.locator('#list tr').count(), 3);
  assert.match(await page.textContent('#add-msg'), /2〜6けた/);
  assert.strictEqual(await page.locator('#list img').count(), 0);
  await page.fill('[aria-label="当せん番号 1"]', '123456');
  assert.match(await page.textContent('#summary'), /当せん 1枚 \/ 要確認 1枚/);

  await page.click('summary'); await page.fill('#bulk', '999999 佐藤\nだめな行');
  await page.click('#bulk-add');
  assert.strictEqual(await page.inputValue('#bulk'), 'だめな行');

  assert.match(await page.textContent('#list'), /未確定/);
  assert.doesNotMatch(await page.textContent('#list'), /はずれ/);
  assert.strictEqual(await page.locator('#list input[type=checkbox]').count(), 1);
  const wrapped = await page.$$eval("#list td:first-child", t => t.some(x => { const r = document.createRange(); r.selectNodeContents(x); return r.getClientRects().length > 1; }));
  assert.ok(!wrapped);
  await page.click('[aria-label="000000 を削除"]');
  await page.click('#undo');
  assert.strictEqual(await page.locator('#list tr').count(), 4);

  await page.check('[aria-label="123456 引き換え済み"]');
  await page.reload();
  assert.strictEqual(await page.locator('#list tr').count(), 4);
  assert.ok(await page.isChecked('[aria-label="123456 引き換え済み"]'));

  page.once('dialog', d => d.accept('654456'));
  await page.click('[aria-label="56 を直す"]');
  assert.match(await page.textContent('#summary'), /要確認 0枚/);

  await page.check('#only-hit');
  assert.strictEqual(await page.locator('#list tr').count(), 1);
  await page.uncheck('#only-hit');

  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#backup')]);
  const backup = await dl.path();
  page.once('dialog', d => d.accept());
  await page.click('#clear');
  assert.strictEqual(await page.locator('#list tr').count(), 0);
  await page.setInputFiles('#restore', { name: 'b.json', mimeType: 'application/json', buffer: fs.readFileSync(backup) });
  await page.waitForFunction(() => document.querySelectorAll('#list tr').length === 4);
  await page.setInputFiles('#restore', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{oops') });
  await page.waitForFunction(() => document.getElementById('add-msg').textContent.includes('読み込めません'));

  const other = await page.context().newPage();
  await other.goto(url);
  await other.fill('#number', '222222'); await other.press('#number', 'Enter');
  await add('333333');
  assert.strictEqual(await page.locator('#list tr').count(), 6);
  await other.close();
  await page.evaluate(() => localStorage.setItem('nenga-kuji:v1', '{broken'));
  await page.reload();
  assert.match(await page.textContent('#add-msg'), /読み込めなかった/);
  assert.strictEqual(await page.evaluate(() => localStorage.getItem('nenga-kuji:v1:broken')), '{broken');
  await add('111111');

  assert.match(await page.textContent('#add-msg'), /111111 を追加しました/);
  await page.fill('[aria-label="当せん番号 1"]', '777777');
  await add('777777');
  assert.match(await page.textContent('#add-msg'), /1等 当せんです/);
  page.once('dialog', d => d.accept());
  await page.click('#clear');
  assert.strictEqual(await page.evaluate(() => localStorage.getItem('nenga-kuji:v1:broken')), null);
  await add('123456', '印刷確認');
  await page.emulateMedia({ media: 'print' });
  assert.ok(await page.isVisible('#list'));
  assert.ok(!(await page.isVisible('#number')));
  assert.ok(!(await page.isVisible('#clear')));
  await page.emulateMedia({ media: 'screen' });

  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  assert.ok(width <= 360, `横はみ出し: ${width}`);
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT, fullPage: true });
  assert.deepStrictEqual(errors, []);
  console.log('E2E OK');
  await browser.close();
  server.close();
})().catch(e => { console.error(e.message); process.exit(1); });
