# 猫じろう / TSUKASA

歴史・企業・身近な製品の仕組みを調べた記事と、それを探せる検索・掲示板・音楽のサイト群。
追加費用ゼロ、自宅PCの常時稼働なし、読者端末の負担を軽く、を条件に一人で制作・運営しています。

- 総合トップ: https://algy-design99.github.io/nekojiro/
- 猫じろう調査室: https://algy-design99.github.io/nekojiro/research/
- 猫じろう掲示板: https://algy-design99.github.io/nekojiro/board/
- TSUKASA MUSIC: https://algy-design99.github.io/nekojiro/music/
- 制作実績・問い合わせ: https://algy-design99.github.io/nekojiro/portfolio/
- ライブドア版: https://animer0n.blog.jp/ ／ note: https://note.com/anim3r0n

## 構成

| 場所 | 役割 |
|---|---|
| `content/` | 記事原稿の正本（JSON）。公開HTMLは生成物なので直接編集しない |
| `scripts/content-build.py` | 原稿から公開ページ・索引・sitemapを生成 |
| `worker/search/` | 調査室検索（意味検索＋関連記事の学習） |
| `worker/boardfind/` | 掲示板検索 |
| `worker/board/` | 掲示板の自動スレ立て・投稿 |
| `worker/music/` | TSUKASA MUSICのカタログ探索・検索 |
| `scripts/watchdog.mjs` | 日次監視。異常だけIssue化し、復旧で自動クローズ |
| `scripts/asset-ledger.mjs` | 記事資産から企業候補台帳・動画候補・バックアップ対象を生成 |
| `site-income.js` / `site-contact.js` | 全サイト共通の計測・導線（検索原文は送らない） |

生成物（公開HTML/JSON、`research/` 配下の索引など）を直接直すと次回ビルドで上書きされます。
修正は原稿・テンプレート・生成スクリプト側へ入れてください。

## データと保全

計測イベント、検索集計、関連記事学習の保持期間と活用手順、バックアップ対象と復旧手順は
`admin/DATA-ASSETS.md` にまとめています。トークン類の本体はリポジトリに置かず、
名前・期限・更新手順だけを `admin/token-expiry.json` で管理します。

## 権利表示

記事・画像・サイトの文章とデザインの著作権は猫じろう（TSUKASA）に帰属します。
引用の範囲を超える転載・複製・商用利用は、事前の許可なく行わないでください。
記事中で言及する企業名・製品名・商標は、各権利者に帰属します。
出典としてリンクした外部サイトの内容は、各サイトの権利者に帰属します。
