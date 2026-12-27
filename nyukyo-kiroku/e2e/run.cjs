const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { chromium } = require('playwright');
const { jpegWithDate } = require('../test/fixtures.js');

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nk-'));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 375, height: 800 }, acceptDownloads: true });
  const errors = [];
  const requests = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', (r) => { if (/^https?:/.test(r.url())) requests.push(r.url()); });
  page.on('dialog', (d) => d.accept());
  await page.goto('file://' + path.join(__dirname, '..', 'src', 'index.html'));
  const status = (t) => page.locator('#status', { hasText: t }).waitFor();
  const count = (n) => page.locator('#count', { hasText: `(${n}件)` }).waitFor();

  // 本物のJPEGにEXIFを差し込む
  const b64 = await page.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 1600; c.height = 1200;
    c.getContext('2d').fillRect(0, 0, 800, 600);
    return c.toDataURL('image/jpeg').split(',')[1];
  });
  const jpeg = jpegWithDate('2027:03:28 10:05:00', true, Buffer.from(b64, 'base64').subarray(2));

  await page.fill('#moveIn', '2027-03-28');
  assert((await page.textContent('#hint')).includes('2027-04-04'));
  await page.fill('#property', 'テスト荘101');
  await page.fill('#room', '玄関');
  await page.fill('#place', '床');
  await page.fill('#note', '<img src=x onerror=alert(1)>\n2行目');
  await page.setInputFiles('#photos', [
    { name: 'a.jpg', mimeType: 'image/jpeg', buffer: jpeg },
    { name: 'b.heic', mimeType: 'image/heic', buffer: Buffer.from('dummy') },
  ]);
  await page.click('#save');
  await count(1);
  const list = await page.textContent('#list');
  assert(list.includes('撮影: 2027-03-28 10:05'));
  assert(list.includes('<img src=x'));
  assert(list.includes('この形式は表示できません'));
  assert.strictEqual(await page.locator('#list img').count(), 1);

  await page.reload();
  await count(1);
  assert.strictEqual(await page.inputValue('#property'), 'テスト荘101');

  await page.click('article >> role=button[name="編集"]');
  await page.fill('#place', '床の中央');
  await page.click('#save');
  await status('保存しました');
  assert((await page.textContent('#list')).includes('床の中央'));
  assert.strictEqual(await page.locator('#list figure').count(), 2);

  // 写真を1枚だけ消し、もう一度足す
  await page.locator('figure', { hasText: 'b.heic' }).getByRole('button').click();
  await status('写真を削除しました');
  assert.strictEqual(await page.locator('#list figure').count(), 1);
  assert.strictEqual(await page.locator('#list img').count(), 1);

  await page.fill('#room', '　');
  await page.fill('#place', 'x');
  await page.click('#save');
  await status('入力してください');
  await count(1);
  await page.fill('#room', '');

  await page.fill('#room', '寝室');
  await page.setInputFiles('#photos', { name: 'x.pdf', mimeType: 'application/pdf', buffer: Buffer.from('x') });
  await page.click('#save');
  await status('画像ではない');
  await count(1);
  await page.fill('#room', '');
  await page.setInputFiles('#photos', []);

  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#export')]);
  const backup = path.join(tmp, 'b.jsonl');
  await dl.saveAs(backup);
  assert(fs.statSync(backup).size > jpeg.length);

  await page.click('article >> role=button[name="削除"]');
  await count(0);
  await page.setInputFiles('#import', backup);
  await status('読み込みました');
  await count(1);
  assert.strictEqual(await page.locator('#list img').count(), 1);

  const rows = fs.readFileSync(backup, 'utf8').split('\n');
  const bad = path.join(tmp, 'bad.jsonl');
  fs.writeFileSync(bad, rows[0] + '\n');
  await page.setInputFiles('#import', bad);
  await status('件数が合いません');
  await count(1);
  const broken = JSON.parse(rows[1]);
  broken.photos[0].hash = '0'.repeat(64);
  fs.writeFileSync(bad, rows[0] + '\n' + JSON.stringify(broken) + '\n');
  await page.setInputFiles('#import', bad);
  await status('一致しません');
  await count(1);

  await page.emulateMedia({ media: 'print' });
  assert.strictEqual(await page.locator('#form').isVisible(), false);
  assert.strictEqual(await page.locator('article button').first().isVisible(), false);
  assert(await page.locator('#list img').isVisible());
  const printed = await page.innerText('#printInfo');
  assert(printed.includes('テスト荘101') && printed.includes('2027-03-28'));
  assert.strictEqual(await page.locator('#moveIn').isVisible(), false);
  await page.emulateMedia({ media: 'screen' });
  assert.strictEqual(await page.locator('#printInfo').isVisible(), false);
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  assert(width <= 375, `横にはみ出し: ${width}`);
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT, fullPage: true });

  assert.deepStrictEqual(requests, []);
  assert.deepStrictEqual(errors, []);
  await browser.close();
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log('E2E OK');
})().catch((e) => { console.error(e); process.exit(1); });
