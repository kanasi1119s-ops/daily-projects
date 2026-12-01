# 公開手順書(人間が実行)
1. `npm test && npm run build` を確認。
2. dist/ を静的ホスティング(Cloudflare Pages / Netlify / GitHub Pages)へ。ビルドコマンド `npm run build`、出力 `dist`。
3. 独自ドメイン・DNS設定は人間が実施(本セッションでは未実施)。
4. 公開前に docs/legal-check.md の★項目を解消。
5. CI例(`.github/workflows` に配置): checkout → setup-node 22 → `npm test` → `npm run build`(作業ディレクトリ invoice-tax-sim)。
