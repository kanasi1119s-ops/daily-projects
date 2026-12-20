# 公開手順書(人間が実行)

静的サイトのため、バックエンド・シークレット不要。

1. 確認: `npm ci && npm test && npm run build`
2. ホスティング(無料枠で可): Cloudflare Pages / Vercel / Netlify / GitHub Pages のいずれか。
   - ビルドコマンド: `npm run build` / 出力: `dist` / ルート: `projects/freelance-terms`
3. ★独自ドメイン取得・DNS設定は人間が実施(費用発生)
4. ★公開前チェック: docs/LEGAL_REVIEW.md の「★」項目
5. 有料化する場合: 決済(Stripe等)接続と特商法表記は人間が実施。MVPは広告/寄付/周辺サービス誘導などで検証
