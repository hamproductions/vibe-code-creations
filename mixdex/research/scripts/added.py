"""MIXes that are not in the memo MIXDEX started from. This file holds their words; seed.py turns them into the text the app reads.

A line is written as it is called, and is two bars long: the 音質派 memo breaks its lines like that, and captioned recordings agree.
Every block is 表示|カナ. A line starts with its kind: W for single words, one behind each other beat, L for sentences that share the line.
"""
import json
import math
from pathlib import Path

from derived import closed, heads, opening, slot, word
from parts import lead

MEMO = "https://xn--nzwp98desh.com/post/2023/03/14/9725/"
LANGUAGES = "https://xn--nzwp98desh.com/post/2023/02/08/8013/"
ESD = "https://xn--nzwp98desh.com/post/2018/02/06/70/"
OWN = "https://xn--nzwp98desh.com/post/2019/05/09/2381/"
MIDDLE = "https://xn--nzwp98desh.com/post/2023/05/17/9911/"
RARE = "https://www.youtube.com/watch?v=tsUpK4dIJDA"
UTAGE = "https://www.youtube.com/watch?v=jMrs0-L-X9A"

# slug: (English name, 日本語名, category, start, lines, ending, source)
ADDED = {
    "shunryu": ("LINE wo Yaranai Shunryu", "LINEをやらない俊龍", "Theme", "", """W L|エル I|アイ N|エヌ E|イー
L LINEをやらない|ラインオヤラナイ 👏|+ 俊龍|シュンリュー""", "", "https://xn--nzwp98desh.com/post/2024/07/24/11095/"),
    "kahen-waipa": ("Kahen 3-Ren (Waipa Cancel)", "可変3連（ワイパーキャンセル）", "Advanced", "", """L 人造|ジンゾー ファイヤ|ファイヤ ファイボ|ファイボ ワイパー|ワイパー
L タイガー|タイガー タイガー|タイガー タタタタ|タタタタ タイガー|タイガー
L チャペアペカラキナ|チャペアペカラキナ チャペアペカラキナ|チャペアペカラキナ
L ミョーホントゥスケ|ミョーホントゥスケ 👏|+ ワイパー|ワイパー
L 👏|+ ワイパー|ワイパー 👏|+ ワイパー|ワイパー
L いやいやいやいや|イヤイヤイヤイヤ 👏|+ ワイパー|ワイパー
L 👏|+ ワイパー|ワイパー 👏|+ ワイパー|ワイパー
L 人造|ジンゾー 繊維|センイ イェッ|イェッ ワイパー|ワイパー""", "", "https://xn--nzwp98desh.com/post/2018/08/22/1304/"),
    "aishiteru": ("Imifu Aishiteru", "意味不愛してる", "Basic", "", """L あ|ア あ|ア あ|ア あ|ア
L あ|ア あ|ア 愛してる|アイシテル
L あいあいあいあい|アイアイアイアイ 愛してるからの|アイシテルカラノ
L あいあいあいあい|アイアイアイアイ 愛してる|アイシテル""", "", "https://xn--nzwp98desh.com/post/2022/12/30/7515/"),
    "german-cancel": ("German Cancel Italian", "ドイツキャンセル裏ドイツキャンセルイタリア", "Language Variant", "ゲーエンヴィアー|ゲーエンヴィアー", """W ティーガー|ティーガー フォイエル|フォイエル クンスト|クンスト フィーバー|フィーバー
L ゲーエンヴィアー|ゲーエンヴィアー
W ティーガー|ティーガー フォイエル|フォイエル クンスト|クンスト フィーバー|フィーバー
L アンディアモ|アンディアモ
W ティーグレ|ティーグレ フォーコ|フォーコ レプリカンテ|レプリカンテ フィーブラ|フィーブラ
W バロンバーロ|バロンバーロ ヴィブラメント|ヴィブラメント テクノボラーレ|テクノボラーレ""", "W アストラッツィオーネ|アストラッツィオーネ", "https://xn--nzwp98desh.com/post/2022/11/29/7037/"),
    "anime": ("Imifu Anime", "意味不アニメ", "Basic", "アニメ|アニメ", """L アニアニアニアニアニ|アニアニアニアニアニ アニメ|アニメ
L アニアニアニアニアニ|アニアニアニアニアニ アニメ|アニメ""", "", "https://xn--nzwp98desh.com/post/2025/12/31/11919/"),
    "danson": ("Danson MIX", "ダンソンMIX", "Theme", "", """L ダンソン|ダンソン フィーザキー|フィーザキー ドゥーザ|ドゥーザ ディーサーザ|ディーサーザ コンサ|コンサ
L ダンソン|ダンソン フィーザキー|フィーザキー ドゥーザ|ドゥーザ ディーサーザ|ディーサーザ コンサ|コンサ
L ダンソン|ダンソン フィーザキー|フィーザキー ドゥーザ|ドゥーザ ディーサーザ|ディーサーザ コンサ|コンサ""", "", ESD),
    "shuzo": ("Shuzo Koujou", "修造口上", "Koujou", "", """L がんばれがんばれ|ガンバレガンバレ できるできる|デキルデキル
L ダメダメダメダメ|ダメダメダメダメ 諦めちゃ|アキラメチャ
L ○○に|オシニ 命を懸ける|イノチオカケル
L そう、俺に|ソーオレニ ついてこい|ツイテコイ
L 世間はさぁ|セケンワサー 冷てぇよ|ツメテーヨ
L でも分かって|デモワカッテ くれる人はいる|クレルヒトワイル
L Don't|ドン worry|ウォーリー be|ビー happy|ハッピー
L 今日からお前は|キョーカラオマエワ 富士山だ|フジサンダ""", "", "https://taiyoro.hatenablog.com/entry/2020/04/15/183000"),
    "donguri": ("Donguri Takeshi MIX", "どんぐりたけしMIX", "Theme", "バーミヤン|バーミヤン", """L C3PO|シースリーピーオー RTD2|アールティーディーツー
L DTKC|ディーティーケーシー どんぐりたけし|ドングリタケシ""", "", "https://xn--nzwp98desh.com/post/2022/12/30/7502/"),
    "kanjo": ("Kanjo Bugyo MIX", "勘定奉行MIX", "Theme", "", """L ぐーちょきぱー|グーチョキパー ぐーちょきぱー|グーチョキパー
L 何作ろう|ナニツクロー 何作ろう|ナニツクロー
L 右手はパーで|ミギテワパーデ 左手もパーで|ヒダリテモパーデ
L 勘定奉行に|カンジョーブギョーニ お任せあれぃ|オマカセアレー""", "", "https://xn--nzwp98desh.com/post/2018/08/24/1321/"),
    "sanrio": ("Sanrio MIX", "サンリオMIX", "Theme", "", """W キキ|キキ ララ|ララ クロミ|クロミ
L シナモン|シナモン ばつ丸|バツマル ハローキティ|ハローキティ
L ケロッピー|ケロッピー マイメロディ|マイメロディ
L どんじゃらほいって|ドンジャラホイッテ 知ってる？|シッテル
L みんな大好き|ミンナダイスキ ポムポムプリン|ポムポムプリン""", "", "https://www.youtube.com/watch?v=5CjtkKPXhjs"),
    "french": ("French MIX", "フランス語MIX", "Language Variant", "セバルティ|セバルティ", """W ティガ|ティガ フー|フー シベー|シベー フィーヴァ|フィーヴァ
W プロンジャー|プロンジャー ビブハッション|ビブハッション フィーヴォーシミーク|フィーヴォーシミーク""", "W ヴォレ|ヴォレ シュプリーミー|シュプリーミー", LANGUAGES),
    "densha": ("Densha MIX", "ﾃﾞﾝｼｬMIX", "Theme", "", """L 丸い緑の|マルイミドリノ 山手線|ヤマノテセン
L 真ん中通るは|マンナカトールワ 中央線|チューオーセン
L 隣の黄色い|トナリノキイロイ 総武線|ソーブセン
L 水色京浜|ミズイロケーヒン 東北線|トーホクセン
L 福島東京|フクシマトーキョー 常磐線|ジョーバンセン
L 埼玉東京|サイタマトーキョー 埼京線|サイキョーセン
L 川崎立川|カワサキタチカワ 南武線|ナンブセン
L みんな一緒に|ミンナイッショニ 乗り込んで|ノリコンデ""", "L 出発進行|シュッパツシンコー レッツゴー|レッツゴー", MEMO),
    "world-peace": ("World Peace MIX", "世界平和MIX", "Theme", "", """L ワ|ワ ワ|ワ ワ|ワ ワ|ワ
L ワ|ワ ワ|ワ ワールドピース|ワールドピース
W 祈り|イノリ 仏|ホトケ 非核化|ヒカクカ 道徳|ドートク
L 慈善活動|ジゼンカツドー ダライ・ラマ|ダライラマ""", "", MEMO),
    "tsunagari": ("Tsunagari Tiger", "繋がりタイガー", "Advanced", "", """L 繋がりたい|ツナガリタイ 繋がりたい|ツナガリタイ
L やっぱり○○と|ヤッパリオシト 繋がりたい|ツナガリタイ
L 繋がりたい|ツナガリタイ 繋がりたい|ツナガリタイ
L 繋がりたいから|ツナガリタイカラ 繋がりタイガー|ツナガリタイガー
W ファイヤー|ファイヤー サイバー|サイバー ファイバー|ファイバー ダイバー|ダイバー
W バイバー|バイバー ジャージャー|ジャージャー ファイボ|ファイボ
W インジョ|インジョ ジャスパー|ジャスパー ビブラル|ビブラル 化繊|カセン
W イェッ|イェッ ナルダ|ナルダ ファボリアスター|ファボリアスター""", "", OWN),
    "nittaidai": ("Nittaidai MIX", "日体大MIX", "Theme", "", """L ハイハイハイハイ|ハイハイハイハイ ハイハイハイハイ|ハイハイハイハイ
L レッツゴー|レッツゴー 日体大|ニッタイダイ
L 日体大|ニッタイダイ 日体大|ニッタイダイ 日体大|ニッタイダイ ウッ|ウッ
L 日体大|ニッタイダイ 日体大|ニッタイダイ 日体大|ニッタイダイ ウッ|ウッ
L 日体大|ニッタイダイ 日体大|ニッタイダイ 日体大|ニッタイダイ ウッ|ウッ
L レッツゴー|レッツゴー 日体大|ニッタイダイ""", "", "https://xn--nzwp98desh.com/post/2020/05/23/4015/"),
    "punpuku": ("Punpuku Samurai", "ぷんぷく侍", "Theme", "", """L ぷんぷく侍|プンプクザムライ どっち行く|ドッチイク
L ぷんぷく侍|プンプクザムライ どっち行く|ドッチイク
L ぷんぷく侍|プンプクザムライ どっち行く|ドッチイク
L ぷんぷく侍|プンプクザムライ サークルK|サークルケー""", "", MEMO),
    "wakage": ("Wakage no Itari", "若気の至り", "Theme", "若気の至りが始まるよ|ワカゲノイタリガハジマルヨ", """L 若気の至りと|ワカゲノイタリト 言わんばかりの|イワンバカリノ
L 元気よさ|ゲンキヨサ アーイ|アーイ""", "", "https://www.youtube.com/watch?v=jwaF4Vg4tKY"),
    "pokemon": ("Pokemon Koujou", "ポケモン口上", "Koujou", "", """L 言いたいことが|イイタイコトガ あるんだよ|アルンダヨ
L ポケモンの|ポケモンノ 名前|ナマエー
W ピカチュウ|ピカチュー カイリュー|カイリュー ヤドラン|ヤドラン ピジョン|ピジョン
W コダック|コダック コラッタ|コラッタ ズバット|ズバット ギャロップ|ギャロップ
W サンダース|サンダース メノクラゲ|メノクラゲ パウワウ|パウワウ カラカラ|カラカラ
W タマタマ|タマタマ ガラガラ|ガラガラ フシギダネ|フシギダネ
W アーボ|アーボ イーブイ|イーブイ ウツドン|ウツドン エレブー|エレブー
W カビゴン|カビゴン カブト|カブト サイドン|サイドン ジュゴン|ジュゴン
L オーコー|オーコー リーザールー|リーザールー""", "", RARE),
    "rocket": ("Rocket-dan Koujou", "ロケット団口上", "Koujou", "", """L なんだかんだと|ナンダカンダト 聞かれたら|キカレタラ
L 答えてあげるが|コタエテアゲルガ 世の情け|ヨノナサケ
L 世界の平和を|セカイノヘーワオ 守るため|マモルタメ
L わーすた|ワースタ わーすた|ワースタ World|ワールド Standard|スタンダード""", "", RARE),
    "gachikoi-aiueo": ("Gachikoi A-I-U-E-O", "ガチ恋あいうえお", "Koujou", "", """L 言いたい事が|イイタイコトガ あいうえお|アイウエオ
L やっぱり○○は|ヤッパリオシワ かきくけこ|カキクケコ
L 好き好き大好き|スキスキダイスキ さしすせそ|サシスセソ
L やっと見つけた|ヤットミツケタ たちつてと|タチツテト
L 俺が生まれて|オレガウマレテ なにぬねの|ナニヌネノ
L それは○○と|ソレワオシト はひふへほ|ハヒフヘホ
L 俺と一緒に|オレトイッショニ まみむめも|マミムメモ
L 世界で一番|セカイデイチバン やーゆーよ|ヤーユーヨ""", "L らー|ラー りー|リー るー|ルー れー|レー\nL ろー|ロー", RARE),
    "kome": ("Rice MIX", "米MIX", "Theme", "", """L まいまいまいまい|マイマイマイマイ 日本米|ニホンマイ
L 白米玄米|ハクマイゲンマイ 金芽米|キンメマイ
L コシヒカリ|コシヒカリ コシヒカリ|コシヒカリ
L ○○に|オシニ ひとめぼれ|ヒトメボレ""", "", "https://xn--nzwp98desh.com/post/2019/07/06/2447/"),
    "epyon": ("Gundam Epyon Club", "ガンダムエピオン部", "Theme", "はいせーの|ハイセーノ", """L ガンダムエピオン|ガンダムエピオン ガンダムエピオン|ガンダムエピオン
L ガンダムエピオン|ガンダムエピオン ガンダムエピオン|ガンダムエピオン""", "", "https://xn--nzwp98desh.com/post/2023/01/18/7534/"),
    "aiai": ("Imifu Aiai", "意味不アイアイ", "Basic", "上原|ウエハラ", """L あいあいあいあいあい|アイアイアイアイアイ もう一回|モーイッカイ
L あいあいあいあい|アイアイアイアイ あいあいあいあい|アイアイアイアイ""", "", "https://xn--nzwp98desh.com/post/2020/03/06/3451/"),
    "nerune": ("Nerunerunerune MIX", "ねるねるねるねMIX", "Theme", "", """L ねるねるねるねる|ネルネルネルネル ねるねるねるねる|ネルネルネルネル
L ねるねるねるねる|ネルネルネルネル ねーるーねー|ネールーネー
L ねればねるほど|ネレバネルホド 色が変わって|イロガカワッテ
L 👏|+ うまい|ウマイ テーレッテレー|テーレッテレー""", "", MEMO),
    "tenchou": ("Tenchou MIX", "転調MIX", "Theme", "", """L て|テ て|テ て|テ て|テ
L て|テ て|テ 転調するぞ|テンチョースルゾ
W 転調|テンチョー 転調|テンチョー 転調|テンチョー 転調|テンチョー
W 転調|テンチョー 転調|テンチョー 転調するぞ|テンチョースルゾ""", "", "https://xn--nzwp98desh.com/post/2024/12/14/11468/"),
    "yami": ("Yami MIX", "闇MIX", "Advanced", "", """W ライガー|ライガー ファイター|ファイター サイダー|サイダー ファインダー|ファインダー
W ドライバー|ドライバー ベイベー|ベイベー ジャッジャー|ジャッジャー""", "W バリボー|バリボー ストライパー|ストライパー", MIDDLE),
    "spanish-koujou": ("Spanish Koujou", "スペイン口上", "Koujou", "", """L 言いたいことが|イイタイコトガ ティグレ|ティグレ フェゴ|フェゴ
L やっぱり君は|ヤッパリキミワ シベル|シベル フィブラ|フィブラ
L ブゾブゾビブラル|ブゾブゾビブラル やっぱブゾ|ヤッパブゾ
L やっと見つけた|ヤットミツケタ 👏|+ ヘルセイ|ヘルセイ
L 俺が生まれた|オレガウマレタ シーレナ|シーレナ
W ディオサ|ディオサ ナビダ|ナビダ レノ|レノ アンヘル|アンヘル
L セニシエンタ|セニシエンタ エスパンシオン|エスパンシオン
L パイースデラス|パイースデラス マラビージャス|マラビージャス""", "", OWN),
    "nihonshu": ("Sake MIX", "日本酒MIX", "Theme", "ちょっといいとこ見てみたい|チョットイイトコミテミタイ", """W 新政|アラマサ 黒龍|コクリュー 久保田|クボタ 獺祭|ダッサイ
L 十四代|ジューヨンダイ 八海山|ハッカイサン
W 菊水|キクスイ 田酒|デンシュ 越乃寒梅|コシノカンバイ""", "", OWN),
    "iro": ("Color MIX", "色MIX", "Koujou", "", """L 俺を○○で|オレオオシデ 汚してよ|ヨゴシテヨ
L ○○の色に|オシノイロニ 染まりたい|ソマリタイ
L あの色この色|アノイロコノイロ どんな色|ドンナイロ
L 名前も知らない|ナマエモシラナイ 色だけど|イロダケド
L 空色夏色|ソライロナツイロ 夢色君色|ユメイロキミイロ
L やっぱり俺は|ヤッパリオレワ ○○色|オシイロ""", "", OWN),
    "portuguese": ("Portuguese MIX", "ポルトガル語MIX", "Language Variant", "バーモスガレーラ|バーモスガレーラ", """W ディグル|ディグル フォーグ|フォーグ アルティフィシャル|アルティフィシャル フィブラ|フィブラ
W ペスカドーラ|ペスカドーラ ヴィブラサオ|ヴィブラサオ アルゴダオ|アルゴダオ""", "W ヴォアル|ヴォアル エクスクルイル|エクスクルイル", LANGUAGES),
    "latin": ("Latin MIX", "ラテン語MIX", "Language Variant", "アヴェーモス|アヴェーモス", """W ティグリス|ティグリス イグニス|イグニス アーティフィシャル|アーティフィシャル フィブラ|フィブラ
W ウーリナトレ|ウーリナトレ ヴィブラティオニス|ヴィブラティオニス サッキャルム|サッキャルム""", "W ヴォラ|ヴォラ エリモティオネ|エリモティオネ", LANGUAGES),
    "hamu": ("Hamu MIX", "ハム語MIX", "Theme", "しゃーいくでちゅ|シャーイクデチュ", """W あたっちゅ|アタッチュ もぐちゅ|モグチュ やーノン|ヤーノン ぷりちゅー|プリチュー
W でりちゅ|デリチュ すかぴー|スカピー はむはー|ハムハー""", "", LANGUAGES),
    "kankokugo": ("Korean MIX (Kankokugo)", "韓国語MIX", "Language Variant", "チャカダー|チャカダー", """W ホラニ|ホラニ ファヨム|ファヨム チョンジャ|チョンジャ ソミュ|ソミュ
W チャムス|チャムス チンドン|チンドン ヨンチャー|ヨンチャー""", "", LANGUAGES),
    "sanskrit": ("Sanskrit MIX", "サンスクリット語MIX", "Language Variant", "イダニムエチー|イダニムエチー", """W ビャラー|ビャラー アグニ|アグニ カートリマ|カートリマ ストラ|ストラ
W ジャラマグナ|ジャラマグナ ケタナ|ケタナ ヴィディアイラー|ヴィディアイラー""", "", ESD),
    "standard-ura": ("Standard MIX (Ura)", "裏スタンダード", "Language Variant", "", """W タイガー|タイガー ファイヤー|ファイヤー サイバー|サイバー ファイバー|ファイバー
W ダイバー|ダイバー バイバー|バイバー ジャージャー|ジャージャー
W ファイボ|ファイボ ゴッデス|ゴッデス クリスマス|クリスマス レインディア|レインディア
W エンジェル|エンジェル シンデレラ|シンデレラ エクスパンション|エクスパンション""", "", MEMO),
    "standard-3": ("Standard MIX (3-ren)", "スタンダード3連", "Language Variant", "", """W タイガー|タイガー ファイヤー|ファイヤー サイバー|サイバー ファイバー|ファイバー
W ダイバー|ダイバー バイバー|バイバー ジャージャー|ジャージャー
W ファイボ|ファイボ ゴッデス|ゴッデス クリスマス|クリスマス レインディア|レインディア
W エンジェル|エンジェル シンデレラ|シンデレラ エクスパンション|エクスパンション
W ワンダーランド|ワンダーランド スパーク|スパーク フレイム|フレイム ケージ|ケージ
W ポラリス|ポラリス プレアデス|プレアデス スターリースカイ|スターリースカイ""", "", MEMO),
    "koen": ("Park MIX", "公園MIX", "Theme", "行こう|イコー", """L ぶらんこ|ブランコ すべり台|スベリダイ
L 鉄棒|テツボー アスレチック|アスレチック
L 鬼ごっこ|オニゴッコ かくれんぼ|カクレンボ
L 色おに|イロオニ けいどろ|ケイドロ
L だるまさんが|ダルマサンガ 転んだ|コロンダ""", "", MEMO),
    "chuka": ("Chinese Food MIX", "中華料理MIX", "Theme", "", """L エビチリ|エビチリ 麻婆|マーボー 回鍋肉|ホイコーロー
L 炒飯|チャーハン ラーメン|ラーメン 天津飯|テンシンハン
L 小籠包|ショーロンポー 棒棒鶏|バンバンジー
L 餃子|ギョーザ 春巻き|ハルマキ ゴマ団子|ゴマダンゴ""", "", MEMO),
    "stofai": ("Street Fighter MIX", "ストファイMIX", "Theme", "", """L ウメハラウメハラ|ウメハラウメハラ 画面端ぃ|ガメンハシー
L タイガータイガー|タイガータイガー タイガークラッシュ|タイガークラッシュ
L ファイヤーファイヤー|ファイヤーファイヤー ヨガファイヤー|ヨガファイヤー
L スクリュー|スクリュー パイルドライバー|パイルドライバー
L フレイムフレイム|フレイムフレイム ヨガヨガフレイム|ヨガヨガフレイム
L ソニックブーム|ソニックブーム バックスラッシュ|バックスラッシュ
L 波動拳|ハドーケン 昇龍拳|ショーリューケン
L 竜巻旋風|タツマキセンプー 瞬獄殺|シュンゴクサツ""", "", MEMO),
    "hamburg": ("Hamburg MIX", "ハンバーグMIX", "Theme", "", """L パンパンパンパン|パンパンパンパン フライパン|フライパン
L 和風|ワフー ケチャップ|ケチャップ デミグラス|デミグラス
L 平野レミ|ヒラノレミ 平野レミ|ヒラノレミ
L 料理は大人の|リョーリワオトナノ おままごと|オママゴト""", "", MEMO),
    "myachan": ("Mya-chan MIX", "みゃーちゃんMIX", "Theme", "よっしゃいくぞー|ヨッシャイクゾー", """W アメショ|アメショ ペルシャ|ペルシャ ミケ|ミケ マンチカン|マンチカン
W スコ|スコ シャム|シャム ロシアンブルー|ロシアンブルー""", "", MEMO),
    "money": ("Money MIX", "マネーMIX", "Theme", "しゃーいくぞ|シャーイクゾ", """W マネー|マネー マネー|マネー マネー|マネー マネー|マネー
W マネー|マネー マネー|マネー マネー|マネー""", "", ESD),
    "okini": ("Okini MIX", "おおきにMIX", "Theme", "しゃーいくぞ|シャーイクゾ", """W 紙幣|シヘー 硬貨|コーカ 金銀|キンギン 財宝|ザイホー
W 株券|カブケン 手形|テガタ ジャジャーン|ジャジャーン""", "", ESD),
    "entenka": ("Entenka MIX", "炎天下MIX", "Theme", "", """L 商売繁盛|ショーバイハンジョー 千客万来|センキャクバンライ
L 開運招福|カイウンショーフク 炎天歌|エンテンカ""", "", ESD),
    "kirakira": ("Kirakira Tune Koujou", "キラキラチューン口上", "Koujou", "", """L きらきら涙を|キラキラナミダオ 吹き飛ばし|フキトバシ
L 君と手と手を|キミトテトテオ ぎゅっとつないで|ギュットツナイデ
L 未来に向かって|ミライニムカッテ 駆け出そう|カケダソー
L ○○と|オシト ずっと一緒だよ|ズットイッショダヨ""", "", ESD),
    "usakame": ("Usakame Koujou", "うさかめ口上", "Koujou", "", """L もしもし○○|モシモシオシ ○○よ|オシヨ
L 世界のうちで|セカイノウチデ お前ほど|オマエホド
L 愛してやまない|アイシテヤマナイ ものはない|モノワナイ
L どうしてこんなに|ドーシテコンナニ 好きなのか|スキナノカ""", "", ESD),
    "cheruga": ("Chelga Koujou", "チェルガ口上", "Koujou", "", """L 誰にも負けない|ダレニモマケナイ この気持ち|コノキモチ
L ○○に向かって|オシニムカッテ 咲いている|サイテイル
L 世界で一番|セカイデイチバン 大好きな|ダイスキナ
L ○○にもっと|オシニモット 恋したい|コイシタイ""", "", MEMO),
    "izakaya": ("Izakaya MIX", "居酒屋MIX", "Theme", "", """L 高まる低まる|タカマルヒクマル 磯丸|イソマル
L 鳥貴族|トリキゾク 金の蔵|キンノクラ
L はなの舞|ハナノマイ 白木屋|シロキヤ 土間土間|ドマドマ
L 麦焼酎|ムギジョーチュー 芋焼酎|イモジョーチュー
L アイウォンチュー|アイウォンチュー 君に夢中|キミニムチュー""", "", "https://xn--nzwp98desh.com/post/2018/11/07/1601/"),
    "chinese-accele": ("Chinese Accele", "中国版アッチェレ終幕ジャパ可変", "Advanced", "", """W ノンチャン|ノンチャン ウー|ウー ハイチー|ハイチー チャオ|チャオ
L チューチー|チューチー フェイ|フェイ フアシェン|フアシェン ジェンドン|ジェンドン ハイニー|ハイニー シェンウェイ|シェンウェイ レンザオ|レンザオ フオ|フオ
W ラオフー|ラオフー フオ|フオ ラオフー|ラオフー フオ|フオ
L ラオフー|ラオフー ラオフー|ラオフー ラオフー|ラオフー ラオフー|ラオフー ラオフオレンウェイハイジェンドン|ラオフオレンウェイハイジェンドン
L ハイジェンハイジェンハイジェンドン|ハイジェンハイジェンハイジェンドン ハイシェンハイシェンレンザオフオ|ハイシェンハイシェンレンザオフオ
L ラオフー|ラオフー フオ|フオ レンザオ|レンザオ シェンウェイ|シェンウェイ ハイニー|ハイニー ジェンドン|ジェンドン
W フアシェン|フアシェン フェイ|フェイ チューチー|チューチー チャオ|チャオ
L ハイチー|ハイチー ウー|ウー ノンチャン|ノンチャン""", "", "https://xn--nzwp98desh.com/post/2020/10/27/4330/"),
}


# Places of the first words where the source says them or the line is not shared evenly.
LOOP = [[0, 0.5], [2, 2.5, 3], [4, 4.5], [5, 5.5, 6], [6.5, 7]]
AT = {
    "shunryu": [[1, 1.5], [3], [5, 5.5], [7], [8, 9, 9.5, 10, 10.5], [13, 14]],
    "kahen-waipa": [[0, 1], [2, 3], [3.5, 4.5], [5, 6], [8, 9], [10, 11], [12, 12.5, 13, 13.5], [14, 15], [16 + n / 2 for n in range(8)], [20 + n / 2 for n in range(8)], [24, 25, 26, 27],
                    [29, 30], [33, 34], [37, 38], [40 + n / 2 for n in range(8)], [45, 46], [49, 50], [53, 54], [56, 57], [58, 59], [60], [61, 62]],
    "aishiteru": [[0], [2], [4], [6], [8], [10], [12, 13, 13.5, 14], [16, 17, 18, 19], [20, 20.5, 21, 21.5, 22, 22.5, 23], [24, 25, 26, 27], [28, 29, 29.5, 30]],
    "german-cancel": [[1, 1.5], [3, 3.5, 4], [5, 5.5], [7, 7.5], [12, 13, 14, 15], [17, 17.5], [19, 19.5, 20], [21, 21.5], [23, 23.5], [28, 29, 30, 31]],
    "anime": [[n / 2 for n in range(10)], [5, 6, 7], [8 + n / 2 for n in range(10)], [13, 14, 15]],
    "danson": [[loop * 8 + beat for beat in one] for loop in range(3) for one in LOOP],
    "kanjo": [[0, 1, 1.5, 2], [4, 5, 5.5, 6]],
    "world-peace": [[0], [2], [4], [6], [8], [10], [12, 12.5, 13, 14, 14.5]],
    "tenchou": [[0], [2], [4], [6], [8], [10], [12, 13, 14, 14.5, 15]],
    "nittaidai": [[0, 1, 2, 3], [4, 5, 6, 7]],
    "aiai": [[0, 1, 2, 3, 4], [5, 6, 7], [8, 9, 10, 11], [12, 13, 14, 15]],
    "chinese-accele": [[1, 1.5], [3], [5, 5.5], [7, 7.5], [8, 8.5], [9], [10, 10.25, 10.5], [11, 11.5], [12, 12.5], [13, 13.5], [14, 14.25, 14.5], [15, 15.5], [17, 17.5, 18], [19, 19.5], [21, 21.5, 22], [23, 23.5], [24, 24.25, 24.5], [25, 25.25, 25.5], [26, 26.25, 26.5], [27, 27.25, 27.5], [28, 28.25, 28.5, 28.75, 29, 29.5, 30, 30.5, 31], [32.0, 32.5, 33.0, 33.5, 34.0, 34.5, 35.0], [36, 36.5, 37, 37.5, 38, 38.25, 38.5, 39, 39.5], [40, 40.25, 40.5], [41, 41.5], [42, 42.25, 42.5], [43, 43.5], [45, 45.5], [47, 47.5], [49, 49.5, 50], [51], [53, 53.5], [55, 55.5], [57, 57.5], [59], [61, 62]],
}


CLAPS = {"shunryu": [12], "kahen-waipa": [28, 32, 36, 44, 48, 52], "nerune": [24], "chinese-accele": [44]}
MODEL = {"chinese-accele": "accele"}
STARTS = {"aiai": [-2, -1.5, -1, -0.5]}


def lines(text):
    """[(kind, [(shown, kana)])] for every line."""
    found = []
    for line in filter(None, text.split("\n")):
        kind, *blocks = line.split()
        assert kind in "WL", line
        found.append((kind, [tuple(block.split("|")) for block in blocks]))
    return found


def shares(blocks):
    """Beats of an L line for each block: evenly for up to four, by their length where the line mixes short and long ones."""
    counts = [len(heads(kana)) if kana != "+" else 1 for _, kana in blocks]
    even = 8 / len(blocks)
    if all((count - 1) * 0.5 <= even - 0.5 for count in counts):
        return [even] * len(blocks)
    parts = [max(1, round(8 * count / sum(counts))) for count in counts]
    parts[counts.index(max(counts))] += 8 - sum(parts)
    return parts


def lay(text, clock, token):
    """Every word on its beats. Words of an L line share it and run in half beats, in quarters where that is too long."""
    words, claps, first = [], [], clock
    told = lines(text)
    for row, (kind, blocks) in enumerate(told):
        before_sentence = row + 1 < len(told) and told[row + 1][0] == "L"
        parts = [2] * len(blocks) if kind == "W" else shares(blocks)
        for n, (_, kana) in enumerate(blocks):
            share, start = parts[n], clock + sum(parts[:n]) + (1 if kind == "W" else 0)
            start = math.floor(start * 2) / 2
            if kana == "+":
                claps.append(start)
            else:
                count = len(heads(kana))
                room = share if kind == "L" else 2
                step = 0.5 if (count - 1) * 0.5 <= room - 0.5 else 0.25
                if kind == "W" and before_sentence and n == 3:
                    step = min(0.5, 0.75 / max(1, count - 1))
                    words.append(word(kana, token, start, [round(k * step * 4) / 4 for k in range(count)]))
                    token += 1
                    continue
                words.append(word(kana, token, start, slot(kana)[1] if kind == "W" and count <= 6 else [k * step for k in range(count)]))
            token += 1
        clock += 8
    if words[-1]["at"][heads(words[-1]["text"])[-1]] >= clock:
        clock += 4
    return closed(words, claps, clock), claps, clock - first


def model(text):
    return "standard" if text.startswith("W") else "gachikoi"


def build(slug, bpm):
    _, _, _, start, text, after, _ = ADDED[slug]
    begin = opening(start.split("|")[1]) if start else []
    if slug in STARTS:
        begin = closed([word(begin[0]["text"], -1, 0, STARTS[slug])], [], 0)
    words, claps, beats = lay(text, 0, 0)
    for one, places in zip(words, AT.get(slug, [])):
        at = dict(zip(heads(one["text"]), places, strict=True))
        one["at"] = [at.get(sound) for sound in range(len(one["at"]))]
    claps = CLAPS.get(slug, claps)
    closed(words, claps, beats)
    source = MODEL.get(slug, model(text))
    item = {"beats": beats, "bpm": bpm[source], "claps": claps, "lead": lead(begin + words, claps or [0]), "takes": 0, "takenFrom": source, "words": begin + words}
    if after:
        extra, _, size = lay(after, beats, sum(len(blocks) for _, blocks in lines(text)))
        item["ending"] = {"beats": beats + size, "words": extra, "claps": [], "takes": 0, "takenFrom": source}
    return item


def entry(slug):
    """One MIX as the app reads it: words with their reading, a line for a line, and the ending in square brackets."""
    english, japanese, category, start, text, after, _ = ADDED[slug]
    told = lambda shown, kana: "👏" if kana == "+" else f"{shown}({kana})"
    rows = [" ".join(told(*block) for block in blocks) for _, blocks in lines(text)]
    rows += [f"[{' '.join(told(*block) for block in blocks)}]" for _, blocks in lines(after)]
    opened = [f"【発動】{start.split('|')[0]}"] if start else []
    return "\n".join([f"# {english} / {japanese} | {category} | 0 |  | {'phrases | ' if category == 'Koujou' else ''}id={slug}", *opened, *rows])


if __name__ == "__main__":
    for name in ADDED:
        made = build(name, {"standard": 186, "gachikoi": 170, "accele": 166})
        order = [beat for one in made["words"] + made.get("ending", {}).get("words", []) for beat in one["at"] if beat is not None]
        assert order == sorted(set(order)), (name, [b for a, b in zip(order, order[1:]) if b <= a])
    app = Path(__file__).parents[2] / "app/src/data/addedText.ts"
    sources = json.dumps({name: made[-1] for name, made in ADDED.items()}, indent=2)
    app.write_text("// Written by research/scripts/added.py. Change the words there.\nexport const ADDED_TEXT = String.raw`\n" + "\n\n".join(map(entry, ADDED)) + "\n`;\n\nexport const ADDED_SOURCES: Record<string, string> = " + sources + ";\n")
    print(len(ADDED), "new MIXes written")
