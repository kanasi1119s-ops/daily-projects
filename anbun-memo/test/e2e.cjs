// 手動E2E: npm run build && node test/e2e.cjs （playwright が利用可能な環境）
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
(async () => {
  const srv = spawn('node', ['scripts/serve.js'], { env: { ...process.env, PORT: '5199' } });
  await new Promise((r) => setTimeout(r, 800));
  const b = await chromium.launch(); const p = await b.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  const fail = [];
  const ck = (c, m) => { if (!c) fail.push(m); };
  await p.goto('http://localhost:5199/');
  ck((await p.locator('.item').count()) === 4, 'initial 4 items');
  const first = p.locator('.item').first();
  await first.locator('input[type=number]').nth(0).fill('80000');
  await first.locator('input[type=number]').nth(2).fill('10');
  await first.locator('input[type=number]').nth(3).fill('40');
  ck((await first.locator('.row-result').innerText()).includes('¥240,000'), 'rent calc 240000');
  ck((await p.locator('#memo').innerText()).includes('免責'), 'memo has disclaimer');
  // focus is kept while typing
  await first.locator('input[type=number]').nth(3).fill('4');
  await first.locator('input[type=number]').nth(3).press('0');
  ck((await first.locator('input[type=number]').nth(3).inputValue()) === '40', 'typing keeps value');
  // persistence
  await p.reload();
  ck((await p.locator('.item').first().locator('input[type=number]').nth(0).inputValue()) === '80000', 'persisted after reload');
  // add / delete
  await p.click('#add'); ck((await p.locator('.item').count()) === 5, 'add item');
  await p.locator('.item').last().getByRole('button', { name: /削除/ }).click(); ck((await p.locator('.item').count()) === 4, 'delete item');
  // method change
  await p.locator('.item').first().locator('select').selectOption('custom');
  await p.locator('.item').first().locator('input[type=number]').nth(2).fill('30');
  ck((await p.locator('.item').first().locator('.row-result').innerText()).includes('¥288,000'), 'custom 30% of 960000');
  console.log(fail.length || errs.length ? 'FAIL ' + JSON.stringify({ fail, errs }) : 'E2E OK');
  await b.close(); srv.kill(); process.exit(fail.length || errs.length ? 1 : 0);
})();
