# 公開手順(人間が実行)
1. `docs/legal.md` の未完了項目を確認する(特に原典との照合)
2. 静的ホスティングを用意(Render Static Site / Vercel / Cloudflare Pages など)
   - ルート: `taikyo-note` / ビルド: `npm ci && npm run build` / 公開: `dist`
3. 仮URLでスマホ実機(iPhone Safari・Android Chrome)を確認
4. 独自ドメインを使う場合は取得とDNS設定
5. 環境変数・シークレットは不要
