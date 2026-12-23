# 公開手順（人が実行）

1. `npm test && npm run build`
2. `dist/` を静的ホスティングに置く（GitHub Pages / Render Static Site / Cloudflare Pages など）。
   公開ディレクトリは `dist`、ビルドコマンドは `npm run build`、ルートは `csv-mamoru`
3. 可能ならHTTPヘッダー `Content-Security-Policy: frame-ancestors 'none'` を追加
4. 公開後、実際のExcelで xlsx と Shift_JIS 保存を開いて確認
5. docs/LEGAL.md の未チェック項目を確認
