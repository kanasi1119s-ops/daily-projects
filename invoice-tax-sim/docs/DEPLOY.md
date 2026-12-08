# 公開手順書（人間が実行）
本番反映・ドメイン・外部公開は未実施です。

1. `npm test && npm run build` を実行し `dist/` を確認
2. ホスティング選択（いずれも静的サイトで無料枠あり。契約・費用は人間が判断）
   - GitHub Pages: `dist/` を公開ディレクトリに設定
   - Render Static Site: Build `npm run build` / Publish `dist`
   - Vercel/Netlify: 同上
3. （任意）独自ドメイン取得・DNS設定 ★人間の承認事項
4. 公開前に `docs/LEGAL.md` の「要対応」を全て解消
5. 最新の制度情報（国税庁）と照合し、`index.html` の注意書きと `src/calc.js` の率を更新
6. 公開後、実ブラウザで主要フロー（比較・チェック）を確認

CI例（リポジトリ直下 `.github/workflows/ci.yml` に配置する場合、working-directory: invoice-tax-sim）:
```yaml
on: [push]
jobs:
  t:
    runs-on: ubuntu-latest
    defaults: { run: { working-directory: invoice-tax-sim } }
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20 }
      - run: npm test && npm run build
```
