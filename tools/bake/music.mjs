// npm run bake:music … 曲とジングルを作り、サウンドフォントで鳴らして public/audio/*.mp3 にする
//  曲はこのファイルの譜面（すべてオリジナル）→ MIDI → fluidsynth（FluidR3 GM, MIT ライセンス）→ ffmpeg
//  必要なもの: apt install fluidsynth fluid-soundfont-gm ffmpeg（別のサウンドフォントは SF2=… で指定）
//  引数に曲名を付けると、その曲だけ作る。譜面を変えなければ、作り直す必要はない
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { songs } from './songs2.mjs';
import { songs3 } from './songs3.mjs';
import { songs4 } from './songs4.mjs';
const ROOT = new URL('../../', import.meta.url).pathname, OUT = ROOT + 'public/audio/', SF2 = process.env.SF2 || '/usr/share/sounds/sf2/FluidR3_GM.sf2', PPQ = 480, RATE = 44100;
if (!existsSync(SF2)) { console.error('サウンドフォントがありません: ' + SF2); process.exit(1); }
mkdirSync(OUT, { recursive: true }); const TMP = mkdtempSync(tmpdir() + '/fuwa-');
let seed = 1; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), hum = (v) => (rnd() - 0.5) * 2 * v;
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, pc = (s) => (NOTE[s[0]] + (s[1] === '#' ? 1 : s[1] === 'b' ? -1 : 0) + 12) % 12, num = (s) => { const m = /^([A-G][#b]?)(\d)$/.exec(s); if (!m) throw new Error('音名: ' + s); return pc(m[1]) + 12 * (+m[2] + 1); };
const KIND = { '': [0, 4, 7], m: [0, 3, 7], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], 9: [0, 4, 7, 10, 14], m9: [0, 3, 7, 10, 14], sus: [0, 5, 7, 10], dim: [0, 3, 6, 9] };
const chord = (s) => { const [a, slash] = s.split('/'), m = /^([A-G][#b]?)(.*)$/.exec(a), k = KIND[m[2]]; if (!k) throw new Error('和音: ' + s); return { root: pc(m[1]), bass: pc(slash || m[1]), iv: k, pcs: k.map((i) => (pc(m[1]) + i) % 12) }; };
// 前の和音になめらかにつながる押さえ方
const voice = (c, prev, lo = 55, n = 4) => { const p = (c.pcs.length > n ? c.pcs.filter((_, i) => i !== 2) : c.pcs), all = []; for (let inv = 0; inv < p.length; inv++) { let q = lo; const v = []; for (let i = 0; i < Math.min(n, p.length); i++) { const t = p[(inv + i) % p.length]; while (q % 12 !== t) q++; v.push(q); q++; } all.push(v); } if (!prev) return all[0]; const cost = (v) => v.reduce((s, x, i) => s + Math.abs(x - (prev[i] ?? prev.at(-1))), 0); return all.sort((a, b) => cost(a) - cost(b))[0]; };

let BAR = 8; // 1 小節の長さ（8 分音符いくつ分か）。3 拍子の曲は 6
class Song {
  constructor({ bpm, bars, swing = 0, reps = 2, beat = 8 }) { BAR = beat; Object.assign(this, { bpm, bars, swing, reps, beat }); this.ev = []; this.ch = {}; this.next = 0; }
  // 楽器: prog(GM 0〜127) / vol, pan, rev(残響), cho(コーラス)
  inst(name, prog, vol, pan = 64, rev = 40, cho = 0) { let c = 9; if (prog !== 'drum') { c = this.next++; if (c === 9) c = this.next++; } this.ch[name] = c; this.setup = [...(this.setup || []), [0xc0 | c, prog === 'drum' ? 0 : prog], [0xb0 | c, 7, vol], [0xb0 | c, 10, pan], [0xb0 | c, 91, rev], [0xb0 | c, 93, cho]]; return this; }
  // t, len は 8 分音符いくつ分か
  n(name, t, key, len, vel, loose = 1) { const e = this.swing && Math.floor(t * 2 + 1e-6) % 4 === 2 && Math.abs(t - Math.round(t)) < 0.01 && Math.round(t) % 2 === 1 ? this.swing : 0; this.ev.push([Math.max(0, (t + e) * PPQ / 2 + hum(5 * loose)), this.ch[name], key, Math.max(20, len * PPQ / 2), Math.max(1, Math.min(127, Math.round(vel + hum(5 * loose))))]); }
  // 旋律「A5/2 r/1 …」
  mel(name, bar, txt, vel = 90, { up = 0, leg = 0.94, harm = 0, chords, grace } = {}) { let t = bar * BAR, p = null; for (const w of txt.split(/[\s|]+/).filter(Boolean)) { const [k, l] = w.split('/'), len = +l; if (k !== 'r') { const m = num(k) + up, beat = t % BAR === 0 ? 7 : t % (BAR === 6 ? 3 : 4) === 0 ? 4 : t % 2 ? -5 : 0; if (grace && len >= 3 && p !== null && rnd() < 0.45) this.n(name, t - 0.18, m - 1, 0.2, vel - 22, 0); this.n(name, t, m, len * leg, vel + beat); if (harm) { const c = chords(t), q = [...Array(9)].map((_, i) => m - 3 - i).find((x) => c.pcs.includes(((x % 12) + 12) % 12)); if (q) this.n(harm, t, q, len * leg, vel - 16); } p = m; } t += len; } const over = t - bar * BAR; if (over % BAR) throw new Error(`小節が合わない(${over / BAR}): ${txt.slice(0, 40)}`); return over / BAR; }
  midi() {
    const L = this.bars * this.beat * PPQ / 2, one = [], v = (n) => { const b = [n & 127]; while ((n >>= 7)) b.unshift((n & 127) | 128); return b; };
    for (let r = 0; r < this.reps; r++) for (const [t, c, k, len, vel] of this.ev) { if (t >= L + 1 && r === this.reps - 1) continue; one.push([Math.round(t + r * L), 1, [0x90 | c, k, vel]], [Math.round(t + r * L + len), 0, [0x80 | c, k, 0]]); }
    one.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const us = Math.round(6e7 / this.bpm), tr = [0, 0xff, 0x51, 3, us >> 16, (us >> 8) & 255, us & 255]; for (const s of this.setup) tr.push(0, ...s); let last = 0; for (const [t, , b] of one) { tr.push(...v(t - last), ...b); last = t; } tr.push(0, 0xff, 0x2f, 0);
    const h = Buffer.alloc(22); h.write('MThd'); h.writeUInt32BE(6, 4); h.writeUInt16BE(0, 8); h.writeUInt16BE(1, 10); h.writeUInt16BE(PPQ, 12); h.write('MTrk', 14); h.writeUInt32BE(tr.length, 18); return Buffer.concat([h, Buffer.from(tr)]);
  }
  get sec() { return (this.bars * this.beat * 30) / this.bpm; }
}
// 伴奏。和音の列「F | Dm7 | Gm7 C7」を小節に割りふる
const lay = (txt) => txt.split('|').map((b) => b.trim().split(/\s+/).map(chord)), at = (bars, off = 0) => (t) => { const b = bars[Math.floor(t / BAR) - off] || bars[0]; return b[Math.min(b.length - 1, Math.floor(((t % BAR) / BAR) * b.length))]; };
const near = (p, c) => { let q = c - ((((c - p) % 12) + 12) % 12); if (c - q > 6) q += 12; return q; };
function pad(S, name, bars, off, vel, lo = 55, n = 3) { let v; bars.forEach((b, i) => b.forEach((c, j) => { const l = BAR / b.length; v = voice(c, v, lo, n); for (const k of v) S.n(name, (off + i) * BAR + j * l, k, l * 0.98, vel, 0.6); })); }
function comp(S, name, bars, off, hits, vel, { lo = 55, n = 4, strum = 0.03, len = 0.7, down } = {}) { let v; const get = at(bars, off); let last = null; for (let i = 0; i < bars.length; i++) hits.forEach(([t, a, l]) => { const T = (off + i) * BAR + t, c = get(Math.min(T, (off + bars.length) * BAR - 0.01)); if (c !== last) { v = voice(c, v, lo, n); last = c; } const o = down && down(t) ? [...v].reverse() : v; o.forEach((k, j) => S.n(name, T + j * strum, k, l ?? len, vel * a, 0.7)); }); }
function bass(S, name, bars, off, kind, vel, c0 = 38) { bars.forEach((b, i) => { const nx = bars[i + 1]?.[0] || bars[0][0]; b.forEach((c, j) => { const w = BAR / b.length, T = (off + i) * BAR + j * w, r = near(c.bass, c0), f = near(c.pcs[2], r + 5), next = b[j + 1] || nx, g = near(next.bass, r), P = (t, k, l, a = 1) => S.n(name, T + t, k, l, vel * a, 0.6);
  if (kind === 'bossa') { if (w === 8) { P(0, r, 2.7); P(3, f, 0.9, 0.86); P(4, f, 2.7, 0.94); P(7, g === r ? r : g + (g > r ? -1 : 1), 0.9, 0.82); } else { P(0, r, 2.7); P(3, f, 0.9, 0.86); } }
  else if (kind === 'two') { P(0, r, w === 8 ? 3.2 : 1.8); if (w === 8) { P(4, f, 2.4, 0.92); P(6, near(c.pcs[1], r + 3), 0.9, 0.78); P(7, g + (g > r ? -2 : 2), 0.9, 0.78); } else P(2, f, 1.6, 0.86); }
  else if (kind === 'long') P(0, r, w * 0.95);
  else if (kind === 'waltz') { P(0, r, Math.min(w, 5) * 0.9); if (w === 6 && i % 2) P(4, g + (g > r ? -2 : 2), 1.6, 0.76); }
  else if (kind === 'jig') { P(0, r, 1.8); if (w === 6) P(3, f, 1.8, 0.9); }
  else if (kind === 'calypso') { P(0, r, 1.4); if (w === 8) { P(3, f, 0.9, 0.9); P(4, r + 12, 1.4, 0.86); P(7, g + (g > r ? -2 : 2), 0.9, 0.8); } }
  else if (kind === 'walk') { const L = w === 8 ? [r, near(c.pcs[1], r + 3), f, g + (g > f ? -1 : 1)] : [r, g + (g > r ? -1 : 1)]; L.forEach((k, q) => P(q * 2, k, 1.75, q % 2 ? 0.95 : 1)); }
  else { const L = w === 8 ? [[0, r, 1.4], [2, r, 0.5], [3, r + 12, 0.6], [4, f, 0.9], [5, r, 0.6], [6.5, r + 12, 0.4], [7, g + (g > r ? -1 : 1), 0.8]] : [[0, r, 1.4], [2, r, 0.5], [3, r + 12, 0.7]]; L.forEach(([t, k, l]) => P(t, k, l, t ? 0.88 : 1)); } }); }); }
// 太鼓: K=36 S=38 R=37(ふち) H=42 O=46 P=44 B=39 T=54 C=49 Y=51(ライド) W=70(マラカス)
const DR = { K: 36, S: 38, R: 37, H: 42, O: 46, P: 44, T: 54, C: 49, Y: 51, W: 70, G: 38, L: 45, M: 47, X: 75, B: 39, c: 63, l: 64, t: 81, w: 76 };
function drums(S, bar, bars, pat, vel = 80) { for (let i = 0; i < bars; i++) for (const k in pat) { const s = pat[k], q = BAR / s.length; [...s].forEach((c, j) => { if (c === '.') return; const a = c === 'x' ? 1 : c === 'o' ? 0.62 : c === ',' ? 0.38 : 1.2; S.n('dr', (bar + i) * BAR + j * q, DR[k], 0.4, vel * a, 0.8); }); } }
const fill = (S, bar, v = 80) => { [[4, 'S', 0.7], [5, 'S', 0.8], [6, 'M', 0.95], [6.5, 'M', 0.85], [7, 'L', 1], [7.5, 'L', 0.95]].forEach(([t, k, a]) => S.n('dr', bar * 8 + t, DR[k], 0.4, v * a)); };
// 合いの手: 旋律が休む所に、和音の音を上へ散らす
const spark = (S, name, bars, off, vel, up = 72) => bars.forEach((b, i) => { if (i % 2 === 0) return; const c = b.at(-1), v = voice(c, null, up, 4); v.forEach((k, j) => S.n(name, (off + i) * BAR + BAR / 2 + j, k, 1.6, vel + j * 3)); });

const SONGS = {
  // タイトル: 朝のコース。明るくはずむ
  title() {
    const S = new Song({ bpm: 116, bars: 32 }), A = lay('F | Dm7 | Gm7 | C7 | F | D7 | Gm7 C7 | F C7'), A3 = lay('F | Dm7 | Gm7 | C7 | F | D7 | Gm7 C7 | F'), B = lay('Bbmaj7 | C7/Bb | Am7 | D7 | Gm7 | C7 | Fmaj7 | Gm7 C7'), all = [...A, ...A, ...B, ...A3], ch = at(all);
    S.inst('fl', 73, 96, 58, 55).inst('gl', 9, 62, 84, 60).inst('gt', 24, 82, 40, 35).inst('pf', 0, 74, 78, 40).inst('bs', 32, 104, 64, 18).inst('st', 48, 66, 64, 70).inst('dr', 'drum', 92, 64, 30).inst('cl', 71, 80, 74, 50);
    const a = 'A5/2 F5/1 A5/2 C6/3 | D6/2 C6/1 A5/2 F5/3 | G5/2 A5/1 Bb5/2 D6/3 | C6/4 r/1 G5/1 A5/1 Bb5/1 | A5/2 F5/1 A5/2 C6/3 | F#5/2 A5/1 C6/2 D6/3 |', e1 = 'Bb5/2 A5/1 G5/2 E5/3 | F5/5 r/3', e2 = 'Bb5/2 D6/1 C6/2 E6/3 | F6/5 r/3', b = 'D6/3 F6/3 D6/2 | E6/3 D6/1 C6/4 | C6/3 E6/3 C6/2 | D6/2 C6/2 A5/2 F#5/2 | Bb5/3 D6/3 Bb5/2 | A5/2 G5/2 E5/2 G5/2 | A5/6 C6/2 | Bb5/2 A5/2 G5/2 E5/2';
    S.mel('fl', 0, a + e1, 88, { grace: 1 }); S.mel('fl', 8, a + e1, 92, { harm: 'cl', chords: ch, grace: 1 }); S.mel('cl', 16, b, 88, { up: 0 }); S.mel('fl', 24, a + e2, 96, { harm: 'cl', chords: ch, grace: 1 }); S.mel('gl', 24, a + e2, 66, { up: 12, leg: 0.6 });
    comp(S, 'gt', all, 0, [[0, 1, 1.2], [2, 0.7, 0.6], [3, 0.95, 0.8], [5, 0.9, 0.7], [6, 0.7, 0.6], [7, 0.8, 0.6]], 64, { lo: 52, down: (t) => t % 2 === 1 }); comp(S, 'pf', [...B, ...A3], 16, [[0, 0.9, 2.6], [3, 0.75, 1], [6, 0.7, 1.4]], 58, { lo: 60, strum: 0 });
    bass(S, 'bs', all, 0, 'two', 88); pad(S, 'st', all, 0, 46); pad(S, 'st', B, 16, 30, 67); spark(S, 'gl', A, 0, 50); spark(S, 'gl', B, 16, 54);
    drums(S, 0, 8, { K: 'x...o...', W: 'xoxoxoxo', R: '..x...x.' }, 66); drums(S, 8, 7, { K: 'x..ox...', S: '..x...x.', H: 'xoxoxoxo', T: '..o...o.' }, 72); drums(S, 15, 1, { K: 'x..ox...', S: '..x.....', H: 'xoxo....' }, 72); fill(S, 15, 74); drums(S, 16, 7, { K: 'x...x...', R: '..x...x.', Y: 'xoxoxoxo' }, 68); drums(S, 23, 1, { K: 'x...x...', R: '..x.....', Y: 'xoxo....' }, 68); fill(S, 23, 80); drums(S, 24, 8, { K: 'x..ox.o.', S: '..x...x.', H: 'xoxoxoxo', T: '.x.x.x.x' }, 74); S.n('dr', 24 * 8, DR.C, 2, 74); S.n('dr', 16 * 8, DR.C, 2, 58); return S;
  },
  // 前半（1〜9番）: みどりの風。ゆったりしたボサノバ
  front() {
    const S = new Song({ bpm: 100, bars: 32 }), A = lay('Cmaj7 | Am7 | Dm7 | G7 | Em7 | A7 | Dm7 | G7'), A2 = lay('Cmaj7 | Am7 | Dm7 | G7 | Em7 | A7 | Dm7 G7 | C6'), B = lay('Fmaj7 | Fm6 | Em7 | A7 | Dm7 | G7 | Cmaj7 | Gm7 C7'), all = [...A, ...A2, ...B, ...A2], ch = at(all);
    S.inst('fl', 73, 92, 56, 60).inst('vb', 11, 84, 82, 60).inst('gt', 24, 96, 44, 35).inst('ep', 4, 70, 78, 45, 30).inst('bs', 32, 104, 64, 16).inst('st', 49, 58, 64, 75).inst('dr', 'drum', 84, 64, 30).inst('g2', 24, 86, 70, 45);
    const a = 'E5/3 G5/3 B5/2 | A5/2 G5/6 | F5/3 A5/3 C6/2 | B5/2 A5/2 G5/4 |', a1 = a + 'G5/3 B5/3 D6/2 | C#6/2 B5/2 A5/4 | F5/2 G5/2 A5/2 C6/2 | B5/5 r/3', a2 = a + 'G5/3 B5/3 D6/2 | E6/3 C#6/3 A5/2 | D6/2 C6/2 A5/2 B5/2 | C6/6 r/2', b = 'A5/3 C6/3 E6/2 | D6/2 C6/2 Ab5/4 | G5/3 B5/3 D6/2 | C#6/3 E6/5 | F6/3 E6/1 D6/2 C6/2 | B5/2 A5/2 G5/2 F5/2 | E5/6 G5/2 | Bb5/2 A5/2 G5/2 E5/2';
    S.mel('g2', 0, a1, 84, { grace: 1 }); S.mel('fl', 8, a2, 84, { grace: 1 }); S.mel('vb', 16, b, 82, { leg: 1.1 }); S.mel('fl', 16, b, 60); S.mel('fl', 24, a2, 90, { harm: 'g2', chords: ch, grace: 1 });
    comp(S, 'gt', all, 0, [[0, 0.95, 1.2], [2, 0.7, 0.8], [3, 0.95, 1.6], [5, 0.9, 1.2], [7, 0.8, 0.9]], 62, { lo: 52, strum: 0.02 }); comp(S, 'ep', all.slice(8), 8, [[0, 0.9, 3], [3.5, 0.7, 3.5]], 54, { lo: 58, strum: 0.01 });
    bass(S, 'bs', all, 0, 'bossa', 84); pad(S, 'st', all.slice(8), 8, 42, 60); spark(S, 'vb', A, 0, 48, 74); spark(S, 'vb', A2, 24, 48, 76);
    drums(S, 0, 16, { K: 'x..ox..o', X: 'x..x..x...x..x..', W: 'oxoxoxox' }, 54); drums(S, 16, 8, { K: 'x..ox..o', R: 'x..x..x...x..x..', Y: 'xoxoxoxo' }, 56); drums(S, 24, 8, { K: 'x..ox..o', R: 'x..x..x...x..x..', H: 'xoxoxoxo', W: 'oxoxoxox' }, 58); return S;
  },
  // 後半（10〜18番）: 丘をこえて。軽くはねる
  back() {
    const S = new Song({ bpm: 112, bars: 32, swing: 0.24 }), A = lay('G | Em7 | C | D7 | G | Bm7 | C D7 | G'), B = lay('C | D7 | Bm7 | Em7 | Am7 | D7 | G | D7'), all = [...A, ...A, ...B, ...A], ch = at(all);
    S.inst('cl', 71, 92, 56, 50).inst('ac', 21, 60, 84, 45).inst('uk', 24, 92, 40, 30).inst('mb', 12, 88, 88, 45).inst('bs', 32, 106, 64, 16).inst('st', 48, 60, 64, 70).inst('dr', 'drum', 88, 64, 30).inst('wh', 78, 58, 66, 70).inst('gt', 25, 70, 90, 35);
    const a = 'B5/2 D6/2 G5/1 A5/1 B5/2 | G5/4 r/2 E5/2 | C6/2 B5/1 A5/1 G5/2 E5/2 | F#5/4 A5/4 | B5/2 D6/2 G5/1 A5/1 B5/2 | D6/3 B5/3 F#5/2 | E5/2 G5/2 F#5/2 A5/2 | G5/6 r/2', b = 'E6/3 D6/1 C6/2 G5/2 | F#5/2 A5/2 D6/4 | D6/3 C6/1 B5/2 F#5/2 | G5/2 B5/2 E6/4 | C6/2 B5/2 A5/2 E5/2 | F#5/2 G5/2 A5/2 C6/2 | B5/5 D6/3 | C6/2 A5/2 F#5/2 D5/2';
    S.mel('cl', 0, a, 86); S.mel('cl', 8, a, 90, { harm: 'ac', chords: ch }); S.mel('mb', 8, a, 60, { leg: 0.5 }); S.mel('ac', 16, b, 92); S.mel('cl', 16, b, 58, { up: -12 }); S.mel('wh', 24, a, 84); S.mel('cl', 24, a, 82, { harm: 'ac', chords: ch });
    comp(S, 'uk', all, 0, [[0, 0.8, 0.8], [2, 1, 0.7], [3, 0.7, 0.5], [5, 0.75, 0.5], [6, 1, 0.7], [7, 0.7, 0.5]], 64, { lo: 60, down: (t) => t % 2 === 1, strum: 0.05 }); comp(S, 'gt', all.slice(16), 16, [[0, 0.9, 2], [4, 0.85, 2]], 56, { lo: 48, strum: 0.05 });
    bass(S, 'bs', all, 0, 'two', 88, 36); pad(S, 'st', all.slice(8), 8, 42); spark(S, 'mb', A, 0, 54, 72); spark(S, 'mb', B, 16, 54, 74);
    drums(S, 0, 8, { K: 'x...x...', P: '..x...x.', W: 'xoxoxoxo' }, 60); drums(S, 8, 7, { K: 'x...x..o', S: '..x...x.', H: 'xoxoxoxo' }, 64); drums(S, 15, 1, { K: 'x...x...', H: 'xoxo....' }, 64); fill(S, 15, 66); drums(S, 16, 8, { K: 'x..ox...', S: '..x...x.', Y: 'xoxoxoxo', T: '..o...o.' }, 66); drums(S, 24, 8, { K: 'x..ox..o', S: '..x...x.', H: 'xoxoxoxo', T: 'oxoxoxox' }, 68); S.n('dr', 128, DR.C, 2, 60); S.n('dr', 192, DR.C, 2, 66); return S;
  },
  // ライバルとの勝負: まけないぞ
  rival() {
    const S = new Song({ bpm: 128, bars: 32 }), A = lay('Am7 | Am7 | F | G | Am7 | C | F G | Am'), B = lay('F | G | Em7 | Am7 | Dm7 | E7 | F | E7'), all = [...A, ...A, ...B, ...A], ch = at(all);
    S.inst('tp', 56, 84, 54, 45).inst('sx', 66, 84, 76, 40).inst('or', 16, 58, 90, 40, 40).inst('gt', 27, 74, 36, 25).inst('bs', 33, 110, 64, 10).inst('st', 48, 70, 64, 60).inst('dr', 'drum', 100, 64, 25).inst('pf', 0, 74, 80, 35).inst('br', 61, 76, 60, 45);
    const a = 'A5/1 r/1 A5/1 C6/1 r/1 A5/1 G5/1 E5/1 | A5/3 r/1 E5/1 G5/1 A5/2 | C6/1 r/1 C6/1 A5/1 r/1 F5/1 A5/2 | B5/2 D6/2 B5/2 G5/2 | A5/1 r/1 A5/1 C6/1 r/1 A5/1 G5/1 E5/1 | G5/2 C6/2 E6/4 | D6/2 C6/2 B5/2 D6/2 | C6/1 B5/1 A5/4 r/2', b = 'C6/3 A5/1 F5/2 C6/2 | D6/3 B5/1 G5/2 D6/2 | E6/3 D6/1 B5/2 G5/2 | A5/2 C6/2 E6/4 | F6/3 E6/1 D6/2 A5/2 | G#5/2 B5/2 D6/2 E6/2 | C6/3 B5/1 A5/4 | B5/2 C6/2 D6/2 E6/2';
    S.mel('sx', 0, a, 90, { leg: 0.85, up: -12 }); S.mel('tp', 8, a, 90, { leg: 0.82, harm: 'sx', chords: ch }); S.mel('st', 16, b, 88, { harm: 'st', chords: ch }); S.mel('sx', 16, b, 82, { up: -12 }); S.mel('tp', 24, a, 96, { leg: 0.82, harm: 'sx', chords: ch });
    comp(S, 'gt', all, 0, [[1, 0.8, 0.3], [2, 1, 0.35], [3.5, 0.7, 0.25], [5, 0.8, 0.3], [6, 1, 0.35], [7.5, 0.7, 0.25]], 66, { lo: 58, strum: 0.02, n: 3 }); comp(S, 'or', all, 0, [[0, 0.8, 2.6], [3, 0.8, 4.6]], 54, { lo: 57, strum: 0 }); comp(S, 'br', [...A, ...B, ...A].slice(0, 8), 8, [[3, 1, 0.5], [7, 0.9, 0.6]], 72, { lo: 60, strum: 0, n: 3 }); comp(S, 'br', A, 24, [[3, 1, 0.5], [7, 0.9, 0.6]], 78, { lo: 62, strum: 0, n: 3 }); comp(S, 'pf', [...B, ...A], 16, [[0, 1, 0.8], [1.5, 0.8, 0.5], [3, 0.9, 0.8], [6, 0.8, 1]], 62, { lo: 60, strum: 0 });
    bass(S, 'bs', all, 0, 'funk', 92, 33); pad(S, 'st', [...A, ...A], 0, 40, 60);
    drums(S, 0, 7, { K: 'x..x..o.', S: '..x...x.', H: 'xoxoxoxo' }, 76); drums(S, 7, 1, { K: 'x..x....', S: '..x.....', H: 'xoxo....' }, 76); fill(S, 7, 80); drums(S, 8, 7, { K: 'x..x.xo.', S: '..x...x.', H: 'xox,xox,xox,xo.,', O: '.......o' }, 78); drums(S, 15, 1, { K: 'x..x....', S: '..x.....', H: 'xoxo....' }, 76); fill(S, 15, 86); drums(S, 16, 7, { K: 'x...x.x.', S: '..x...x.', Y: 'xoxoxoxo' }, 78); drums(S, 23, 1, { K: 'x...x...', S: '..x.....', Y: 'xoxo....' }, 78); fill(S, 23, 92); drums(S, 24, 8, { K: 'x..x.xo.', S: '..x...x.', H: 'xoxoxoxo', T: '..x...x.' }, 80); for (const q of [8, 16, 24]) S.n('dr', q * 8, DR.C, 2, 82); return S;
  },
  // 練習場とお店: のんびりジャズ
  relax() {
    const S = new Song({ bpm: 104, bars: 24, swing: 0.3 }), A = lay('C6 | A7 | Dm7 | G7 | Em7 | A7 | Dm7 G7 | C6 G7'), B = lay('Fmaj7 | Fm6 | Em7 | A7 | Dm7 | Fm6 | C6 A7 | Dm7 G7'), all = [...A, ...B, ...A], ch = at(all);
    S.inst('vb', 11, 92, 56, 50).inst('pf', 0, 80, 80, 40).inst('bs', 32, 108, 64, 14).inst('gt', 26, 76, 40, 30).inst('dr', 'drum', 82, 64, 30).inst('pz', 45, 74, 88, 50).inst('cl', 71, 82, 66, 55);
    const a = 'G5/2 E5/1 G5/2 C6/3 | C#6/2 B5/1 A5/5 | A5/2 F5/1 A5/2 D6/3 | B5/2 A5/1 G5/5 | G5/1 A5/1 B5/1 D6/2 B5/3 | C#6/2 A5/1 G5/2 E5/3 | F5/2 A5/2 B5/2 D6/2 | C6/5 r/3', b = 'A5/3 C6/3 A5/2 | Ab5/3 C6/3 D6/2 | B5/3 G5/3 E5/2 | A5/2 C#6/2 E6/4 | D6/2 C6/1 A5/2 F5/3 | Ab5/2 C6/1 D6/2 C6/3 | E6/3 C6/1 A5/2 C#6/2 | D6/2 C6/2 B5/4';
    S.mel('vb', 0, a, 84, { leg: 1.05 }); S.mel('cl', 8, b, 86, { grace: 1 }); S.mel('vb', 16, a, 86, { leg: 1.05, harm: 'cl', chords: ch }); comp(S, 'gt', all, 0, [[0, 0.8, 1.2], [2, 1, 0.9], [4, 0.8, 1.2], [6, 1, 0.9]], 58, { lo: 52, strum: 0.03 }); comp(S, 'pf', all, 0, [[1, 0.9, 0.7], [4.99, 0.7, 1.4]], 56, { lo: 60, strum: 0 }); bass(S, 'bs', all, 0, 'walk', 86, 38); spark(S, 'pz', A, 0, 60, 72); spark(S, 'pz', A, 16, 62, 72);
    drums(S, 0, 24, { K: 'o...o...', Y: 'x.xox.xo', P: '..x...x.', G: '....,..,' }, 54); return S;
  },
};
{ const kit = { Song, lay, at, pad, comp, bass, drums, fill, spark, DR }; Object.assign(SONGS, songs(kit), songs3(kit), songs4(kit)); }
// 短い曲。1 つの音声にまとめ、頭の位置を audio.js の JINGLE と合わせる（4 秒ごと）
const J = { nice: 0, win: 1, sad: 2, clap: 3, great: 4, clear: 5, lose: 6, buy: 7, level: 8 };
function jingles() {
  const S = new Song({ bpm: 120, bars: 18, reps: 1 }); S.inst('gl', 9, 96, 72, 50).inst('hp', 46, 100, 54, 55).inst('tp', 56, 92, 58, 45).inst('br', 61, 96, 70, 45).inst('st', 48, 88, 64, 60).inst('dr', 'drum', 100, 64, 35).inst('ap', 126, 105, 64, 30).inst('pz', 45, 100, 64, 50).inst('mb', 12, 98, 64, 45).inst('cl', 71, 92, 60, 50).inst('tb', 57, 90, 66, 40);
  const at = (k) => J[k] * 16;
  const put = (k, i, s, v = 92, up = 0) => { let t = at(k); for (const w of s.split(' ')) { const [n, l] = w.split('/'); if (n !== 'r') for (const q of n.split('+')) S.n(i, t, num(q) + up, +l * 0.95, v, 0.4); t += +l; } };
  put('nice', 'gl', 'E5/.4 G5/.4 B5/.4 E6/2.5', 92); put('nice', 'hp', 'E4+G4+B4/.4 r/.8 E5+G#5+B5/3', 70);
  put('win', 'tp', 'C5/.7 C5/.35 C5/.35 E5/1.4 C5/.7 E5/.7 G5/4', 98); put('win', 'br', 'E4+G4/.7 r/.7 G4+C5/1.4 r/1.4 C4+E4+G4+C5/4', 92); put('win', 'gl', 'r/4.2 C6/.3 E6/.3 G6/.3 C7/2.5', 88); put('win', 'dr', 'r/4.2 C#3/3', 88); put('win', 'dr', 'C2/1.4 C2/1.4 C2/1.4 C2/1', 90); put('win', 'st', 'r/4.2 C4+E4+G4+C5+E5/4', 80);
  put('sad', 'cl', 'G4/1 F#4/1 F4/1 E4/3', 88); put('sad', 'pz', 'C4+E4/1 B3+D#4/1 Bb3+D4/1 A3+C#4/2', 84);
  for (const k of [60, 64, 67, 71]) S.n('ap', at('clap'), k, 5.4, 96, 0);
  put('great', 'tp', 'G4/.35 C5/.35 E5/.35 G5/1 E5/.5 G5/1 A5/1 B5/1 C6/5', 104); put('great', 'br', 'C4+E4+G4/1.05 E4+G4+C5/1.5 F4+A4+C5/1 F4+A4+C5/1 G4+B4+D5/1 G4+C5+E5+G5/5', 100); put('great', 'st', 'r/5.5 C4+E4+G4+C5+E5+G5/5', 96); put('great', 'gl', 'r/5.5 C6/.25 E6/.25 G6/.25 C7/.25 E7/.25 G7/2.5', 92); put('great', 'dr', 'C#3/1 r/4.5 C#3/4', 100); put('great', 'dr', 'r/3.5 D2/.25 D2/.25 D2/.25 D2/.25 D2/.25 D2/.25 D2/.25 D2/.25 C2/1', 86);
  put('clear', 'hp', 'C4/.25 E4/.25 G4/.25 B4/.25 C5/.25 E5/.25 G5/.25 B5/.25 C6/4', 88); put('clear', 'tp', 'r/2 G5/1.5 E5/.5 F5/1 A5/1 G5/4', 90); put('clear', 'st', 'r/2 C4+E4+G4/2 F4+A4+C5/2 C4+E4+G4+C5/4', 84); put('clear', 'dr', 'r/6 C#3/3', 78);
  put('lose', 'cl', 'E5/1.5 D5/.5 C5/1 A4/1 G4/4', 86); put('lose', 'st', 'A3+C4+E4/2 F3+A3+C4/2 C4+E4+G4/4', 76); put('lose', 'pz', 'A3/1 E4/1 F3/1 C4/1 C4/1 G4/1 C5/1', 84);
  put('buy', 'gl', 'G5/.35 C6/.35 E6/.35 G6/2', 98); put('buy', 'mb', 'C5+E5/.7 E5+G5/.35 G5+C6/1.5', 92); put('buy', 'dr', 'r/.7 A5/1.5', 70);
  put('level', 'gl', 'C6/.3 D6/.3 E6/.3 G6/.3 A6/.3 C7/2.5', 92); put('level', 'br', 'C4+E4+G4/.9 D4+F4+A4/.6 E4+G4+C5/3', 90); put('level', 'hp', 'C4/.2 E4/.2 G4/.2 C5/.2 E5/.2 G5/.2 C6/.2 E6/2', 84); return S;
}
// 野外の音: 鳥と、ごく弱い風
function birds() { const S = new Song({ bpm: 60, bars: 8 }); S.inst('b1', 123, 84, 30, 70).inst('b2', 123, 66, 100, 90).inst('w', 122, 22, 64, 60); [[1, 74, 5], [9, 79, 6], [19, 71, 5], [27, 76, 7], [40, 80, 5], [50, 73, 6]].forEach(([t, k, l]) => S.n('b1', t, k, l, 62)); [[5, 67, 6], [15, 84, 5], [33, 69, 7], [45, 77, 6], [57, 83, 5]].forEach(([t, k, l]) => S.n('b2', t, k, l, 50)); return S; }

const run = (c, a) => execFileSync(c, a, { stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26 });
const want = process.argv.slice(2), info = existsSync(OUT + 'info.json') ? JSON.parse(readFileSync(OUT + 'info.json')) : {}, made = {};
for (const [name, make, loop, lufs, br] of [...Object.entries(SONGS).map(([k, f]) => [k, f, true, -18, '160k']), ['birds', birds, true, -30, '96k'], ['jingle', jingles, false, null, '160k']]) {
  if (want.length && !want.includes(name)) continue; seed = name.length * 7919 + 13; const S = make(), mid = `${TMP}/${name}.mid`, wav = `${TMP}/${name}.wav`, out = `${OUT}${name}.mp3`; writeFileSync(mid, S.midi());
  run('fluidsynth', ['-ni', '-r', String(RATE), '-O', 's24', '-T', 'wav', '-g', '0.55', '-o', 'synth.polyphony=512', '-o', 'synth.reverb.room-size=0.55', '-o', 'synth.reverb.damp=0.35', '-o', 'synth.reverb.width=0.9', '-o', 'synth.reverb.level=0.55', '-F', wav, SF2, mid]);
  // くり返す曲は 2 回鳴らし、2 回目だけを使う。1 回目の余韻が頭に重なるので、つなぎ目が分からない
  const L = S.sec, G = 0.1, cut = loop ? `atrim=start=${(L - G).toFixed(6)}:duration=${(L + G * 2).toFixed(6)},asetpts=PTS-STARTPTS,` : `apad=whole_dur=${L},atrim=duration=${L},`;
  let gain = 6; if (lufs != null) { const t = execFileSync('sh', ['-c', `ffmpeg -hide_banner -nostats -i "${wav}" -af "${cut}ebur128" -f null - 2>&1 | grep -E "^ +I:" | tail -1`]).toString(), i = parseFloat(/I:\s*(-?[\d.]+)/.exec(t)?.[1]); gain = lufs - i; }
  run('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-af', `${cut}equalizer=f=280:t=q:w=0.9:g=-1.5,highshelf=f=5200:g=4.5,volume=${gain.toFixed(2)}dB,alimiter=limit=0.89:level=false:attack=4:release=80`, '-ar', String(RATE), '-c:a', 'libmp3lame', '-b:a', br, out]);
  made[name] = +L.toFixed(6); console.log(`${name}: ${L.toFixed(1)}秒 音量調整${gain.toFixed(1)}dB ${(readFileSync(out).length / 1048576).toFixed(2)}MB`);
}
{ const now = existsSync(OUT + 'info.json') ? JSON.parse(readFileSync(OUT + 'info.json')) : info; writeFileSync(OUT + 'info.json', JSON.stringify({ ...now, ...made })); } // 分けて同時に作っても消さない rmSync(TMP, { recursive: true, force: true });
