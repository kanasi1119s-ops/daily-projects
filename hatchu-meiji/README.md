# 発注書メーカー (hatchu-meiji)

フリーランスへ業務を委託する際に明示すべき取引条件を入力し、**支払期日が受領日から60日以内か**を自動チェックして発注書(テキスト/印刷・PDF)を作る、ブラウザ完結の静的Webツールです。

- 入力内容はブラウザ内でのみ処理(サーバー送信なし)。直近の入力は `localStorage` に保存されます。
- 法律相談ではありません。詳細は `docs/legal-review.md` を参照。

## 起動
```bash
npm install
npm run dev      # 開発サーバー
npm test         # ロジックの単体テスト
npm run build    # 型チェック + 本番ビルド(dist/)
```

## 構成
- `src/logic.ts` 検証・日付計算・文面生成(純粋関数)
- `src/main.ts` / `index.html` / `src/style.css` UI
- `tests/logic.test.ts` 単体テスト
- `docs/` 法務レビュー、公開手順書、LP/SNS草稿、QA記録

## MVPスコープ
含む: 必須項目の入力と検証、60日チェック、プレビュー、コピー、印刷/PDF。
含まない: 取適法(中小受託取引適正化法)対象取引の記載事項、アカウント機能、決済、サーバー保存。
