# データ資産・自動化・保全 台帳

2026-12-22 時点の確認に基づく。原則: 追加費用ゼロ、検索原文と投稿内容は
計測・集計に送らない、率には必ず分母を付ける、未計測と実績ゼロを区別する。

## 1. 蓄積データと保持期間

| データ | 場所 | 保持 | 活用 |
|---|---|---|---|
| GA4イベント | GA4プロパティ「猫じろう ウェブサイト」 | 14か月 | 週次の流入・回遊・問い合わせ比較。統計基準日は2026-12-20（計測漏れ修正日）で、それ以前と単純比較しない |
| 検索集計 search_stats | 検索Worker Durable Object | 400日 | 意味検索/切替の28日集計を `/health` の `search28` で公開し、watchdog日次サマリに記録 |
| 関連記事学習 reading | 検索Worker Durable Object | 89日 | 表示・クリック・到達・読了から順位入替を判定（`worker/search/adaptive.mjs`）。28日集計は `/health` の `related` で公開。記事別の詳細は署名付き `/reading-report` のみ |
| 掲示板活動 board_activity | 掲示板検索Worker | 28日 | スレ立て間隔と未閲覧率の判定 |
| 記事原稿 | `content/*.json` | Git履歴 | 企業候補台帳・動画候補の生成元（`scripts/asset-ledger.mjs`） |
| 音楽カタログ | `worker/music/*.json` | Git履歴 | 探索のたびに増える。曲数・歌手の広がりを週次で確認 |

Singapore等の自動アクセスは人間流入の分母から切り分けて見る（GA4側で削除はしない）。

## 2. GA4イベント辞書（現行）

- 閲覧: `page_view`（明示送信1件のみ）/ `service_page_view` / `contact_page_view` /
  `comparison_guide_view` / `comparison_article_view`（`site_section`・`entry_source` 付き）
- 検索: `site_search`（`search_box` のみ。検索語は送らない）
- 回遊: `related_article_click` / `journey_click` / `guide_click` / `thread_link_click`
- 外部・収益: `outbound_click`（`link_domain`）/ `affiliate_click` /
  `amazon_product_click` / `service_marketplace_click` / `house_ad_click` / `product_offer_view`
- 掲示板: `bbs_post_submit` / `thread_last_reply_reached` / `thread_comments_reached` /
  `thread_comment_input_start`
- 共有・問い合わせ: `share_click`（`method` のみ）/ `contact_intent_click` / `contact_form_open`

管理画面側の注意: 拡張計測の「ページビュー」と「サイト内検索」はオフのままにする
（オンだと明示送信と二重になり、検索語を含むURLが送られる経路になる）。
確認アクセスは `?neko_measure=off` を付け、共有用リンクには残さない。

## 3. 自動化の棚卸し（GitHub Actions）

- 記事公開: `content-publish.yml`（main pushで生成→Pages配信。配信物から
  `worker/` `_admin-ui/` を除外済み。`admin/` `scripts/` `content/` も
  公開ページからは参照されていないため除外が望ましいが、workflow変更は
  管理者作業として分離している。rsyncのexcludeへ3つ足すだけ）
- 検索更新: `semantic-check.yml`（公開完了後に検索Workerを再デプロイ）
- 音楽探索・音楽検索・掲示板検索索引・掲示板投稿デプロイ: 各workflow
- ニュース更新: 速報/シグナル/経済を5〜10分間隔で更新
- 日次監視: `watchdog.yml`（毎日05:30 JST。公開ページ死活、Worker health、
  無料枠80%接近、ニュース鮮度、気象、トークン期限、検索・関連の28日集計）
- 品質: `research-quality.yml` / `audit-comparison-offers.yml`

監視間隔の短縮（例: 6時間ごと）は無料枠に影響しないが、workflowのcron変更は
管理者判断として分離している。決まったらcron1行の変更で済む。

## 4. バックアップと復旧

`node scripts/asset-ledger.mjs backup` で対象と規模を出力する。

- リポジトリ内はGitHubが正本。cloneがそのままバックアップになる。
  公開サイトはmainから再生成できる（`content-publish.yml`）。
- リポジトリ外で消えると戻らないもの:
  - Cloudflare Durable Objects（掲示板本文・関連学習・検索集計・掲示板活動）。
    掲示板の公開スレは `content/board/` とカタログにも残るが、学習・集計の
    生データはWorker内のみ。集計値はwatchdog日次サマリに28日分が記録される。
  - GA4の設定と過去データ（保持14か月。必要な期間は管理画面からエクスポート）。
  - ライブドアブログ / note / FC2 の原稿・テンプレート。
  - 動画の素材・台詞起こし・数値照合メモ。
- トークンは本体を記録しない。期限と更新手順は `admin/token-expiry.json`。
  現在3件とも期限未確認のため、管理画面で確認できた日付だけを登録する。

## 5. 企業リストと動画シリーズ化

- `node scripts/asset-ledger.mjs companies > companies.csv`
  記事が出典として引いた企業・団体ドメインを、引用記事数と最新記事付きで台帳化する。
  送信前に公式窓口の確認と製品固有の質問1つを人手で埋める。自動送信はしない。
- `node scripts/asset-ledger.mjs videos [制作済みリスト] > video-queue.md`
  問い型・数値・仕組み・季節性で採点した動画候補キュー。数値は出典照合が済むまで
  制作に入らない。投稿先・公開日は既存の予約と調整する。

## 6. 権利・商標・ドメイン（判断待ちを含む）

- 著作権表示は `README.md` に明記済み。LICENSEは付けていない（権利留保）。
  制作物の再利用を許す場合は、範囲を決めてからライセンスを追加する。
- 「猫じろう」「TSUKASA」の商標出願は費用が発生するため未実施。
  仕事・収益が伸びた段階で、区分（記事・動画・Web制作）を絞って判断する。
- 独自ドメインは未取得（費用発生のため判断待ち）。取得すると
  ドメイン直下の `robots.txt` でsitemapを宣言でき、サイト間計測の統一、
  企業向けの信頼性、移転時のURL維持が得られる。現行のGitHub Pages
  プロジェクトサイトでは `robots.txt` を置いてもクローラーは読まないため、
  置いていない。sitemap自体は `sitemap-index.xml` から調査室・掲示板分を
  辿れる状態を維持する。
