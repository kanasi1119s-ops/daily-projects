const { chromium } = require('playwright');
const url = process.argv[2];
(async()=>{const b = await chromium.launch();
const p = await b.newPage();
const errs = [];
p.on('pageerror', (e) => errs.push(String(e)));
p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
await p.goto(url);
const out = {};
// 1. empty submit
await p.click('button[type=submit]');
out.empty = await p.innerText('#result');
// 2. valid
await p.fill('#issuerName', '株式会社テスト');
await p.fill('#registrationNumber', 'Ｔ７０００−０１２０５０００２');
await p.fill('#date', '2026-12-01');
await p.fill('#recipientName', '受領会社');
await p.fill('.l-desc', 'A');
await p.fill('.l-amount', '10000');
await p.fill('.s-tax', '1000');
await p.click('button[type=submit]');
out.valid = await p.innerText('#result');
// 3. XSS
await p.fill('#issuerName', '<img src=x onerror=window.__x=1>');
await p.fill('#registrationNumber', '<b>T1</b>');
await p.click('button[type=submit]');
out.xss = await p.evaluate(() => (window).__x === 1);
out.xssText = await p.innerText('#result');
// 4. simplified hides recipient
await p.selectOption('#type', 'simplified');
out.recipientHidden = await p.isHidden('#recipientName');
// 5. 8% line, remove
await p.click('#addLine');
await p.selectOption('.line:nth-child(2) .l-rate', '8');
await p.fill('.line:nth-child(2) .l-amount', '1000');
await p.click('button[type=submit]');
out.reduced = await p.innerText('#result');
await p.click('.line:nth-child(2) .remove');
out.linesAfterRemove = await p.locator('.line').count();
// 6. mobile overflow
await p.setViewportSize({ width: 375, height: 700 });
out.overflow = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
out.errs = errs;
console.log(JSON.stringify(out, null, 1));
await b.close();
})();
