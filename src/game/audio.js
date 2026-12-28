// 効果音と曲。曲・短い曲・歓声・鳥の声は、サウンドフォントで録音した public/audio/*.mp3（作るのは tools/bake/music.mjs）
// 打球や着地の音は、強さで変わるように、その場で合成する
import { BASE } from '../core/loader.js';
import { useAudio, voiceStop } from '../core/voiceplay.js';
let loading = null, wait = null, quiet = false, ctx, out, se, bgm, air, vo, buf, talk = null, who = 'koharu', vmap = null, vbuf = null, course = false, env3 = null, on = { se: true, bgm: true, env: true, voice: true }, want = null, cur = null, jin = null, nature = null;
const now = () => ctx.currentTime, semi = (n) => 440 * 2 ** ((n - 69) / 12);
export const LOOP = { title: 66.206897, front: 76.8, back: 68.571429, rival: 60, relax: 55.384615, birds: 32, umi: 71.111111, momiji: 87.272727, kazan: 58.181818, candy: 60.952381, port: 51.428571, ghost: 62.608696, space: 68.571429, take: 83.478261, akane: 73.846154, yuki: 80, tsuki: 75.789474, yuen: 50.232558, kobito: 71.111111, machi: 68.571429, dino: 78.367347, book: 68.571429, clock: 64, mitsurin: 73.846154, iseki: 87.272727, kaitei: 68.571429, sora: 77.419355, toy: 58.181818, festa: 60.952381, icecave: 73.846154, circus: 55.652174, pyramid: 80, ninja: 53.333333, lab: 60.952381, abyss: 43.636364, thunder: 50.526316, forge: 66.206897, darkcastle: 60, rainbow: 51.2, onsen: 83.478261, tanada: 41.73913, savanna: 65.084746, mizu: 38.918919, kiri: 76.8 }, LV = 0.62; // くり返しの長さ（秒）は音声と合わせる
const JINGLE = { nice: 0, win: 1, sad: 2, clap: 3, great: 4, clear: 5, lose: 6, buy: 7, level: 8 }, VOL = { nice: 0.55, win: 0.8, sad: 0.8, clap: 0.9, great: 0.85, clear: 0.9, lose: 0.85, buy: 0.75, level: 0.75 }; // 4 秒ごとに並んでいる
export function unlock() { // iPhone は最初の指のタッチでしか音を始められない
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { ctx = new C(); } catch { return; }
    out = ctx.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 5; out.connect(ctx.destination); se = ctx.createGain(); bgm = ctx.createGain(); air = ctx.createGain(); bgm.gain.value = 0; se.connect(out); bgm.connect(ctx.destination); air.connect(ctx.destination); vo = ctx.createGain(); vo.gain.value = 1.15; vo.connect(out);
    buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // 野外らしい、短くてやわらかい響き
    const n = Math.floor(ctx.sampleRate * 0.9), ir = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { const t = i / n; l += ((Math.random() * 2 - 1) - l) * (0.5 - 0.42 * t); q[i] = l * (1 - t) ** 3.2 * (i < 0.012 * ctx.sampleRate ? 0 : 1); } }
    const v = ctx.createConvolver(), w = ctx.createGain(); v.buffer = ir; w.gain.value = 0.3; se.connect(v).connect(w).connect(out); apply();
    get('jingle').then((q) => (jin = q)); useAudio(ctx, vo); voiceOf(who); document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend().catch(() => {}); else ctx.resume().catch(() => {}); }); // 画面を離れたら止める
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {}); if (want && !cur) start();
}
const get = (n) => fetch(`${BASE}audio/${n}.mp3`).then((r) => { if (!r.ok) throw new Error(n); return r.arrayBuffer(); }).then((b) => new Promise((ok, ng) => ctx.decodeAudioData(b, ok, ng))).catch(() => null); // 読めなければ、その音だけ鳴らない
const apply = () => { if (!ctx) return; se.gain.value = on.se ? 0.9 : 0; air.gain.setTargetAtTime(on.env ? 1 : 0, now(), 0.2); vo.gain.setTargetAtTime(on.voice ? 1.15 : 0, now(), 0.05); if (!on.voice) { hush(); voiceStop(); } bgm.gain.cancelScheduledValues(now()); bgm.gain.setTargetAtTime(on.bgm ? level() : 0, now(), 0.25); };
const level = () => (course ? 0.3 : LV); // コースでは、環境音が聞こえるように曲を小さくする
export const setAudio = (o) => { Object.assign(on, o); apply(); if (ctx && want && !cur) start(); };
// ── 曲 ──
function loop(b, len, dst) { if (!b.seam) { b.seam = true; const R = b.sampleRate, i0 = Math.round(0.08 * R), i1 = Math.round((0.08 + len) * R), n = Math.round(0.04 * R); for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) { const k = i / n; d[i1 - n + i] = d[i1 - n + i] * (1 - k) + d[i0 - n + i] * k; } } } // つなぎ目を重ねる
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.loop = true; s.loopStart = 0.08; s.loopEnd = 0.08 + len; g.gain.setValueAtTime(0.0001, now()); g.gain.exponentialRampToValueAtTime(1, now() + 0.35); s.connect(g).connect(dst); s.start(0, 0.08); return { s, g }; }
const fade = (q, d = 0.7) => { if (!q?.s) return; q.g.gain.cancelScheduledValues(now()); q.g.gain.setTargetAtTime(0, now(), d / 3); q.s.stop(now() + d + 0.2); };
async function start() { // 曲は 1 つずつ読む。切り替えが重なったら、最後に頼まれたものだけを鳴らす
  if (!on.bgm) return; const k = want, me = (cur = { k }), b = await get(k); if (cur !== me) return; if (!b) { cur.k = null; return; } Object.assign(me, loop(b, LOOP[k], bgm));
}
export function music(k) { if (want === k && (cur?.k === k || !ctx)) return; want = k; if (!ctx) return; fade(cur); cur = null; if (k) start(); }
// ── 環境音（コースに出ている間） ── 鳥の声は録音。風・木の葉・水辺は、風の強さと場所に合わせて鳴り方が変わる
function bed() { // 風の 3 つの音のもと。ずっと鳴らし、大きさだけを変える
  const n = ctx.sampleRate * 7, b = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let p = 0, q = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; p = p * 0.985 + w * 0.1; q = q * 0.8 + w * 0.2; d[i] = p * 0.55 + q * 0.45; } const m = ctx.sampleRate / 4; for (let i = 0; i < m; i++) { const k = i / m; d[n - m + i] = d[n - m + i] * Math.sqrt(1 - k) + d[i] * Math.sqrt(k); } b.loopFrom = 0.25; }
  const ch = (type, f, q, rate) => { const s = ctx.createBufferSource(), l = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; s.loop = true; s.loopStart = 0.25; s.loopEnd = 7; s.playbackRate.value = rate; l.type = type; l.frequency.value = f; l.Q.value = q; g.gain.value = 0; s.connect(l).connect(g).connect(air); s.start(0, Math.random() * 5); return { s, l, g }; };
  return { wind: ch('lowpass', 420, 0.6, 0.8), leaf: ch('highpass', 2400, 0.5, 1), pond: ch('bandpass', 620, 0.8, 0.55), rain: ch('highpass', 1300, 0.4, 0.9), t: 0, drip: 2, far: 14 };
}
export async function birds(run, sing = true) {
  if (course !== !!run) { course = !!run; if (ctx) apply(); } if (!ctx) return; if (!run) { fade(nature); nature = null; for (const k of ['wind', 'leaf', 'pond', 'rain']) if (env3) { env3[k].g.gain.setTargetAtTime(0, now(), 0.3); env3[k].s.stop(now() + 1.6); } env3 = null; return; }
  env3 ??= bed(); if (!sing) { fade(nature); nature = null; quiet = true; return; } quiet = false; if (nature) return; const me = (nature = {}), b = await get('birds'); if (b && nature === me) { const v = ctx.createGain(); v.gain.value = 3.4; v.connect(air); Object.assign(me, loop(b, LOOP.birds, v)); }
}
const blip = (f, d, v, to, at = 0) => tone(f, d, { v, to, at, a: 0.012, dst: air });
export function ambient(dt, { wind = 0, trees = 0, pond = 99, up = 0, rain = 0 }) { // 毎フレーム呼ぶ。wind: 風速 / trees: 近くの木の多さ 0..1 / pond: 水辺までの m / up: 地面からの高さ
  if (course && ctx && !env3) birds(true, !quiet); const e = env3; if (!e || !on.env) return; e.t -= dt; const near = clamp01(1 - (pond - 4) / 34);
  if (e.t <= 0) { e.t = 0.5 + Math.random() * 1.3; const gust = 0.55 + Math.random() * 0.75, w = Math.min(1, (0.16 + wind / 8 + Math.min(0.5, up / 60)) * gust), t = now(); e.wind.g.gain.setTargetAtTime(0.75 * w, t, 0.7); e.wind.l.frequency.setTargetAtTime(260 + 620 * w, t, 0.7); e.rain.g.gain.setTargetAtTime(rain * (0.3 + 0.08 * gust), t, 0.6); e.leaf.g.gain.setTargetAtTime(0.5 * w * (0.2 + 0.8 * trees), t, 0.45); e.pond.g.gain.setTargetAtTime(0.4 * near * (0.7 + 0.5 * Math.random()), t, 0.5); }
  if (near > 0.1 && (e.drip -= dt) <= 0) { e.drip = 0.25 + Math.random() * 1.1; blip(380 + Math.random() * 420, 0.09, 0.07 * near, 700 + Math.random() * 600); }
  if ((e.far -= dt) <= 0) { e.far = 26 + Math.random() * 34; if (Math.random() < 0.6) { blip(1500, 0.07, 0.035, 1100); blip(2300, 0.05, 0.02, 1900); } else for (let i = 0; i < 3; i++) blip(620, 0.2, 0.035, 480, i * 0.42); } // 遠くの組の打球音か、カラス
}
const clamp01 = (v) => Math.max(0, Math.min(1, v));
// ── キャディの声 ── 録音があればそれを、なければ端末の日本語の声を使う。長さ（秒）を返す
export function hush() { wait = null; if (talk) { try { talk.stop(); } catch { /* もう終わっている */ } talk = null; } try { window.speechSynthesis?.cancel(); } catch { /* 使えない環境 */ } }
export function voiceOf(id) { // 選んだキャディの録音だけを読む
  if (who === id && (vmap || !ctx)) return; who = id; vmap = vbuf = null; if (!ctx) return; const L = (loading = fetch(`${BASE}audio/voice_${id}.json`).then((r) => (r.ok ? r.json() : null)).then(async (m) => { if (!m || who !== id) return; const b = await get(`voice_${id}`); if (who === id && b) { vbuf = b; vmap = m; } }).catch(() => {}).then(() => { if (loading === L) loading = null; }));
}
function clip(b, m) { const s = ctx.createBufferSource(); s.buffer = b; s.connect(vo); s.start(0, m[0], m[1]); talk = s; const t = now(); if (on.bgm) { bgm.gain.cancelScheduledValues(t); bgm.gain.setTargetAtTime(level() * 0.5, t, 0.08); bgm.gain.setTargetAtTime(level(), t + m[1], 0.4); } return m[1]; } // 声の間は、曲を小さくする
// ── ぬしの声 ── 章を開いたら、その章のぬしの録音だけを読む。key は s<場面>_<番号> か win_0（tools/bake/voice.py と同じ）
let bv = null;
export function bossVoice(id) { if (!ctx) return null; if (bv?.id === id) return bv.p; const q = (bv = { id }); return (q.p = Promise.all([fetch(`${BASE}audio/voice_${id}.json`).then((r) => (r.ok ? r.json() : null)), get(`voice_${id}`)]).then(([m, b]) => { if (!m || !b) throw 0; q.m = m; q.b = b; }).catch(() => { if (bv === q) bv = null; })); }
export function bossSay(id, key) { hush(); if (!on.voice || !ctx) return; const k = (wait = {}); bossVoice(id)?.then(() => { if (wait !== k || !on.voice || ctx.state !== 'running') return; const m = bv?.id === id && bv.m?.[key]; if (m) clip(bv.b, m); }); }
export function speak(id, text) {
  hush(); if (!on.voice || !ctx || ctx.state !== 'running') return 0; const m = vmap?.[id]; if (!vmap && loading) { const k = (wait = {}), t = now(); loading.then(() => { if (wait === k && now() - t < 4) speak(id, text); }); return 0; } // 録音の読み込み中は、少し待ってから話す
  if (m) return clip(vbuf, m);
  try { const y = window.speechSynthesis, L = y?.getVoices().filter((v) => /^ja/i.test(v.lang)) || [], v = L.find((q) => /Nanami|Natural|Premium|Enhanced|拡張|プレミアム/i.test(q.name)) || L.find((q) => /Kyoko|O-Ren|Haruka|Ayumi|Google/i.test(q.name)) || L[0]; if (!v) return 0; const u = new SpeechSynthesisUtterance(text.replace(/、/g, '')); u.voice = v; u.lang = 'ja-JP'; u.pitch = 1.15; u.rate = 1.08; y.speak(u); } catch { /* 声なしで進む */ } return 0;
}
function jingle(k) { if (!jin) return false; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = jin; g.gain.value = VOL[k]; s.connect(g).connect(se); s.start(0, JINGLE[k] * 4, 3.9); if (on.bgm && !['nice', 'buy', 'clap'].includes(k)) { const t = now(); bgm.gain.cancelScheduledValues(t); bgm.gain.setTargetAtTime(level() * 0.35, t, 0.08); bgm.gain.setTargetAtTime(level(), t + 2.8, 0.5); } return true; } // 短い曲の間は、曲を小さくする
const env = (g, t, a, v, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
function tone(f, d, { v = 0.3, type = 'sine', to, at = 0, a = 0.002, dst = se } = {}) { const t = now() + at, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); env(g, t, a, v, d); o.connect(g).connect(dst); o.start(t); o.stop(t + a + d + 0.05); }
function hiss(d, { v = 0.3, f = 2000, q = 1, to, type = 'bandpass', at = 0, a = 0.001 } = {}) { const t = now() + at, s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = buf; s.loop = true; b.type = type; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + d); b.Q.value = q; env(g, t, a, v, d); s.connect(b).connect(g).connect(se); s.start(t, Math.random() * 0.8); s.stop(t + a + d + 0.05); }
// 高さが折れ線で動く音。f: [時刻, 高さ] の並び / form: 口の形のように動くフィルター
function glide(f, v, { type = 'sine', form, q = 4, at = 0 } = {}) { const t = now() + at, d = f.at(-1)[0], o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; f.forEach(([a, h], i) => (i ? o.frequency.exponentialRampToValueAtTime(h, t + a) : o.frequency.setValueAtTime(h, t))); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + Math.min(0.03, d * 0.25)); g.gain.setValueAtTime(v, t + d * 0.55); g.gain.exponentialRampToValueAtTime(0.0001, t + d); let n = o; if (form) { const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = q; form.forEach(([a, h], i) => (i ? b.frequency.linearRampToValueAtTime(h, t + a) : b.frequency.setValueAtTime(h, t))); n = o.connect(b); } n.connect(g).connect(se); o.start(t); o.stop(t + d + 0.05); }
const FX = {
  tap: () => tone(880, 0.06, { v: 0.12, type: 'triangle', to: 1200 }), tick: () => tone(1500, 0.03, { v: 0.1, type: 'square' }), set: () => { tone(1100, 0.07, { v: 0.18, type: 'triangle' }); hiss(0.03, { v: 0.1, f: 5000 }); },
  whoosh: (p = 1) => hiss(0.26, { v: 0.22 * p, f: 500, to: 2600, q: 0.8, a: 0.1 }),
  driver: (p = 1) => { hiss(0.035, { v: 0.9 * p, f: 3600, q: 0.7 }); for (const [f, v, d] of [[2350, 0.3, 0.42], [3520, 0.2, 0.3], [5180, 0.12, 0.2], [1240, 0.2, 0.16]]) tone(f, d, { v: v * p }); tone(210, 0.1, { v: 0.5 * p, to: 90 }); },
  iron: (p = 1) => { hiss(0.045, { v: 0.95 * p, f: 2500, q: 0.6 }); hiss(0.14, { v: 0.3 * p, f: 700, q: 0.7, at: 0.012 }); tone(1750, 0.12, { v: 0.2 * p }); tone(170, 0.11, { v: 0.55 * p, to: 70 }); },
  fuwa: (p = 1) => { tone(300, 0.2, { v: 0.45 * p, to: 720 }); tone(900, 0.3, { v: 0.16 * p, type: 'triangle', to: 1500, at: 0.03 }); hiss(0.12, { v: 0.35 * p, f: 900 }); },
  putt: (p = 1) => { tone(1150, 0.05, { v: 0.3 + 0.25 * p }); tone(420, 0.07, { v: 0.35, to: 300 }); hiss(0.015, { v: 0.3, f: 3500 }); },
  sandhit: () => { hiss(0.28, { v: 0.8, f: 1500, to: 500, q: 0.5 }); tone(130, 0.12, { v: 0.4, to: 60 }); },
  // 特別なクラブ: ふつうの打音に重ねる
  kujira: (p = 1) => { glide([[0, 150], [0.09, 330], [0.3, 120]], 0.5 * p); glide([[0, 420], [0.35, 760], [0.75, 480]], 0.13, { type: 'triangle', at: 0.12 }); for (let i = 0; i < 6; i++) tone(500 + i * 130, 0.07, { v: 0.12, to: 1100 + i * 190, at: 0.06 + i * 0.055 }); },
  rocket: (p = 1) => { hiss(1.1, { v: 0.6 * p, f: 300, to: 2600, q: 0.5, a: 0.05 }); glide([[0, 70], [0.5, 190], [1.1, 420]], 0.22 * p, { type: 'sawtooth', form: [[0, 200], [1.1, 1400]], q: 1 }); },
  neko: () => glide([[0, 560], [0.09, 880], [0.2, 820], [0.36, 520]], 0.55, { type: 'sawtooth', form: [[0, 800], [0.1, 2100], [0.22, 1500], [0.36, 700]], q: 2.2, at: 0.05 }),
  ichigo: (p = 1) => { tone(420, 0.08, { v: 0.45 * p, to: 1500 }); [84, 88, 91].forEach((n, i) => tone(semi(n), 0.28, { v: 0.14, type: 'triangle', at: 0.05 + i * 0.05 })); },
  kame: (p = 1) => { for (const [f, t] of [[640, 0], [480, 0.09], [560, 0.18]]) { tone(f, 0.09, { v: 0.4 * p, to: f * 0.8, at: t }); hiss(0.02, { v: 0.2, f: 1600, at: t }); } },
  hiyoko: () => [0, 0.13, 0.3].forEach((t, i) => glide([[0, 2500], [0.04, 3700 + i * 150], [0.1, 2700]], 0.2, { at: 0.03 + t })),
  star: () => [79, 84, 88, 91, 96].forEach((n, i) => tone(semi(n), 0.4, { v: 0.13, type: 'triangle', at: i * 0.045 })),
  roar: (p = 1) => { glide([[0, 120], [0.15, 210], [0.5, 150], [0.9, 70]], 0.55 * p, { type: 'sawtooth', form: [[0, 300], [0.25, 1100], [0.9, 250]], q: 1.2 }); hiss(0.9, { v: 0.4 * p, f: 500, to: 1800, q: 0.5, a: 0.06 }); },
  thud: (p = 1) => { tone(120, 0.18, { v: 0.6 * p, to: 48 }); hiss(0.07, { v: 0.35, f: 900, q: 0.6 }); },
  train: () => { for (const f of [370, 466]) tone(f, 0.42, { v: 0.16, type: 'sawtooth' }); for (let i = 0; i < 4; i++) hiss(0.04, { v: 0.22, f: 1500, at: 0.3 + i * 0.11 + (i % 2) * -0.04 }); },
  taiko: (p = 1) => { tone(150, 0.42, { v: 0.85 * p, to: 72 }); hiss(0.05, { v: 0.4, f: 700 }); tone(1300, 0.05, { v: 0.22, type: 'square', at: 0.2 }); tone(1300, 0.05, { v: 0.22, type: 'square', at: 0.3 }); },
  ufo: () => { for (let i = 0; i < 5; i++) glide([[0, 520], [0.07, 980], [0.14, 520]], 0.16, { at: i * 0.13 }); }, pop: (p = 1) => { tone(320, 0.07, { v: 0.5 * p, to: 1400 }); hiss(0.02, { v: 0.25, f: 3000 }); },
  squeak: () => { glide([[0, 900], [0.08, 1500], [0.2, 1100]], 0.25, { type: 'square', form: [[0, 1500], [0.2, 900]], q: 3 }); glide([[0, 950], [0.1, 1650], [0.22, 1000]], 0.22, { type: 'square', form: [[0, 1600], [0.2, 900]], q: 3, at: 0.24 }); },
  juicy: (p = 1) => { hiss(0.16, { v: 0.4 * p, f: 1400, to: 3800, q: 1.4 }); tone(520, 0.1, { v: 0.3, to: 1250 }); }, slash: (p = 1) => { hiss(0.22, { v: 0.6 * p, f: 7000, to: 1800, q: 1.6 }); for (const f of [3300, 4700, 6200]) tone(f, 0.5, { v: 0.09 }); },
  zap: (p = 1) => { for (let i = 0; i < 6; i++) tone(2600 - i * 330 + Math.random() * 500, 0.045, { v: 0.22 * p, type: 'sawtooth', to: 300, at: i * 0.035 }); hiss(0.5, { v: 0.4 * p, f: 260, q: 0.6, at: 0.16 }); }, robo: () => [660, 990, 780, 1320].forEach((f, i) => tone(f, 0.06, { v: 0.14, type: 'square', at: i * 0.075 })),
  gear: () => { for (let i = 0; i < 9; i++) hiss(0.02, { v: 0.35, f: 2600 + (i % 2) * 900, q: 4, at: i * 0.045 }); }, boing: (p = 1) => glide([[0, 180], [0.07, 520], [0.16, 260], [0.26, 430], [0.38, 300]], 0.45 * p, { type: 'triangle' }), coin: () => { tone(1319, 0.08, { v: 0.2, type: 'square' }); tone(1976, 0.4, { v: 0.18, type: 'square', at: 0.08 }); },
  munch: () => [0, 0.13].forEach((t) => { hiss(0.07, { v: 0.5, f: 1700, q: 0.8, at: t }); tone(260, 0.05, { v: 0.25, to: 180, at: t }); }), leafy: () => [0, 0.08, 0.17].forEach((t) => hiss(0.16, { v: 0.28, f: 4600, q: 0.8, at: t })), ice: () => [2093, 2637, 3136, 4186].forEach((f, i) => tone(f, 0.5, { v: 0.09, at: i * 0.05 })),
  bubble: (p = 1) => { for (let i = 0; i < 6; i++) tone(420 + i * 110 + Math.random() * 90, 0.07, { v: 0.18 * p, to: 1000 + i * 180, at: i * 0.05 }); }, toot: () => { for (const t of [0, 0.16]) for (const f of [440, 554]) tone(f, t ? 0.24 : 0.09, { v: 0.15, type: 'square', at: t }); },
  ribbit: () => [0, 0.2].forEach((t) => glide([[0, 190], [0.05, 260], [0.16, 330]], 0.5, { type: 'square', form: [[0, 500], [0.16, 1400]], q: 2.5, at: t })), piano: () => { const r = [60, 62, 64, 65, 67, 69, 71, 72][(Math.random() * 8) | 0]; [0, 4, 7].forEach((n, i) => { const f = semi(r + n); tone(f, 0.9, { v: 0.2, type: 'triangle', at: i * 0.02 }); tone(f * 2, 0.4, { v: 0.06, at: i * 0.02 }); }); },
  magic: () => [72, 76, 79, 83, 86, 91].forEach((n, i) => tone(semi(n), 0.5, { v: 0.1, at: i * 0.06 })), skip: () => { hiss(0.14, { v: 0.5, f: 2200, to: 900, q: 0.7 }); tone(700, 0.09, { v: 0.3, to: 1500 }); },
  pop: () => { hiss(0.09, { v: 0.9, f: 1800, q: 0.6 }); tone(700, 0.12, { v: 0.35, type: 'triangle', to: 180 }); tone(1320, 0.18, { v: 0.2, at: 0.06 }); }, wall: (p = 1) => { const k = Math.min(1, p / 3); tone(330 + k * 160, 0.06, { v: 0.12 + 0.4 * k, type: 'triangle', to: 190 }); hiss(0.03, { v: 0.1 + 0.25 * k, f: 1500, q: 0.8 }); }, post: () => { tone(620, 0.12, { v: 0.32, type: 'triangle', to: 1100 }); tone(1240, 0.1, { v: 0.12, at: 0.05 }); }, boost: () => { hiss(0.35, { v: 0.35, f: 600, to: 3600, q: 1.2 }); tone(300, 0.3, { v: 0.2, type: 'sawtooth', to: 1200 }); }, warp: () => { for (let i = 0; i < 6; i++) tone(260 * 1.26 ** i, 0.1, { v: 0.16, type: 'triangle', at: i * 0.045 }); },
  no: () => { tone(330, 0.12, { v: 0.2, type: 'triangle' }); tone(262, 0.2, { v: 0.2, type: 'triangle', at: 0.11 }); },
  bounce: (s, v = 1) => { const k = Math.min(1, v / 10); if (s === 'bunker') hiss(0.2, { v: 0.5 * k, f: 1000, q: 0.5 }); else { tone(s === 'green' ? 190 : 140, 0.09, { v: 0.5 * k, to: 70 }); hiss(0.06, { v: 0.22 * k, f: s === 'rough' ? 1800 : 800, q: 0.6 }); } },
  splash: () => { hiss(0.55, { v: 0.8, f: 1300, to: 380, q: 0.5 }); for (let i = 0; i < 5; i++) tone(500 + Math.random() * 700, 0.09, { v: 0.14, to: 1300 + Math.random() * 500, at: 0.12 + i * 0.08 }); },
  leaf: () => hiss(0.22, { v: 0.35, f: 4200, q: 0.7 }), wood: () => { tone(520, 0.08, { v: 0.5, to: 330 }); hiss(0.03, { v: 0.4, f: 1800 }); }, flag: () => { tone(1900, 0.25, { v: 0.25 }); tone(2870, 0.18, { v: 0.14 }); }, lip: () => tone(700, 0.08, { v: 0.35, to: 420 }),
  step: () => { hiss(0.09, { v: 0.16, f: 1500 + Math.random() * 700, q: 0.6, a: 0.015 }); tone(95, 0.06, { v: 0.12, to: 60 }); },
  cup: () => { [0, 0.075, 0.13, 0.17].forEach((t, i) => { tone(820 - i * 60, 0.07, { v: 0.42 - i * 0.08, at: t, to: 600 }); hiss(0.02, { v: 0.18, f: 2600, at: t }); }); },
};
export const play = (k, ...a) => { if (!ctx || ctx.state !== 'running' || !on.se) return; try { if (k in JINGLE) jingle(k); else FX[k]?.(...a); } catch { /* 音が出せないときは黙って進む */ } };
export const stopAudio = () => { music(null); birds(false); hush(); };
