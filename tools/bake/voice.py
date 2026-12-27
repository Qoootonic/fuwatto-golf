# npm run bake:voice … キャディの声を録音して public/audio/voice_<id>.mp3 と voice_<id>.json（場所の一覧）を作る
#   使うもの: Qwen3-TTS 1.7B（Apache License 2.0）と、聞き取りで読み間違いを調べる Whisper（MIT）
#     こはる … CustomVoice の話者 ono_anna（TTS_MODEL） / ほかの 6 人 … VoiceDesign（TTS_DESIGN）に言葉で頼んで作った声を、Base（TTS_BASE）で全文に使う。実在の人の声は使わない
#   準備: pip install qwen-tts faster-whisper soundfile。ffmpeg も必要。作りかけは VOICE_WORK に残り、同じ文は作り直さない
#   使い方: voice.py design（声の見本を作る） → voice.py make <分担> <分担の数> <何回ずつ> <キャディの id,…> [文の id,…] → voice.py pick <キャディの id,…>
import os, sys, json, subprocess, hashlib, re
import numpy as np, soundfile as sf
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..')); WORK = os.environ.get('VOICE_WORK', '/tmp/fuwatto-voice'); os.makedirs(WORK, exist_ok=True)
ALL = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', f"import {{CADDIES}} from 'file://{ROOT}/src/game/data/caddie.js'; console.log(JSON.stringify(Object.fromEntries(CADDIES.map((c) => [c.id, c.lines]))))"]))
# 声の頼み方: [ふだんの声, よろこんだときの声]
CAST = {
  'gen': ['六十代の日本人男性。低く深みのある、少しかすれた温かい声。ゴルフ場のベテランキャディ。落ち着いて、ゆっくりと語りかける。標準的な日本語。', '六十代の日本人男性。低く深みのある、少しかすれた温かい声。ベテランキャディ。感心して、うれしそうに、力のこもった声で話す。標準的な日本語。', 'さあ、行こうか。風を見て、ゆっくり振ればいい。', 'おお、こいつはすごい！ 見事な一打だ！'],
  'hinata': ['十九歳の日本人男性。明るく元気で、少し高めのさわやかな声。先輩をしたう後輩。はきはきと、勢いよく話す。標準的な日本語。', '十九歳の日本人男性。明るく元気で、少し高めのさわやかな声。先輩をしたう後輩。大興奮して、弾んだ大きな声で喜ぶ。標準的な日本語。', '先輩、今日もよろしくお願いします。準備はばっちりです！', 'うわあ、先輩、すごいです！ 最高です！'],
  'reika': ['二十代後半の日本人女性。低めで落ち着いた、知的でクールな声。感情をおさえて、静かに、はっきりと話す。標準的な日本語。', '二十代後半の日本人女性。低めで落ち着いた、知的な声。めずらしくうれしそうに、ほほえみながら話す。標準的な日本語。', '風は右から。落ち着いて、いつも通りに打てばいいわ。', 'すばらしいわ。今の一打、とてもきれいだった！'],
  'mimi': ['アニメに出てくる小さなうさぎのマスコットキャラクター。とても高くてかわいらしい、弾むような声。無邪気に、楽しそうに話す。標準的な日本語。', 'アニメに出てくる小さなうさぎのマスコットキャラクター。とても高くてかわいらしい声。大喜びで、飛び跳ねながら叫ぶ。標準的な日本語。', 'こんにちは！ いっしょに、たのしく遊ぼうね！', 'わあい、やったやった！ すごーい！'],
  'goro': ['アニメに出てくる大きなくまのマスコットキャラクター。低くて丸い、のんびりした男性の声。眠そうに、とてもゆっくり、やさしく話す。標準的な日本語。', 'アニメに出てくる大きなくまのマスコットキャラクター。低くて丸い、のんびりした男性の声。おっとりしながらも、うれしそうに話す。標準的な日本語。', 'ふわあ、いい天気だねえ。のんびり行こうねえ。', 'おお、すごいねえ。うれしいねえ。'],
  'penta': ['アニメに出てくる小さなペンギンの隊長のマスコットキャラクター。少し高めで、ちょっと鼻にかかった、コミカルな少年のような声。きまじめに、きびきびと報告する。標準的な日本語。', 'アニメに出てくる小さなペンギンの隊長のマスコットキャラクター。少し高めで、ちょっと鼻にかかった、コミカルな少年のような声。感激して、元気いっぱいに報告する。標準的な日本語。', '報告します！ 本日は晴れ、絶好のゴルフ日和であります！', 'やったであります！ 大成功であります！'],
}
PACE = {'gen': (3.5, 9.5), 'goro': (2.8, 8.5), 'reika': (3.8, 10)} # 話す速さの、ちょうどよい幅（1 秒の音の数）
CALM = '明るくて親しみやすい若い女性のゴルフキャディ。となりの人に話しかけるように、自然に、はきはきと話す。'
JOY = '明るい若い女性のゴルフキャディ。すばらしい一打を見て、思わず笑顔で弾んだ声をあげる。心からうれしそうに。'
SOFT = '明るい若い女性のゴルフキャディ。少し残念そうに、でもやさしく励ますように話す。'
JOYS = 'nice perfect touch on close ace eagle birdie par holed win'.split(); SOFTS = 'right left water ob inSand tree lip short bogey over lose'.split()
# 読み方だけを変える（画面の文字はそのまま）
READ = [('ホールインワン', 'ホール・イン・ワン'), ('OBです', 'オービーです'), ('4番', 'よんばん'), ('5番', 'ごばん'), ('6番', 'ろくばん'), ('7番', 'ななばん'), ('8番', 'はちばん'), ('9番', 'きゅうばん'), ('打ち', 'うち'), ('一打', 'いちだ'), ('上りです', 'のぼりです'), ('下りです', 'くだりです'), ('上りだ', 'のぼりだ'), ('下りだ', 'くだりだ'), ('上りよ', 'のぼりよ'), ('下りよ', 'くだりよ'), ('上りで', 'のぼりで'), ('下りで', 'くだりで'), ('OB', 'オービー'), ('強め', 'つよめ'), ('跳ね', 'はね'), ('お砂', 'おすな'), ('報告！ 左であります', '報告！ ひだりであります'), ('必ず入るであります', 'かならず、はいるであります'), ('冷たいであります', 'つめたいであります'), ('お供するであります', 'おともするであります'), ('敬礼！', 'けいれい！'), ('球、拾って', 'たま、ひろって')]
def say(t):
    t = t.replace('入りますよ', 'はいりますよ').replace('入っちゃ', 'はいっちゃ').replace('惜しい', 'おしい').replace('乗りました', 'のりました').replace('向かい風', 'むかいかぜ')
    for a, b in READ: t = t.replace(a, b)
    return t
items = lambda c: [(f'{k}_{i}', k, t) for k, L in ALL[c].items() for i, t in enumerate(L)]
path = lambda c, k, t, n: f"{WORK}/{hashlib.md5((say(t) + k + ('' if c == 'koharu' else c)).encode()).hexdigest()[:12]}_{n}.wav"
def design(takes=3): # 声の見本。ふだんの声と、それにいちばん似た「よろこんだ声」を選ぶ
    import torch; from qwen_tts import Qwen3TTSModel
    m = Qwen3TTSModel.from_pretrained(os.environ['TTS_DESIGN'], device_map='cpu', dtype=torch.bfloat16)
    for c, (calm, joy, t0, t1) in CAST.items():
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
            if c in CAST: prompt[c, q] = prompt[c, 'calm'] if refs[c][i] is None else m.create_voice_clone_prompt(ref_audio=f'{WORK}/ref_{c}_{q}{refs[c][i]}.wav', ref_text=CAST[c][2 + i])
    todo = [(c, *q) for c in who.split(',') for q in items(c) if not only or f'{c}.{q[0]}' in only.split(',')]; start = 0
    while only and os.path.exists(path(todo[0][0], todo[0][2], todo[0][3], start)): start += 1
    for n in range(start, start + takes):
        for c, id, k, t in todo[part::parts]:
            f = path(c, k, t, n)
            if os.path.exists(f): continue
            torch.manual_seed(100 + n); w, sr = m.generate_custom_voice(text=say(t), language='Japanese', speaker='ono_anna', instruct=JOY if k in JOYS else SOFT if k in SOFTS else CALM, max_new_tokens=160) if c == 'koharu' else m.generate_voice_clone(text=say(t), language='Japanese', voice_clone_prompt=prompt[c, 'joy' if k in JOYS else 'calm'], max_new_tokens=160)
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
        s, w, sr, hear, d, pace, n = best; print(f"{c} {'  ' if d < .12 else '? '}{id} 案{n} ずれ{d:.2f} 速さ{pace:.1f} {len(w)/sr:.1f}秒 | {t} | {hear}", flush=True)
        idx[id] = [round(at, 3), round(len(w) / sr, 3)]; out += [w, np.zeros(int(sr * .25))]; at += len(w) / sr + .25; worst += [f'{c}.{id}'] if d >= .12 else []
    json.dump(H, open(hf, 'w'), ensure_ascii=False); full = np.concatenate(out); wav = f'{WORK}/voice_{c}.wav'; sf.write(wav, full, sr); subprocess.check_call(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-ac', '1', '-ar', '44100', '-b:a', '64k', f'{ROOT}/public/audio/voice_{c}.mp3']); json.dump(idx, open(f'{ROOT}/public/audio/voice_{c}.json', 'w')); print(c, '合計', round(at, 1), '秒  要確認', worst)
if __name__ == '__main__':
    a = sys.argv[1:]
    if a[:1] == ['design']: design()
    elif a[:1] == ['make']: make(int(a[1]), int(a[2]), int(a[3]), *a[4:6])
    elif a[:1] == ['pick']: [pick(c) for c in (a[1].split(',') if a[1:] else ALL)]  # 聞き取りの結果は VOICE_WORK/heard.json に残り、2 度目からは早い
    else: print('使い方は、このファイルの上に書いてあります')
