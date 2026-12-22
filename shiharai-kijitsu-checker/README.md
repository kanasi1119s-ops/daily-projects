# 支払期日チェッカー

取適法・フリーランス法の支払期日（60日ルールなど）を、CSVでまとめて点検する静的サイトです。
入力データはブラウザ内だけで処理し、保存も送信もしません。**非公式の目安ツール**です。

## 起動
Node.js 22 で確認。依存パッケージはありません（`npm install` 不要）。

```bash
npm run serve   # http://127.0.0.1:4173
npm test        # 単体テスト
npm run build   # dist/ に公開ファイルを出力
npm run e2e     # 画面テスト（Playwright が使える環境のみ）
```

## ドキュメント
- [企画・設計と判定の前提](docs/PLAN.md)
- [デバッグ記録](docs/DEBUG_LOG.md)
- [法務チェック](docs/LEGAL.md)
- [公開手順](docs/RELEASE.md)
- [LP・SNS草稿](docs/MARKETING.md)
