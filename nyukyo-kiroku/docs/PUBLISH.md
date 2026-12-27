# 公開手順(人が実行する)
1. `npm test && npm run build`
2. `dist/` を https の静的ホスティングに置く(Render Static Site: Root `nyukyo-kiroku`、Build `npm run build`、Publish `dist`)
3. 実機で確認: 写真の追加、撮影日時の表示、再読み込み後の保持、印刷/PDF、バックアップの保存と読み込み
4. 名称の重なりと docs/LEGAL.md の★を確認
5. 注意: 保存データは公開アドレスに結び付く。公開後にドメインを変えると利用者の記録が引き継がれないので、先に決める
