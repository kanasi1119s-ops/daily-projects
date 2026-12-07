# 電帳ファイル名ツール (denchou-namer)

受け取った請求書・領収書などの電子取引データを、電子帳簿保存法の検索要件で使われる3項目(取引年月日・取引先・取引金額)に沿って `YYYYMMDD_取引先_金額_種別.拡張子` へ統一し、**索引簿CSV**と一緒にZIPで保存するブラウザ完結ツールです。ビルド不要・依存ゼロ・ファイルは外部送信されません。

## 起動
```bash
cd denchou-namer
npm start        # http://localhost:8080 (python3 http.server)
npm test         # node --test (コアロジック)
```

## 機能
- ドラッグ&ドロップで複数ファイル / 日付はファイル名から推測、和暦・全角・各種区切りに対応
- 取引先のファイル名禁止文字除去、同名は `_2` 連番、リアルタイムプレビュー
- ZIP(無圧縮・UTF-8名)＋索引簿CSV(Excel向けBOM、CSV式注入対策)
## 既知の制約
- ZIPは合計500MBまで(ZIP64非対応) / 狭い画面では表が横スクロール
- OCRによる自動読取なし(手入力) / 金額は円の整数のみ
- 要件適合を保証するものではありません(国税庁資料・税理士で要確認)

## 構成
`index.html` `style.css` `src/core.js`(純粋ロジック) `src/app.js`(UI) `test/` `docs/`
公開手順は `docs/DEPLOY.md`、法務チェックは `docs/LEGAL.md`、LP/SNS文面は `docs/MARKETING.md`。
