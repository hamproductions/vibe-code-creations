"""MIXes without any measured version. Their rhythm is derived from the measured MIX they are built like, and MIXDEX says so.

W: single words, one after the other, like スタンダードMIX. A word has two beats and starts on the second one. Seven sounds or more have four.
S: sentences, like ガチ恋口上. A line has four beats and runs in half beats from the first one. A long line has eight.
Readings are written by hand: one kana word for each block, a slash for each line of MIXDEX, and + for a clap.
"""
import math

from parts import HELD, SHORT, lead, romaji
from spoken import bunched, morae

MODEL = {"W": "standard", "S": "gachikoi"}
WRITTEN = {"ヨッシャ": "よっしゃ", "キメルゾ": "キメるぞ", "コーリン": "降臨", "ヒオーギ": "秘奥義", "シャー": "しゃー", "ヤクゾ": "焼くぞ", "オレガ": "俺が", "ガンダムダ": "ガンダムだ", "シチフク": "七福", "ソクショー": "即生",
           "ゴー": "5", "ヨン": "4", "サンニーイチ": "321", "ヨシ": "吉", "イクゾー": "幾三", "アー": "あー"}
QUICK = {1: [0], 2: [0, 0.75], 3: [0, 0.5, 1], 4: [0, 0.5, 0.75, 1.25], 5: [0, 0.25, 0.5, 1, 1.25], 6: [0, 0.25, 0.5, 0.75, 1, 1.25]}
STEP = 0.5

# slug: (kind, lines, start, ending)
DERIVED = {
    "yoruba": ("W", "アモテクン イナ イシェオウォエニヤン / オウ オビンリンオルウェオミ イジヤ", "エジェカロ", "オウケミカリ フォ ヨ"),
    "yoruba-2": ("W", "アモテクン イナ イシェオウォエニヤン / オウ オビンリンオルウェオミ イジヤ / エジャエニヤン オリシャオビンリン / ケレシメシ エランオデクン / アンジェリ シンデレラ / アアイェ イレアライェアジェサラ", "エジェカロ", ""),
    "yoruba-3": ("W", "アモテクン イナ イシェオウォエニヤン / オウ オビンリンオルウェオミ イジヤ / エジャエニヤン オリシャオビンリン / ケレシメシ エランオデクン / アンジェリ シンデレラ / アアイェ イレアライェアジェサラ / エフォイナ イナティンジョ / イラウォアリワジュロ / イラウォプレイアデス オルンイラウォ", "エジェカロ", ""),
    "yoruba-gachikoi": ("S", "イイタイコトガアルンダヨ / ヤッパリオシワカワイイヨ / フォ オウケミカリ イジヤ / オビンリン オルウェオミ オウ / イシェオウォエニヤン / イナ アモテクン エジェカロ", "", ""),
    "chape-tora": ("S", "チャペトラタイガー / オニツカタイガー / ブラックサンダー / イカリノジューシン / サンダーライガー", "", ""),
    "encore": ("S", "アンコール / アンコール / アンコール / シャーイクゾ", "", ""),
    "gachikoi-mix": ("S", "イイタイコトガ / アルンダヨ / ヤッパリ / シャーイクゾ / オレガウマレテ / キタリユー / ソレワオマエト / シャーイクゾ / オレトイッショニ / ジンセイアユモー / セカイデイチバン / シャーイクゾ", "", ""),
    "hayashi": ("S", "ウリャ オイ ウリャ オイ / ウリャ オイ ウリャ オイ / + + + + / マダイカナイ / ウリャ オイ ウリャ オイ / ウリャ オイ ウリャ オイ / + + + + / マダイカナイ イツイクノ / イマデショー / アー シャー イクゾ", "", ""),
    "suirenka": ("S", "オシデワケルノダレデスカ / オレ オレ オレ オレ オーレ オーレ", "", ""),
    "ainu-sun": ("W", "カムイ ホロカプ / アーホイヨ", "", ""),
    "ainu-rain": ("W", "カムイ ポプニカ / アーホイヨ", "", ""),
    "musashi": ("W", "トビ ジョキョ / ノー セイ / ショク タル / ミヤモトムサシ", "", ""),
    "kurofuku": ("W", "ファイボ ワイパー / ジャンパー ピンガー / ダンス ファーマー", "", "サブリ フィンガー セイブ バイザー"),
    "italian": ("W", "ティーグレ フォーコ / レプリカンテ フィーブラ / バロンバーロ ヴィブラメント / テクノボラーレ", "アンデャーモ", "アストラッツィオーネ"),
    "italian-ura": ("W", "ティーグレ フォーコ / レプリカンテ フィーブラ / バロンバーロ ヴィブラメント / シレーナ デーア / ナターレ レンナ / アンジェロ チェネレントラ / スパツィオ パエゼデレ / メラヴィリエ アストラッツィオーネ", "アンデャーモ", ""),
    "italian-3": ("W", "ティーグレ フォーコ / レプリカンテ フィーブラ / バロンバーロ ヴィブラメント / シレーナ デーア / ナターレ レンナ / アンジェロ チェネレントラ / スパツィオ パエゼデレ / メラヴィリエ シンティッラ / フィアンマ ポラーレ / プレイアディ チェーロスッテラート", "アンデャーモ", ""),
    "korean": ("W", "ホランイ ブル / インジョ ソミュ / ヘニョ シンド / ファハクソミュ", "チャカダー", "ネウダ ジェゴ"),
    "thai": ("W", "シーアー ファイマイ / トローン ファイブー / ブラダーナー スターン / サンコラー ビン / カーカムチャー", "", ""),
    "arabic": ("W", "ナミル ナール / スィナーイ ナスィージュ / ガタサ ハッザ / ハイトゥンシナーイ", "スフィリアスィール", ""),
    "russian": ("W", "チーグル アゴーニ / シンテス ヴァラクノ / モーリエ ヴィバラツィヤ / ヒーミャ", "", ""),
    "vietnamese": ("W", "ティーガル チャイ / キーバル ソイ / トゥーラン ロン / ソイトンホップ", "ジュントイセー", ""),
    "chinese": ("W", "ラオフー フオ / レンジャオ シェンウェイ / ハイニイ ジェンドン / ホアシェン", "", "フェイ チュウチイ"),
    "favoria": ("W", "ジャージャー ファイボ / インジョ ジャスパー / ビブラル カセン / イエスクレイパー", "", "ナルダ ファボリアスター"),
    "takemin": ("W", "ファイボ ワイパー / ヘルテイ カイザー / バーモス イザナギ / イエッ イザナミ / チャカダ ソミュ / ボラル ジェゴ / ホアシェン ラオフー / ジュントイセー", "ジャージャー", ""),
    "shikou": ("W", "ファスタスチーパ / アステステロン / パストマーブ / スタッツレーザル / スプンタアールマティ / パストビレイジョン", "", ""),
    "myohon-driver": ("W", "ミョーホン ドライバー / カセン トビ ライガー / ジャッジャー ジャッジャー / バリバリボー / ストストストスト / ストライパー", "", ""),
    "kahen-orig": ("W", "タイガー ファイヤー / サイバー ファイバー / ダイバー バイバー / ジャージャー / ファイボー ワイパー / ファーマー ジャスパー / ホワイパー クーパー / イエスクレイパー / ジャージャー ファイボ / ワイパー ジャバー / ティーガー ジャス / パーナ", "", ""),
    "jp-3x": ("S", "アマトラジンゾー / アマトラカセン / ジョキョトラジンゾー / アマセンイトラ / アマセンイジョキョトビ / シンドーセンイカセントビ / ジョキョトラシンドー / アマトラヒ", "", ""),
    "kahen-unnamed": ("S", "チスパ ジャーマ / マイノージョー / チャペトラタイガー / ストライパー / ジョキョトビジョキョ / トラトラトラ / シンドーセンイジョキョトビ / アマトラヒ", "", ""),
    "kahen-mange": ("S", "チャペトラタイガー / ファーマージャスパー / イェッ マンゲ / エターナル", "", ""),
    "kahen-favoria": ("W", "イェッ ナルダ ファボリアスター", "", ""),
    "blend": ("S", "チャペトラタイガー / アペヒファイヤー / カラジンゾーサイバー / キナセンイファイバー / ララアマダイバー / トゥスケシンドーバイバー / イェッ ウィスペ / カセンジャージャー", "", ""),
    "karan": ("W", "サクラ ツバキ / アヤメ クロユリ / カエデ スイレン / カキツバタ", "", ""),
    "hanabi": ("W", "キク ボタン / タキ ハチ / センリン ヨーラク / カムロギク", "ゴー ヨン サンニーイチ", ""),
    "shichifuku": ("W", "エビス フクロク / ベンザイ ジュロー / ホテイ ダイコク / ビシャモンテン", "シチフク ソクショー", ""),
    "tales": ("W", "シンテン レックー / ザンコー センプー / メッサイ シンバツ / カッサツゲキ", "ヨッシャ ヒオーギ", ""),
    "gokui": ("W", "トラ ヒ / ジンゾー センイ / アマ シンドー / カセン トビ / ジョキョ チュージツ / セツナ トキ / コーヨー シンズイ / ゴクイ タマシイ / デンショー", "", ""),
    "chikipa-kahen": ("S", "ラトラーター / イェイェイェ / ラ / ラト / ラトラ / ラトラッ / ラトラッ / ラトッ / ラトッ / ラトラータター", "", ""),
    "deastage": ("W", "モモ クリ / イモ チチ / モート アブラ / ダンボール", "", ""),
    "deastage-en": ("W", "ピンク マロン / ポテツ バスト / シスター オイリー / ダンボックス", "", ""),
    "sakuma": ("W", "シャイニー ファイヤー / サンダー ウォーター / ネイチャー ポイズン / サクマー / ヨー エン / ライ スイ / リョク ドク / サクマトジョーショー / チュプ ウヒュイ / カンナ ワッカ / カムイ スルク / サクマホプンパ", "", ""),
    "nanaland": ("W", "シャイニー ファイヤー / スター ウォーター / ネイチャー ウインド / ラブリー", "", ""),
    "nanaland-jp": ("W", "ヨー エン / セイ スイ / リョク フー / アイ ナナランド", "", ""),
    "nanaland-ainu": ("W", "チュプ ウヒュイ / ノチウ ワッカ / カムイ レラ / カタイロッケ", "", ""),
    "moucarry": ("S", "ディスティネーション / スローモーション / コンビネーション / グラジュエーション / インビテーション / テンプテーション / レボリューション / カナシミキャリブレーション", "", ""),
    "kishoten": ("S", "スイ キン チ カ モク / ド テン カイ メイ / キ ショー テン ケツ / ジョ ハ キュー", "", ""),
    "god": ("W", "アテナ ゼウス / アレス ガイア / セレネ カオス / ヘリオス", "ヨッシャ コーリン", ""),
    "kuji": ("S", "リン ピョー トー シャ / カイ ジン レツザイゼン", "", ""),
    "yoshiikuzo": ("S", "テレビモネー ラジオモネー / クルマモソレホドハシッテネー / ピアノモネー バーモネー / オマワリマイニチグールグル", "ヨシ イクゾー", ""),
    "morimitsuko": ("S", "イイタイコトワ / ナイ / モリミツコ / モリミツコ / ミンナデイッショニ / エブリバディパッション / ンーンー / ンーンー / ソラカラミテテネ / ミツコサン / アナタノナマエオ / サケビマス / モリミツコ / モリミツコ / バチカワテンシノ / モリミツコ", "", "モ リ ミ ツ コー"),
    "zettai": ("S", "カン ゼン / セイ イキ / ゼッタイリョーイキ / ニーハイオーハイ / カンチューハイ / ウーロンハイ / ナチュラルハイ / アップルパイ / サンカクチョコパイ / エンゼルパイ / タオパイパイ / ファールフライ / ピッチャーフライ / キャッチャーフライ / センターフライ / アイキャンフライ", "", ""),
    "bunmeido": ("S", "オマエガイチバン / デンワワニバン / サンジノオヤツワ / ブンメイドー / ブンメイドー / ブンメイドー / サンジノオヤツワ / ブンメイドー", "", ""),
    "excalibur": ("S", "サガ ムウ / ヒョーガ マリン / アイオリア シャカ / モーイチドオレニヒカリオミセテクレ / メザメヨワガエクスカリバー", "", ""),
    "pegasus": ("S", "フェニックス ドラゴン / キグナス アンドロメダ / アテナ モエアガレ / オレノコスモ / オシワオレガマモル", "ペガサス", ""),
    "magic": ("S", "メラ イオ ヒャド / パルプンテ / エクスペクト / パトローナム", "", ""),
    "burning": ("W", "バーニング バーニング / バーニング バーニング / バーニング バーニング / モエルゼ バーニング", "アー", ""),
    "gundam": ("W", "ストライク イージス / ブリッツ バスター / デュエル ジャスティス / フリーダム", "オレガ ガンダムダ", ""),
    "men": ("S", "メンメンメンメン / ジャージャーメン / ツルットノドゴシ / ミタセイメン / カケウドン / カケウドン / アカイーキツネト / ミドリノタヌキ", "", ""),
    "pizza": ("W", "ビスマルク バンビーノ / カプリチョーザ リモーネ / フンギ トンナータ / マルゲリータ ジェノア", "シャー ヤクゾ", "クアトロフォルマッジョ"),
    "mermaid": ("W", "ジョキョ トビ / カセン シンドー / アマ センイ / シンドー ジンゾー ヒ / トラ ヒ / トラ ヒ / ジョキョ ジョキョ ジョキョ ジョキョ / トラ ヒ ジンゾー センイ / アマ シンドー / カセン トビ / ジョキョ チョー / ウミウ マイ / ノージョー", "", ""),
    "eto": ("W", "ネ ウシ / トラ ウ / ネ ウシ トラ ウ / タツ ミ / ウマ ヒツジ / サル トリ / ウマ ヒツジ サル トリ / イヌ イ", "", ""),
    "seiza": ("W", "カプリコ ヴェルソー / ポワッソン ベリエ / トロー ジェモー / カンセ リオン / ヴィエルジュ バランス / スコルピオン サジッテール", "ギャラクシー", ""),
    "douyou": ("S", "グー チョキ パー デ / グー チョキ パー デ / ナニツクロー / ナニツクロー / ミギテガ パーデ / ヒダリテモ パーデ / ミョーホントゥスケ / + ワイパー / オーキナクリノ / キノシタデ / アナタト / ワールドカオス / ショギョー コグレ / シグレ カグラ / コンゴーサン / ショーシューシャ", "", ""),
    "sankaku": ("S", "オレトオマエノ / アカイイト / オーレノオレノ / オシ / イヤイヤイヤイヤ / イヤイヤイヤイヤ / オーレー / ノオシ / サイン コサイン / タンジェント / トライアングル / ドリーマー", "", ""),
    "sakura-namiki": ("S", "サクラナミキノ / カゼニマイ / メルヘンロックニ / トビマワル / イツデモゼンリョク / マッスグニ / テッペンメザシテ / ツキススメ / ササレタイヤツワ / ツイテコイ / ウィー アー ハチミツ / エンペラー", "", ""),
    "manekecha-kimi": ("S", "ミユ チア / リンチャン / レオナ ミオー / マネキケチャ", "", ""),
    "manekecha-kimiwazurai": ("S", "ミユガカワイイ / チョーカワイイ / チアガカワイイ / チョーカワイイ / リンチャンカワイイ / チョーカワイイ / レオナガカワイイ / チョーカワイイ / ミオーチャンカワイイ / チョーカワイイ モー / ゼンインカワイイ / チョーカワイイ", "", ""),
    "iroha": ("S", "イロワニオエド / チリヌルオ / ワガヨタレゾ / ツネナラン / ウイノオクヤマ / キョーコエテ / アサキユメミジ / ヨイモセズ / テンカムソーノ / オタケビデ / オーカランマン / サキホコレ / キョーランレイブノ / ナノモトニ / サカセテミセヨ / ゴセイノハナ", "", ""),
    "gorgeous": ("S", "イイタイコトガ / レボリューション / ヤッパリキミワ / ファンタスティック / ウォン チュー ウォン チュー / ヤッパスキ / ヤットミツケタ / デスティニー / オレガウマレタ / カンボジア / ソレワオマエト / パラグアイ / オレトイッショニ / ジンセイアラスカ / セカイデイチバン / マダガスカル", "", "マ ダ ガ ス カ ル"),
    "mazakon": ("S", "イイタイコトガ / アルンダヨ / ヤッパリ / カワイイヨ / ハハオタズネテ / サンゼンリ / ヤットミツケタ / オカーサン / オレガウマレテ / キタリユー / ソレワママニ / デアウタメ / オレトイッショニ / オウチエカエロー / ママノゴハンガ / タベタイヨ", "", "タ ベ タ イ ヨー"),
    "yamiame": ("W", "デパス ブロン / マイスリー レキソ / レスタ ハルシオン / サイレース", "ヨッシャ キメルゾ", "イェッ マンゲ エターナル"),
    "juritatari": ("W", "ドル ユーロ / ポンド ペソ / ウォン エン ゲン / バブリー", "", ""),
    "banzai": ("S", "ヤマトノウタヒメ / マイオリテ / バンザイ ジャパンノ / オデマシダ / タイコノネイロオ / トドロカセ / ダイミョーソクシツ / イザマイラン / セカイノヨアケノ / ソノヒマデ / ミンナデコエダシ / ヨッシャイクゾ", "", ""),
    "camoufla": ("S", "マダマダトケナイ / コイノマホー / ソロソロトケルヨ / コイノマホー / ヤッパリトケナイ / コイノマホー", "", ""),
    "mikeneko": ("S", "イイタイコトガ / アルンダヨ / ヤッパリミケネコ / シャーイクゾ / レナ アリコ / チロル リオン / マドカ ムツキ / カッチュミーン / オレガウマレテ / キタリユー / ソレワオマエト / シャーイクゾ / トリ アリ / ウ シシ / リュー イヌ / カッチュミーン / オレトイッショニ / ジンセイアユモー / セカイデイチバン / シャーイクゾ", "", ""),
    "mikeneko-rebuild": ("S", "イイタイコトガ / アルンダヨ / ヤッパリミケネコ / シャーイクゾ / チロルー / リオンー / マドカー / カッチュミーン / オレガウマレテ / キタリユー / ソレワオマエト / シャーイクゾ / ウー / シシー / リュー / メガネー / オレトイッショニ / ジンセイアユモー / セカイデイチバン / シャーイクゾ", "", ""),
}

# The written versions of 音質派 have two bars in every line. Beats of the words where that is not what lay() makes of them.
YORUBA = [[1, 1.5, 1.75, 2.25], [3, 3.5], [5, 5.5, 6, 6.5, 7, 7.25, 7.5], [9], [10 + n / 2 for n in range(8)], [14, 14.5, 15]]
YORUBA_2 = [[17 + n / 2 for n in range(5)], [21 + n / 2 for n in range(6)], [25 + n / 2 for n in range(5)], [29 + n / 2 for n in range(5)], [33, 33.5, 34], [37, 37.5, 38, 38.5], [41, 41.5], [43 + n / 2 for n in range(9)]]
YORUBA_3 = [[49, 49.5, 50], [53, 53.5, 54, 54.5], [57 + n / 2 for n in range(8)], [65 + n / 2 for n in range(8)], [69 + n / 2 for n in range(5)]]
LINES = {"yoruba": (16, YORUBA), "yoruba-2": (48, YORUBA + YORUBA_2), "yoruba-3": (72, YORUBA + YORUBA_2 + YORUBA_3)}


def heads(kana):
    return [m for m, (_, letters) in enumerate(morae(kana)) if letters and m not in bunched(kana)] or [0]


def word(kana, token, start, times):
    parts, at = morae(kana), None
    at = dict(zip(heads(kana), (start + time for time in times)))
    return {"token": token, "text": kana, "ro": romaji(parts), "at": [at.get(m) for m in range(len(parts))]}


def slot(kana):
    """Beats a single word gets, and its hits."""
    count = len(heads(kana))
    if count == 2 and not kana.endswith("ー"):
        return 2, [0, 0.5]
    if count in QUICK:
        return 2, QUICK[count]
    return max(4, math.ceil((count * STEP + 0.5) / 2) * 2), [n * STEP for n in range(count)]


def lay(kind, text):
    """Every word on its beats, the claps, and the length in beats."""
    words, claps, clock, token = [], [], 0, 0
    for row in text.split(" / "):
        blocks = row.split()
        if kind == "W":
            for kana in blocks:
                beats, times = slot(kana)
                words.append(word(kana, token, clock + 1, times))
                clock, token = clock + beats, token + 1
            clock = math.ceil(clock / 4) * 4
            continue
        for size in (4, 8, 12, 16):
            share = size / len(blocks)
            if all(kana == "+" or (len(heads(kana)) - 1) * STEP <= share - 0.5 for kana in blocks) and len(blocks) <= size:
                break
        for n, kana in enumerate(blocks):
            start = clock + math.floor(n * share * 2) / 2
            if kana == "+":
                claps.append(start)
            else:
                words.append(word(kana, token, start, [k * STEP for k in range(len(heads(kana)))]))
            token += 1
        clock += size
    return words, claps, clock + (4 if kind == "W" and clock <= words[-1]["at"][heads(words[-1]["text"])[-1]] else 0)


def closed(words, claps, until):
    for one, after in zip(words, words[1:] + [None]):
        last = max(beat for beat in one["at"] if beat is not None)
        following = min([clap for clap in claps if clap > last] + [after["at"][0] if after else until])
        one["end"] = round(min(last + (HELD if one["text"].endswith("ー") and following - last > 2 else SHORT), following), 2)
    return words


def opening(text):
    """A start fills the bar before the first beat."""
    kana, words = text.split(), []
    for n, one in enumerate(kana):
        count, start = len(heads(one)), -4 + n * 4 / len(kana)
        room = 4 / len(kana)
        step = 1 if count <= room else 0.5 if (count - 1) * 0.5 < room else 0.25
        words.append({**word(one, -1, start, [k * step for k in range(count)]), "shown": WRITTEN.get(one, one)})
    return closed(words, [], 0)


def ending(kind, text, token, start):
    words, clock = [], start
    for n, one in enumerate(text.split()):
        beats, times = (1, [0]) if kind == "S" and len(heads(one)) == 1 else slot(one)
        words.append(word(one, token + n, clock, times))
        clock += beats
    size = math.ceil((clock - start) / 8) * 8
    return {"beats": start + size, "words": closed(words, [], start + size), "claps": [], "takes": 0, "takenFrom": MODEL[kind]}


def build(slug, bpm):
    kind, text, start, after = DERIVED[slug]
    words, claps, beats = lay(kind, text)
    if slug in LINES:
        beats, places = LINES[slug]
        words = [word(one["text"], one["token"], 0, at) for one, at in zip(words, places, strict=True)]
    begin = opening(start) if start else []
    count = sum(len(row.split()) for row in text.split(" / "))
    common = {"beats": beats, "bpm": bpm[MODEL[kind]], "claps": claps, "lead": lead(begin + words, claps or [0]), "takes": 0, "takenFrom": MODEL[kind]}
    return {**common, "words": begin + closed(words, claps, beats)} | ({"ending": ending(kind, after, count, beats)} if after else {})


if __name__ == "__main__":
    for name in DERIVED:
        item = build(name, {"standard": 186, "gachikoi": 170})
        order = [beat for one in item["words"] for beat in one["at"] if beat is not None]
        assert order == sorted(set(order)), (name, [b for a, b in zip(order, order[1:]) if b <= a])
        assert order[-1] < item["beats"], (name, order[-1], item["beats"])
    print(len(DERIVED), "MIXes read")
