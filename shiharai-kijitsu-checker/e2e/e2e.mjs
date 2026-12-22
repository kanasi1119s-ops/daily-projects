import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { start } from '../scripts/serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const server = await start(4174);
const browser = await chromium.launch();
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1100, height: 900 }, acceptDownloads: true });
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  const external = [];
  page.on('request', (r) => !/^(http:\/\/127\.0\.0\.1|blob:)/.test(r.url()) && external.push(r.url()));
  await page.goto('http://127.0.0.1:4174/');
  await page.fill('#today', '2026-12-22');
  await page.click('#sample');
  await page.click('#run');
  assert.match(await page.textContent('#summary'), /全4件/);
  assert.equal(await page.locator('#rows tr').count(), 4);
  await page.check('#only');
  assert.equal(await page.locator('#rows tr.ok').count(), 0);
  await page.uncheck('#only');

  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#download')]);
  const csv = await readFile(await download.path(), 'utf8');
  assert.ok(csv.startsWith('\uFEFF判定,'));

  // Shift_JIS ファイル（受領日,支払期日 / 2026-10-01,2026-12-31）
  const sjis = Buffer.concat([
    Buffer.from([0x8e, 0xf3, 0x97, 0xcc, 0x93, 0xfa, 0x2c, 0x8e, 0x78, 0x95, 0xa5, 0x8a, 0xfa, 0x93, 0xfa]),
    Buffer.from('\r\n2026-10-01,2026-12-31\r\n'),
  ]);
  await page.setInputFiles('#file', { name: 'a.csv', mimeType: 'text/csv', buffer: sjis });
  await page.waitForFunction(() => document.getElementById('summary').textContent.includes('全1件'));

  // 単票
  await page.selectOption('[name=law]', 'resale');
  await page.fill('[name=originalDue]', '2026-12-01');
  await page.fill('[name=due]', '2027-01-15');
  await page.click('#one button');
  assert.match(await page.textContent('#rows'), /違反の可能性/);

  // 入力の誤り
  await page.fill('#csv', 'a,b\n1,2');
  await page.click('#run');
  assert.match(await page.textContent('#error'), /受領日/);
  assert.equal(await page.isVisible('#result'), false);

  // HTMLを入れても実行されない
  await page.fill('#csv', '取引先,受領日,支払期日\n<img src=x onerror=alert(1)>,2026-12-01,2026-12-31');
  await page.click('#run');
  assert.equal(await page.locator('#rows img').count(), 0);

  // スマホ幅で横にはみ出さない
  await page.setViewportSize({ width: 375, height: 800 });
  await page.click('#sample');
  await page.click('#run');
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(over <= 0, `横はみ出し ${over}px`);
  // 「内容」欄がスクロールなしで見える
  const hidden = await page.evaluate(() => [...document.querySelectorAll('#rows td:last-child')].filter((c) => c.getBoundingClientRect().right > window.innerWidth).length);
  assert.equal(hidden, 0);
  await page.setViewportSize({ width: 1100, height: 900 });
  const scroll = await page.evaluate(() => { const s = document.querySelector('.scroll'); return s.scrollWidth - s.clientWidth; });
  assert.ok(scroll <= 0, `表の横スクロール ${scroll}px`);
  await page.fill('#csv', '');
  assert.equal(await page.isVisible('#result'), false, '入力変更で結果を消す');
  await page.click('#sample');
  await page.click('#run');
  if (process.env.SHOT_DIR) {
    await page.setViewportSize({ width: 1100, height: 900 });
    await page.screenshot({ path: `${process.env.SHOT_DIR}/desktop.png`, fullPage: true });
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.setViewportSize({ width: 375, height: 800 });
    await page.screenshot({ path: `${process.env.SHOT_DIR}/mobile-dark.png`, fullPage: true });
  }
  assert.deepEqual(external, []);
  assert.deepEqual(errors, []);
  console.log('E2E OK');
} finally {
  await browser.close();
  server.close();
}
