# Vibelle — カフェ雰囲気マッチングアプリ UXケーススタディ

大西 皓のUXポートフォリオです。

- ケーススタディ：`index.html`
- 動くデモ（利用者側・オーナー側）：`demo/index.html`

Google UXデザイン プロフェッショナル認定の修了プロジェクトとして実施したユーザビリティテストと、その結果をもとにした再設計をまとめています。デモの店舗はすべて架空のサンプルです。

## ケーススタディの文章を直すとき（編集モード）

1. https://koukou150922.github.io/vibelle/?edit を開く
2. 直したい文字を押して書き換える
   - Enter：次の段落を追加（Shift+Enterは段落内の改行）
   - 段落や行を選ぶと、下のバーに「＋ 追加」「削除」「↑」「↓」が出る
   - 保存していない変更は、その端末に下書きとして自動で残る
3. 「保存して公開」を押す。1〜2分でサイトに反映される

最初の1回だけ、保存用の鍵（GitHubのfine-grained personal access token）を作って「鍵の設定」に貼る。

- 作成ページ：https://github.com/settings/personal-access-tokens/new
- Repository access：Only select repositories → `vibelle`
- Permissions：Contents → Read and write
- 期限は90日などにして、切れたら作り直す

鍵はブラウザの中にだけ保存され、GitHub以外には送られない。編集の仕組みは `editor.js`。動くデモの中の文章は編集モードの対象外。
