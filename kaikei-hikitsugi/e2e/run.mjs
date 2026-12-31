// ブラウザでの主要フロー確認。Playwright(グローバル導入でも可)が必要。
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { start } from '../serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const server = await start(0);
const url = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch();
const errors = [];
const results = [];
const check = async (name, fn) => {
  try { await fn(); results.push(`ok   ${name}`); }
  catch (e) { results.push(`FAIL ${name}: ${e.message.split('\n').slice(0, 3).join(' ')}`); process.exitCode = 1; }
};

const open = async (viewport = { width: 1100, height: 800 }) => {
  const page = await browser.newPage({ viewport, acceptDownloads: true });
  page.setDefaultTimeout(5000);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('dialog', (d) => d.accept());
  await page.goto(url);
  return page;
};
const add = async (page, { date, type, amount, memo = '', receipt = '' }) => {
  const f = page.locator('#entry');
  await f.locator('[name=date]').fill(date);
  await f.locator('[name=type]').selectOption(type);
  await f.locator('[name=amount]').fill(amount);
  await f.locator('[name=memo]').fill(memo);
  await f.locator('[name=receipt]').fill(receipt);
  await page.locator('#submit').click();
};
const nextCarry = (page) => page.locator('#next-carry').textContent();
const tmp = await mkdtemp(join(tmpdir(), 'kh-'));

const page = await open();
await check('入力→残高→報告書、再読込で保持', async () => {
  await page.locator('#basic [name=org]').fill('テスト会');
  await page.locator('#basic [name=carry]').fill('10,000');
  await page.locator('#basic [name=carry]').press('Tab');
  await add(page, { date: '2026-05-01', type: 'income', amount: '５０００' });
  await add(page, { date: '2026-06-01', type: 'expense', amount: '1200', memo: '用紙', receipt: '1' });
  assert.match(await nextCarry(page), /= 13,800円/);
  await page.reload();
  assert.match(await nextCarry(page), /= 13,800円/);
});
await check('不正な金額は追加されない', async () => {
  const before = await page.locator('#rows tr').count();
  await add(page, { date: '2026-06-02', type: 'expense', amount: '-5' });
  assert.equal(await page.locator('#rows tr').count(), before);
  assert.match(await page.locator('#entry-error').textContent(), /金額/);
});
await check('編集と削除', async () => {
  await page.getByRole('button', { name: '2026-06-01 用紙を編集' }).click();
  await page.locator('#entry [name=amount]').fill('2000');
  await page.locator('#submit').click();
  assert.match(await nextCarry(page), /= 13,000円/);
  await page.getByRole('button', { name: '2026-06-01 用紙を削除' }).click();
  assert.match(await nextCarry(page), /= 15,000円/);
});
await check('HTMLを摘要に入れても文字のまま', async () => {
  await add(page, { date: '2026-07-01', type: 'expense', amount: '1', memo: '<img src=x onerror=alert(1)>' });
  assert.equal(await page.locator('#rows img').count(), 0);
});
await check('使用中の費目は削除できない', async () => {
  await page.getByRole('button', { name: '会費を削除' }).click();
  assert.match(await page.locator('#alert').textContent(), /削除できません/);
});
await check('CSVとひきつぎファイルの保存・読み込み', async () => {
  const save = async (id) => {
    const [dl] = await Promise.all([page.waitForEvent('download'), page.locator(id).click()]);
    return readFile(await dl.path(), 'utf8');
  };
  assert.match(await save('#csv'), /前年度繰越金/);
  const json = await save('#export');
  const file = join(tmp, 'ok.json');
  await writeFile(file, json);
  const other = await (await browser.newContext()).newPage();
  other.on('dialog', (d) => d.accept());
  await other.goto(url);
  await other.locator('#import').setInputFiles(file);
  await other.getByText('団体名: テスト会').waitFor();
  assert.equal(await nextCarry(other), await nextCarry(page));
});
await check('壊れたファイルは読み込まず帳簿を保つ', async () => {
  const file = join(tmp, 'bad.json');
  await writeFile(file, '{"version":1}');
  await page.locator('#import').setInputFiles(file);
  await page.locator('#alert', { hasText: '読み込めません' }).waitFor();
  assert.match(await nextCarry(page), /テスト|円/);
});
await check('次年度の帳簿', async () => {
  const carry = (await nextCarry(page)).split('= ')[1].replace(/[^\d]/g, '');
  await page.locator('#next').click();
  assert.equal(await page.locator('#basic [name=carry]').inputValue(), carry);
  assert.match(await page.locator('#basic [name=start]').inputValue(), /-04-01$/);
});
await check('壊れた保存データは退避する', async () => {
  await page.evaluate(() => localStorage.setItem('kaikei-hikitsugi:v1', '{oops'));
  await page.reload();
  await page.locator('#alert', { hasText: '退避' }).waitFor();
  assert.equal(await page.evaluate(() => localStorage.getItem('kaikei-hikitsugi:v1:broken')), '{oops');
});

await check('5桁の年の日付で帳簿が失われない', async () => {
  const p = await (await browser.newContext()).newPage();
  p.on('dialog', (d) => d.accept());
  await p.goto(url);
  await p.locator('#demo').click();
  await p.locator('#basic [name=end]').fill('20270-03-31');
  await p.locator('#basic [name=end]').dispatchEvent('change');
  await p.reload();
  assert.equal(await p.locator('#basic [name=org]').inputValue(), 'さくら町内会(記入例)');
});
await check('繰越金が上限を超える次年度は作らず、帳簿が残る', async () => {
  const p = await (await browser.newContext()).newPage();
  p.on('dialog', (d) => d.accept());
  await p.goto(url);
  await p.locator('#basic [name=carry]').fill('10000000000');
  await p.locator('#basic [name=carry]').press('Tab');
  await add(p, { date: '2026-05-01', type: 'income', amount: '10000000000' });
  await p.locator('#next').click();
  await p.reload();
  assert.equal(await p.locator('#rows tr td:nth-child(8) button').count(), 2);
});
await check('年度外の明細は印刷される報告書にも注記する', async () => {
  const p = await (await browser.newContext()).newPage();
  await p.goto(url);
  await add(p, { date: '2020-01-01', type: 'income', amount: '1' });
  assert.match(await p.locator('#report').textContent(), /会計期間外の日付の明細が1件/);
});
const mobile = await open({ width: 360, height: 740 });
await check('スマホ幅で横にはみ出さない(長い入力あり)', async () => {
  await mobile.locator('#demo').click();
  await add(mobile, { date: '2026-05-02', type: 'expense', amount: '9999999999', memo: 'あ'.repeat(200), receipt: 'X'.repeat(30) });
  const over = await mobile.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(over <= 0, `${over}px`);
});
await check('印刷では報告書だけが出て、記入例はA4 1枚', async () => {
  const p = await open();
  await p.locator('#demo').click();
  await p.emulateMedia({ media: 'print' });
  assert.ok(await p.locator('#report').isVisible());
  assert.ok(!(await p.locator('#entry').isVisible()));
  const pdf = (await p.pdf({ preferCSSPageSize: true })).toString('latin1');
  assert.equal((pdf.match(/\/Type\s*\/Page\b/g) ?? []).length, 1);
});
await check('保存が使えないブラウザでは、退避したと言わない', async () => {
  const p = await (await browser.newContext()).newPage();
  await p.addInitScript(() => {
    Storage.prototype.getItem = Storage.prototype.setItem = () => { throw new Error('blocked'); };
  });
  await p.goto(url);
  await p.locator('#alert', { hasText: '保存できません' }).waitFor();
  assert.doesNotMatch(await p.locator('#alert').textContent(), /退避/);
});
await check('監査用に出納帳も一緒に印刷できる', async () => {
  const p = await (await browser.newContext()).newPage();
  p.on('dialog', (d) => d.accept());
  await p.goto(url);
  await p.locator('#demo').click();
  await p.emulateMedia({ media: 'print' });
  assert.doesNotMatch(await p.locator('#report').textContent(), /防災訓練/);
  await p.emulateMedia({ media: 'screen' });
  await p.locator('#with-ledger').check();
  await p.emulateMedia({ media: 'print' });
  assert.match(await p.locator('#report').textContent(), /監査の結果.*防災訓練/);
});
await check('2つのタブで開いても古い内容で上書きしない', async () => {
  const ctx = await browser.newContext();
  const a = await ctx.newPage(); const b = await ctx.newPage();
  await a.goto(url); await b.goto(url);
  await add(a, { date: '2026-05-01', type: 'income', amount: '100' });
  await add(b, { date: '2026-05-02', type: 'income', amount: '200' });
  await a.reload();
  assert.match(await nextCarry(a), /= 300円/);
});
await check('すべての入力欄に名前がある', async () => {
  const unnamed = await page.evaluate(() => [...document.querySelectorAll('input, select')]
    .filter((e) => !e.labels.length && !e.getAttribute('aria-label')).map((e) => e.outerHTML));
  assert.deepEqual(unnamed, []);
});
await check('画面のエラーがない', async () => assert.deepEqual(errors, []));

if (process.env.SHOT_DIR) {
  const p = await open();
  await p.locator('#demo').click();
  await p.screenshot({ path: join(process.env.SHOT_DIR, 'desktop.png'), fullPage: true });
  await mobile.evaluate(() => localStorage.clear());
  await mobile.reload();
  await mobile.locator('#demo').click();
  await mobile.screenshot({ path: join(process.env.SHOT_DIR, 'mobile.png'), fullPage: true });
}
await browser.close();
server.close();
console.log(results.join('\n'));
