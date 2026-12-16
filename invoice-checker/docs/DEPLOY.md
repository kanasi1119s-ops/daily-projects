# 公開手順書(人間が実行)
本リポジトリは**本番反映をしていません**。以下は人間が実行する手順です。
1. `npm ci && npm test && npm run build` で `dist/` が生成されることを確認
2. 静的ホスティングを選ぶ(Cloudflare Pages / Netlify / GitHub Pages / Vercel のいずれも無料枠あり。**新規契約・課金設定は人間が判断**)
3. ビルドコマンド `npm run build`、出力ディレクトリ `dist`、Root は `invoice-checker`
4. `base: "./"` のため、サブパス配信でもそのまま動作
5. 独自ドメインを使う場合のみ、ドメイン取得・DNS設定(人間が実施)
6. 公開前に `docs/LEGAL.md` の「要対応」を解消
7. 広告(AdSense等)やアフィリエイトを載せる場合は、各社規約・プライバシーポリシー・景表法のステマ規制対応が別途必要
