# 公開手順書（人間が実行）※本番反映・ドメイン取得はこのタスクでは未実施
1. `npm ci && npm test && npm run build` を確認
2. `dist/` を静的ホスティング(Cloudflare Pages / Vercel / Netlify / GitHub Pages)へ。Build: `npm run build`、Output: `dist`、Root: このディレクトリ
3. 独自ドメインは人間が取得しDNS設定（任意）
4. 公開前に docs/legal-review.md の★を完了し RULES_VERIFIED を更新
5. CI: `.github/workflows/ci.yml`（リポジトリを独立させる場合は paths/working-directory を外す）
