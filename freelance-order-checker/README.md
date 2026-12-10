# フリーランス法 発注チェッカー

発注側(個人事業主〜小規模事業者)向けの、ブラウザ完結の静的ツール。入力内容はサーバーへ送信されません。

## 機能
- 取引条件明示書メーカー(第3条の明示事項、入力検証、コピー/印刷)
- 報酬支払期日 60日チェック + 月末締め翌月末払いの試算
- 対象判定(目安)/ 義務・禁止行為セルフチェック

## 起動
```bash
npm install
npm run dev      # 開発
npm test         # ロジックのテスト
npm run build    # dist/ に静的ファイル出力
```

## 設計メモ
- `src/lib/*` に純粋ロジック(date/payment/order/applicability/checklist)、`src/main.ts` がUI。
- 60日は「受領日を1日目として60日目」を安全側の上限として採用(解釈は公式情報で要確認)。
- 条文番号・要件は公式資料(公正取引委員会・厚労省)で公開前に人間が再確認すること。

公開手順: docs/PUBLISH.md / 法務: docs/LEGAL_REVIEW.md / QA: docs/QA.md / マーケ素材: docs/MARKETING.md
