# 出面帳（でめんちょう）

日雇いの作業者が、自分の出勤日と日当を記録して、依頼主に渡す出面帳を印刷・PDF 保存するための道具です。
建設・農作業などの手伝いを想定しています。

- カレンダーをタップ：未選択 → 一日 → 半日 → 解除
- 日ごとに現場名（空欄は既定の現場名）
- 日当から出勤日数・合計支払額を計算（半日は日当の半分を円未満切り捨て）
- 出面帳（明細・確認印欄）を印刷 / PDF 保存。表示中の月の分を作る
- 控えの書き出し・読み込み（JSON）
- ホーム画面に追加でき、一度開いた端末なら電波がなくても起動できる

公開先: https://demenchou.tomu-ai.dev

## データ

記録はブラウザの localStorage（`demenchou_v3`）にだけ保存し、どこにも送りません。
保存場所はアドレスごとに分かれるので、**公開アドレスは変えない**（変えると利用者の記録が見えなくなる）。

## 構成

`public/` の静的ファイルを Cloudflare Workers（静的アセットのみ・プログラムなし）で配信します。

- `public/index.html` 画面と CSS
- `public/app.js` 処理（CSP の `script-src 'self'` のため、ページ内スクリプトや `onclick` は使わない）
- `public/sw.js` Service Worker（ネットワーク優先、つながらないときだけキャッシュから返す）
- `public/manifest.webmanifest`・`public/icons/` PWA の設定とアイコン（`tools/make_icons.py` で作り直せる）
- `public/_headers` セキュリティヘッダー（CSP など）
- `wrangler.jsonc` 入口は `demenchou.tomu-ai.dev` のみ（workers.dev / Preview URL は無効）

## ローカルで動かす

```
npm install
npm run dev
```

デプロイは `npx wrangler deploy`。

## ライセンス

MIT（[LICENSE](LICENSE)）
