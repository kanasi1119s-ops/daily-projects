# 公開手順書(人間が実行する)
本番反映・ドメイン・外部サービス契約は自動実行していません。以下は人間向けの手順です。

## 1. ビルド確認
```bash
cd subscope && npm ci && npm test && npm run build
```
`dist/` が静的ファイル一式です(`base: "./"` のため任意のパスに置けます)。

## 2. ホスティング(いずれか。無料枠の範囲で可能)
- **GitHub Pages**: Settings → Pages で公開元を設定し、`dist/` を配信。
- **Vercel / Netlify / Cloudflare Pages**: Root Directory=`subscope`、Build=`npm run build`、Output=`dist`。
- **Render Static Site**: 同上。

## 3. 公開前チェックリスト
- [ ] 独自ドメインを使う場合は人間が取得・DNS設定
- [ ] 広告/アフィリエイトを入れる場合: 規約確認、プライバシーポリシー追記(Cookie・外部送信規律の対応)
- [ ] 課金機能を足す場合: 決済アカウント接続と特商法表記(別途設計が必要)
- [ ] `docs/LEGAL.md` の「要人間確認」項目を完了
- [ ] 公開後、実ブラウザ(iOS Safari/Android Chrome)で .ics の取り込みを確認

## 4. 環境変数・シークレット
不要(現状は使用していません)。
