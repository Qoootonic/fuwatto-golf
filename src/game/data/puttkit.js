// パターの道を、みじかい言葉で組み立てる。打つ所 (0,0) から +x 向きに歩きながら道を描く
//  道:  f6 前へ 6m / R L 直角に曲がる（外側に、はね返り板） / r l 直角に曲がる（板なし） / t40 右へ 40 度（マイナスは左） / c2.5:90 半径 2.5m で右へ 90 度のカーブ（c-2.5:90 は左）
//       w1.2 ここから道の幅の半分 / o2.2 丸い広場 s2 四角い広場 d2 ひし形の広場 x2 六角の広場（いまの場所が中心） / | @x,z,向き べつの道をかきはじめる
//  仕かけ（; で区切る）:  道の番号（f の順に 0,1,2…）  種類  その道に入ってからの距離  右へのずれ  数値…
//       box 前後 左右 [度]  かべ / kick 前後 左右 [度]  よくはね返る板 / post 半径 / bump 高さ 広さ / sand・pond 前後 左右 / bridge 前後 左右 / slide 前後 左右 ゆれ幅 秒 / cross 腕の長さ 秒（回る十字）
//       ice 前後 左右 前後の半径 左右の半径（つるつるの床） / gate 前後 左右 [度] 秒 ずらし（出たり引っこんだりするかべ。ずらしは 0〜1）
//       mill 秒 / boost 前後 左右 度 強さ / warp 出口になる道の番号 / hop 強さ（ジャンプ台） / ridge 高さ 幅・step 長さ 高さ（ずれは書かない。道と同じ向きの帯ぜんぶに効く） / pin 前後 左右（カップを、終点からずらす）
const D = Math.PI / 180, rnd = (v) => Math.round(v * 1000) / 1000;
export function lane(route, gims = '') {
  const shape = [], f = [], legs = []; let end;
  for (const part of route.split('|')) {
    let x = 0, z = 0, a = 0, w = 0.95, L = [], Rr = [], open = true, last = ''; const dir = (q = a) => [Math.cos(q * D), Math.sin(q * D)], side = (px, pz, q, k) => { const [c, s] = dir(q); return [px - s * k, pz + c * k]; }; // k>0 で右
    const both = (px, pz, q, k) => { Rr.push(side(px, pz, q, k)); L.push(side(px, pz, q, -k)); }, start = () => { if (!open) return; open = false; const [c, s] = dir(); both(x - c * 0.8, z - s * 0.8, a, w); };
    const turn = (deg, kick) => { if (last === 'w') { const [c, s] = dir(); x += c * (w + 0.35); z += s * (w + 0.35); } if (/[osdx]/.test(last)) kick = false; const b = a + deg, h = (deg / 2) * D, k = w / Math.cos(h), m = a + deg / 2, o = deg > 0; // 角: 内がわは 1 点、外がわは 1 点か、板で落とした 2 点
      const IN = side(x, z, m, o ? k : -k), OUT = side(x, z, m, o ? -k : k), [I, O] = o ? [Rr, L] : [L, Rr]; I.push(IN); if (!kick) O.push(OUT); else { const [c, s] = dir(), [e, g] = dir(b); O.push([x - (c + e) * w, z - (s + g) * w], [x + (c + e) * w, z + (s + g) * w]); f.push(['kick', x + (c - e) * 0.04, z + (s - g) * 0.04, w * 1.414 - 0.12, 0.06, (a + deg / 2) * D]); } a = b; };
    const pad = (n, r, t) => shape.push(['g', ...Array.from({ length: n }, (_, i) => { const [c, s] = dir(a + t + (i * 360) / n); return [rnd(x + c * r), rnd(z + s * r)]; })]);
    for (const q of part.trim().split(/\s+/)) {
      const k = q[0], v = parseFloat(q.slice(1));
      if (k === '@') [x, z, a] = q.slice(1).split(',').map(Number); else if (k === 'w') { if (!open) { both(x, z, a, w); both(x, z, a, v); } w = v; }
      else if (k === 'f') { start(); legs.push({ x, z, a, w, l: v }); const [c, s] = dir(); x += c * v; z += s * v; } else if (k === 'R' || k === 'r') turn(90, k === 'R'); else if (k === 'L' || k === 'l') turn(-90, k === 'L'); else if (k === 't') turn(v);
      else if (k === 'c') { start(); const [r, d] = q.slice(1).split(':').map(Number), R = Math.abs(r), g = Math.sign(r), n = Math.max(3, Math.round(d / 12)); const [ox, oz] = side(x, z, a, r); for (let i = 1; i <= n; i++) { const b = a + (g * d * i) / n; [x, z] = side(ox, oz, b, -r); both(x, z, b, w); } a += g * d; void R; }
      else if (k === 'o') shape.push(['o', rnd(x), rnd(z), v]); else if (k === 's') pad(4, v * 1.4142, 45); else if (k === 'd') pad(4, v, 0); else if (k === 'x') pad(6, v, 0); else throw new Error('道の言葉がわからない: ' + q); last = open ? '' : k;
    }
    const [c, s] = dir(); both(x + c * w * 0.9, z + s * w * 0.9, a, w); shape.unshift(['g', ...[...Rr, ...L.reverse()].map((p) => p.map(rnd))]); end = { x, z, a };
  }
  let pin = [end.x, end.z];
  for (const g of gims.split(';').map((q) => q.trim()).filter(Boolean)) {
    const [n, k, ...S] = g.split(/\s+/); if (n === 'pin') { const [d, v] = [k, S[0]].map(Number), c = Math.cos(end.a * D), s = Math.sin(end.a * D); pin = [end.x + c * d - s * v, end.z + s * d + c * v]; continue; }
    const l = legs[+n]; if (!l) throw new Error('その番号の道がない: ' + g + ' ← ' + route); const N = S.map(Number), c = Math.cos(l.a * D), s = Math.sin(l.a * D), at = (d, v) => [rnd(l.x + c * d - s * v), rnd(l.z + s * d + c * v)], P = at(N[0], k === 'ridge' || k === 'step' ? 0 : N[1]), z = Math.abs(s) > 0.7, sw = (p, q) => (z ? [q, p] : [p, q]);
    if (k === 'box' || k === 'kick') f.push([k, ...P, N[2], N[3], ((N[4] || 0) + l.a) * D]); else if (k === 'post') f.push([k, ...P, N[2]]); else if (k === 'bump') f.push([k, ...P, N[2], N[3]]); else if (k === 'sand' || k === 'pond' || k === 'ice' || k === 'bridge') f.push([k, ...P, ...sw(N[2], N[3])]);
    else if (k === 'slide') f.push([k, ...P, ...sw(N[2], N[3]), rnd(-s * N[4]), rnd(c * N[4]), N[5]]); else if (k === 'gate') f.push([k, ...P, N[2], N[3], ((N[4] || 0) + l.a) * D, N[5], N[6] || 0]); else if (k === 'cross') f.push([k, ...P, N[2], N[3]]); else if (k === 'mill') f.push([k, ...P, N[2]]); else if (k === 'boost') f.push([k, ...P, N[2], N[3], ((N[4] || 0) + l.a) * D, N[5]]); else if (k === 'warp') { const e = legs[N[2]]; f.push([k, ...P, rnd(e.x), rnd(e.z), e.a * D]); }
    else if (k === 'hop') f.push([k, ...P, l.w, l.a * D, N[2]]); else if (k === 'ridge') f.push(z ? ['ridgez', P[1], N[1], N[2]] : ['ridge', P[0], N[1], N[2]]);
    else if (k === 'step') { const Q = at(N[0] + N[1], 0), i = z ? 1 : 0, up = Q[i] > P[i]; f.push([z ? 'stepz' : 'step', Math.min(P[i], Q[i]), Math.max(P[i], Q[i]), up ? N[2] : -N[2]]); } else throw new Error('仕かけの言葉がわからない: ' + g);
  }
  return { pin: pin.map(rnd), shape, f, legs };
}
