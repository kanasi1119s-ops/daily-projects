# 公開手順書(人間が実行。本番反映はエージェントでは行っていません)

静的サイトなので、どのホスティングでも `dist/` を配信するだけです。
1. `cd hatchu-meiji && npm ci && npm run build`
2. 無料の静的ホスティング(GitHub Pages / Cloudflare Pages / Vercel / Netlify 等)に `dist/` を配置。ビルドコマンド `npm run build`、出力ディレクトリ `dist`、ルートは `hatchu-meiji`。
3. 公開前チェックリスト
   - [ ] `docs/legal-review.md` の「要人間確認」を解消(公取委・厚労省の一次情報との照合)
   - [ ] 運営者情報・お問い合わせ先の用意
   - [ ] アクセス解析/広告を入れる場合はプライバシーポリシーを整備
   - [ ] 独自ドメインを使う場合のみ取得・DNS設定(費用発生のため人間が判断)
   - [ ] 有料化する場合は決済接続と特商法表記(人間が実施)
`.github/workflows/ci.yml` で push 時にテスト・ビルドが実行されます(デプロイはしません)。
