# 公開手順書(人間が実行。ここに記載の操作はAIは未実施)
1. `npm ci && npm test && npm run build` が通ることを確認。
2. 独立リポジトリ化する場合: このディレクトリを新規GitHubリポジトリへ移す(AIには権限なし)。
3. ホスティング(いずれも無料枠で可。契約・課金が発生する場合は事前に判断):
   - GitHub Pages: `deploy/pages.yml.template` を `.github/workflows/pages.yml` に置き、Settings > Pages で Source=GitHub Actions。
   - Netlify/Cloudflare Pages/Vercel: Build `npm run build`, Output `dist`。環境変数・シークレットは不要。
4. 独自ドメイン取得・DNS設定は人間が実施(★AIは実施しない)。
5. 公開前: `deploy/LEGAL_CHECKLIST.md` の「要人間確認」を完了。広告・アフィリエイトを入れる場合は表記(ステマ規制)とプライバシーポリシーを整備。
