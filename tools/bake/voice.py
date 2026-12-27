# npm run bake:voice … キャディの声を録音して public/audio/voice.mp3 と voice.json（場所の一覧）を作る
#   使うもの: Qwen3-TTS 1.7B CustomVoice（Apache License 2.0、話者 ono_anna）と、聞き取りで読み間違いを調べる Whisper（MIT）
#   準備: pip install qwen-tts faster-whisper soundfile、モデルの置き場所を TTS_MODEL に書く。ffmpeg も必要。作りかけは VOICE_WORK に残り、同じ文は作り直さない
import os, sys, json, subprocess, hashlib, re
import numpy as np, soundfile as sf
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..')); WORK = os.environ.get('VOICE_WORK', '/tmp/fuwatto-voice'); os.makedirs(WORK, exist_ok=True)
LINES = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', f"import {{LINES}} from 'file://{ROOT}/src/game/data/caddie.js'; console.log(JSON.stringify(LINES))"]))
CALM = '明るくて親しみやすい若い女性のゴルフキャディ。となりの人に話しかけるように、自然に、はきはきと話す。'
JOY = '明るい若い女性のゴルフキャディ。すばらしい一打を見て、思わず笑顔で弾んだ声をあげる。心からうれしそうに。'
SOFT = '明るい若い女性のゴルフキャディ。少し残念そうに、でもやさしく励ますように話す。'
JOYS = 'nice perfect touch on close ace eagle birdie par holed win'.split(); SOFTS = 'right left water ob inSand tree lip short bogey over lose'.split()
# 読み方だけを変える（画面の文字はそのまま）
READ = [('ホールインワン', 'ホール・イン・ワン'), ('OBです', 'オービーです'), ('4番', 'よんばん'), ('5番', 'ごばん'), ('6番', 'ろくばん'), ('7番', 'ななばん'), ('8番', 'はちばん'), ('9番', 'きゅうばん'), ('打ち', 'うち'), ('一打', 'いちだ'), ('上りです', 'のぼりです'), ('下りです', 'くだりです')]
def say(t):
    t = t.replace('入りますよ', 'はいりますよ').replace('入っちゃ', 'はいっちゃ').replace('惜しい', 'おしい').replace('乗りました', 'のりました').replace('向かい風', 'むかいかぜ')
    for a, b in READ: t = t.replace(a, b)
    return t
ITEMS = [(f'{k}_{i}', k, t) for k, L in LINES.items() for i, t in enumerate(L)]
path = lambda k, t, n: f"{WORK}/{hashlib.md5((say(t) + k).encode()).hexdigest()[:12]}_{n}.wav"
def make(part, parts, takes, only=None): # only: 録り直す文の id（カンマ区切り）
    import torch; torch.set_num_threads(max(1, os.cpu_count() // parts)); from qwen_tts import Qwen3TTSModel
    m = Qwen3TTSModel.from_pretrained(os.environ['TTS_MODEL'], device_map='cpu', dtype=torch.bfloat16)
    for n in range(takes):
        for id, k, t in [q for q in ITEMS if not only or q[0] in only.split(',')][part::parts]:
            f = path(k, t, n)
            if os.path.exists(f): continue
            torch.manual_seed(100 + n); w, sr = m.generate_custom_voice(text=say(t), language='Japanese', speaker='ono_anna', instruct=JOY if k in JOYS else SOFT if k in SOFTS else CALM, max_new_tokens=160)
            sf.write(f, w[0], sr); print(id, n, round(len(w[0]) / sr, 2), flush=True)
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
def pick():
    from faster_whisper import WhisperModel
    W = WhisperModel(os.environ.get('WHISPER', 'small'), device='cpu', compute_type='int8'); hf = f'{WORK}/heard.json'; H = json.load(open(hf)) if os.path.exists(hf) else {}; out = [np.zeros(2400)]; idx = {}; at = .1; worst = []
    for id, k, t in ITEMS:
        best = None
        for n in range(9):
            f = path(k, t, n)
            if not os.path.exists(f): continue
            w, sr = sf.read(f); w = trim(w, sr); q = np.interp(np.arange(0, len(w), sr / 16000), np.arange(len(w)), w).astype(np.float32); n0 = os.path.basename(f); H[n0] = hear = H.get(n0) or ''.join(s.text for s in W.transcribe(q, language='ja', beam_size=5, initial_prompt='ゴルフのキャディの会話。バーディ、グリーン、アイアン、ウェッジ。')[0]); d = dist(kana(say(t)), kana(hear)); pace = len(kana(say(t))) / (len(w) / sr); score = d + (max(0, 4.5 - pace) + max(0, pace - 10.5)) * .15
            if best is None or score < best[0]: best = (score, w, sr, hear, d, pace, n)
        s, w, sr, hear, d, pace, n = best; print(f"{'  ' if d < .12 else '? '}{id} 案{n} ずれ{d:.2f} 速さ{pace:.1f} {len(w)/sr:.1f}秒 | {t} | {hear}", flush=True)
        idx[id] = [round(at, 3), round(len(w) / sr, 3)]; out += [w, np.zeros(int(sr * .25))]; at += len(w) / sr + .25; worst += [id] if d >= .12 else []
    json.dump(H, open(hf, 'w'), ensure_ascii=False); full = np.concatenate(out); wav = f'{WORK}/voice.wav'; sf.write(wav, full, sr); subprocess.check_call(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-ac', '1', '-ar', '44100', '-b:a', '80k', f'{ROOT}/public/audio/voice.mp3']); json.dump(idx, open(f'{ROOT}/public/audio/voice.json', 'w')); print('合計', round(at, 1), '秒  要確認', worst)
if __name__ == '__main__':
    if sys.argv[1:2] == ['make']: make(int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]), *sys.argv[5:6])
    elif sys.argv[1:2] == ['pick']: pick()  # 聞き取りの結果は VOICE_WORK/heard.json に残り、2 度目からは早い
    else: make(0, 1, 2); pick()
