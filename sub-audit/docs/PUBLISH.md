# 公開手順書(人間が実行)
本ツールは静的サイトです。**以下はすべて人間の承認・操作が必要です(自動実行していません)。**
1. 公開先を決める(GitHub Pages / Cloudflare Pages / Vercel など。無料枠で可)。`npm run build` の `dist/` を公開。
2. 独自ドメインを使う場合のみ: ドメイン購入 → DNS設定(費用発生・要承認)。
3. 収益化する場合: 広告(AdSense等)や課金(Stripe等)は審査・規約・プライバシーポリシー改定が必要。導入時は CSP とプライバシー表記を更新すること。
4. 公開前に `docs/LEGAL.md` の「要人間確認」項目を完了させる。
5. SNS告知は `docs/MARKETING.md` を確認のうえ人間が投稿。
CI: ルートの `.github/workflows/sub-audit-ci.yml` が push 時にテストとビルドを実行。
