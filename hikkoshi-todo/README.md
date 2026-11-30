# 引越し手続きTODOメーカー (hikkoshi-todo)
引越し日と条件を選ぶだけで、期限つきの手続きTODOを自動生成。カレンダー(.ics)書き出し・テキストコピー・印刷対応。入力はすべてブラウザ内（localStorage）のみ。

## 起動
```
npm install
npm run dev      # 開発
npm test         # ユニットテスト
npm run build    # dist/ に静的ファイル生成
```
## 構成
- `src/tasks.ts` 手続き定義と条件分岐 / `src/ics.ts` iCalendar出力 / `src/dates.ts` 日付 / `src/main.ts` UI
- `docs/` QA・法務・公開手順・マーケ素材
## 注意
期限は目安。自治体・契約で異なる項目は「要確認」表示。法律・税務上の助言ではありません。
