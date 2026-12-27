// 効果音と曲。曲・短い曲・歓声・鳥の声は、サウンドフォントで録音した public/audio/*.mp3（作るのは tools/bake/music.mjs）
// 打球や着地の音は、強さで変わるように、その場で合成する
import { BASE } from '../core/loader.js';
let loading = null, wait = null, quiet = false, ctx, out, se, bgm, air, vo, buf, talk = null, who = 'koharu', vmap = null, vbuf = null, course = false, env3 = null, on = { se: true, bgm: true, env: true, voice: true }, want = null, cur = null, jin = null, nature = null;
const now = () => ctx.currentTime, semi = (n) => 440 * 2 ** ((n - 69) / 12);
const LOOP = { title: 66.206897, front: 76.8, back: 68.571429, rival: 60, relax: 55.384615, birds: 32 }, LV = 0.62; // くり返しの長さ（秒）は音声と合わせる
const JINGLE = { nice: 0, win: 1, sad: 2, clap: 3, great: 4, clear: 5, lose: 6, buy: 7, level: 8 }, VOL = { nice: 0.55, win: 0.8, sad: 0.8, clap: 0.9, great: 0.85, clear: 0.9, lose: 0.85, buy: 0.75, level: 0.75 }; // 4 秒ごとに並んでいる
export function unlock() { // iPhone は最初の指のタッチでしか音を始められない
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { ctx = new C(); } catch { return; }
    out = ctx.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 5; out.connect(ctx.destination); se = ctx.createGain(); bgm = ctx.createGain(); air = ctx.createGain(); bgm.gain.value = 0; se.connect(out); bgm.connect(ctx.destination); air.connect(ctx.destination); vo = ctx.createGain(); vo.gain.value = 1.15; vo.connect(out);
    buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // 野外らしい、短くてやわらかい響き
    const n = Math.floor(ctx.sampleRate * 0.9), ir = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { const t = i / n; l += ((Math.random() * 2 - 1) - l) * (0.5 - 0.42 * t); q[i] = l * (1 - t) ** 3.2 * (i < 0.012 * ctx.sampleRate ? 0 : 1); } }
    const v = ctx.createConvolver(), w = ctx.createGain(); v.buffer = ir; w.gain.value = 0.3; se.connect(v).connect(w).connect(out); apply();
    get('jingle').then((q) => (jin = q)); voiceOf(who); document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend().catch(() => {}); else ctx.resume().catch(() => {}); }); // 画面を離れたら止める
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {}); if (want && !cur) start();
}
const get = (n) => fetch(`${BASE}audio/${n}.mp3`).then((r) => { if (!r.ok) throw new Error(n); return r.arrayBuffer(); }).then((b) => new Promise((ok, ng) => ctx.decodeAudioData(b, ok, ng))).catch(() => null); // 読めなければ、その音だけ鳴らない
const apply = () => { if (!ctx) return; se.gain.value = on.se ? 0.9 : 0; air.gain.setTargetAtTime(on.env ? 1 : 0, now(), 0.2); vo.gain.setTargetAtTime(on.voice ? 1.15 : 0, now(), 0.05); if (!on.voice) hush(); bgm.gain.cancelScheduledValues(now()); bgm.gain.setTargetAtTime(on.bgm ? level() : 0, now(), 0.25); };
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
  return { wind: ch('lowpass', 420, 0.6, 0.8), leaf: ch('highpass', 2400, 0.5, 1), pond: ch('bandpass', 620, 0.8, 0.55), t: 0, drip: 2, far: 14 };
}
export async function birds(run, sing = true) {
  if (course !== !!run) { course = !!run; if (ctx) apply(); } if (!ctx) return; if (!run) { fade(nature); nature = null; for (const k of ['wind', 'leaf', 'pond']) if (env3) { env3[k].g.gain.setTargetAtTime(0, now(), 0.3); env3[k].s.stop(now() + 1.6); } env3 = null; return; }
  env3 ??= bed(); if (!sing) { fade(nature); nature = null; quiet = true; return; } quiet = false; if (nature) return; const me = (nature = {}), b = await get('birds'); if (b && nature === me) { const v = ctx.createGain(); v.gain.value = 3.4; v.connect(air); Object.assign(me, loop(b, LOOP.birds, v)); }
}
const blip = (f, d, v, to, at = 0) => tone(f, d, { v, to, at, a: 0.012, dst: air });
export function ambient(dt, { wind = 0, trees = 0, pond = 99, up = 0 }) { // 毎フレーム呼ぶ。wind: 風速 / trees: 近くの木の多さ 0..1 / pond: 水辺までの m / up: 地面からの高さ
  if (course && ctx && !env3) birds(true, !quiet); const e = env3; if (!e || !on.env) return; e.t -= dt; const near = clamp01(1 - (pond - 4) / 34);
  if (e.t <= 0) { e.t = 0.5 + Math.random() * 1.3; const gust = 0.55 + Math.random() * 0.75, w = Math.min(1, (0.16 + wind / 8 + Math.min(0.5, up / 60)) * gust), t = now(); e.wind.g.gain.setTargetAtTime(0.75 * w, t, 0.7); e.wind.l.frequency.setTargetAtTime(260 + 620 * w, t, 0.7); e.leaf.g.gain.setTargetAtTime(0.5 * w * (0.2 + 0.8 * trees), t, 0.45); e.pond.g.gain.setTargetAtTime(0.4 * near * (0.7 + 0.5 * Math.random()), t, 0.5); }
  if (near > 0.1 && (e.drip -= dt) <= 0) { e.drip = 0.25 + Math.random() * 1.1; blip(380 + Math.random() * 420, 0.09, 0.07 * near, 700 + Math.random() * 600); }
  if ((e.far -= dt) <= 0) { e.far = 26 + Math.random() * 34; if (Math.random() < 0.6) { blip(1500, 0.07, 0.035, 1100); blip(2300, 0.05, 0.02, 1900); } else for (let i = 0; i < 3; i++) blip(620, 0.2, 0.035, 480, i * 0.42); } // 遠くの組の打球音か、カラス
}
const clamp01 = (v) => Math.max(0, Math.min(1, v));
// ── キャディの声 ── 録音があればそれを、なければ端末の日本語の声を使う。長さ（秒）を返す
export function hush() { wait = null; if (talk) { try { talk.stop(); } catch { /* もう終わっている */ } talk = null; } try { window.speechSynthesis?.cancel(); } catch { /* 使えない環境 */ } }
export function voiceOf(id) { // 選んだキャディの録音だけを読む
  if (who === id && (vmap || !ctx)) return; who = id; vmap = vbuf = null; if (!ctx) return; const L = (loading = fetch(`${BASE}audio/voice_${id}.json`).then((r) => (r.ok ? r.json() : null)).then(async (m) => { if (!m || who !== id) return; const b = await get(`voice_${id}`); if (who === id && b) { vbuf = b; vmap = m; } }).catch(() => {}).then(() => { if (loading === L) loading = null; }));
}
export function speak(id, text) {
  hush(); if (!on.voice || !ctx || ctx.state !== 'running') return 0; const m = vmap?.[id]; if (!vmap && loading) { const k = (wait = {}), t = now(); loading.then(() => { if (wait === k && now() - t < 4) speak(id, text); }); return 0; } // 録音の読み込み中は、少し待ってから話す
  if (m) { const s = ctx.createBufferSource(); s.buffer = vbuf; s.connect(vo); s.start(0, m[0], m[1]); talk = s; const t = now(); if (on.bgm) { bgm.gain.cancelScheduledValues(t); bgm.gain.setTargetAtTime(level() * 0.5, t, 0.08); bgm.gain.setTargetAtTime(level(), t + m[1], 0.4); } return m[1]; }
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
  no: () => { tone(330, 0.12, { v: 0.2, type: 'triangle' }); tone(262, 0.2, { v: 0.2, type: 'triangle', at: 0.11 }); },
  bounce: (s, v = 1) => { const k = Math.min(1, v / 10); if (s === 'bunker') hiss(0.2, { v: 0.5 * k, f: 1000, q: 0.5 }); else { tone(s === 'green' ? 190 : 140, 0.09, { v: 0.5 * k, to: 70 }); hiss(0.06, { v: 0.22 * k, f: s === 'rough' ? 1800 : 800, q: 0.6 }); } },
  splash: () => { hiss(0.55, { v: 0.8, f: 1300, to: 380, q: 0.5 }); for (let i = 0; i < 5; i++) tone(500 + Math.random() * 700, 0.09, { v: 0.14, to: 1300 + Math.random() * 500, at: 0.12 + i * 0.08 }); },
  leaf: () => hiss(0.22, { v: 0.35, f: 4200, q: 0.7 }), wood: () => { tone(520, 0.08, { v: 0.5, to: 330 }); hiss(0.03, { v: 0.4, f: 1800 }); }, flag: () => { tone(1900, 0.25, { v: 0.25 }); tone(2870, 0.18, { v: 0.14 }); }, lip: () => tone(700, 0.08, { v: 0.35, to: 420 }),
  step: () => { hiss(0.09, { v: 0.16, f: 1500 + Math.random() * 700, q: 0.6, a: 0.015 }); tone(95, 0.06, { v: 0.12, to: 60 }); },
  cup: () => { [0, 0.075, 0.13, 0.17].forEach((t, i) => { tone(820 - i * 60, 0.07, { v: 0.42 - i * 0.08, at: t, to: 600 }); hiss(0.02, { v: 0.18, f: 2600, at: t }); }); },
};
export const play = (k, ...a) => { if (!ctx || ctx.state !== 'running' || !on.se) return; try { if (k in JINGLE) jingle(k); else FX[k]?.(...a); } catch { /* 音が出せないときは黙って進む */ } };
export const stopAudio = () => { music(null); birds(false); hush(); };
