# 退去費用チェックノート (taikyo-note)

賃貸の退去費用の請求を項目ごとに入力し、経過年数を考慮した目安と並べて確認する静的Webアプリです。
入力は端末内(localStorage)にのみ保存し、外部に送信しません。

## 起動
```
npm ci
npm run dev     # 開発
npm test        # テスト
npm run build   # 本番ビルド(dist/)
```

## 構成
- `src/calc.ts` 部位の定義と計算 / `src/model.ts` 判定と文面 / `src/storage.ts` 保存 / `src/App.tsx` 画面
- ドキュメント: `docs/`(要件・QA・法務・公開手順・マーケ素材)
