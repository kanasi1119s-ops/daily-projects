// dist の HTML を file:// で開き、主要な操作を確認する
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ acceptDownloads: true });
  const page = await context.newPage();
  const errors = [], external = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('request', (r) => !/^(file|blob|data):/.test(r.url()) && external.push(r.url()));
  page.on('dialog', (d) => d.accept());
  const url = pathToFileURL(path.join(__dirname, '../dist/iryohi-matome.html')).href;
  await page.goto(url);
  const text = (s) => page.textContent(s);
  let count = 0;
  const step = async (name, fn) => { await fn(); count += 1; console.log('ok', name); };
  const add = async (o) => {
    await page.fill('#date', o.date ?? '2026-05-01');
    await page.fill('#person', o.person ?? '本人');
    await page.fill('#payee', o.payee ?? '病院');
    await page.fill('#amount', o.amount);
    await page.fill('#reimbursed', o.reimbursed ?? '');
    await page.setChecked('#selfmed', !!o.selfmed);
    await page.click('#submit');
  };

  await step('追加して控除額が出る', async () => {
    await add({ amount: '150,000' });
    assert.equal(await text('#medical'), '50,000円');
  });
  await step('入力エラーは追加しない', async () => {
    await add({ amount: 'abc' });
    assert.match(await text('#message'), /支払額/);
    assert.equal(await page.locator('#rows tr').count(), 1);
  });
  await step('編集して更新', async () => {
    await page.click('#rows >> text=編集');
    await page.fill('#amount', '30000');
    await page.check('#selfmed');
    await page.click('#submit');
    await page.check('#checkup');
    assert.equal(await text('#selfResult'), '18,000円');
    assert.match(await text('#verdict'), /セルフメディケーション税制/);
  });
  await step('再読み込みで残る', async () => {
    await page.reload();
    assert.equal(await text('#selfResult'), '18,000円');
  });
  await step('削除と取り消し', async () => {
    await page.click('#rows >> text=削除');
    assert.equal(await page.locator('#rows tr').count(), 0);
    await page.click('#undoBtn');
    assert.equal(await page.locator('#rows tr').count(), 1);
  });
  let saved;
  await step('CSV保存', async () => {
    const [d] = await Promise.all([page.waitForEvent('download'), page.click('#exportBtn')]);
    saved = fs.readFileSync(await d.path());
    assert.match(saved.toString(), /本人,病院/);
  });
  await step('CSV読み込み', async () => {
    await page.setInputFiles('#file', { name: 'a.csv', mimeType: 'text/csv', buffer: saved });
    await page.waitForFunction(() => document.querySelector('#message').textContent.includes('1件を読み込み'));
  });
  await step('Shift_JIS の CSV', async () => {
    // 「受けた人,支払先,支払額」+「A,B,200000」を Shift_JIS で
    const header = Buffer.from('8ef382af82bd906c2c8e7895a590e62c8e7895a58a7a', 'hex');
    await page.setInputFiles('#file', { name: 'b.csv', mimeType: 'text/csv', buffer: Buffer.concat([header, Buffer.from('\r\nA,B,200000\r\n')]) });
    await page.waitForFunction(() => document.querySelector('#medical').textContent === '100,000円');
  });
  await step('タブ区切り保存', async () => {
    const [d] = await Promise.all([page.waitForEvent('download'), page.click('#tsvBtn')]);
    assert.match(fs.readFileSync(await d.path(), 'utf8'), /A\tB\t該当する\t\t\t\t200000/);
  });
  await step('HTMLを含む入力は文字として表示', async () => {
    await add({ amount: '1', payee: '<img src=x onerror=alert(1)>' });
    assert.equal(await page.locator('#rows img, #groups img').count(), 0);
  });
  await step('壊れた保存データは上書きしない', async () => {
    await page.evaluate(() => localStorage.setItem('iryohi-matome/v1', '{broken'));
    await page.reload();
    assert.match(await text('#message'), /読み込めません/);
    await add({ amount: '100' });
    assert.equal(await page.evaluate(() => localStorage.getItem('iryohi-matome/v1')), '{broken');
  });
  await step('すべて削除', async () => {
    await Promise.all([page.waitForEvent('load'), page.click('#clearBtn')]);
    assert.equal(await page.locator('#rows tr').count(), 0);
  });
  await step('狭い画面で横にはみ出さない', async () => {
    await add({ amount: '100000', payee: 'とても長い支払先の名前'.repeat(5) });
    for (const width of [320, 375, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `width ${width}`);
    }
  });
  await step('読めない日付の行は、直すまで更新できない', async () => {
    await page.setInputFiles('#file', { name: 'c.csv', mimeType: 'text/csv', buffer: Buffer.from('支払日,受けた人,支払先,支払額\n12月3日,A,B,200000\n') });
    await page.waitForFunction(() => document.querySelector('#message').textContent.includes('1件を読み込み'));
    await page.click('#rows >> text=編集');
    await page.click('#submit');
    assert.match(await text('#message'), /入力し直して/);
    assert.equal(await text('#medical'), '0円');
    await page.click('#cancel');
  });
  await step('2つのタブで入力しても消えない', async () => {
    const other = await context.newPage();
    await other.goto(url);
    await other.fill('#person', '別タブ');
    await other.fill('#payee', 'x');
    await other.fill('#amount', '1');
    await other.click('#submit');
    await page.waitForFunction(() => document.querySelectorAll('#rows tr').length === 2);
    await add({ amount: '2' });
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('iryohi-matome/v1')).rows.length), 3);
    await other.close();
  });
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
  console.log(`E2E ${count} 項目成功（ページエラー・外部通信なし）`);
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
