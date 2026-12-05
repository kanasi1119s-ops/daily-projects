# SubAudit(サブスク棚卸し)
ログイン不要・ブラウザ完結のサブスク管理ツール。データは localStorage のみに保存し、外部送信しません(CSP `connect-src 'none'`)。

## 機能
- 登録/編集/停止/削除、月額・年額換算、カテゴリ別集計
- 今後30日の更新一覧、見直し候補(利用頻度1〜2を費用順)
- CSV書き出し/取り込み(重複スキップ、数式インジェクション対策)、カレンダー(.ics・3日前通知)書き出し

## 起動・テスト(依存パッケージなし / Node 20+)
```
npm test        # ユニットテスト
npm start       # http://localhost:8080
npm run build   # dist/ に静的ファイル出力
```
## 構成
`src/lib.js` 純粋ロジック / `src/app.js` UI / `test/` テスト / `docs/` 公開手順・法務・LP・SNS
