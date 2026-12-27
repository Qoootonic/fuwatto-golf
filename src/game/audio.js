// 効果音と曲。曲・短い曲・歓声・鳥の声は、サウンドフォントで録音した public/audio/*.mp3（作るのは tools/bake/music.mjs）
// 打球や着地の音は、強さで変わるように、その場で合成する
import { BASE } from '../core/loader.js';
let ctx, out, se, bgm, air, buf, on = { se: true, bgm: true }, want = null, cur = null, jin = null, nature = null;
const now = () => ctx.currentTime, semi = (n) => 440 * 2 ** ((n - 69) / 12);
const LOOP = { title: 66.206897, front: 76.8, back: 68.571429, rival: 60, relax: 55.384615, birds: 32 }, LV = 0.62; // くり返しの長さ（秒）は音声と合わせる
const JINGLE = { nice: 0, win: 1, sad: 2, clap: 3, great: 4, clear: 5, lose: 6, buy: 7, level: 8 }, VOL = { nice: 0.55, win: 0.8, sad: 0.8, clap: 0.9, great: 0.85, clear: 0.9, lose: 0.85, buy: 0.75, level: 0.75 }; // 4 秒ごとに並んでいる
export function unlock() { // iPhone は最初の指のタッチでしか音を始められない
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { ctx = new C(); } catch { return; }
    out = ctx.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 5; out.connect(ctx.destination); se = ctx.createGain(); bgm = ctx.createGain(); air = ctx.createGain(); bgm.gain.value = 0; se.connect(out); bgm.connect(ctx.destination); air.connect(ctx.destination);
    buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // 野外らしい、短くてやわらかい響き
    const n = Math.floor(ctx.sampleRate * 0.9), ir = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { const t = i / n; l += ((Math.random() * 2 - 1) - l) * (0.5 - 0.42 * t); q[i] = l * (1 - t) ** 3.2 * (i < 0.012 * ctx.sampleRate ? 0 : 1); } }
    const v = ctx.createConvolver(), w = ctx.createGain(); v.buffer = ir; w.gain.value = 0.3; se.connect(v).connect(w).connect(out); apply();
    get('jingle').then((q) => (jin = q)); document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend().catch(() => {}); else ctx.resume().catch(() => {}); }); // 画面を離れたら止める
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {}); if (want && !cur) start();
}
const get = (n) => fetch(`${BASE}audio/${n}.mp3`).then((r) => { if (!r.ok) throw new Error(n); return r.arrayBuffer(); }).then((b) => new Promise((ok, ng) => ctx.decodeAudioData(b, ok, ng))).catch(() => null); // 読めなければ、その音だけ鳴らない
const apply = () => { if (!ctx) return; se.gain.value = on.se ? 0.9 : 0; air.gain.setTargetAtTime(on.se ? 1 : 0, now(), 0.2); bgm.gain.cancelScheduledValues(now()); bgm.gain.setTargetAtTime(on.bgm ? LV : 0, now(), 0.25); };
export const setAudio = (o) => { Object.assign(on, o); apply(); if (ctx && want && !cur) start(); };
// ── 曲 ──
function loop(b, len, dst) { if (!b.seam) { b.seam = true; const R = b.sampleRate, i0 = Math.round(0.08 * R), i1 = Math.round((0.08 + len) * R), n = Math.round(0.04 * R); for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) { const k = i / n; d[i1 - n + i] = d[i1 - n + i] * (1 - k) + d[i0 - n + i] * k; } } } // つなぎ目を重ねる
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.loop = true; s.loopStart = 0.08; s.loopEnd = 0.08 + len; g.gain.setValueAtTime(0.0001, now()); g.gain.exponentialRampToValueAtTime(1, now() + 0.35); s.connect(g).connect(dst); s.start(0, 0.08); return { s, g }; }
const fade = (q, d = 0.7) => { if (!q?.s) return; q.g.gain.cancelScheduledValues(now()); q.g.gain.setTargetAtTime(0, now(), d / 3); q.s.stop(now() + d + 0.2); };
async function start() { // 曲は 1 つずつ読む。切り替えが重なったら、最後に頼まれたものだけを鳴らす
  if (!on.bgm) return; const k = want, me = (cur = { k }), b = await get(k); if (cur !== me) return; if (!b) { cur.k = null; return; } Object.assign(me, loop(b, LOOP[k], bgm));
}
export function music(k) { if (want === k && (cur?.k === k || !ctx)) return; want = k; if (!ctx) return; fade(cur); cur = null; if (k) start(); }
// 鳥の声（コースに出ている間）
export async function birds(run) { if (!ctx) return; if (!run) { fade(nature); nature = null; return; } if (nature) return; const me = (nature = {}), b = await get('birds'); if (b && nature === me) Object.assign(me, loop(b, LOOP.birds, air)); }
function jingle(k) { if (!jin) return false; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = jin; g.gain.value = VOL[k]; s.connect(g).connect(se); s.start(0, JINGLE[k] * 4, 3.9); if (on.bgm && !['nice', 'buy', 'clap'].includes(k)) { const t = now(); bgm.gain.cancelScheduledValues(t); bgm.gain.setTargetAtTime(LV * 0.3, t, 0.08); bgm.gain.setTargetAtTime(LV, t + 2.8, 0.5); } return true; } // 短い曲の間は、曲を小さくする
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
  cup: () => { [0, 0.075, 0.13, 0.17].forEach((t, i) => { tone(820 - i * 60, 0.07, { v: 0.42 - i * 0.08, at: t, to: 600 }); hiss(0.02, { v: 0.18, f: 2600, at: t }); }); },
};
export const play = (k, ...a) => { if (!ctx || ctx.state !== 'running' || !on.se) return; try { if (k in JINGLE) jingle(k); else FX[k]?.(...a); } catch { /* 音が出せないときは黙って進む */ } };
export const stopAudio = () => { music(null); birds(false); };
