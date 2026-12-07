# 公開手順書(人間が実行)
静的サイトのため任意のホスティングで可。**以下は未実施です。**
1. 選択肢A: GitHub Pages — リポジトリ設定 > Pages > `denchou-namer/` をルートにするため、Actionsで公開するか中身を別リポジトリへ
2. 選択肢B: Cloudflare Pages / Netlify — ビルドコマンドなし、公開ディレクトリ `denchou-namer`
3. 選択肢C: `docker build -t denchou-namer denchou-namer && docker run -p 8080:80 denchou-namer`
4. 公開前: LEGAL.mdの★項目を確認 / 独自ドメイン取得・DNS設定は人間が実施 / 解析ツールを入れるなら規約更新
5. 公開後: 実機(iOS Safari/Android Chrome)でDL動作を確認
