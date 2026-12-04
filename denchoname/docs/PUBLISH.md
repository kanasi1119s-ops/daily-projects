# 公開手順書(人間が実行)

本番反映・ドメイン・決済は自動化していません。以下を順に実施してください。

1. [ ] このディレクトリを独立リポジトリへ切り出す(または現リポジトリのまま運用)
2. [ ] `npm ci && npm test && npm run build`
3. [ ] 静的ホスティングへ配置(いずれか。無料枠あり)
   - Cloudflare Pages / Netlify / Vercel: ルート `denchoname`、Build `npm run build`、出力 `dist`
   - GitHub Pages: `docs/deploy/pages.yml` を `.github/workflows/` に配置(リポジトリルートが denchoname の場合は working-directory を削除)
4. [ ] (任意) 独自ドメイン取得・DNS設定 ※費用発生・人間が実施
5. [ ] 利用規約・プライバシーポリシーを確認し、フッターにリンク追加
6. [ ] 有料化する場合: 決済(Stripe等)接続と特商法表記 ※人間が実施
7. [ ] LP(`docs/MARKETING.md`)を反映し、SNS投稿は人間が行う
