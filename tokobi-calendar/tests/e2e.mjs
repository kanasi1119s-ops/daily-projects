// 使い方: npm run build && npm run preview をしてから node tests/e2e.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const URL_ = process.env.URL ?? 'http://localhost:4173/';
const shot = process.env.SHOT_DIR;
let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${extra}`); if (!ok) fail++; };

const browser = await chromium.launch();
for (const [tz, width] of [['Asia/Tokyo', 375], ['America/Los_Angeles', 1280], ['Pacific/Kiritimati', 320]]) {
  const ctx = await browser.newContext({ timezoneId: tz, viewport: { width, height: 800 }, permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await ctx.newPage();
  const errors = [];
  const external = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => r.url().startsWith(new URL(URL_).origin) || external.push(r.url()));
  await page.goto(URL_);
  const result = () => page.locator('section').innerText();
  const dates = page.locator('input[type=date]');
  const tag = `[${tz} ${width}px]`;

  await dates.nth(0).fill('2027-01-10');
  check(`${tag} 早見表`, (await result()).includes('1月16日(土)より前にはなりません'));
  await dates.nth(1).fill('2027-01-15');
  check(`${tag} 学校`, (await result()).includes('最短で 1月18日(月) から'));
  await page.getByLabel('保育園・幼稚園').check();
  check(`${tag} 幼児`, (await result()).includes('最短で 1月19日(火) から'));
  await page.getByRole('button', { name: 'コピーする' }).click();
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  check(`${tag} コピー`, clip.includes('1月19日(火)から登園'));
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(`${tag} 横はみ出しなし`, overflow <= 0, `(${overflow}px)`);
  if (shot) await page.screenshot({ path: `${shot}/w${width}.png`, fullPage: true });
  await page.emulateMedia({ media: 'print' });
  const printed = await result();
  check(`${tag} 印刷に病名と入力日`, printed.includes('インフルエンザ') && printed.includes('発症した日: 1月10日'));
  if (shot && width === 375) await page.screenshot({ path: `${shot}/print.png`, fullPage: true });
  await page.emulateMedia({ media: 'screen' });
  await dates.nth(1).fill('2027-01-05');
  check(`${tag} 逆順エラー`, (await result()).includes('より前になっています'));

  // 病気を切り替えたら前の入力は残らない
  await page.locator('select').selectOption('measles');
  check(`${tag} 切替で初期化`, (await dates.nth(0).inputValue()) === '' && (await result()).includes('入力してください'));
  for (const id of ['covid19', 'mumps', 'pcf', 'rubella', 'varicella', 'pertussis']) {
    await page.locator('select').selectOption(id);
    const n = await dates.count();
    for (let i = 0; i < n; i++) await dates.nth(i).fill('2027-01-10');
    check(`${tag} ${id}`, (await result()).includes('最短で'));
  }
  await page.getByLabel('社会人（参考）').check();
  check(`${tag} 社会人注意`, (await page.locator('.warn').first().innerText()).includes('参考値'));
  check(`${tag} コンソールエラーなし`, errors.length === 0, errors.join('|'));
  check(`${tag} 外部通信なし`, external.length === 0, external.join('|'));
  await ctx.close();
}
await browser.close();
process.exit(fail ? 1 : 0);
