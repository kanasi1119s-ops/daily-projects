# 公開手順(人間が実施)
1. 名称を確認する(docs/LEGAL.md)
2. 静的ホスティングを選ぶ。公開ディレクトリは `toban-maker/dist`、ビルドは `npm run build`
   (Render の Static Site、Cloudflare Pages、GitHub Pages など。Dockerfile でも可)
3. 公開URLで、作成・印刷・CSV・.ics をスマホ実機とPCで確認する
4. 広告などを入れる場合は CSP(index.html)の調整、プライバシーポリシー、PR表記を用意する
