# おやすみ告知メーカー (yasumi-notice)
年末年始・GW・お盆などの休業のお知らせ文を、HP / 自動返信メール / 取引先メール / SNS / 店頭掲示の5媒体分まとめて生成する静的Webツール。入力内容はブラウザ内のみで処理し、外部送信しません(外部API・DB・Cookie・解析タグなし)。

## 起動
```
npm install
npm run dev      # 開発サーバ
npm test         # 単体テスト(13件)
npm run build    # 型チェック+ビルド(dist/)
npm run e2e      # Playwrightでの動作確認(要 playwright。NODE_PATHにグローバルを指定)
```
## 構成
- `src/lib/dates.ts` 日付計算(UTC基準でTZ非依存)・プリセット
- `src/lib/templates.ts` 入力検証と文面生成
- `src/main.ts` UI / `tests/` 単体 / `e2e/` ブラウザ確認 / `deploy/` 公開手順書
## 既知の制約
- 祝日は判定しない(曜日のみ自動)。プリセット日付は「例」であり編集前提。
- 文面は日本語のみ・テンプレ固定。生成文の最終確認は利用者が行う。
