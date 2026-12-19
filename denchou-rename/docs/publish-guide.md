# 公開手順書（人間が実行）
本AIは本番デプロイ・ドメイン取得・決済接続を行っていません。以下は承認後に人間が実施します。
1. `cd denchou-rename && npm ci && npm test && npm run build` で `dist/` を生成
2. 静的ホスティング（GitHub Pages / Cloudflare Pages / Netlify 等）へ `dist/` を配置。`vite.config.ts` は `base: "./"` のため相対パスで動作
   - GitHub Pagesの場合: リポジトリ設定でPagesを有効化し、`.github/workflows/denchou-rename-deploy.yml`（手動実行）を実行
3. 独自ドメインを使う場合: ドメイン購入・DNS設定は人間が実施
4. 有料化する場合: 決済(Stripe等)の本番接続、特商法表記・プライバシーポリシー・利用規約の整備を完了してから
5. 公開前に `docs/legal-review.md` の★項目を完了
