# AI講座プラットフォーム（試作品）

プレゼン資料（PowerPointをPDFにしたもの）で学べる、講座サイトの試作品です。

- 講座一覧 → 講座の説明 → 章ごとのPDF閲覧、の3画面
- 会員登録なし。誰でも閲覧できます
- PDFはサイト上でページをめくって読む形（保存ボタンなし）
- パソコンとスマホの両方に対応

仕様書: https://claude.ai/artifact/GKoP5kA6K2hFXPwY3ChuKR

## しくみ

ビルド不要の静的サイトです。HTML・CSS・JavaScriptと、講座データ（JSON）とPDFだけでできています。
PDFの表示には [PDF.js](https://mozilla.github.io/pdf.js/) 3.11.174 を `assets/vendor/pdfjs/` に同梱しています。

```
index.html               画面の土台
assets/app.js            画面の切り替えとPDF表示
assets/styles.css        見た目
assets/vendor/pdfjs/     PDF.js（Apache-2.0）
courses/courses.json     サイト名と講座の一覧
courses/<講座ID>/        講座ごとの画像とPDF
```

## 手元で見る

```sh
python3 -m http.server 8000
# ブラウザで http://localhost:8000 を開く
```

（`index.html` を直接ダブルクリックして開くと、ブラウザの制限でPDFが読み込めません）

## 講座を追加する

1. `courses/<講座ID>/` フォルダを作り、表紙画像（16:9推奨）と章ごとのPDFを入れる
2. `courses/courses.json` の `courses` に1件追加する

```json
{
  "id": "講座ID（半角英数とハイフン）",
  "title": "講座のタイトル",
  "summary": "一覧に出す短い説明",
  "image": "cover.png",
  "description": ["説明文の段落1", "段落2"],
  "audience": ["こんな人におすすめ1", "2"],
  "outcomes": ["学べること1", "2", "3"],
  "chapters": [
    { "title": "第1章のタイトル", "file": "ch01.pdf" }
  ]
}
```

`courses/ai-basics/` は動作確認用の見本講座です。本物の講座を入れたら削除してください。

## 注意

- 保存ボタンは出しませんが、詳しい人がPDFを保存するのを完全に防ぐことはできません。
- 会員登録がないため、サイトのアドレスを知っている人は誰でも資料を見られます。
