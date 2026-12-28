// dist/index.html を Chromium で開いて主な操作を確かめる
const { chromium } = require('playwright');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

(async () => {
  const url = 'file://' + path.join(__dirname, '..', 'dist', 'index.html');
  const browser = await chromium.launch();
  const context = await browser.newContext({ acceptDownloads: true, viewport: { width: 1100, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.addInitScript(() => { window.print = () => { window.printed = (window.printed || 0) + 1; }; });
  await page.goto(url);

  const add = async (shelf, name, amount, o = {}) => {
    await page.fill('[name=shelf]', shelf);
    await page.fill('[name=name]', name);
    await page.selectOption('[name=basis]', o.basis || 'incl');
    await page.fill('[name=amount]', amount);
    await page.fill('[name=fixed]', o.fixed || '');
    if (o.eatIn) await page.check('[name=eatIn]');
    await page.click('#submit');
  };
  const rows = () => page.locator('#rows tr').allInnerTexts();
  const text = (s) => page.locator(s).innerText();

  await add('パン棚', 'あんパン', '162');
  await add('パン棚', '<img src=x onerror=alert(1)>', '100', { basis: 'excl', eatIn: true });
  await add('冷蔵', '牛乳', 'abc');
  assert.match(await text('#message'), /金額/);
  await page.fill('[name=amount]', '216');
  await page.click('#submit');
  assert.equal((await rows()).length, 3);
  assert.equal(await page.locator('#rows img').count(), 0);
  assert.match((await rows()).join('\n'), /162円\t151円\t-11円/);

  // 掲示: 4/15 は未貼替の8%表示に掲示が要る
  await page.fill('#date', '2027-04-15');
  assert.match(await text('#shelves'), /レジでは税率1％に基づき/);
  await page.locator('#rows input[type=checkbox]').nth(1).check();
  assert.match(await text('#shelves'), /混在/);

  // 再読み込みしても残る
  await page.reload();
  assert.equal((await rows()).length, 3);
  assert.equal(await page.locator('#rows input:checked').count(), 1);

  // 編集: 値段が変わると貼替済が外れる
  await page.locator('#rows input:checked').locator('xpath=ancestor::tr').getByRole('button', { name: '編集' }).click();
  await page.fill('[name=amount]', '500');
  await page.click('#submit');
  assert.equal(await page.locator('#rows input:checked').count(), 0);
  assert.equal((await rows()).length, 3);

  // 編集中にその商品を削除しても壊れない → 元に戻す
  const first = page.locator('#rows tr').first();
  await first.getByRole('button', { name: '編集' }).click();
  await first.getByRole('button', { name: '削除' }).click();
  assert.equal(await text('#submit'), '追加');
  assert.equal((await rows()).length, 2);
  await page.click('#undo');
  assert.equal((await rows()).length, 3);

  // 書き出し → 置き換え取込(Shift_JIS も)
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('details summary').then(() => page.click('#export'))]);
  const csvPath = await dl.path();
  const csv = fs.readFileSync(csvPath, 'utf8');
  page.on('dialog', (d) => d.accept());
  await page.check('#replace');
  await page.setInputFiles('#file', { name: 'a.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  await page.waitForFunction(() => document.querySelector('#message').textContent.includes('3件を取り込み'));
  assert.equal((await rows()).length, 3);
  const sjis = Buffer.from('8fa4956996bc2c8be08a7a0d0a82a02c3130380d0a', 'hex'); // 商品名,金額 / あ,108
  await page.setInputFiles('#file', { name: 'b.csv', mimeType: 'text/csv', buffer: sjis });
  await page.waitForFunction(() => document.querySelector('#message').textContent.includes('1件を取り込み'));
  assert.equal((await rows()).length, 4);

  // 印刷
  await page.click('#print-tags');
  assert.equal(await page.locator('#print-area .tag').count(), 4);
  await page.emulateMedia({ media: 'print' });
  const overflow = await page.locator('#print-area .tag').evaluateAll((els) => els.filter((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1).length);
  assert.equal(overflow, 0, '値札からはみ出し');
  await page.emulateMedia({ media: 'screen' });
  assert.ok(await page.isDisabled('#print-signs'), '2月より前で掲示なし');
  await page.fill('#date', '2027-04-15');
  await page.click('#print-signs');
  assert.ok((await page.locator('#print-area .sign').count()) >= 1);

  // ボタンを使わない印刷(Ctrl+P)は画面がそのまま出る
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  assert.ok((await page.locator('#print-area > *').count()) > 0, 'afterprint で中身を消さない');
  await page.click('h1');
  await page.emulateMedia({ media: 'print' });
  assert.ok(await page.locator('main').isVisible(), 'Ctrl+P で白紙');
  assert.equal(await page.locator('#print-area > *').count(), 0);
  await page.emulateMedia({ media: 'screen' });

  // 同じ内容の追加取込は二重を知らせる
  await page.setInputFiles('#file', { name: 'b.csv', mimeType: 'text/csv', buffer: sjis });
  await page.waitForFunction(() => document.querySelector('#message').textContent.includes('二重'));
  assert.equal((await rows()).length, 5);

  // 端数処理を変えて価格が変わると貼替済が外れる(108円→101円は切り上げで101円→102円)
  const target = page.locator('#rows tr', { hasText: 'あんパン' });
  await target.locator('input').check();
  await page.selectOption('#rounding', 'ceil');
  assert.equal(await target.locator('input').isChecked(), false);
  assert.match(await text('#message'), /貼替済を外しました/);

  // 2月より前に1%の値札を印刷すると注意が出る
  if (new Date() < new Date('2027-02-01T00:00:00')) {
    await page.click('#print-tags');
    assert.match(await text('#message'), /2月1日/);
    await page.click('h1');
  }

  // 保存データが壊れていても開けて、元のデータを残す
  const broken = await context.newPage();
  await broken.goto(url);
  await broken.evaluate(() => localStorage.setItem('nefuda-kirikae.v1', '{oops'));
  await broken.reload();
  assert.match(await broken.locator('#message').innerText(), /読めませんでした/);
  assert.equal(await broken.evaluate(() => localStorage.getItem('nefuda-kirikae.v1.broken')), '{oops');
  await broken.close();

  // 別のタブの変更を上書きしない
  const other = await context.newPage();
  await other.goto(url);
  await other.fill('[name=name]', '別タブの商品');
  await other.fill('[name=amount]', '300');
  await other.click('#submit');
  await page.waitForFunction(() => document.querySelector('#rows').textContent.includes('別タブの商品'), null, { timeout: 3000 });
  await other.close();

  // スマホ幅で横にはみ出さない
  await page.setViewportSize({ width: 360, height: 740 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 360), '横スクロール');

  const shot = path.join(process.env.SHOT_DIR || os.tmpdir(), 'nefuda.png');
  await page.screenshot({ path: shot, fullPage: true });
  assert.deepEqual(errors, []);
  await browser.close();
  console.log('e2e OK', shot);
})().catch((e) => { console.error(e); process.exit(1); });
