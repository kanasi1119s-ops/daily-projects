# 公開手順書(人間が実行)
本番反映・ドメイン・課金は自動実行していません。
1. `npm ci && npm test && npm run build`
2. `dist/` を Cloudflare Pages / Netlify / GitHub Pages / Vercel のいずれかへ配置(無料枠で可。`base: "./"` 設定済みでサブパス配置可)
3. (任意)独自ドメイン取得とDNS設定 → ★費用発生・人間が実施
4. 公開前に docs/LEGAL.md の ★項目を全て確認
5. 広告・アフィリエイト・有料機能を足す場合は別途 法務確認
