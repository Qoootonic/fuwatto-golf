// 作ったキャラの声を鳴らす。ゲームではゲームの音の仕組み（use で渡す）を、試着室では自分で用意した音の仕組みを使う
import { VOICE, voiceDefault } from './voices.js';
const BASE = import.meta.env?.BASE_URL || './', have = new Map(); let ctx = null, out = null, src = null, seq = 0;
export const voiceIdOf = (c) => (c?.voice === 'off' ? null : VOICE[c?.voice] ? c.voice : voiceDefault(c?.gender));
export function useAudio(c, o) { ctx = c; out = o; have.clear(); }
function own() { if (ctx) return; const C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { ctx = new C(); out = ctx.destination; } catch { ctx = null; } }
export function loadVoice(id) { // 新しく使った 3 人分だけを覚えておく
  if (!ctx || !VOICE[id]) return Promise.resolve(null); const o = have.get(id); if (o) { have.delete(id); have.set(id, o); return o.p; }
  const q = { m: null, b: null }, c = ctx; q.p = Promise.all([fetch(`${BASE}audio/voice_c_${id}.json`).then((r) => (r.ok ? r.json() : null)), fetch(`${BASE}audio/voice_c_${id}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : null)).then((b) => b && new Promise((ok, ng) => c.decodeAudioData(b, ok, ng)?.catch?.(ng)))]).then(([m, b]) => { if (!m || !b) throw 0; q.m = m; q.b = b; return q; }).catch(() => { if (have.get(id) === q) have.delete(id); return null; });
  have.set(id, q); while (have.size > 3) have.delete(have.keys().next().value); return q.p;
}
export function voiceStop() { seq++; if (src) { try { src.stop(); } catch { /* もう終わっている */ } src = null; } }
function go(q, key, delay) { const m = q.m[key + '_0']; if (!m) return 0; src = ctx.createBufferSource(); src.buffer = q.b; src.connect(out); src.start(ctx.currentTime + delay, m[0], m[1]); return m[1] + delay; }
// 話す。長さ（秒）を返す。まだ読めていないときは読んでから話す（1.5 秒より遅れたら、場面が変わっているので話さない）
export function voiceSay(id, key, { delay = 0, wait = 1.5 } = {}) { voiceStop(); if (!ctx || !VOICE[id]) return 0; if (ctx.state !== 'running') ctx.resume().catch(() => {}); const q = have.get(id); if (q?.b) return go(q, key, delay); const n = seq, t = performance.now(); loadVoice(id).then((r) => { if (r && n === seq && performance.now() - t < wait * 1000) go(r, key, 0); }); return 0; }
export function voiceTry(id, key = 'hello') { own(); return voiceSay(id, key, { wait: 8 }); } // 試着室の「聞いてみる」
