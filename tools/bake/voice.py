# npm run bake:voice … キャディの声を録音して public/audio/voice_<id>.mp3 と voice_<id>.json（場所の一覧）を作る
#   使うもの: Qwen3-TTS 1.7B（Apache License 2.0）と、聞き取りで読み間違いを調べる Whisper（MIT）
#     こはる … CustomVoice の話者 ono_anna（TTS_MODEL） / ほかの 6 人 … VoiceDesign（TTS_DESIGN）に言葉で頼んで作った声を、Base（TTS_BASE）で全文に使う。実在の人の声は使わない
#   準備: pip install qwen-tts faster-whisper soundfile。ffmpeg も必要。作りかけは VOICE_WORK に残り、同じ文は作り直さない
#   使い方: voice.py design [id,…] [何回ずつ]（声の見本を作る） → voice.py make <分担> <分担の数> <何回ずつ> <キャディの id,…> [文の id,…] → voice.py pick <キャディの id,…>
import os, sys, json, subprocess, hashlib, re
import numpy as np, soundfile as sf
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..')); WORK = os.environ.get('VOICE_WORK', '/tmp/fuwatto-voice'); os.makedirs(WORK, exist_ok=True)
ALL = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', f"import {{CADDIES}} from 'file://{ROOT}/src/game/data/caddie.js'; console.log(JSON.stringify(Object.fromEntries(CADDIES.map((c) => [c.id, c.lines]))))"]))
# ぬしのせりふは story.js の会話から集める。文の id は s<場面>_<その場面で何番目か> と win_0
BOSS = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', f"import {{CHAPTERS}} from 'file://{ROOT}/src/game/data/story.js'; console.log(JSON.stringify(Object.fromEntries(CHAPTERS.map((c) => [c.boss, Object.fromEntries([...c.stages.map((g, i) => ['s' + i, g.say.filter((q) => q[0] === 'boss').map((q) => q[1])]), ['win', [c.stages[3].win]]])]))))"])); ALL.update(BOSS)
# 声の頼み方: [ふだんの声, よろこんだときの声]
CAST = {
  'gen': ['六十代の日本人男性。低く深みのある、少しかすれた温かい声。ゴルフ場のベテランキャディ。落ち着いて、ゆっくりと語りかける。標準的な日本語。', '六十代の日本人男性。低く深みのある、少しかすれた温かい声。ベテランキャディ。感心して、うれしそうに、力のこもった声で話す。標準的な日本語。', 'さあ、行こうか。風を見て、ゆっくり振ればいい。', 'おお、こいつはすごい！ 見事な一打だ！'],
  'hinata': ['十九歳の日本人男性。明るく元気で、少し高めのさわやかな声。先輩をしたう後輩。はきはきと、勢いよく話す。標準的な日本語。', '十九歳の日本人男性。明るく元気で、少し高めのさわやかな声。先輩をしたう後輩。大興奮して、弾んだ大きな声で喜ぶ。標準的な日本語。', '先輩、今日もよろしくお願いします。準備はばっちりです！', 'うわあ、先輩、すごいです！ 最高です！'],
  'reika': ['二十代後半の日本人女性。低めで落ち着いた、知的でクールな声。感情をおさえて、静かに、はっきりと話す。標準的な日本語。', '二十代後半の日本人女性。低めで落ち着いた、知的な声。めずらしくうれしそうに、ほほえみながら話す。標準的な日本語。', '風は右から。落ち着いて、いつも通りに打てばいいわ。', 'すばらしいわ。今の一打、とてもきれいだった！'],
  'mimi': ['アニメに出てくる小さなうさぎのマスコットキャラクター。とても高くてかわいらしい、弾むような声。無邪気に、楽しそうに話す。標準的な日本語。', 'アニメに出てくる小さなうさぎのマスコットキャラクター。とても高くてかわいらしい声。大喜びで、飛び跳ねながら叫ぶ。標準的な日本語。', 'こんにちは！ いっしょに、たのしく遊ぼうね！', 'わあい、やったやった！ すごーい！'],
  'goro': ['アニメに出てくる大きなくまのマスコットキャラクター。低くて丸い、のんびりした男性の声。眠そうに、とてもゆっくり、やさしく話す。標準的な日本語。', 'アニメに出てくる大きなくまのマスコットキャラクター。低くて丸い、のんびりした男性の声。おっとりしながらも、うれしそうに話す。標準的な日本語。', 'ふわあ、いい天気だねえ。のんびり行こうねえ。', 'おお、すごいねえ。うれしいねえ。'],
  'penta': ['アニメに出てくる小さなペンギンの隊長のマスコットキャラクター。少し高めで、ちょっと鼻にかかった、コミカルな少年のような声。きまじめに、きびきびと報告する。標準的な日本語。', 'アニメに出てくる小さなペンギンの隊長のマスコットキャラクター。少し高めで、ちょっと鼻にかかった、コミカルな少年のような声。感激して、元気いっぱいに報告する。標準的な日本語。', '報告します！ 本日は晴れ、絶好のゴルフ日和であります！', 'やったであります！ 大成功であります！'],
  # ぬし（ストーリーモード）
  'b_mugi': ['二十代の日本人男性。のんびりした、やわらかく少し高めの声。牧場で羊を育てている、おっとりした青年。ゆっくり、ほんわか話す。標準的な日本語。', '二十代の日本人男性。のんびりした、やわらかく少し高めの声。おっとりした青年。感心して、うれしそうに話す。標準的な日本語。', 'いい天気だねえ。ひつじたちも、気持ちよさそうだよ。', 'わあ、すごいなあ。ぼく、びっくりしちゃったよ。'],
  'b_sayo': ['三十代の日本人女性。上品でやわらかい、おだやかな声。和菓子屋の女将。ていねいに、にこやかに話す。標準的な日本語。', '三十代の日本人女性。上品でやわらかい声。和菓子屋の女将。感心して、はなやかにほほえみながら話す。標準的な日本語。', 'いらっしゃいませ。あたたかいお茶を、どうぞ。', 'まあ、なんてすてきなんでしょう。うれしいこと。'],
  'b_sora': ['二十代後半の日本人男性。さわやかで張りのある、気さくな兄貴分の声。船乗り。テンポよく、気持ちよく話す。標準的な日本語。', '二十代後半の日本人男性。さわやかで張りのある、気さくな兄貴分の声。笑いながら、楽しそうに話す。標準的な日本語。', 'よう、いい風が吹いてるな。今日は船も早いぜ。', 'はは、こいつは一本とられたな。気持ちいいぜ！'],
  'b_kaede': ['二十代後半の日本人女性。少し低めで元気のいい、さっぱりした姉御肌の声。森の木こり。力強く、はきはきと話す。標準的な日本語。', '二十代後半の日本人女性。少し低めで元気のいい、さっぱりした姉御肌の声。大きく笑いながら話す。標準的な日本語。', 'さあ、今日もひと仕事するよ。ついておいで！', 'あはは、やるじゃないか！ 気に入ったよ！'],
  'b_mitsu': ['二十代前半の日本人女性。明るく甘い、かろやかな声。花畑のはちみつ職人。いたずらっぽく、にこにこと話す。標準的な日本語。', '二十代前半の日本人女性。明るく甘い、かろやかな声。とてもうれしそうに、弾んで話す。標準的な日本語。', 'ねえ、お花のいいにおいがするでしょう？ ふふっ。', 'すごいすごい！ とってもいい気分だわ！'],
  'b_towa': ['三十代前半の日本人女性。都会的で知的な、すっきりした中くらいの高さの声。自信のある建築家。よどみなく、きっぱりと話す。標準的な日本語。', '三十代前半の日本人女性。都会的で知的な、すっきりした声。負けを認めて、すがすがしく話す。標準的な日本語。', 'ここからの夜景は、いつ見てもきれいね。', 'やるわね。その線は、思いつかなかったわ。'],
  'b_jin': ['三十代後半の日本人男性。低くて渋い、少しざらついた声。砂漠の道案内。余裕があり、ぶっきらぼうに話す。標準的な日本語。', '三十代後半の日本人男性。低くて渋い、少しざらついた声。相手を認めて、満足そうに話す。標準的な日本語。', '砂の道は、足あとが消えるのが早い。はぐれるなよ。', 'たいしたもんだ。おまえさんの腕は、本物だな。'],
  'b_so': ['七十代の日本人男性。静かで重みのある、かれた老人の声。竹細工の名人。間をとって、とてもゆっくり話す。標準的な日本語。', '七十代の日本人男性。静かで重みのある、かれた老人の声。深く感心して、ゆっくりと話す。標準的な日本語。', 'あせることはない。竹も、一日では育たぬよ。', 'うむ、よいものを見せてもろうた。見事じゃ。'],
  'b_gaku': ['三十代の日本人男性。大きくて豪快な、熱血漢の声。ジャングルの探検家。勢いよく、力いっぱい話す。標準的な日本語。', '三十代の日本人男性。大きくて豪快な、熱血漢の声。大喜びで、力いっぱい叫ぶように話す。標準的な日本語。', 'よし、出発だ！ この森には、まだ見たことのない道があるぞ！', 'うおお、最高だ！ こんなに楽しい日は、ひさしぶりだぜ！'],
  'b_rin': ['二十歳の日本人女性。りんとした、少しつんとした高めの声。負けずぎらいのスポーツ選手。短く、きっぱりと話す。標準的な日本語。', '二十歳の日本人女性。りんとした、少しつんとした高めの声。くやしさをこらえながら、てれくさそうに話す。標準的な日本語。', '準備はできてる。いつでもどうぞ。', 'まあ、少しは見直したかな。次は負けないから。'],
  'b_sara': ['三十代後半の日本人女性。落ち着いた、深みのあるあたたかい声。考古学者。物語を聞かせるように、しっとりと話す。標準的な日本語。', '三十代後半の日本人女性。落ち着いた、深みのあるあたたかい声。感動して、うれしそうに話す。標準的な日本語。', 'この石はね、ずっと昔のことをおぼえているのよ。', 'なんてすばらしいの。歴史に残る一日だわ。'],
  'b_tsukino': ['二十代半ばの日本人女性。静かで透明感のある、ささやくような細い声。天文学者。不思議な雰囲気で、ゆっくりと話す。標準的な日本語。', '二十代半ばの日本人女性。静かで透明感のある細い声。おどろきながら、そっとほほえんで話す。標準的な日本語。', '今夜は、星がよく見えるわ。耳をすませてみて。', 'きれい。こんな答えも、あったのね。'],
  'b_nagi': ['二十代前半の日本人男性。静かでやさしい、澄んだ中性的な声。海の研究者。水にゆられるように、おだやかに話す。標準的な日本語。', '二十代前半の日本人男性。静かでやさしい、澄んだ中性的な声。うれしそうに、やわらかく話す。標準的な日本語。', 'ほら、魚たちが集まってきたよ。こわがらなくていいからね。', 'すてきだね。海のみんなも、よろこんでいるよ。'],
  'b_kagura': ['四十代の日本人男性。低く太く、威厳のある堂々とした声。火の山を守る武人。重々しく、芝居がかって話す。標準的な日本語。', '四十代の日本人男性。低く太く、威厳のある堂々とした声。相手をたたえ、力強く話す。標準的な日本語。', 'よくぞ参った。この山の炎は、千年消えたことがない。', 'あっぱれだ。その力、しかと見とどけたぞ！'],
  'b_amane': ['年齢のわからない、大人の日本人女性。気高く澄みわたった、やさしい声。雲の上の灯台守。女神のように、ゆったりと話す。標準的な日本語。', '大人の日本人女性。気高く澄みわたった、やさしい声。心からよろこび、祝福するように話す。標準的な日本語。', '雲の上は、いつも晴れています。どうぞ、ゆっくりしていってください。', 'おめでとうございます。空も、あなたを祝っていますよ。'],
}
# 作ったキャラに付ける声（src/core/voices.js の 20 種類）。見本の文は、それぞれの hello と great
CHARA = {
  'genki': ['二十代前半の日本人女性。明るく元気で、はつらつとした声。はきはきと、親しげに話す。標準的な日本語。', '二十代前半の日本人女性。明るく元気な声。大喜びで、弾けるように話す。標準的な日本語。'],
  'ottori': ['二十代の日本人女性。ふんわりとやわらかい、おっとりした声。とてもゆっくり、おだやかに話す。標準的な日本語。', '二十代の日本人女性。ふんわりとやわらかい、おっとりした声。うれしそうに、ほわほわと笑いながら話す。標準的な日本語。'],
  'oneesan': ['三十五歳の日本人女性。低くてやわらかい、落ち着いた大人の女性の声。上品に、余裕をもって、ゆったりと静かに話す。標準的な日本語。', '三十五歳の日本人女性。低くてやわらかい、落ち着いた大人の女性の声。上品に、静かにほほえみながら話す。標準的な日本語。'],
  'cool': ['二十代後半の日本人女性。低めで涼しげな、感情をおさえた声。短く、静かに話す。標準的な日本語。', '二十代後半の日本人女性。低めで涼しげな声。静かに、少しだけ満足そうに話す。標準的な日本語。'],
  'ojou': ['二十代の日本人女性。高く気品のある、芝居がかったお嬢さまの声。ほこらしげに話す。標準的な日本語。', '二十代の日本人女性。高く気品のある、芝居がかったお嬢さまの声。高らかに、得意げに喜ぶ。標準的な日本語。'],
  'anego': ['三十五歳の日本人女性。低くて太い、ハスキーな女性の声。落ち着いて、気っぷよく話す。標準的な日本語。', '三十五歳の日本人女性。低くて太い、ハスキーな女性の声。うれしそうに、豪快に話す。標準的な日本語。'],
  'baachan': ['七十代の日本人女性。やさしくあたたかい、少しふるえるおばあさんの声。ゆっくりと話す。標準的な日本語。', '七十代の日本人女性。やさしくあたたかいおばあさんの声。うれしそうに、にこにこと話す。標準的な日本語。'],
  'seinen': ['二十五歳の日本人男性。男性らしい、低めで落ち着いた、さわやかな声。礼儀正しく話す。標準的な日本語。', '二十五歳の日本人男性。男性らしい、低めでさわやかな声。うれしそうに、力強く話す。標準的な日本語。'],
  'nekketsu': ['三十歳の日本人男性。太くて低い、力強い男の声。体育会系のコーチのように、気合いをこめて話す。標準的な日本語。', '三十歳の日本人男性。太くて低い、力強い男の声。体育会系のコーチのように、腹の底から喜ぶ。標準的な日本語。'],
  'shinshi': ['五十代の日本人男性。低くなめらかで、品のよい執事のような声。ていねいに、ゆったりと話す。標準的な日本語。', '五十代の日本人男性。低くなめらかで、品のよい執事のような声。満足そうに、おだやかに話す。標準的な日本語。'],
  'shibui': ['五十五歳の日本人男性。とても低い、しゃがれた男性の声。ぶっきらぼうに、静かに、ぼそりと話す。標準的な日本語。', '五十五歳の日本人男性。とても低い、しゃがれた男性の声。きげんよく、静かに笑いながら話す。標準的な日本語。'],
  'jiisan': ['八十代の日本人男性。低くかれた、しわがれた老人の男性の声。ゆっくり、おだやかに話す。標準的な日本語。', '八十代の日本人男性。低くかれた、しわがれた老人の男性の声。ほがらかに笑いながら話す。標準的な日本語。'],
  'shounen': ['アニメに出てくる、わんぱくで元気な少年役を演じる声優の声。少しハスキーで、いたずらっぽく話す。標準的な日本語。', 'アニメに出てくる、わんぱくで元気な少年役を演じる声優の声。大はしゃぎで、得意げに話す。標準的な日本語。'],
  'samurai': ['四十代の日本人男性。時代劇の侍。腹から出す、低く重々しい声。古風に、きっぱりと話す。標準的な日本語。', '四十代の日本人男性。時代劇の侍。低く重々しい声。高らかに、堂々とたたえる。標準的な日本語。'],
  'chibi': ['アニメに出てくる小さなりすのマスコットキャラクター。とても高く、ちいさくて、かわいらしい声。はずむように話す。標準的な日本語。', 'アニメに出てくる小さなりすのマスコットキャラクター。とても高くてかわいらしい声。大喜びで、はしゃぎながら話す。標準的な日本語。'],
  'deka': ['アニメに出てくる大きなぞうのマスコットキャラクター。とても低くて太い、のんびりした男性の声。とてもゆっくり話す。標準的な日本語。', 'アニメに出てくる大きなぞうのマスコットキャラクター。とても低くて太い、のんびりした男性の声。うれしそうに、おおらかに話す。標準的な日本語。'],
  'neko': ['アニメに出てくるねこのマスコットキャラクター。鼻にかかった、あまえたような高めの女性の声。きまぐれに、のびやかに話す。標準的な日本語。', 'アニメに出てくるねこのマスコットキャラクター。鼻にかかった高めの女性の声。得意げに、うれしそうに話す。標準的な日本語。'],
  'inu': ['アニメに出てくる子犬のマスコットキャラクター。元気で素直な、少しハスキーで高めの声。はあはあと息をはずませるように、うれしそうに話す。標準的な日本語。', 'アニメに出てくる子犬のマスコットキャラクター。元気で素直な、少しハスキーで高めの声。大興奮で喜びながら話す。標準的な日本語。'],
  'robo': ['アニメに出てくるロボットの声。中性的で、抑揚のない、平らな話し方。一語ずつ、はっきりと区切って話す。標準的な日本語。', None],
  'yousei': ['アニメに出てくる小さな妖精の女性の声。きらきらと高く、すきとおった、ささやくような声。楽しげに話す。標準的な日本語。', 'アニメに出てくる小さな妖精の女性の声。きらきらと高く、すきとおった声。うっとりと喜びながら話す。標準的な日本語。'],
}
_V = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', f"import {{VOICES}} from 'file://{ROOT}/src/core/voices.js'; console.log(JSON.stringify(Object.fromEntries(VOICES.map((v) => ['c_' + v.id, v.lines]))))"]))
for k, L in _V.items(): ALL[k] = {q: [t] for q, t in L.items()}; a, b = CHARA[k[2:]]; CAST[k] = [a, b or a, L['hello'], L['great']]
PACE = {'c_baachan': (3, 9), 'c_jiisan': (3, 9), 'c_deka': (2.6, 8), 'c_ottori': (3, 9), 'c_oneesan': (3.2, 9), 'c_robo': (3, 9.5), 'b_so': (2.6, 8), 'b_tsukino': (3, 9), 'b_amane': (3.2, 9), 'b_kagura': (3, 9), 'b_mugi': (3.5, 9.5), 'b_nagi': (3.5, 9.5), 'gen': (3.5, 9.5), 'goro': (2.8, 8.5), 'reika': (3.8, 10)} # 話す速さの、ちょうどよい幅（1 秒の音の数）
CALM = '明るくて親しみやすい若い女性のゴルフキャディ。となりの人に話しかけるように、自然に、はきはきと話す。'
JOY = '明るい若い女性のゴルフキャディ。すばらしい一打を見て、思わず笑顔で弾んだ声をあげる。心からうれしそうに。'
SOFT = '明るい若い女性のゴルフキャディ。少し残念そうに、でもやさしく励ますように話す。'
JOYS = 'in great shot nice perfect touch on close ace eagle birdie par holed win'.split(); SOFTS = 'right left water ob inSand tree lip short bogey over lose'.split()
# 読み方だけを変える（画面の文字はそのまま）
READ = [('助太刀', 'すけだち'), ('204ヤード', 'にひゃくよんヤード'), ('ホールインワン', 'ホール・イン・ワン'), ('OBです', 'オービーです'), ('4番', 'よんばん'), ('5番', 'ごばん'), ('6番', 'ろくばん'), ('7番', 'ななばん'), ('8番', 'はちばん'), ('9番', 'きゅうばん'), ('打ち', 'うち'), ('一打', 'いちだ'), ('上りです', 'のぼりです'), ('下りです', 'くだりです'), ('上りだ', 'のぼりだ'), ('下りだ', 'くだりだ'), ('上りよ', 'のぼりよ'), ('下りよ', 'くだりよ'), ('上りで', 'のぼりで'), ('下りで', 'くだりで'), ('OB', 'オービー'), ('強め', 'つよめ'), ('跳ね', 'はね'), ('お砂', 'おすな'), ('報告！ 左であります', '報告！ ひだりであります'), ('必ず入るであります', 'かならず、はいるであります'), ('冷たいであります', 'つめたいであります'), ('お供するであります', 'おともするであります'), ('敬礼！', 'けいれい！'), ('球、拾って', 'たま、ひろって')]
def say(t):
    t = t.replace('入りますよ', 'はいりますよ').replace('入っちゃ', 'はいっちゃ').replace('惜しい', 'おしい').replace('乗りました', 'のりました').replace('向かい風', 'むかいかぜ')
    for a, b in READ: t = t.replace(a, b)
    return t
items = lambda c: [(f'{k}_{i}', k, t) for k, L in ALL[c].items() for i, t in enumerate(L)]
path = lambda c, k, t, n: f"{WORK}/{hashlib.md5((say(t) + k + ('' if c == 'koharu' else c)).encode()).hexdigest()[:12]}_{n}.wav"
def design(who=None, takes=3): # 声の見本。ふだんの声と、それにいちばん似た「よろこんだ声」を選ぶ
    import torch; from qwen_tts import Qwen3TTSModel
    m = Qwen3TTSModel.from_pretrained(os.environ['TTS_DESIGN'], device_map='cpu', dtype=torch.bfloat16)
    for c, (calm, joy, t0, t1) in CAST.items():
        if who and c not in who.split(','): continue
        for n in range(takes):
            for q, d, t in (('calm', calm, t0), ('joy', joy, t1)):
                f = f'{WORK}/ref_{c}_{q}{n}.wav'
                if os.path.exists(f): continue
                torch.manual_seed(7 + n); w, sr = m.generate_voice_design(text=t, language='Japanese', instruct=d, max_new_tokens=200); sf.write(f, w[0], sr); print(f, round(len(w[0]) / sr, 2), flush=True)
def make(part, parts, takes, who, only=None): # only: 録り直す文の id（カンマ区切り）
    import torch; torch.set_num_threads(max(1, os.cpu_count() // parts)); from qwen_tts import Qwen3TTSModel
    load = lambda k: Qwen3TTSModel.from_pretrained(os.environ[k], device_map='cpu', dtype=torch.bfloat16); m = load('TTS_MODEL' if who == 'koharu' else 'TTS_BASE'); refs = json.load(open(f'{WORK}/refs.json')) if who != 'koharu' else {} # refs.json: {"gen": [calm の番号, joy の番号（null なら calm を使う）], …}
    prompt = {}
    for c in who.split(','):
        for i, q in enumerate(('calm', 'joy')):
            if c in CAST and refs[c][0] is None: q, i = 'joy', 1 # ふだんの見本が合わないときは、喜びの見本だけで両方を作る
            if c in CAST: prompt[c, q] = prompt[c, 'calm'] if refs[c][i] is None else m.create_voice_clone_prompt(ref_audio=f'{WORK}/ref_{c}_{q}{refs[c][i]}.wav', ref_text=CAST[c][2 + i])
    for c in who.split(','): prompt.setdefault((c, 'calm'), prompt.get((c, 'joy')))
    todo = [(c, *q) for c in who.split(',') for q in items(c) if not only or f'{c}.{q[0]}' in only.split(',')]; start = 0
    while only and os.path.exists(path(todo[0][0], todo[0][2], todo[0][3], start)): start += 1
    for n in range(start, start + takes):
        for c, id, k, t in todo[part::parts]:
            f = path(c, k, t, n)
            if os.path.exists(f): continue
            torch.manual_seed(100 + n); w, sr = m.generate_custom_voice(text=say(t), language='Japanese', speaker='ono_anna', instruct=JOY if k in JOYS else SOFT if k in SOFTS else CALM, max_new_tokens=160) if c == 'koharu' else m.generate_voice_clone(text=say(t), language='Japanese', voice_clone_prompt=prompt[c, 'joy' if k in JOYS else 'calm'], max_new_tokens=260 if c in BOSS else 160)
            sf.write(f, w[0], sr); print(c, id, n, round(len(w[0]) / sr, 2), flush=True)
def kana(s):
    import pyopenjtalk; return re.sub(r'[^ァ-ヴー]', '', pyopenjtalk.g2p(s, kana=True)) # 漢字と数字の書き方の違いをなくす
def dist(a, b):
    d = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        p, d[0] = d[0], i
        for j, y in enumerate(b, 1): p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (x != y))
    return d[-1] / max(1, len(a))
def trim(w, sr): # 前後の無音を切り、声の大きさをそろえる
    e = np.sqrt(np.convolve(w ** 2, np.ones(480) / 480, 'same')); on = np.where(e > max(0.006, e.max() * 0.03))[0]; a, b = max(0, on[0] - int(.03 * sr)), min(len(w), on[-1] + int(.12 * sr)); w = w[a:b].copy(); n = int(.012 * sr); w[:n] *= np.linspace(0, 1, n); w[-n * 4:] *= np.linspace(1, 0, n * 4)
    v = e[e > e.max() * 0.15]; w *= 0.115 / np.sqrt((v ** 2).mean()); return np.tanh(w * 1.05) if abs(w).max() > .95 else w
def robot(w, sr): # 機械の声: 短い響きと、低いうなりを重ねる
    t = np.arange(len(w)) / sr; o = w * (.62 + .38 * np.sign(np.sin(2 * np.pi * 58 * t))) ; D = int(.0072 * sr); o[D:] += .55 * w[:-D]; o[2 * D:] += .35 * w[:-2 * D]; return o * .8 * abs(w).max() / abs(o).max()
def pick(c):
    from faster_whisper import WhisperModel
    W = WhisperModel(os.environ.get('WHISPER', 'small'), device='cpu', compute_type='int8'); hf = f'{WORK}/heard.json'; H = json.load(open(hf)) if os.path.exists(hf) else {}; out = [np.zeros(2400)]; idx = {}; at = .1; worst = []
    lo, hi = PACE.get(c, (4.5, 10.5))
    for id, k, t in items(c):
        best = None
        for n in range(9):
            f = path(c, k, t, n)
            if not os.path.exists(f): continue
            w, sr = sf.read(f); w = trim(w, sr); q = np.interp(np.arange(0, len(w), sr / 16000), np.arange(len(w)), w).astype(np.float32); n0 = os.path.basename(f); H[n0] = hear = H.get(n0) or ''.join(s.text for s in W.transcribe(q, language='ja', beam_size=5, initial_prompt='ゴルフのキャディの会話。バーディ、グリーン、アイアン、ウェッジ。')[0]); d = dist(kana(say(t)), kana(hear)); pace = len(kana(say(t))) / (len(w) / sr); score = d + (max(0, lo - pace) + max(0, pace - hi)) * .15
            if best is None or score < best[0]: best = (score, w, sr, hear, d, pace, n)
        s, w, sr, hear, d, pace, n = best; w = robot(w, sr) if c == 'c_robo' else w; print(f"{c} {'  ' if d < .12 else '? '}{id} 案{n} ずれ{d:.2f} 速さ{pace:.1f} {len(w)/sr:.1f}秒 | {t} | {hear}", flush=True)
        idx[id] = [round(at, 3), round(len(w) / sr, 3)]; out += [w, np.zeros(int(sr * .25))]; at += len(w) / sr + .25; worst += [f'{c}.{id}'] if d >= .12 else []
    json.dump(H, open(hf, 'w'), ensure_ascii=False); full = np.concatenate(out); wav = f'{WORK}/voice_{c}.wav'; sf.write(wav, full, sr); subprocess.check_call(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-ac', '1', '-ar', '44100', '-b:a', '64k', f'{ROOT}/public/audio/voice_{c}.mp3']); json.dump(idx, open(f'{ROOT}/public/audio/voice_{c}.json', 'w')); print(c, '合計', round(at, 1), '秒  要確認', worst)
if __name__ == '__main__':
    a = sys.argv[1:]
    if a[:1] == ['design']: design(*a[1:2], *map(int, a[2:3]))
    elif a[:1] == ['make']: make(int(a[1]), int(a[2]), int(a[3]), *a[4:6])
    elif a[:1] == ['pick']: [pick(c) for c in (a[1].split(',') if a[1:] else ALL)]  # 聞き取りの結果は VOICE_WORK/heard.json に残り、2 度目からは早い
    else: print('使い方は、このファイルの上に書いてあります')
