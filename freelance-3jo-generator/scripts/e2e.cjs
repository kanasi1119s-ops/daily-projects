// 使い方: npm run build && npx vite preview --port 4173 & node scripts/e2e.cjs
// 要: playwright（本リポジトリの依存ではありません。グローバル/別途インストール）
const { chromium } = require('playwright');
const URL = process.env.URL || 'http://localhost:4173/';
let failed = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${extra}`); if (!ok) failed++; };

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(URL);
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  // 1. 長文を1回の type で入力してフォーカスが維持されるか
  await page.click('#clientName');
  await page.keyboard.type('株式会社サンプル');
  check('typing keeps focus (clientName)', (await page.inputValue('#clientName')) === '株式会社サンプル', await page.inputValue('#clientName'));

  await page.fill('#clientAddress', '東京都千代田区1-1-1');
  await page.fill('#freelancerName', '山田 太郎');
  await page.fill('#orderDate', '2026-12-01');
  await page.fill('#workDescription', 'Webサイトのデザイン制作');
  await page.fill('#deliveryDate', '2026-12-25');
  await page.fill('#deliveryPlace', 'メールで納品');
  await page.fill('#feeAmount', '300000');
  await page.fill('#paymentDate', '2027-02-28');

  // 2. 60日超でエラーが出てコピー等がブロックされる
  await page.click('text=テキストをコピー');
  check('60-day error shown', await page.locator('text=60日以内').first().isVisible());
  await page.fill('#paymentDate', '2027-01-25');
  await page.click('text=.txt でダウンロード').catch(() => {});
  const dl = page.waitForEvent('download', { timeout: 3000 }).catch(() => null);
  await page.click('text=.txt でダウンロード');
  const d = await dl;
  check('download works when valid', !!d);

  // 3. プレビュー反映
  const pv = await page.textContent('[data-testid=preview]');
  check('preview has amount', pv.includes('300,000円'));
  check('preview has client', pv.includes('株式会社サンプル'));

  // 4. リロードで下書き復元
  await page.reload();
  check('draft restored', (await page.inputValue('#clientName')) === '株式会社サンプル');

  // 5. 条件分岐UI
  await page.check('#hasInspection');
  check('inspection date appears', await page.locator('#inspectionDate').isVisible());
  await page.selectOption('#feeType', 'hourly');
  check('calc note appears', await page.locator('#feeCalcNote').isVisible());
  await page.selectOption('#paymentMethod', 'other');
  check('payment note appears', await page.locator('#paymentMethodNote').isVisible());

  // 6. スマホ幅で横スクロールなし
  await page.setViewportSize({ width: 375, height: 800 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  check('no horizontal scroll at 375px', !overflow);

  check('no console/page errors', errors.length === 0, errors.join(' | '));
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
