# とうこう日チェッカー (tokobi-calendar)

インフルエンザなどにかかった子が「いつから登校・登園できるか」の目安を、日付入力で計算するWebアプリです。
サーバー・外部API・データ保存はありません。

## 起動
```
npm install
npm run dev      # 開発
npm test         # 単体テスト
npm run build    # 本番ビルド（dist/）
npm run preview  # その後、別の端末で node tests/e2e.mjs（Playwright が必要）
```

## 構成と実装方針
- `src/rules.ts` 基準と計算（画面から独立。基準を直すときはここ）
- `src/date.ts` 日付は「1970-01-01からの日数」で扱い、タイムゾーンのずれを避ける
- `src/App.tsx` 画面
- `docs/` QA記録・法務チェック・公開手順・マーケ素材
- React + TypeScript + Vite の静的サイト

## MVPスコープ
含む: 8つの病気、園／学校／社会人（参考）、早見表、カレンダー、連絡文、印刷。
含まない: 祝日・休園日の考慮、複数人の管理、通知、登園届の様式出力、上記以外の感染症。
