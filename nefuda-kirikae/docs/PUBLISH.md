# 公開手順(人が実行する)

1. `docs/LEGAL.md` の★と照合項目を確認する
2. 「値札きりかえ帳」という名称が他の商品と重ならないか調べる
3. `npm test && npm run build`
4. `dist/index.html` を静的ホスティング(Cloudflare Pages、Netlify、GitHub Pages など)に置く。
   ビルド `npm run build`、公開フォルダ `nefuda-kirikae/dist`。環境変数や秘密情報は不要
5. iPhone / Android / PC で、入力・印刷・CSV取込を確認する
6. 需要の時期: 1%の値札を出せるのは2027年2月1日からとされるため、1月中の公開が望ましい

このリポジトリは公開されています。ソースはすでに誰でも読めます。
