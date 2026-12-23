# CSVまもる

CSVの文字化けを直し、先頭の0や長い番号を保ったまま .xlsx にする静的Webツール。
ファイルは送信せず、ブラウザ内で処理します。実行時の依存ライブラリはありません。

## 起動

    npm start        # http://127.0.0.1:8080（python3 が必要。file:// では動きません）
    npm test         # 単体テスト（Node 22）
    npm run e2e      # ブラウザテスト（Playwright と Chromium が入っている環境）
    npm run build    # dist/ を作成

## 要件

- 対象: 会員番号・郵便番号・商品コードなどを含むCSVをExcelで扱う事務担当者
- 含む: 文字コード自動判定と手動切替（UTF-8 / Shift_JIS / EUC-JP / UTF-16）、区切り判定、
  値が変わりそうなセルの警告、xlsx / UTF-8 BOM / Shift_JIS 保存
- 含まない: xlsxの読み込み、列ごとの型指定、複数ファイル一括、壊れて保存された文字の復元
- 収益化の仮説: 無料公開して利用を測り、広告や支援リンクを検討（未検証）

## 構成

- `public/core.js` 判定・解析・変換 / `public/xlsx.js` xlsx生成 / `public/app.js` 画面

## 制約

- 20MB、300万セルまで
- 漢字だけのEUC-JPや、UTF-8でない欧文ファイルは自動判定を誤ることがあります（手動で切替）
- BOMなしのUTF-16は自動判定しません
- CSV保存は常にカンマ区切り。xlsxは1シートで全セルが文字列（合計などの計算には数値への変換が必要）
- 対応ブラウザの目安: Chrome/Edge 103、Safari 16.4、Firefox 113 以降（確認したのはChromiumのみ）
