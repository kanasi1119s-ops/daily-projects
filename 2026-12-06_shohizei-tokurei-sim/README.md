# 2割特例終了 消費税シミュレーター

個人事業主・フリーランス向け。本則課税／簡易課税／2割特例／3割特例の消費税納付額を概算比較する静的サイト（依存ゼロ・ブラウザ内計算）。

## 起動
```
python3 -m http.server 8000   # → http://localhost:8000
node --test test/calc.test.js             # テスト
```
ビルド不要。`index.html` と `src/` をそのまま静的ホスティング可能。

## 構成
- `src/calc.js` 計算ロジック（制度パラメータは `CONFIG`）
- `src/app.js` UI / `index.html`
- `docs/` 法務チェック・LP草稿・SNS文・公開手順書

## 注意
概算ツールです。制度値（特に3割特例）は公開前に国税庁の最新情報で要確認。
