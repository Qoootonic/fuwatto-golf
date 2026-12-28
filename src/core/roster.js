// 作ったキャラの保存。ゲームに出るのはここに並ぶキャラだけ。
// kind: studio = 試着室で作ったキャラ（部品の名前と色と数値だけ）/ model = AI などで作ったモデル（GLB と、骨の目印）
import { save, newId } from './save.js';
import { putModel, delModel, getModel } from './models.js';
import { Character, ExternalCharacter } from './character.js';
import { CHARACTERS, SLOTS, FRINGE, items, SKINS } from './catalog.js';
import { CLUBS } from './clubspec.js';
import { PATTERNS } from './materials.js';
import { cleanActs, actsOf, NATURES } from './emotes.js';
import { SHAPE, DEFAULT_SHAPE } from './shape.js';
import { VOICE } from './voices.js';
import { FACES, PARTS, MARKS } from './looks.js';
const col = (v, d) => (/^#[0-9a-f]{6}$/i.test(v) ? v : d), num = (v, a, b, d) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d), copy = (o) => JSON.parse(JSON.stringify(o));
export const snapshot = (c) => copy({ base: c.id, outfit: c.outfit, look: c.look, shape: c.shape, acts: c.acts, fit: c.fit || {}, voice: c.voice || null });
export const cleanVoice = (v) => (v === 'off' || Object.hasOwn(VOICE, v || '') ? v : null);
// 振り方の直し（点検の「自動で直す」）
export const cleanFit = (f) => { const o = {}; for (const k in f || {}) { if (!Object.hasOwn(CLUBS, k)) continue; const n = (Array.isArray(f[k]?.n) ? f[k].n : []).filter((q) => Array.isArray(q) && q.length === 7 && q.every((v) => Number.isFinite(v) && Math.abs(v) < 6)).slice(0, 8).map((q) => [q[0], Math.max(0.05, q[1]), ...q.slice(2, 5).map((v) => num(v, -0.2, 0.2, 0)), ...q.slice(5).map((v) => num(v, -0.7, 0.7, 0))]), g = num(f[k]?.g, 0, 0.25, 0); if (g || n.length) o[k] = { g, n }; } return o; };
// 外から来た文字も通るので、知っている項目だけを拾う
export function clean(d) {
  const def = CHARACTERS[d?.base]; if (!def) return null; const G = SHAPE[def.gender], O = {}, l = d.look || {}, s = d.shape || {}, first = Object.values(def.presets)[0];
  for (const k in SLOTS) { const o = d.outfit?.[k]; O[k] = o && Object.hasOwn(items(k, def.gender), o.id) ? { id: o.id, c: col(o.c, '#ffffff'), a: col(o.a, '#ffffff'), b: col(o.b, '#ffffff'), p: Object.hasOwn(PATTERNS, o.p) ? o.p : 'none', p1: col(o.p1, '#ffffff'), p2: col(o.p2, '#ffffff'), ps: [0.5, 1, 2].includes(o.ps) ? o.ps : 1 } : null; }
  for (const k of ['hair', 'shoes']) O[k] ??= copy(first[k]); O.extra = col(d.outfit?.extra, '#ffffff'); if (def.gender === 'female' && Object.hasOwn(FRINGE, d.outfit?.fringe)) O.fringe = d.outfit.fringe; if (def.gender === 'female') O.top ??= copy(first.top); else O.bottom ??= copy(first.bottom);
  const look = { eye: col(l.eye, def.eye), skin: col(l.skin, def.skin), face: Object.hasOwn(FACES, l.face) ? l.face : 'std', parts: {}, eyeL: col(l.eyeL, null), lip: col(l.lip, null), shadow: col(l.shadow, null), size: num(l.size, -1, 1, 0), gap: num(l.gap, -1, 1, 0), high: num(l.high, -1, 1, 0) };
  if (Number.isFinite(l.blush)) look.blush = num(l.blush, 0, 2, 1); if (Array.isArray(l.marks)) look.marks = l.marks.filter((m) => Object.hasOwn(MARKS, m));
  for (const k in PARTS) if (Object.hasOwn(PARTS[k].items, l.parts?.[k])) look.parts[k] = l.parts[k];
  const shape = { ...DEFAULT_SHAPE }; for (const k in shape) shape[k] = k === 'height' ? (s.height ? num(s.height, ...G.height, 0) : 0) : k === 'sway' ? num(s.sway, 0, 1, 0.5) : num(s[k], -1, 1, 0);
  return { base: d.base, outfit: O, look, shape, acts: cleanActs(d.acts, def.gender), fit: cleanFit(d.fit), voice: cleanVoice(d.voice) };
}
const pic = (t) => (/^data:image\/(jpeg|png);base64,[\w+/=]+$/.test(t) && t.length < 60000 ? t : ''), nm = (n, d) => String(n || d).slice(0, 12), JN = ['chin', 'neck', 'shoulder', 'elbow', 'wrist', 'hip', 'knee', 'ankle'];
const vec = (v) => Array.isArray(v) && v.length === 3 && v.every((n) => Number.isFinite(n) && Math.abs(n) < 5);
export const cleanJoints = (j) => { if (!j || typeof j !== 'object') return null; const o = {}; for (const s of ['L', 'R']) { for (const k of JN) { const v = j[s]?.[k]; if (!vec(v)) return null; (o[s] ??= {})[k] = v; } if (vec(j[s].tail)) o[s].tail = j[s].tail; } return o; };
const entry = (id, e) => {
  if (!e || !/^[\w-]{1,40}$/.test(id)) return null;
  if (e.kind === 'model') return { id, kind: 'model', name: nm(e.name, 'AIキャラ'), thumb: pic(e.thumb), gender: e.gender === 'male' ? 'male' : 'female', acts: cleanActs(e.acts, e.gender), fit: cleanFit(e.fit), voice: cleanVoice(e.voice), height: num(e.height, 1.2, 2.1, 1.65), yaw: num(e.yaw, -360, 360, 0), pitch: num(e.pitch, -360, 360, 0), body: ['stand', 'four'].includes(e.body) ? e.body : 'human', joints: cleanJoints(e.joints), asym: !!e.asym, t: e.t || 0 };
  const d = clean(e); return d && { ...d, id, kind: 'studio', name: nm(e.name, CHARACTERS[d.base].name), thumb: pic(e.thumb), t: e.t || 0 };
};
// はじめから居る 3 人
const L = (id, c, a, b, p = 'none', p1 = '#ffffff', p2 = '#ffffff') => ({ id, c, a: a || c, b: b || a || c, p, p1, p2, ps: 1 });
// 大人のおねえさん。きれいめの服に、落ち着いた目元と、ゆったりした動き
export const YURIKA = { outfit: { hair: L('wave', '#5e2a38', '#d98a80'), fringe: 'sweep', hat: null, top: L('mock', '#fff4e6', '#c9a24a', '#c9a24a'), outer: L('cardigan', '#8c1f3f', '#c9a24a', '#f3d9a0'), bottom: L('midi', '#1d1a26', '#c9a24a', '#c9a24a'), socks: L('short', '#1d1a26'), shoes: L('saddle', '#1d1a26', '#c9a24a', '#f3ead6'), glove: L('on', '#ffffff', '#8c1f3f'), acc: L('earring', '#ffd98a', '#ffd98a'), extra: '#c9a24a' }, look: { eye: '#9a4a78', skin: '#ffe9dd', face: 'mature', parts: { eyes: 'long', brows: 'std', mouth: 'std', jaw: 'sharp' }, marks: ['mole'], blush: 0.6, lip: '#b8324e', shadow: '#a86a86' }, shape: { height: 170, legs: 0, waist: -0.35, hips: 0.2 }, acts: { ...NATURES.f.おねえさん } };
export const STARTERS = Object.entries(CHARACTERS).map(([base, d]) => ({ id: base, kind: 'studio', name: d.name, starter: true, thumb: `./thumbs/${base}.jpg`, base, outfit: Object.values(d.presets)[0], look: { eye: d.eye, skin: d.skin, face: 'std', parts: {} }, shape: { ...DEFAULT_SHAPE }, acts: actsOf(d.gender), voice: null })).concat({ id: 'yurika', kind: 'studio', name: 'ユリカ', starter: true, thumb: './thumbs/yurika.jpg', base: 'mina', voice: 'oneesan', ...YURIKA, shape: { ...DEFAULT_SHAPE, ...YURIKA.shape } });
export class Roster {
  get ok() { return save.ok; }
  get list() { return save.list('char/').map(([id, e]) => entry(id, e)).filter(Boolean).sort((a, b) => a.t - b.t); }
  get all() { return [...STARTERS, ...this.list]; }
  find(id) { return this.all.find((e) => e.id === id) || STARTERS[0]; }
  put(e) { const id = e.id || newId(), old = save.get('char/' + id), n = entry(id, { ...e, kind: e.kind || 'studio', t: old?.t || Date.now() }), { id: _, ...v } = n; save.set('char/' + id, v); return n; }
  async putModel(e, buf) { const id = e.id || newId(); if (buf) await putModel(id, buf); return this.put({ ...e, kind: 'model', id }); }
  remove(id) { const m = save.get('char/' + id)?.kind === 'model'; save.del('char/' + id); if (m) delModel(id); }
  export() { return JSON.stringify({ app: 'fuwatto-golf', v: 1, list: this.list.filter((e) => e.kind === 'studio').map(({ thumb, ...q }) => q) }); }
  import(text) { const d = JSON.parse(text); if (d?.app !== 'fuwatto-golf' || !Array.isArray(d.list)) throw new Error('このアプリの文字ではありません'); let n = 0; for (const e of d.list) { const id = String(e?.id || newId()), q = entry(id, { ...e, kind: 'studio' }); if (q) { this.put({ ...q, thumb: save.get('char/' + id)?.thumb }); n++; } } return n; }
}
// 一覧の 1 人を、動かせる 3D キャラにする
export async function makeCharacter(e, heads, onProgress) {
  if (e.kind === 'model') { const url = URL.createObjectURL(new Blob([await getModel(e.id)])); try { const c = await ExternalCharacter.load(url, heads, { ...e }); c.voice = e.voice || null; onProgress?.(1); return c; } finally { URL.revokeObjectURL(url); } }
  const c = await Character.load(e.base, heads, onProgress, e); c.name = e.name; c.voice = e.voice || null; return c;
}
export { SKINS };
