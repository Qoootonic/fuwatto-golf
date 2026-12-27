// 音はすべてその場で合成する（音声ファイルは使わない）
let ctx, out, se, bgm, buf, on = { se: true, bgm: true }, timer, step = 0, next = 0;
const now = () => ctx.currentTime, semi = (n) => 440 * 2 ** ((n - 69) / 12);
export function unlock() { // iPhone は最初の指のタッチでしか音を始められない
  if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { ctx = new C(); } catch { return; } out = ctx.createDynamicsCompressor(); out.connect(ctx.destination); se = ctx.createGain(); bgm = ctx.createGain(); se.connect(out); bgm.connect(out); buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; apply(); }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}
const apply = () => { if (!ctx) return; se.gain.value = on.se ? 0.9 : 0; bgm.gain.setTargetAtTime(on.bgm ? 0.17 : 0, now(), 0.2); };
export const setAudio = (o) => { Object.assign(on, o); apply(); };
const env = (g, t, a, v, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
function tone(f, d, { v = 0.3, type = 'sine', to, at = 0, a = 0.002, dst = se } = {}) { const t = now() + at, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); env(g, t, a, v, d); o.connect(g).connect(dst); o.start(t); o.stop(t + a + d + 0.05); }
function hiss(d, { v = 0.3, f = 2000, q = 1, to, type = 'bandpass', at = 0, a = 0.001 } = {}) { const t = now() + at, s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = buf; s.loop = true; b.type = type; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + d); b.Q.value = q; env(g, t, a, v, d); s.connect(b).connect(g).connect(se); s.start(t, Math.random() * 0.8); s.stop(t + a + d + 0.05); }
const FX = {
  tap: () => tone(880, 0.06, { v: 0.12, type: 'triangle', to: 1200 }), tick: () => tone(1500, 0.03, { v: 0.1, type: 'square' }), set: () => { tone(1100, 0.07, { v: 0.18, type: 'triangle' }); hiss(0.03, { v: 0.1, f: 5000 }); },
  whoosh: (p = 1) => hiss(0.26, { v: 0.22 * p, f: 500, to: 2600, q: 0.8, a: 0.1 }),
  driver: (p = 1) => { hiss(0.035, { v: 0.9 * p, f: 3600, q: 0.7 }); for (const [f, v, d] of [[2350, 0.3, 0.42], [3520, 0.2, 0.3], [5180, 0.12, 0.2], [1240, 0.2, 0.16]]) tone(f, d, { v: v * p }); tone(210, 0.1, { v: 0.5 * p, to: 90 }); },
  iron: (p = 1) => { hiss(0.045, { v: 0.95 * p, f: 2500, q: 0.6 }); hiss(0.14, { v: 0.3 * p, f: 700, q: 0.7, at: 0.012 }); tone(1750, 0.12, { v: 0.2 * p }); tone(170, 0.11, { v: 0.55 * p, to: 70 }); },
  fuwa: (p = 1) => { tone(300, 0.2, { v: 0.45 * p, to: 720 }); tone(900, 0.3, { v: 0.16 * p, type: 'triangle', to: 1500, at: 0.03 }); hiss(0.12, { v: 0.35 * p, f: 900 }); },
  putt: (p = 1) => { tone(1150, 0.05, { v: 0.3 + 0.25 * p }); tone(420, 0.07, { v: 0.35, to: 300 }); hiss(0.015, { v: 0.3, f: 3500 }); },
  sandhit: () => { hiss(0.28, { v: 0.8, f: 1500, to: 500, q: 0.5 }); tone(130, 0.12, { v: 0.4, to: 60 }); },
  bounce: (s, v = 1) => { const k = Math.min(1, v / 10); if (s === 'bunker') hiss(0.2, { v: 0.5 * k, f: 1000, q: 0.5 }); else { tone(s === 'green' ? 190 : 140, 0.09, { v: 0.5 * k, to: 70 }); hiss(0.06, { v: 0.22 * k, f: s === 'rough' ? 1800 : 800, q: 0.6 }); } },
  splash: () => { hiss(0.55, { v: 0.8, f: 1300, to: 380, q: 0.5 }); for (let i = 0; i < 5; i++) tone(500 + Math.random() * 700, 0.09, { v: 0.14, to: 1300 + Math.random() * 500, at: 0.12 + i * 0.08 }); },
  leaf: () => hiss(0.22, { v: 0.35, f: 4200, q: 0.7 }), wood: () => { tone(520, 0.08, { v: 0.5, to: 330 }); hiss(0.03, { v: 0.4, f: 1800 }); }, flag: () => { tone(1900, 0.25, { v: 0.25 }); tone(2870, 0.18, { v: 0.14 }); }, lip: () => tone(700, 0.08, { v: 0.35, to: 420 }),
  cup: () => { [0, 0.075, 0.13, 0.17].forEach((t, i) => { tone(820 - i * 60, 0.07, { v: 0.42 - i * 0.08, at: t, to: 600 }); hiss(0.02, { v: 0.18, f: 2600, at: t }); }); },
  nice: () => [76, 80, 83, 88].forEach((n, i) => tone(semi(n), 0.32, { v: 0.17, type: 'triangle', at: 0.05 + i * 0.055 })),
  clap: () => { for (let i = 0; i < 46; i++) hiss(0.03, { v: 0.05 + Math.random() * 0.12, f: 1100 + Math.random() * 1500, q: 1.4, at: Math.random() ** 0.8 * 1.7 }); },
  win: () => [[72, 0], [76, 0.13], [79, 0.26], [84, 0.39], [79, 0.52], [84, 0.65], [88, 0.8]].forEach(([n, t]) => { tone(semi(n), 0.4, { v: 0.2, type: 'triangle', at: t }); tone(semi(n - 12), 0.4, { v: 0.1, at: t }); }), sad: () => [[67, 0], [66, 0.2], [65, 0.4], [60, 0.62]].forEach(([n, t]) => tone(semi(n), 0.3, { v: 0.16, type: 'triangle', at: t })),
};
export const play = (k, ...a) => { if (!ctx || ctx.state !== 'running' || !on.se) return; try { FX[k]?.(...a); } catch { /* 音が出せないときは黙って進む */ } };
// 曲: 16 小節をくり返す、軽いボサノバ風
const CH = [[60, 64, 67, 71], [57, 60, 64, 67], [62, 65, 69, 72], [55, 59, 62, 65]], CH2 = [[65, 69, 72, 76], [64, 67, 71, 74], [62, 65, 69, 72], [55, 59, 65, 69]], ML = [79, 0, 76, 0, 74, 76, 0, 0, 72, 0, 74, 0, 76, 0, 0, 0, 77, 0, 76, 0, 74, 72, 0, 0, 71, 0, 74, 0, 79, 0, 0, 0], ML2 = [81, 0, 0, 79, 0, 77, 0, 76, 79, 0, 0, 76, 0, 74, 0, 0, 77, 0, 0, 76, 0, 74, 0, 72, 74, 0, 71, 0, 67, 0, 0, 0];
export function music(run) { clearInterval(timer); timer = null; if (!run || !ctx) return; next = now() + 0.1; timer = setInterval(() => { if (!on.bgm || ctx.state !== 'running') { next = now() + 0.1; return; } while (next < now() + 0.3) { beat(step, next - now()); step = (step + 1) % 128; next += 0.15; } }, 90); }
function beat(i, at) { const sec = i >= 64, c = (sec ? CH2 : CH)[(i >> 3) % 4], s = i % 8, o = (n, d, v, type) => tone(semi(n), d, { v, type, at: Math.max(0, at), a: 0.008, dst: bgm }); if (s === 0 || s === 3 || s === 6) c.slice(1).forEach((n) => o(n, 0.24, 0.14, 'triangle')); if (s === 0) o(c[0] - 24, 0.5, 0.5, 'sine'); if (s === 4) o(c[0] - 17, 0.4, 0.4, 'sine'); const m = (sec ? ML2 : ML)[i % 32]; if (m && (i < 32 || i >= 64)) o(m, 0.34, 0.2, 'sine'); }
export const stopAudio = () => { clearInterval(timer); timer = null; };
