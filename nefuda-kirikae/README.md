# 値札きりかえ帳

飲食料品の消費税が8%から1%になる期間に向けて、新しい税込価格・値札・売場ごとの掲示文・
貼り替えの進捗をまとめて管理する、ブラウザだけで動くツールです。外部への送信はありません。

> 参考用です。制度の内容は一次資料との照合が済んでいません(`docs/LEGAL.md`)。

## 起動
    npm run build     # dist/index.html を作る。ファイルをブラウザで開けば使えます
依存パッケージはありません(Node.js 22 で確認)。

## テスト
    npm test          # 計算と CSV の単体テスト
    npm run e2e       # Chromium での操作テスト(Playwright が必要)

## 構成
- `src/core.js` 計算・期間判定・掲示文・CSV
- `src/app.js` 画面
- `scripts/build.js` 1つの HTML にまとめる
- `docs/` 企画 / QA / 法務 / 公開手順 / 宣伝文
