# フリーランス取引条件明示書メーカー

フリーランス新法（特定受託事業者に係る取引の適正化等に関する法律）第3条で求められる取引条件を、フォームに入力するだけで書面化するブラウザ完結型ツールです。入力内容はサーバーに送信されません（下書きのみブラウザの localStorage に保存）。

## 機能
- 必須項目の入力チェック（業務内容・報酬額・支払期日・納期と場所・検査・支払方法など）
- 第4条の「受領日から60日以内」の支払期日チェック
- リアルタイムプレビュー、テキストコピー、.txt ダウンロード、印刷/PDF保存
- 下書き自動保存・壊れたデータからの復旧

## 起動
```bash
npm install
npm run dev      # 開発
npm test         # 単体テスト(vitest)
npm run build    # 型チェック + 本番ビルド → dist/
```
E2E: `npm run build && npx vite preview --port 4173 &` の後 `node scripts/e2e.cjs`（playwright が別途必要）。

## 注意
法的助言ではありません。詳細は `docs/` を参照: [法務チェック](docs/legal-review.md) / [公開手順書](docs/deploy-guide.md) / [LP・SNS草稿](docs/marketing.md) / [QA記録](docs/qa.md)
