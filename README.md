# YUINOVA TYPING TEST

外部API・サーバー・ビルド処理を使わない、完全クライアントサイドのローマ字タイピングテストです。

## 起動

`index.html` を主要ブラウザで開くだけで動作します。ローカルサーバーを使う場合は、このフォルダで次を実行します。

```sh
python3 -m http.server 4173
```

その後 `http://localhost:4173` を開きます。

## 調整箇所

- テスト問題数・採点の重み・ランク境界: `config.js`
- 出題文と許容するローマ字表記: `data.js`
- 公式サイトURL: `config.js` の `officialUrl`
- マスコット・ロゴ: `assets/mascot-shimaenaga.png`, `assets/logo-yuinova.png`

履歴は同一ブラウザの `localStorage` に最大30件保存されます。
