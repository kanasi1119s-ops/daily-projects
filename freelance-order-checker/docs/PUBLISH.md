# 公開手順書(人間が実施。本番反映は未実施)
1. 公式資料との照合(LEGAL_REVIEW.md の★項目)
2. `npm ci && npm test && npm run build`
3. `dist/` を Cloudflare Pages / Netlify / GitHub Pages / Vercel のいずれかへ配置(無料枠で可)
4. 独自ドメインを使う場合のみ: ドメイン取得とDNS設定(要承認・費用発生)
5. 収益化する場合(広告/有料テンプレ等): 決済アカウント接続、特商法表記、プライバシーポリシーを整備してから
