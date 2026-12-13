# 公開手順書（人間が実行）
本番反映・ドメイン・課金はAI側では未実施。
1. `cd anbun-memo && npm test && npm run build` → `dist/` が成果物（静的ファイルのみ）
2. 無料の静的ホスティング（GitHub Pages / Cloudflare Pages / Netlify 等）に `dist/` を配置
3. （任意）独自ドメイン取得とDNS設定 ← 人間のみ
4. 解析・広告を入れる場合はプライバシーポリシーを整備 ← 人間のみ
5. 有料化する場合は決済接続と特商法表記 ← 人間のみ
6. 公開前に docs/legal-review.md の【要人間確認】を消化
