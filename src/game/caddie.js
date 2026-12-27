// キャディ。場面に合うせりふを選び、ふきだしと声で伝える。話し終わると、ふきだしは消える
import { caddieOf, lineId } from './data/caddie.js';
import { CLUB } from './data/clubs.js';
import { S } from './terrain.js';
import { YD } from './physics.js';
import { speak, hush, voiceOf } from './audio.js';
export class Caddie {
  constructor(app) { this.app = app; this.pick(app.set.cad); this.queue = []; this.left = 0; this.rank = 0; this.hold = 0; }
  pick(id) { this.who = caddieOf(id); this.n = {}; voiceOf(this.who.id); }
  get on() { return this.app.set.caddie !== false; }
  // rank: 大きいほど大事（いま話しているものより大事なら割りこむ） / keep: 前の話が終わってから話す
  say(key, { rank = 1, keep = false, delay = 0 } = {}) {
    if (!this.on || !this.who.lines[key]) return; const q = { key, rank, delay }; if (keep) { this.queue.push(q); return; } if (this.left > 0 && rank < this.rank) return; this.queue = [q]; this.left = 0; hush();
  }
  stop() { this.queue = []; this.left = 0; this.rank = 0; hush(); this.app.hud?.caddie(null); }
  update(dt) {
    if (this.hold > 0) { this.hold -= dt; return; } if (this.left > 0) { this.left -= dt; if (this.left <= 0) { this.rank = 0; if (!this.queue.length) this.app.hud.caddie(null); } return; } const q = this.queue[0]; if (!q) return; if ((q.delay -= dt) > 0) return; this.queue.shift();
    const L = this.who.lines[q.key], i = (this.n[q.key] = ((this.n[q.key] ?? (Math.random() * L.length) | 0) + 1) % L.length), text = L[i], d = speak(lineId(q.key, i), text); this.rank = q.rank; this.left = Math.max(d || 0, 1.1 + text.length * 0.09) + 0.35; this.app.hud.caddie(text);
  }
  // ── 打つ前 ── いちばん気をつけることを 1 つと、クラブのおすすめ
  advise() {
    const a = this.app; if (a.set.mode === 'pro' || !this.on) return; if (a.T.putt) { if (a.remain < 1.3 && a.strokes) this.say('tap'); return; } const c = CLUB[a.club], d = a.remain, f = [Math.cos(a.dir), Math.sin(a.dir)], tips = [];
    if (c.putter) { const g = a.T.grad((a.pos.x + a.pin[0]) / 2, (a.pos.z + a.pin[1]) / 2), side = -g[0] * f[1] + g[1] * f[0], rise = a.climb / Math.max(1, d); if (d < 1.3) return this.say('tap'); this.say(rise > 0.022 ? 'puttUp' : rise < -0.022 ? 'puttDown' : Math.abs(side) < 0.009 || d < 2.5 ? 'puttS' : side > 0 ? 'puttL' : 'puttR'); if (Math.abs(rise) > 0.022 && Math.abs(side) > 0.012 && d > 3) this.say(side > 0 ? 'puttL' : 'puttR', { keep: true }); return; }
    if (a.lie === S.SAND) tips.push('sand'); else if (a.lie === S.ROUGH) tips.push('rough');
    if (d < 260 * YD) { if (a.climb < -5) tips.push('down'); else if (a.climb > 5) tips.push('up'); }
    if (a.set.mode !== 'easy') { const w = a.wind, along = w[0] * f[0] + w[1] * f[1], across = -w[0] * f[1] + w[1] * f[0]; if (Math.max(Math.abs(along), Math.abs(across)) > 2.8) tips.push(Math.abs(along) > Math.abs(across) ? (along > 0 ? 'tail' : 'head') : across > 0 ? 'windR' : 'windL'); }
    if (a.hole.water.some(([x, z]) => { const dx = x - a.pos.x, dz = z - a.pos.z, l = dx * f[0] + dz * f[1]; return l > 15 && l < Math.min(d + 15, 250) && Math.abs(-dx * f[1] + dz * f[0]) < 24; })) tips.push('pond');
    if (tips[0]) this.say(tips[0]); if (this.who.lines[a.club] && (a.strokes === 0 || a.lie !== S.SAND)) this.say(a.club, { keep: !!tips[0] });
  }
  // ── 打ったあと ──
  hit(nice, power, err, putt) { if (nice) this.say(putt ? 'touch' : power > 0.985 ? 'perfect' : 'nice', { rank: 2, delay: putt ? 0.3 : 0.45 }); else if (Math.abs(err) > 0.6 && !putt) this.say(err > 0 ? 'right' : 'left', { rank: 2, delay: 0.6 }); else this.stop(); }
  result(b, d) { // 止まった所
    if (b.end === S.WATER) return this.say('water', { rank: 3, delay: 0.3 }); if (b.end === S.OB) return this.say('ob', { rank: 3, delay: 0.2 }); if (b.putt) { if (d < 0.8 && !b.lip) this.say('short', { rank: 2 }); return; }
    if (b.end === S.GREEN) this.say(d < 3 ? 'close' : 'on', { rank: 3 }); else if (b.end === S.SAND) this.say('inSand', { rank: 3 }); else if (b.end === S.FAIR && Math.random() < 0.5) this.say('fair');
  }
  holed(strokes, par, range) { const d = strokes - par; this.say(range ? 'holed' : strokes === 1 ? 'ace' : d <= -2 ? 'eagle' : d === -1 ? 'birdie' : d === 0 ? 'par' : d === 1 ? 'bogey' : 'over', { rank: 5, delay: 0.7 }); }
}
