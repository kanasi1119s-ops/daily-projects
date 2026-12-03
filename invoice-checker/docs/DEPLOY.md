# 公開手順書（人間が実行）

> 本リポジトリはデプロイ・ドメイン取得・DNS変更を**行っていません**。以下は人間向け手順です。

## 方法A: Cloudflare Pages / Netlify / Vercel（静的ホスティング、無料枠あり）
1. 当リポジトリ（`invoice-checker/` サブディレクトリ）を連携
2. Root directory: `invoice-checker`
3. Build command: `npm run build` / Output directory: `dist`
4. 発行された `*.pages.dev` 等のURLで動作確認

## 方法B: GitHub Pages
`docs/github-pages-workflow.yml.sample` を `.github/workflows/pages.yml` にコピーし、リポジトリ設定 → Pages → Source: GitHub Actions を選択。

## 公開前チェックリスト
- [ ] `npm ci && npm test && npm run build` が通る
- [ ] 独自ドメインを使う場合のみ: ドメイン取得・DNS設定（費用発生→人間判断）
- [ ] `index.html` に OGP/canonical を追加する場合は公開URLを設定
- [ ] 解析ツール/広告を入れる場合: プライバシーポリシー整備
- [ ] 有料化する場合: 決済アカウント接続・特商法表記
- [ ] `docs/LEGAL_REVIEW.md` の「要確認」項目を消化
