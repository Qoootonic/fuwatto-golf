// 天気。look はその天気での見た目（flora.js の setLook）、phys は球への効き方（physics.js）
//  mu: 芝の転がりにくさ / green: グリーンの重さ / e: 弾み / air: 空気の重さ / wind: 風の強さの倍率（min はいちばん弱いときの m/s） / yd: 100% で出る距離の目安
export const SKIES = {
  sunny: { name: '晴れ', note: 'いつもの芝' },
  cloudy: { name: 'くもり', note: 'おだやか。風は弱め', wind: 0.75 },
  sunset: { name: '夕焼け', note: 'オレンジ色の光の中で' },
  rain: { name: '雨', note: '転がらず、グリーンが重い。飛距離も少し落ちる', wind: 1.1, phys: { mu: 1.4, green: 1.2, e: 0.72, air: 1.05 }, yd: 0.95 },
  fog: { name: '霧', note: '遠くが見えない。風は弱い', wind: 0.4 },
  gale: { name: '強風', note: '風がとても強い', wind: 1.7, min: 4.5 },
  snow: { name: '雪', note: '弾まず、転がらない。グリーンも重い', wind: 0.8, phys: { mu: 1.5, green: 1.28, e: 0.6, air: 1.04 }, yd: 0.94 },
};
// 「おまかせ」で出る割合。景色に合わない天気は出ない
const RATE = { any: { sunny: 48, cloudy: 14, sunset: 12, rain: 12, fog: 6, gale: 8 }, desert: { sunny: 60, sunset: 24, gale: 16 }, snow: { sunny: 45, cloudy: 15, sunset: 10, gale: 8, snow: 22 }, moonlit: { sunny: 70, fog: 12, rain: 10, gale: 8 }, volcano: { sunny: 74, gale: 14, fog: 12 }, deep: { sunny: 1 }, skyisle: { sunny: 60, sunset: 20, gale: 20 }, jungle: { sunny: 44, rain: 26, fog: 16, cloudy: 14 }, ruins: { sunny: 60, sunset: 22, gale: 10, cloudy: 8 }, onsen: { sunny: 56, cloudy: 14, rain: 12, fog: 18 }, savanna: { sunny: 60, sunset: 28, gale: 12 }, canal: { sunny: 50, sunset: 22, cloudy: 14, rain: 14 }, moor: { sunny: 34, cloudy: 22, fog: 12, gale: 20, rain: 12 } };
export function pickSky(theme, rnd = Math.random) { const T = RATE[theme] || RATE.any; let v = rnd() * Object.values(T).reduce((a, b) => a + b, 0); for (const k in T) if ((v -= T[k]) < 0) return k; return 'sunny'; }
// 2 つの色を混ぜる
const hx = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), mix = (a, b, k) => { const x = hx(a), y = hx(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
const SET = { // g 空の 4 色 / m 元の空と混ぜる割合 / c 雲 / s 雲のかげ / n 雲の数 / sun 日ざしの強さ / hemi 空の明るさ / fog [近く, 遠く] の倍率
  cloudy: { g: ['#8397ad', '#a5b5c6', '#c9d4de', '#e3e9ee'], m: 0.72, c: '#e9edf2', s: '#a0adbd', n: 34, sun: 0.55, hemi: 1.12, fog: [0.7, 0.8], f: '#cfd9e2', fm: 0.6 },
  sunset: { g: ['#33489c', '#b0709f', '#ff9f5e', '#ffdc96'], m: 0.94, c: '#ffc9a0', s: '#b06a92', n: 15, sun: 1.12, sc: '#ff9a55', at: [58, 26, 34], hemi: 0.92, hc: '#ffd8c4', fog: [0.7, 0.85], f: '#ffbe8c', fm: 0.75 },
  rain: { g: ['#5d6c7e', '#76869a', '#9aa8b6', '#b4bfc9'], m: 0.9, c: '#a4afbb', s: '#6a7787', n: 40, sun: 0.3, hemi: 0.98, fog: [0.22, 0.42], f: '#a3b0bc', fm: 0.88 },
  fog: { g: ['#b9c6cf', '#cad5dc', '#dbe3e8', '#e3eaee'], m: 0.92, c: '#e6ecf0', s: '#c6d1d8', n: 8, sun: 0.4, hemi: 1.12, fog: [0.03, 0.13], f: '#dbe4e9', fm: 0.92 },
  gale: { g: ['#5c7fb0', '#8fabc8', '#c3d3e0', '#e2eaf0'], m: 0.55, c: '#e6ebf2', s: '#8f9fb4', n: 30, sun: 0.75, hemi: 1.05, fog: [0.6, 0.8], f: '#c8d6e2', fm: 0.5 },
  snow: { g: ['#94a6b9', '#b2c1cf', '#d4dee7', '#eaf0f5'], m: 0.85, c: '#eef2f7', s: '#aab8c8', n: 36, sun: 0.5, hemi: 1.15, fog: [0.2, 0.38], f: '#dce6ee', fm: 0.88 },
};
const DARK = 0.72; // 夜や火山では、空の色を黒の方へ寄せてから混ぜる
export function skyLook(L, sky) {
  const s = SET[sky]; if (!s) return { ...L }; const dark = L.stars || L.lava, d = (c) => (dark ? mix(c, '#0a0e1c', DARK) : c), m = dark ? s.m * 0.75 : s.m;
  return { ...L, sky: { ...L.sky, g: L.sky.g.map((c, i) => mix(c, d(s.g[i]), m)), sea: L.sky.sea.map((c) => mix(c, d(s.f), s.fm * 0.7)), cloud: mix(L.sky.cloud, d(s.c), m), shade: mix(L.sky.shade, d(s.s), m), n: s.n }, sun: [s.sc || mix(L.sun[0], '#ffffff', 0.4), L.sun[1] * s.sun, s.at || L.sun[2]], hemi: [s.hc || L.hemi[0], L.hemi[1], L.hemi[2] * s.hemi], fog: [mix(L.fog[0], d(s.f), s.fm), L.fog[1] * s.fog[0], L.fog[2] * s.fog[1]],
    ...(sky === 'rain' ? { rain: true, flakes: false, birds: false } : {}), ...(sky === 'snow' ? { flakes: true, flakeC: [1, 1, 1], fall: 1 } : {}), ...(sky === 'gale' && !L.flakes && !L.lava ? { flakes: true, flakeC: [0.42, 0.55, 0.16], fall: 0.35 } : {}), ...(L.stars && ['rain', 'gale'].includes(sky) ? { stars: Math.round(L.stars * 0.25) } : {}) };
}
