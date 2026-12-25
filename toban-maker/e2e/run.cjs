// 実ブラウザでの主要フロー確認。Playwright が使える環境で `npm run e2e`
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');

(async () => {
  const port = 5199;
  const server = spawn('node', [path.join(__dirname, '../scripts/serve.mjs')], { env: { ...process.env, PORT: String(port) } });
  await new Promise((r) => server.stdout.once('data', r));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 375, height: 800 }, acceptDownloads: true });
  const problems = [];
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
  page.on('request', (r) => { if (!/^(http:\/\/localhost|blob:)/.test(r.url())) problems.push(`外部通信: ${r.url()}`); });
  page.on('dialog', (d) => d.accept());
  const noOverflow = async (label) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `横はみ出し: ${label}`);
  try {
    await page.goto(`http://localhost:${port}/`);
    await page.click('button[type=submit]');
    assert.match(await page.textContent('#errors'), /メンバーを1人以上/);
    await page.click('#sample');
    assert.ok(await page.isVisible('#result'));
    assert.ok((await page.locator('#schedule tbody tr').count()) > 40);
    await noOverflow('結果表示');
    assert.ok(await page.isVisible('text=祝日は自動では除きません'));

    for (const [btn, check] of [['#csv', /^\ufeff日付,曜日,当番1/], ['#ics', /BEGIN:VCALENDAR/]]) {
      const [dl] = await Promise.all([page.waitForEvent('download'), page.click(btn)]);
      assert.match(fs.readFileSync(await dl.path(), 'utf8'), check);
    }

    // 入力を変えたら古い結果は隠れる
    await page.fill('#perDay', '8');
    assert.ok(await page.isHidden('#result'));
    await page.click('button[type=submit]');
    assert.match(await page.textContent('#warning'), /足りない日/);
    await page.fill('#perDay', '1.5');
    await page.click('button[type=submit]');
    assert.match(await page.textContent('#errors'), /整数/);
    await page.fill('#perDay', '1');

    // 再読み込みで入力が残る
    await page.reload();
    assert.match(await page.inputValue('#members'), /佐藤/);

    // 長い名前・HTMLらしき名前
    const long = 'あ'.repeat(40);
    await page.fill('#members', `<img src=x onerror=alert(1)>\n${long}`);
    await page.click('button[type=submit]');
    assert.equal(await page.locator('#result img').count(), 0);
    await noOverflow('長い名前');

    // 引き継ぎで期間が次へ進む
    const end = await page.inputValue('#end');
    await page.click('#carry');
    assert.ok((await page.inputValue('#start')) > end);
    assert.ok(await page.isHidden('#result'));

    // 壊れた保存データ
    await page.evaluate(() => localStorage.setItem('toban-maker:v1', '{'));
    await page.reload();
    assert.equal(await page.inputValue('#title'), '当番表');
    await page.click('#sample');
    if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT, fullPage: false, clip: { x: 0, y: 0, width: 375, height: 800 } });
    await page.click('#clear');
    assert.equal(await page.inputValue('#members'), '');
    assert.deepEqual(problems, []);
    console.log('E2E OK');
  } finally {
    await browser.close();
    server.kill();
  }
})().catch((e) => { console.error(e); process.exit(1); });
