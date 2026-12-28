// グリーンの形とうねり。実際のゴルフ場でよく使われる作り（二段・馬の背・砲台・すりばちなど）を、コースの土地に合わせて組み合わせる
//  SHAPE : 大きさの倍率 [前後, 左右] と、輪郭の曲がり bend・でこぼこ wob・まん中のくびれ pinch
//  FORM  : うねり。(u, v, G, f) → 足す高さ(m)。u は奥、v は右（どちらも m）。f は左右を入れかえる 1 か -1
import { smooth } from '../../core/math.js';
const step = (t, w = 2.4) => smooth(-w, w, t) - 0.5, ridge = (t, w) => Math.exp(-((t / w) ** 2)), tilt = (u, v, a) => u * Math.cos(a) + v * Math.sin(a);
export const SHAPE = {
  std: { k: [1.12, 1.15], name: '' }, big: { k: [1.5, 1.55], name: '大きな' }, wide: { k: [1.12, 1.9], name: '横に広い' }, long: { k: [1.75, 1.02], name: 'たてに長い' }, bean: { k: [1.3, 1.6], bend: 0.5, name: 'そら豆の形の' }, twin: { k: [1.3, 2.05], pinch: 0.3, name: 'ふたごの大きな' }, leaf: { k: [1.4, 1.4], wob: 0.24, name: '入り組んだ' }, small: { k: [0.95, 0.95], name: '小さな' },
};
export const FORM = {
  flat: { slope: 1, h: () => 0, name: 'グリーン' },
  wave: { slope: 0.7, h: (u, v, G, f) => 0.17 * Math.sin(u / 4.4 + f) * Math.cos(v / 5.2) + 0.09 * Math.sin((u + v * f) / 3.1), name: 'うねるグリーン' },
  tier: { slope: 0.6, h: (u, v, G, f) => 0.72 * step(tilt(u, v * f, 0.4) - 0.5), name: '二段グリーン' },
  side: { slope: 0.6, h: (u, v, G, f) => 0.7 * step(tilt(u, v * f, 1.3)), name: '左右二段グリーン' },
  three: { slope: 0.35, h: (u, v, G, f) => { const t = tilt(u, v * f, 0.25), d = G.rx * 0.36; return 0.5 * (step(t + d, 1.9) + step(t - d, 1.9)); }, name: '三段グリーン' },
  ridge: { slope: 0.4, h: (u, v, G, f) => 0.44 * ridge(tilt(u, v * f, 0.9), 4.3), name: '馬の背グリーン' },
  valley: { slope: 0.35, h: (u, v, G, f) => -0.46 * ridge(tilt(u, v * f, 0.2), 4.6), name: 'まん中に谷のあるグリーン' },
  crown: { slope: 0.25, up: 1.5, bank: 9, h: (u, v, G) => -0.42 * ((u / G.rx) ** 2 + (v / G.rz) ** 2), name: '砲台グリーン' },
  bowl: { slope: 0.3, up: -0.8, h: (u, v, G) => 0.42 * ((u / G.rx) ** 2 + (v / G.rz) ** 2), name: 'すりばちグリーン' },
  redan: { slope: 0, h: (u, v, G, f) => -0.026 * u + 0.022 * v * f + 0.25 * ridge(tilt(u, v * f, -0.7) + G.rx * 0.5, 4), name: '奥へ流れるグリーン' },
};
// 18 ホールぶんの「形 うねり」。形を書かなければ std
const PLAN = {
  yama: 'big flat|std flat|big tier|wide wave|std flat|big flat|bean flat|big bowl|std tier|wide flat|std ridge|big wave|std crown|bean tier|std flat|wide side|big flat|twin tier',
  umi: 'wide wave|std crown|bean flat|long wave|std redan|std crown|big flat|wide wave|twin wave|std flat|long redan|bean tier|wide valley|leaf wave|std tier|bean redan|wide flat|twin valley',
  momiji: 'std tier|std crown|bean wave|std side|leaf flat|wide tier|long three|big ridge|bean wave|std flat|long wave|wide tier|leaf ridge|std crown|big valley|std redan|bean side|twin tier',
  akane: 'std redan|big ridge|std flat|long wave|std crown|bean ridge|wide tier|big valley|long three|std redan|std ridge|std crown|wide wave|std redan|small bowl|big three|long valley|twin ridge',
  take: 'bean flat|leaf wave|big wave|std redan|std tier|small flat|bean wave|long three|leaf ridge|std side|small crown|big tier|std crown|bean valley|leaf side|long three|std redan|twin ridge',
  yuki: 'std crown|wide tier|std ridge|big wave|std redan|small crown|std tier|long three|bean valley|std crown|long ridge|big side|leaf wave|std tier|std redan|twin three|std crown|big three',
  tsuki: 'bean wave|std ridge|wide flat|leaf side|std crown|bean redan|big wave|long tier|leaf valley|std side|long wave|twin tier|std redan|bean three|small flat|std ridge|wide valley|twin side',
  onsen: 'big flat|std wave|std bowl|wide flat|std tier|big flat|bean flat|std side|big wave|std flat|wide tier|small crown|leaf flat|big valley|std ridge|std flat|wide bowl|twin tier',
  tanada: 'std tier|wide three|big flat|long three|std side|std crown|wide wave|bean tier|big three|std flat|long wave|big tier|std ridge|leaf flat|long tier|bean side|std crown|twin three',
  savanna: 'big wave|std ridge|wide flat|big flat|std redan|bean wave|small crown|long wave|std tier|wide valley|big ridge|big bowl|std flat|leaf wave|long redan|std side|wide crown|twin wave',
  mizu: 'std flat|wide side|big wave|bean tier|leaf flat|std ridge|long flat|std side|wide valley|small flat|bean wave|std redan|long tier|std bowl|wide ridge|big three|std tier|twin side',
  kiri: 'big wave|std redan|std crown|long three|wide ridge|std valley|bean redan|twin wave|big tier|std side|small crown|std ridge|leaf wave|std redan|long valley|small bowl|big crown|twin ridge',
  kazan: 'std ridge|std redan|wide side|long three|std crown|small bowl|big ridge|std redan|long three|leaf ridge|long redan|twin tier|std crown|bean side|long three|big valley|small crown|twin three',
  yuen: 'big flat|bean bowl|wide flat|big wave|std flat|leaf bowl|std tier|big flat|twin wave|wide flat|std ridge|big side|bean flat|leaf wave|std bowl|wide tier|big bowl|twin tier',
  kobito: 'leaf flat|std crown|std bowl|big wave|bean flat|wide tier|std ridge|leaf bowl|twin side|bean wave|long flat|big crown|std redan|big three|small crown|wide valley|bean wave|twin tier',
  machi: 'std side|long tier|wide flat|long three|std crown|big valley|wide wave|small tier|big side|small flat|std ridge|bean redan|wide tier|long wave|std side|std crown|long tier|twin side',
  mitsurin: 'leaf wave|bean tier|wide flat|big ridge|std crown|leaf valley|big bowl|std redan|long wave|bean side|std tier|wide wave|small crown|big three|leaf ridge|wide tier|std redan|twin valley',
  iseki: 'std tier|long three|wide side|big tier|std redan|std crown|big three|long ridge|twin wave|std side|std redan|std crown|wide valley|big three|small crown|wide tier|long three|twin tier',
  kaitei: 'bean wave|leaf bowl|big flat|long wave|std redan|std ridge|wide bowl|bean valley|big tier|std crown|long ridge|bean redan|leaf side|wide wave|small crown|wide valley|std tier|twin wave',
  sora: 'std ridge|bean redan|wide flat|big tier|std crown|std side|big crown|bean ridge|long three|small crown|std redan|wide tier|std valley|twin ridge|small crown|wide side|std ridge|big three',
};
// ホールに当てる。大きくなった分だけ、まわりのバンカーと花道を外へ動かす
export function dressGreens(id, holes) {
  const P = PLAN[id]?.split('|'); if (!P) return holes; if (P.length !== 18) throw new Error('グリーンの数: ' + id);
  holes.forEach((h, i) => {
    const [a, b] = P[i].split(' '), Q = SHAPE[a], F = FORM[b], G = h.green, r1 = (v) => Math.round(v * 10) / 10, rx = Math.min(24, r1(G.rx * Q.k[0])), rz = Math.min(25, r1(G.rz * Q.k[1])), dx = rx - G.rx, dz = rz - G.rz;
    for (const L of [h.bunkers, h.water]) for (const w of L) { const u = w[0] - G.x, v = w[1] - G.z; if (Math.abs(u) < 1 && Math.abs(v) < 1) { w[2] += dx; w[3] += dz; continue; } if (Math.abs(u) > G.rx + 26 || Math.abs(v) > G.rz + 24) continue; const n = Math.hypot(u / G.rx, v / G.rz), e = h.island ? 0.6 : 1; w[0] = r1(w[0] + (u / G.rx / n) * Math.max(0, dx) * e); w[1] = r1(w[1] + (v / G.rz / n) * Math.max(0, dz) * e); }
    const up = F.up || 0, k = h.line ? h.line.findIndex((p) => p[0] === G.x) : 0; if (k > 1 && h.line[k - 1][0] > G.x - G.rx - 7 && h.line[k - 1][0] - dx > h.line[k - 2][0] + 4) h.line[k - 1][0] = r1(h.line[k - 1][0] - dx);
    Object.assign(G, { rx, rz, h: r1(G.h + (h.island ? Math.max(0, up) * 0.4 : up)), slope: G.slope.map((s) => s * F.slope), bumps: [], shape: a, form: b, flip: h.seed % 2 ? 1 : -1, bank: h.island ? 13 : F.bank, label: Q.name + F.name }); if (h.island) { const w = h.water.find((q) => q[0] === G.x); if (w) w[5] = Math.min(w[5], r1(G.h - 1.7)); }
  }); return holes;
}
export const formOf = (G, x, z) => (G.form ? FORM[G.form].h(x - G.x, z - G.z, G, G.flip) : 0);
