# インボイスチェッカー

適格請求書（インボイス）の**記載要件**・**登録番号の形式/検査用数字**・**税率ごとの消費税額（端数処理は税率ごとに1回）**をブラウザ内だけで検証する静的Webツール。入力データは外部送信しません。

> 参考ツールです。税務・法律上の助言ではありません。

## 起動手順
```bash
npm install
npm run dev      # 開発サーバ
npm test         # ユニットテスト
npm run build    # dist/ に静的ファイル出力
```

## 構成
- `src/lib/registration.ts` 登録番号の正規化・形式・検査用数字
- `src/lib/tax.ts` 税率ごとの税額計算（整数演算で端数処理）
- `src/lib/requirements.ts` 記載要件チェック
- `src/main.ts` / `index.html` UI
- `tests/` Vitest

## MVPスコープ
含む: 適格請求書/簡易適格請求書の要件チェック、T番号チェック、税率別税額照合、軽減税率表示チェック
含まない: 公表サイトでの登録状況照会（規約確認が必要なため未実装）、PDF/画像読取、請求書作成、会計連携

## ドキュメント
- `docs/LEGAL_REVIEW.md` 法務チェック記録 / `docs/DEPLOY.md` 公開手順書 / `docs/MARKETING.md` LP・SNS草稿
- `docs/QA.md` テスト結果・既知の制約
