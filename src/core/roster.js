// 作ったキャラの保存。端末のブラウザに置き、文字に書き出して別の端末へ移せる
import { CHARACTERS, SLOTS, FRINGE, items, SKINS } from './catalog.js';
import { PATTERNS } from './materials.js';
import { SHAPE, DEFAULT_SHAPE } from './shape.js';
import { FACES, PARTS, MARKS } from './looks.js';
const KEY = 'fuwatto-golf.roster.v1', col = (v, d) => (/^#[0-9a-f]{6}$/i.test(v) ? v : d), num = (v, a, b, d) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d), copy = (o) => JSON.parse(JSON.stringify(o));
export const snapshot = (c) => copy({ base: c.id, outfit: c.outfit, look: c.look, shape: c.shape });
// 外から来た文字も通るので、知っている項目だけを拾う
export function clean(d) {
  const def = CHARACTERS[d?.base]; if (!def) return null; const G = SHAPE[def.gender], O = {}, l = d.look || {}, s = d.shape || {}, first = Object.values(def.presets)[0];
  for (const k in SLOTS) { const o = d.outfit?.[k]; O[k] = o && Object.hasOwn(items(k, def.gender), o.id) ? { id: o.id, c: col(o.c, '#ffffff'), a: col(o.a, '#ffffff'), b: col(o.b, '#ffffff'), p: Object.hasOwn(PATTERNS, o.p) ? o.p : 'none', p1: col(o.p1, '#ffffff'), p2: col(o.p2, '#ffffff'), ps: [0.5, 1, 2].includes(o.ps) ? o.ps : 1 } : null; }
  for (const k of ['hair', 'shoes']) O[k] ??= copy(first[k]); O.extra = col(d.outfit?.extra, '#ffffff'); if (def.gender === 'female' && Object.hasOwn(FRINGE, d.outfit?.fringe)) O.fringe = d.outfit.fringe; if (def.gender === 'female') O.top ??= copy(first.top); else O.bottom ??= copy(first.bottom);
  const look = { eye: col(l.eye, def.eye), skin: col(l.skin, def.skin), face: Object.hasOwn(FACES, l.face) ? l.face : 'std', parts: {}, eyeL: col(l.eyeL, null), lip: col(l.lip, null), shadow: col(l.shadow, null), size: num(l.size, -1, 1, 0), gap: num(l.gap, -1, 1, 0), high: num(l.high, -1, 1, 0) };
  if (Number.isFinite(l.blush)) look.blush = num(l.blush, 0, 2, 1); if (Array.isArray(l.marks)) look.marks = l.marks.filter((m) => Object.hasOwn(MARKS, m));
  for (const k in PARTS) if (Object.hasOwn(PARTS[k].items, l.parts?.[k])) look.parts[k] = l.parts[k];
  const shape = { ...DEFAULT_SHAPE }; for (const k in shape) shape[k] = k === 'height' ? (s.height ? num(s.height, ...G.height, 0) : 0) : k === 'sway' ? num(s.sway, 0, 1, 0.5) : num(s[k], -1, 1, 0);
  return { base: d.base, outfit: O, look, shape };
}
const entry = (e) => { const d = clean(e); return d && { ...d, id: String(e.id || Math.random().toString(36).slice(2, 10)), name: String(e.name || CHARACTERS[d.base].name).slice(0, 12), thumb: /^data:image\/(jpeg|png);base64,[\w+/=]+$/.test(e.thumb) ? e.thumb : '' }; };
export class Roster {
  constructor() { this.list = []; this.ok = true; try { const q = JSON.parse(localStorage.getItem(KEY) || '[]'); this.list = (Array.isArray(q) ? q : []).map(entry).filter(Boolean); } catch { this.ok = false; } }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.list)); this.ok = true; } catch { this.ok = false; } return this.ok; }
  put(e) { const i = this.list.findIndex((q) => q.id === e.id), n = entry(e); if (i >= 0) this.list[i] = n; else this.list.push(n); this.save(); return n; }
  remove(id) { this.list = this.list.filter((q) => q.id !== id); this.save(); }
  export() { return JSON.stringify({ app: 'fuwatto-golf', v: 1, list: this.list.map(({ thumb, ...q }) => q) }); }
  import(text) { const d = JSON.parse(text); if (d?.app !== 'fuwatto-golf' || !Array.isArray(d.list)) throw new Error('このアプリの文字ではありません'); const add = d.list.map(entry).filter(Boolean); for (const e of add) { const i = this.list.findIndex((q) => q.id === e.id); if (i >= 0) this.list[i] = { ...e, thumb: this.list[i].thumb }; else this.list.push(e); } this.save(); return add.length; }
}
export { SKINS };
