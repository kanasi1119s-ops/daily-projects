# 公開手順（人間が実行）
1. `npm ci && npm test && npm run build`
2. `dist/` を Cloudflare Pages / Netlify / GitHub Pages 等の無料枠へアップロード（build: `npm run build`, 出力: `dist`）
3. 独自ドメインは必要なら人間が取得・DNS設定（本ルーチンでは未実施）
4. プライバシーポリシー・運営者情報・免責を追加
5. 広告/アフィリエイトを入れる場合は規約・表記を確認
