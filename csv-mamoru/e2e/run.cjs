// Playwright(グローバル導入済み)で主要フローを確認する
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const root = path.join(__dirname, '..');
const zlib = require('node:zlib');

// ZIPのローカルヘッダーをたどってシートのXMLを取り出す
function sheetXml(buf) {
  for (let p = 0; buf.readUInt32LE(p) === 0x04034b50;) {
    const size = buf.readUInt32LE(p + 18);
    const nameLen = buf.readUInt16LE(p + 26);
    const name = buf.toString('utf8', p + 30, p + 30 + nameLen);
    const body = buf.subarray(p + 30 + nameLen, p + 30 + nameLen + size);
    if (name.endsWith('sheet1.xml')) return zlib.inflateRawSync(body).toString();
    p += 30 + nameLen + size;
  }
  throw new Error('sheet1.xml がありません');
}
const sjis = Buffer.from([0x93, 0xfa, 0x96, 0x7b]); // 日本

(async () => {
  const server = spawn('python3', ['-m', 'http.server', '8765', '--bind', '127.0.0.1', '--directory', 'public'], { cwd: root, stdio: 'ignore' });
  let browser;
  try {
    for (let i = 0; i < 50; i++) {
      try { await fetch('http://127.0.0.1:8765/'); break; } catch { await new Promise((r) => setTimeout(r, 100)); }
    }
    // Cロケールだと日本語のダウンロード名が失われるためUTF-8を指定する
    browser = await chromium.launch({ env: { ...process.env, LC_ALL: 'C.UTF-8' } });
    const page = await browser.newPage({ viewport: { width: 375, height: 700 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && !m.text().includes('favicon') && errors.push(m.text()));
    await page.goto('http://127.0.0.1:8765/');
    const put = (name, buffer) => page.setInputFiles('#file', { name, mimeType: 'text/csv', buffer });
    const download = async (id) => {
      const [d] = await Promise.all([page.waitForEvent('download'), page.click(id)]);
      return { name: d.suggestedFilename(), data: fs.readFileSync(await d.path()) };
    };
    const info = () => page.textContent('#info');

    assert.equal(await page.isVisible('#result'), false);
    const csv = Buffer.concat([Buffer.from('code,name,memo\r\n00123,'), sjis, Buffer.from(',-\r\n<img src=x onerror=alert(1)>,=1+1,' + 'a'.repeat(200) + '\r\n')]);
    await put('顧客.csv', csv);
    await page.waitForSelector('#result', { state: 'visible' });
    assert.equal(await page.inputValue('#encoding'), 'shift_jis');
    assert.match(await info(), /3行 × 3列/);
    assert.equal(await page.locator('#preview img').count(), 0);
    assert.equal(await page.locator('#preview td.risk').count(), 2);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 375), '横スクロールが出ている');

    const x = await download('#xlsx');
    assert.equal(x.name, '顧客.xlsx');
    assert.ok(sheetXml(x.data).includes('>00123</t>'));
    const u = await download('#utf8');
    assert.equal(u.data.subarray(0, 3).toString('hex'), 'efbbbf');
    assert.ok(u.data.toString().includes("日本,-\r\n"));
    assert.ok(u.data.toString().includes("'=1+1"));
    const s = await download('#sjis');
    assert.ok(s.data.includes(sjis));

    await put('e.csv', Buffer.alloc(0));
    await page.waitForSelector('#error:not([hidden])');
    assert.equal(await page.isVisible('#result'), false);
    await put('z.csv', Buffer.from([0x50, 0x4b, 3, 4]));
    assert.match(await page.textContent('#error'), /xlsx/);
    await put('big.csv', Buffer.alloc(20 * 1024 * 1024 + 1, 97));
    assert.match(await page.textContent('#error'), /20MB/);

    await put('many.csv', Buffer.alloc(19 * 1024 * 1024, 10));
    await page.waitForFunction(() => document.querySelector('#error').textContent.includes('セル数'));
    assert.equal(await page.isVisible('#result'), false);

    // 同じファイルの再選択、タブ区切り
    await put('t.tsv', Buffer.from('a\tb\n1\t2\n'));
    await page.waitForSelector('#result', { state: 'visible' });
    assert.equal(await page.inputValue('#delimiter'), 'tab');
    assert.equal(await page.isVisible('#error'), false);

    // ファイルを含まないドロップ(文字列など)で表示が消えないこと
    await page.evaluate(() => window.dispatchEvent(new DragEvent('drop', { dataTransfer: new DataTransfer(), cancelable: true })));
    assert.equal(await page.isVisible('#result'), true);

    // Shift_JISで表せない文字は確認を出し、キャンセルできる
    await put('emoji.csv', Buffer.from('a😀\n'));
    await page.waitForFunction(() => document.querySelector('#preview').textContent.includes('😀'));
    let asked = '';
    page.once('dialog', (d) => { asked = d.message(); d.dismiss(); });
    await page.click('#sjis');
    assert.match(asked, /😀/);

    // 大きいファイル
    const big = Buffer.from('00001,abcdefghij,1234567890123456\n'.repeat(500000));
    const t0 = Date.now();
    await put('large.csv', big);
    await page.waitForFunction(() => document.querySelector('#info').textContent.startsWith('500000行'), null, { timeout: 60000 });
    const t1 = Date.now();
    const lx = await download('#xlsx');
    console.log(`大容量 ${(big.length / 1e6).toFixed(1)}MB: 表示 ${t1 - t0}ms / xlsx ${Date.now() - t1}ms (${(lx.data.length / 1e6).toFixed(0)}MB)`);

    await put('顧客.csv', csv);
    await page.waitForFunction(() => document.querySelector('#info').textContent.startsWith('3行'));
    if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT, fullPage: true });
    assert.deepEqual(errors, []);
    console.log('E2E OK');
  } finally {
    await browser?.close();
    server.kill();
  }
})().catch((e) => { console.error(e.message); process.exitCode = 1; });
