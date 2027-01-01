import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { start } from '../serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const server = await start(0);
const url = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch();
const errors = [];
try {
  const page = await browser.newPage({ acceptDownloads: true });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  let accept = true;
  page.on('dialog', (d) => (accept ? d.accept() : d.dismiss()));
  await page.clock.setFixedTime(new Date('2027-01-01T12:00:00'));
  await page.goto(url);

  const add = async (place, model, count) => {
    await page.fill('[name=place]', place);
    await page.fill('[name=model]', model);
    await page.fill('[name=count]', String(count));
    await page.click('#submit');
  };
  await add('倉庫', 'FHF32EX-N', 4);
  await add('事務所', 'FL40SS・W/37', 10);
  await add('<img src=x onerror=alert(1)>', 'FPL36EX-N', 2);
  assert.equal(await page.locator('#rows tr').count(), 3);
  assert.equal(await page.textContent('#s-lamps'), '16');
  assert.equal(await page.textContent('#s-banned'), '12');
  assert.equal(await page.textContent('#s-upcoming'), '4');
  assert.equal(await page.textContent('#s-check'), '10');
  assert.equal(await page.locator('#rows img').count(), 0);
  assert.match(await page.locator('#rows tr').last().textContent(), /あと365日/);

  // 設定変更
  await page.fill('#yenPerKwh', '0');
  await page.locator('#yenPerKwh').blur();
  assert.equal(await page.textContent('#s-yen'), '0円');
  await page.fill('#yenPerKwh', '');
  await page.locator('#yenPerKwh').blur();
  assert.equal(await page.inputValue('#yenPerKwh'), '31');

  // 編集と取り消し
  await page.getByRole('button', { name: '倉庫 FHF32EX-N を編集' }).click();
  await page.fill('[name=count]', '6');
  await page.click('#submit');
  assert.equal(await page.textContent('#s-upcoming'), '6');
  assert.equal(await page.locator('#rows tr').count(), 3);

  // 削除を取り消す
  accept = false;
  await page.getByRole('button', { name: '倉庫 FHF32EX-N を削除' }).click();
  assert.equal(await page.locator('#rows tr').count(), 3);
  accept = true;

  // 再読み込みで復元
  await page.reload();
  assert.equal(await page.locator('#rows tr').count(), 3);

  // CSV往復
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#export')]);
  const csv = await readFile(await download.path());
  assert.match(download.suggestedFilename(), /2027-01-01\.csv$/);
  await page.getByRole('button', { name: '倉庫 FHF32EX-N を削除' }).click();
  assert.equal(await page.locator('#rows tr').count(), 2);
  await page.setInputFiles('#import', { name: 'a.csv', mimeType: 'text/csv', buffer: csv });
  await page.waitForFunction(() => document.querySelectorAll('#rows tr').length === 3);
  assert.equal(await page.textContent('#s-lamps'), '18');
  await page.emulateMedia({ media: 'print' });
  assert.equal(await page.locator('#form').isVisible(), false);
  assert.equal(await page.locator('#rows button').first().isVisible(), false);
  await page.emulateMedia({ media: 'screen' });

  // Shift_JIS（Excel）のCSV: 見出し「型番」と1行
  const sjis = Buffer.from([0x8c, 0x5e, 0x94, 0xd4, 0x0d, 0x0a, ...Buffer.from('FPL36\r\n')]);
  await page.setInputFiles('#import', { name: 'b.csv', mimeType: 'text/csv', buffer: sjis });
  await page.waitForFunction(() => document.querySelectorAll('#rows tr').length === 1);

  // 壊れた保存データ
  await page.evaluate(() => localStorage.setItem('akari-tanaoroshi:v1', '{"rows":[null],"settings":null}'));
  await page.reload();
  assert.equal(await page.locator('#rows tr').count(), 0);

  // スマホ幅で横はみ出しがない
  await page.setViewportSize({ width: 360, height: 800 });
  await add('長い場所名'.repeat(8), 'X'.repeat(60), 99999);
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(over <= 0, `横はみ出し ${over}px`);
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT, fullPage: true });

  assert.deepEqual(errors, []);
  console.log('E2E OK');
} finally {
  await browser.close();
  server.close();
}
