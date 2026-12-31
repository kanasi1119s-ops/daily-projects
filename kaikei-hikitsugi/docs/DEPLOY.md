# 公開手順(人間が実行。このサイクルでは公開していない)

1. `npm test && npm run build`
2. `dist/` を静的ホスティング(GitHub Pages / Cloudflare Pages / Renderのstatic site等)へ配置。
   - ビルドコマンド `npm run build`、公開ディレクトリ `dist`、ルートディレクトリ `kaikei-hikitsugi`
3. HTTPSで開き、記入例を入れて印刷プレビューとCSVを確認。iOS SafariとExcelでも確認する。
4. 独自ドメイン、広告、決済は内容を確認してから別途。環境変数・シークレットは不要。

注意: 公開後にURL(オリジン)を変えると、利用者の保存データは引き継がれない。最初にURLを決めること。
