# あかり棚卸し（蛍光灯2027年の交換台帳）

蛍光灯の型番を入れると、製造・輸出入の禁止時期、交換の優先順位、電気代の削減試算が分かる静的Webアプリ。
入力内容はブラウザ内（localStorage）にだけ保存し、外部に送りません。依存パッケージなし。

## 起動
```bash
cd akari-tanaoroshi
npm run dev     # http://localhost:5173 （Node 20以上）
npm test        # 単体テスト
npm run e2e     # ブラウザテスト（Playwright + Chromium がある環境）
npm run build   # dist/ を作成
```
## 構成
- `src/data.js` 規制日・目安単価　`src/parse.js` 型番判定　`src/calc.js` 試算・集計　`src/csv.js` CSV　`src/app.js` 画面
- `docs/` 要件・QA・法務・公開手順・告知文・日次レポート
