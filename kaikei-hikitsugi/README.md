# 会計ひきつぎ帳

自治会・PTA・サークルの会計係向けの、ブラウザ内で完結する出納帳と収支報告書メーカー(MVP)。

## できること
- 団体名・会計年度・前年度繰越金、費目と予算の設定
- 出納帳の追加・編集・削除(日付順の残高、領収書番号)
- 予算対比の収支報告書と監査欄の印刷(出納帳の添付も選択可)
- 現金+預金と帳簿残高の突き合わせ、見直し項目の表示
- 出納帳のCSV保存(数式の実行対策・BOM付き)
- 「ひきつぎファイル」(JSON)の保存と読み込み、次年度の帳簿の作成

## 起動
Node.js 20以上。依存パッケージはありません。

    npm start        # http://localhost:5173
    npm test         # 単体テスト
    npm run build    # dist/ に公開用ファイル
    npm run e2e      # ブラウザテスト(Playwrightが別途必要)

## 構成
`src/calc.js`(集計)、`src/data.js`(検査・CSV・年度更新)、`src/app.js`(画面)。
データはlocalStorageに保存し、外部へは送信しません(CSPで外部通信を許可していません)。

## ドキュメント
[要件](docs/REQUIREMENTS.md) / [QA](docs/QA.md) / [法務](docs/LEGAL.md) / [公開手順](docs/DEPLOY.md) / [マーケ素材](docs/MARKETING.md) / [日次レポート](docs/REPORT_2026-12-31.md)
