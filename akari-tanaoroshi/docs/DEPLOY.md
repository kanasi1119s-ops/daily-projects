# 公開手順（人間が実行）
1. `docs/LEGAL.md` の要確認項目を済ませる
2. `npm test && npm run build`
3. `dist/` を静的ホスティングに置く（例: Render Static Site — Root Directory `akari-tanaoroshi`、Build `npm run build`、Publish `dist`。GitHub Pages / Cloudflare Pages も可）
4. 公開URLで型番入力・CSV保存・印刷を実機確認
環境変数・シークレット・有料サービスは不要。ドメイン取得と決済接続は必要になった時点で判断。
