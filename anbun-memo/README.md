# 按分メモ (anbun-memo)

自宅兼事務所の家賃・電気代・通信費・車両費などの**家事按分**を計算し、税務調査等で説明できるよう**根拠メモ（Markdown/印刷PDF）**を生成する静的Webツール。

- 依存パッケージなし（Node 22 + ブラウザのみ）／入力はブラウザ内で完結（localStorage、サーバー送信なし）
- 按分方法: 面積 / 時間 / 面積×時間 / 走行距離 / 任意割合。端数は切り捨て。

## 起動
```
npm test        # 単体テスト (node:test)
npm run build   # src -> dist
npm start       # http://localhost:5173
node test/e2e.cjs && node test/e2e2.cjs   # ブラウザE2E (playwright が必要)
```

## 構成
- `src/core.js` 計算・メモ生成（純関数）/ `src/app.js` UI / `docs/` 公開手順・LP・SNS・法務チェック・QA記録

## 免責
計算補助ツールであり税務助言ではありません。詳細は `docs/legal-review.md`。
