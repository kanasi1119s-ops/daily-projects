# インボイス登録 損益シミュレーター

免税事業者が「インボイス登録する/しない」で年間の負担がどう変わるかを概算する静的Webツール。入力はブラウザ内のみで処理(送信・保存なし)。

## 起動
```
npm install
npm run dev      # 開発サーバ
npm test         # ユニットテスト
npm run build    # dist/ に静的ファイル生成
```
E2E簡易確認: `npm run build && node tests/e2e.cjs`(Playwright必要)

## 構成
- `src/rules.ts` 制度パラメータ(法改正時はここを更新)
- `src/calc.ts` 計算ロジック(純関数)
- `src/main.ts` UI
- `docs/` 法務チェック、公開手順書、LP草稿、SNS文案

## 免責
税務・法律上の助言ではありません。制度値は必ず国税庁の最新情報で確認してください。
