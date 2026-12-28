// バッグ。実際のゴルフと同じで、持っていけるのは 14 本まで（パターは必ず 1 本）。買ったクラブは「持っているクラブ」に入り、装備して使う
import { CLUB, CLUB_LIST, typeOf } from './data/clubs.js';
import { save } from '../core/save.js';
export const BAG_SIZE = 14, KEY = 'bag14';
export const ownsClub = (c) => !c.price || !!save.get('own/club.' + c.id);
const BASE = CLUB_LIST.filter((c) => !c.special), order = (L) => [...L].sort((a, b) => !!a.putter - !!b.putter || (b.yd || 0) - (a.yd || 0));
const short = (c) => ['i', 'g'].includes(typeOf(c)); // 砂からも打てるクラブ
// special を 1 本ずつ入れ、あふれたら、距離がいちばん近いふつうのクラブを抜く（サンドウェッジは残す）。ふつうのクラブだけで 14 本ある
function build(special) {
  let L = BASE.filter((c) => !c.putter), pt = CLUB.pt; for (const c of special) if (c.putter) pt = c; else { L.push(c); if (L.length >= BAG_SIZE) { const out = L.filter((q) => !q.special && q.id !== 'sw').sort((a, b) => Math.abs(a.yd - c.yd) - Math.abs(b.yd - c.yd))[0]; L = L.filter((q) => q !== out); } }
  return order([...L, pt]);
}
// 14 本の決まりができる前の「特別なクラブの出し入れ」（8 本まで）から組み直す
function legacy() { const out = save.get('bag', {}) || {}; return build(CLUB_LIST.filter((c) => c.price && ownsClub(c) && out[c.id] !== 0).slice(0, 8)); }
const OLD = 'fuwa,1w,3w,5w,4i,5i,6i,7i,8i,9i,pw,aw,sw,pt'; // 前の版の「はじめの 14 本」。手を加えていなければ、いまの 14 本にする
export function loadBag() {
  const v = save.get(KEY); if (!Array.isArray(v)) return legacy(); if (v.join() === OLD) return build([]);
  const L = [...new Set(v.filter((id) => Object.hasOwn(CLUB, id)).map((id) => CLUB[id]))].filter(ownsClub), pt = L.find((c) => c.putter) || CLUB.pt, C = L.filter((c) => !c.putter).slice(0, BAG_SIZE - 1); if (!C.some(short)) { C.length = Math.min(C.length, BAG_SIZE - 2); C.push(CLUB.sw); } return order([...C, pt]);
}
// 並びをまだ保存していないとき、いまの中身を決める（このあと買ったクラブは、装備するまでバッグに入らない）
export const keepBag = () => { if (!Array.isArray(save.get(KEY))) put(loadBag()); };
const put = (L) => save.set(KEY, order(L).map((c) => c.id));
export const spares = () => { const B = loadBag(); return order(CLUB_LIST.filter((c) => ownsClub(c) && !B.includes(c))); };
export const autoBag = () => put(build([]));
// どれも、できたら ''、できないときは理由を返す
export function takeOut(id) { const B = loadBag(), c = CLUB[id], L = B.filter((q) => q !== c); if (c.putter) return 'パターは1本いります。別のパターを選ぶと、入れ替わります'; if (!L.some(short)) return 'アイアンかウェッジを、1本は入れておきます'; put(L); return ''; }
export function putIn(id, out = null) {
  const B = loadBag(), c = CLUB[id]; if (B.includes(c) || !ownsClub(c)) return ''; if (c.putter) { put([...B.filter((q) => !q.putter), c]); return ''; }
  const o = out && CLUB[out]; if (o?.putter) return 'パターは、パターとだけ入れ替えられます'; const L = [...B.filter((q) => q !== o), c]; if (L.length > BAG_SIZE) return 'full'; if (!L.some(short)) return 'アイアンかウェッジを、1本は入れておきます'; put(L); return '';
}
