import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { server } from '../serve.mjs';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); }
catch { ({ chromium } = require(`${process.env.NODE_PATH || '/opt/node22/lib/node_modules'}/playwright`)); }

await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch();
const page = await browser.newPage({ acceptDownloads: true });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('dialog', (d) => d.accept());
const rows = (id) => page.locator(`#${id} tbody tr`);
const text = (id) => page.locator(`#${id}`).innerText();
const download = async (id) => {
  const [d] = await Promise.all([page.waitForEvent('download'), page.click(`#${id}`)]);
  return readFile(await d.path(), 'utf8');
};
const fill = async (v) => {
  for (const [k, x] of Object.entries(v)) await page.fill(`#${k}`, x);
};

await page.goto(url);
await page.click('#save');
assert.match(await text('formError'), /契約名/);
await fill({ name: '<img src=x onerror=alert(1)>', start: '2027-04', term: '６０', payment: '300,000', rate: '1.5' });
await page.click('#save');
assert.equal(await rows('contracts').count(), 1);
assert.equal(await page.locator('#contracts img').count(), 0);
assert.equal(await rows('years').count(), 5);

await page.click('#sample');
assert.equal(await rows('contracts').count(), 4);
assert.match(await text('contracts'), /少額/);
assert.match(await text('contracts'), /短期/);
await page.getByRole('button', { name: '本社事務所を表示' }).click();
assert.equal(await rows('schedule').count(), 36);
assert.match(await download('exportSchedule'), /2027-04/);
assert.match(await download('exportYears'), /リース負債 期首/);
const exported = await download('exportContracts');

await page.reload();
assert.equal(await rows('contracts').count(), 4);

// 編集中に別の行を削除しても、別の契約が上書きされない
await page.getByRole('button', { name: '複合機を編集' }).click();
await page.getByRole('button', { name: '本社事務所を削除' }).click();
assert.equal(await page.locator('#save').innerText(), '追加');
assert.equal(await rows('contracts').count(), 3);

// 取り込み(書き出したCSVの往復)、誤りのあるCSVは一覧を変えない
await page.setInputFiles('#import', { name: 'a.csv', mimeType: 'text/csv', buffer: Buffer.from(exported) });
await page.waitForFunction(() => document.querySelectorAll('#contracts tbody tr').length === 4);
await page.setInputFiles('#import', { name: 'b.csv', mimeType: 'text/csv', buffer: Buffer.from(exported.split('\n')[0] + '\nx,bad') });
await page.waitForFunction(() => document.querySelector('#formError').textContent.includes('2行目'));
assert.equal(await rows('contracts').count(), 4);

// 前提の変更
await page.uncheck('#useLow');
assert.doesNotMatch(await text('contracts'), /少額/);
await page.fill('#lowLimit', 'abc');
await page.locator('#lowLimit').blur();
assert.match(await text('settingsError'), /確認/);

// 集計に含めない契約は画面で分かる
await page.fill('#lowLimit', '3000000');
await fill({ name: '買取予定の機械', start: '2027-04', term: '60', payment: '100000', rate: '2' });
await page.check('#purchaseOption');
await page.click('#save');
assert.match(await text('excluded'), /買取予定の機械/);

// 壊れた保存データでも開け、元データは退避する
await page.evaluate(() => localStorage.setItem('lease-soroban-v1', '{broken'));
await page.reload();
assert.match(await text('notice'), /読み込めません/);
assert.equal(await page.evaluate(() => localStorage.getItem('lease-soroban-v1-backup')), '{broken');

await page.click('#sample');
for (const width of [360, 1200]) {
  await page.setViewportSize({ width, height: 800 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert.ok(overflow <= 0, `${width}px で横にはみ出し ${overflow}`);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/w${width}.png`, fullPage: true });
}
if (process.env.SHOTS) {
  await page.emulateMedia({ media: 'print' });
  await page.pdf({ path: `${process.env.SHOTS}/print.pdf`, preferCSSPageSize: true });
}
assert.deepEqual(errors, []);
await browser.close();
server.close();
console.log('e2e OK');
