# 公開手順（人が実行する。自動では公開しない）

1. [LEGAL.md](LEGAL.md) の★項目を確認する
2. `npm test && npm run build`
3. `dist/` を静的ホスティング（GitHub Pages / Render Static Site / Cloudflare Pages など）に置く
   - ビルドコマンド: `npm run build`、公開ディレクトリ: `dist`、ルート: `shiharai-kijitsu-checker`
4. 独自ドメイン・解析・広告を足す場合は、先にプライバシーポリシーを整備する（CSPの変更も必要）

このディレクトリは公開リポジトリ `daily-projects` 内にあるため、**ソースコードはすでに誰でも閲覧できる**。
有料販売を考える場合は private リポジトリへの移動を検討する。
