# SubScope — サブスク棚卸しノート

契約中のサブスクを一覧にし、月額/年額の合計・次回更新日・トライアル終了日を確認できる、**ブラウザ内で完結する**静的Webアプリ。データは `localStorage` にのみ保存され、サーバーへ送信しません。

## 機能
- 契約の追加・編集・削除(週/月/年ごと、N周期対応、月末日は自動で丸め)
- 月額・年額換算の合計、カテゴリ別内訳、「解約を検討」の削減見込み
- 7日以内の更新日・トライアル終了の警告
- カレンダー(.ics)出力(N日前アラーム付き、先12回分)
- CSV出力/読み込み(式インジェクション対策、重複スキップ)、JSONバックアップ

## 起動
```bash
npm install
npm run dev        # http://localhost:5173
npm test           # ユニットテスト
npm run build      # 型チェック + 本番ビルド(dist/)
```

## 構成
`src/lib/` に純粋ロジック(dates / calc / ics / csv / storage)、`src/App.tsx` にUI、`tests/` にVitest。
スタック: React 18 + TypeScript + Vite。外部API・有料サービスは不使用。

## ドキュメント
- [公開手順書](docs/DEPLOY.md) / [法務チェック](docs/LEGAL.md) / [QA記録](docs/QA.md) / [LP・SNS草稿](docs/MARKETING.md)
