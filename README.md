# Kindle Bookshelf exporter

amazon.co.jp の Kindle 本の一覧と Kindle Unlimited の利用履歴を、CSV / JSON でダウンロードするブラウザ拡張機能です。

このリポジトリは [YujiSoftware/kindle_bookshelf_exporter](https://github.com/YujiSoftware/kindle_bookshelf_exporter) のフォークです。元の拡張機能に次の変更を加えています。

- Kindle Unlimited の利用履歴 (タイトル、著者、利用開始日、利用状況、ASIN) のエクスポート (CSV / JSON / ブクログ形式)
- CSV の日付を `YYYY-MM-DD` 形式で出力 (元の拡張機能は `2026年12月1日` のような日本語表記)
- 拡張機能のアイコンから、Kindle と Kindle Unlimited のどちらのページを開くかを選べるポップアップ

## できること

| 対象 | 形式 | 内容 |
|---|---|---|
| Kindle 本 (購入済み) | CSV | タイトル、著者、購入日、読書状況、ASIN |
| Kindle 本 (購入済み) | JSON | 上記に加えて表紙画像の URL |
| Kindle 本 (購入済み) | ブクログ形式 | [ブクログ](https://booklog.jp/) の一括登録に使える Shift-JIS の CSV |
| Kindle Unlimited | CSV / JSON | タイトル、著者、利用開始日、利用状況 (利用中 / 利用終了済み)、ASIN |
| Kindle Unlimited | ブクログ形式 | 利用開始日を登録日時にし、利用終了済みを「読み終わった」、利用中を「積読」にした CSV |

CSV は BOM 付き UTF-8 なので、Excel でそのまま開けます。

## インストール

このフォークはストアに公開していないので、ソースから読み込みます。

1. このリポジトリをクローンするか、ZIP でダウンロードして展開します。
2. Chrome で `chrome://extensions` を開きます。
3. 右上の「デベロッパー モード」をオンにします。
4. 「パッケージ化されていない拡張機能を読み込む」を押して、このリポジトリのフォルダを選びます。

Kindle Unlimited 対応と日付形式の変更が不要な場合は、元の拡張機能をストアから入れられます。

- [Kindle bookshelf exporter - Chrome Web Store](https://chrome.google.com/webstore/detail/kindle-bookshelf-exporter/olimpmeljimffgjonlpmiaebaonnegdp?hl=ja)
- [Kindle bookshelf exporter – Firefox ADD-ONS](https://addons.mozilla.org/ja/firefox/addon/kindle-bookshelf-exporter/)

## 使い方

事前に amazon.co.jp にログインしておいてください。

1. ツールバーの拡張機能アイコンを押して、「Kindle」か「Kindle Unlimited」を選びます。

   ![ポップアップ](docs/popup.png)

2. 新しいタブで Amazon のページが開き、ダウンロード用のダイアログが表示されます。
3. 形式のボタンを押すと一覧の取得が始まり、終わるとファイルがダウンロードされます。

### Kindle 本

「コンテンツと端末の管理」の本の一覧 (`/hz/mycd/digital-console/contentlist/booksAll/`) から、購入済みの本を 100 冊ずつ取得します。ファイル名は `kindle.csv` / `kindle.json` です。

![Kindle 本のダイアログ](docs/dialog-kindle.png)

### Kindle Unlimited

Kindle Unlimited のページ (`/gp/kindle/ku/ku_central`) を下までスクロールしながら、表示された本を集めます。新しい本が出てこなくなるまで約 2 秒ごとにスクロールするので、冊数が多いと時間がかかります。取得中はタブを閉じないでください。ファイル名は `kindle_unlimited.csv` / `kindle_unlimited.json`、ブクログ形式は `kindle_unlimited_booklog.csv` です。

![Kindle Unlimited のダイアログ](docs/dialog-ku.png)

## 出力例

`kindle.csv`

```csv
"title","authors","date","status","asin"
"本のタイトル","著者名","2026-12-01","READ","B0XXXXXXXX"
"別の本のタイトル","著者名","2026-11-20","UNKNOWN","B0YYYYYYYY"
```

`status` は Amazon 側の読書状況で、既読は `READ`、それ以外は `UNKNOWN` です。

`kindle_unlimited.csv`

```csv
"title","authors","loanStartDate","status","asin"
"本のタイトル","著者名","2026-12-16","利用中","B0XXXXXXXX"
"別の本のタイトル","著者名","2026-11-07","利用終了済み","B0YYYYYYYY"
```

## 注意

- amazon.co.jp 専用です。
- Amazon のページ構成や内部 API が変わると動かなくなることがあります。特に Kindle Unlimited はページの表示内容から読み取っているので、画面の変更の影響を受けます。

## License

[MIT License](LICENSE)。元の拡張機能の著作権表示を引き継いでいます。

## Icon

[Bookshelf - Free education icons](https://www.flaticon.com/free-icon/bookshelf_1703124)
