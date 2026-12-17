# 公開手順書（人間が実行）
本番反映・ドメイン・課金は未実施です。
1. `npm ci && npm run build` で `dist/` を生成（CI: `.github/workflows/ci.yml`）
2. 静的ホスティングに配置（Render Static Site / Vercel / Cloudflare Pages / GitHub Pages）。Build: `npm run build`, Publish: `dist`。※`base: './'` 設定済み
3. 独自ドメインを使う場合のみ、ドメイン取得とDNS設定（要・人間の判断と費用承認）
4. 公開前に docs/legal-review.md の ☐ を解消
5. 解析・広告を入れる場合はプライバシーポリシー整備後に
6. 収益化は仮説段階: 広告/アフィリエイト、または発注書・契約書テンプレ等の有料版。決済連携は人間が本番接続
