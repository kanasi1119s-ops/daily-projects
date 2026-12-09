# 公開手順書（人間が実行）
本ツールはビルド不要の静的サイト。本番反映はまだ行っていません。
1. 公開先を選ぶ（GitHub Pages / Cloudflare Pages / Render Static 等。無料枠で可）。公開ディレクトリは `freelance-terms-generator/`。
2. GitHub Pages の場合: Settings → Pages → Branch を選び、フォルダ指定が `/`のみなら本ディレクトリを別リポジトリに分離（`git subtree split -P freelance-terms-generator`）してから公開。
3. 公開前チェック: `npm test` が通ること／`docs/legal-review.md` の「要対応」を解消／プライバシーポリシー作成。
4. 独自ドメイン取得・DNS設定は**人間が判断**。
5. 有料化する場合: 決済アカウント接続・特商法表記・利用規約を人間が整備。
6. 告知（SNS投稿）は人間が内容確認の上で実施。
