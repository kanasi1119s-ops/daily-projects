# 公開手順(人間が実行する。自動では公開しない)
1. LEGAL.md の★を原文と照合し、会計の分かる人に記入例の計算を確認してもらう
2. `npm test && npm run e2e && npm run build`
3. `dist/` を静的ホスティングに置く(Render Static Site の場合: Root `lease-soroban`、Build `npm run build`、Publish `dist`)
4. 公開URLで、追加・CSV保存・取り込み・印刷を確認
5. 独自ドメイン、決済、プライバシーポリシー、特商法表記は収益化を決めてから

環境変数・秘密情報は不要。
