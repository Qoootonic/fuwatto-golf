// 使い方: npm run bake            … 全部
//         npm run bake -- hair     … 名前に hair を含む部品だけ作り直す（残りはキャッシュ）
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { mkdirSync, existsSync, readFileSync, writeFileSync, readdirSync, rmSync } from 'node:fs';
import { serialize, deserialize } from 'node:v8';
import { makeBody } from './body.mjs';
import { makeGarments, normals } from './garments.mjs';
import { makeHair } from './hair.mjs';
import { clubParts } from './clubs.mjs';
import { specialParts2 } from './specials2.mjs';
import { meshSDF } from './mesher.mjs';
import { ellipsoid, smax, smin, norm, cross, add, ss, len } from './sdf.mjs';

const ROOT = new URL('../../', import.meta.url).pathname, CACHE = ROOT + 'node_modules/.cache/bake/';
const ctx = {};
function context(g) {
  if (ctx[g]) return ctx[g];
  if (g === 'clubs') return (ctx[g] = { list: Object.fromEntries([...clubParts(), ...specialParts2()].map((p) => [p.name, p])) });
  const b = makeBody(g), G = makeGarments(b), list = {}, { S, J, cy } = b;
  const inner = (x, y, z) => { // インナー（常に着ている下着代わりのタンクトップ＋短パン）
    const a = Math.abs(x), hem = b.crotch - 0.055; return Math.max(hem - y, y - G.cut(z) + 0.075, a - J.leftUpperArm[0] + 0.03); };
  list.body = { name: 'body', f: b.skin, res: 0.0026, error: 0.0003, bounds: { min: [-0.62, -0.01, -0.2], max: [0.62, cy - 0.02, 0.2] }, keep: (x, y, z) => b.armT(x, y, z) < b.armLen + 0.006 || Math.abs(x) < J.leftHand[0] - 0.06, sink: (x, y, z) => 0.0011 * Math.max(ss(cy - 0.038, cy - 0.031, y) * (Math.abs(x) < 0.1 ? 1 : 0), ss(b.armLen - 0.015, b.armLen - 0.009, b.armT(x, y, z)) * (b.arm(x, y, z) < 0.03 ? 1 : 0)), zone: (x, y, z) => { const i = inner(x, y, z); return [Math.max(i, G.yB - y), Math.max(i, y - G.yB)]; } };
  list.hand = { name: 'hand', f: b.skin, bounds: { min: [J.leftHand[0] - 0.03, J.leftHand[1] - 0.2 * S.hand, -0.11], max: [J.leftHand[0] + 0.19 * S.hand, J.leftHand[1] + 0.05, 0.12] }, keep: (x, y, z) => b.armT(x, y, z) > b.armLen - 0.012, res: 0.0012, error: 0.0001, mirror: true };
  list.head = { name: 'head', f: b.skin, bounds: { min: [-0.12, cy - 0.05, -0.13], max: [0.12, cy + S.headH + 0.02, 0.12] }, keep: (x, y) => y > cy - 0.034, res: 0.0017, error: 0.00007 };
  for (const p of G.parts) { list[p.name] = p; for (const s of p.sub || []) list[s.name] = { ...s, w: { noLeg: true, ...s.w }, collar: true }; }
  for (const n of b.F ? ['long', 'pony', 'bob', 'wave', 'twin', 'braid', 'bun', 'short'].map((q) => 'hair_' + q).concat(['sweep', 'sweepr', 'full', 'thin', 'part', 'none'].map((q) => 'hairf_' + q)) : ['short', 'center', 'tied', 'wolf', 'buzz', 'curl'].map((q) => 'hair_' + q)) list[n] = { name: n, hair: true };
  return (ctx[g] = { b, G, list, covers: G.parts.filter((p) => !p.noCover && !/^(hat|acc)/.test(p.name) && p.name !== 'buckle' && !p.name.startsWith('socks')) });
}

function splitUV(m, uv) { // 布の柄: 部位ごとの展開と継ぎ目の複製
  const map = new Map(), o = { position: [], normal: [], uv: [], index: [], zone: m.zone && [] }, P = m.position, N = m.normal;
  for (let t = 0; t < m.index.length; t += 3) {
    const i = [m.index[t], m.index[t + 1], m.index[t + 2]], c = [0, 1, 2].map((k) => (P[i[0] * 3 + k] + P[i[1] * 3 + k] + P[i[2] * 3 + k]) / 3);
    const u0 = uv(...c), r = u0[2], per = u0[3];
    for (const v of i) { const u = uv(P[v * 3], P[v * 3 + 1], P[v * 3 + 2], r); const w = Math.round((u0[0] - u[0]) / per), key = v + '|' + r + '|' + w; let n = map.get(key); if (n === undefined) { n = map.size; map.set(key, n); o.position.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); o.normal.push(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]); o.uv.push(u[0] + w * per, u[1]); if (m.zone) o.zone.push(m.zone[v]); } o.index.push(n); }
  }
  return o;
}

function build(g, name) {
  const c = context(g), p = c.list[name];
  if (p.hair) { const h = makeHair(c.b, c.G).find((q) => q.name === name); const t = ties(h); delete h.extra; return [h, ...t]; }
  let m = p.mesh ? p.mesh() : meshSDF(p.f, { ...p.bounds, res: p.res ?? 0.0026, error: p.error ?? (/^outer_(jacket|blouson|cardigan)|^bottom_wide/.test(name) ? 0.0003 : 0.0002), zone: p.zone, clip: p.shell && ((x, y, z) => p.shell[0](x, y, z) + p.shell[1]), attrs: p.zone && ((x, y, z) => p.zone(x, y, z).map((v) => Math.max(-0.006, Math.min(0.006, v)) * 60)), attrWeight: 0.6, keep: p.keep });
  if (p.uv && !p.mesh) m = splitUV(m, p.uv);
  const nv = m.position.length / 3, at = (i) => [m.position[i * 3], m.position[i * 3 + 1], m.position[i * 3 + 2]];
  // 陰（簡易アンビエントオクルージョン）
  const scene = g === 'clubs' || /^(hat|acc)/.test(p.name) ? p.f : (x, y, z) => { let d = c.b.skin(x, y, z); if (p.f) d = Math.min(d, p.f(x, y, z)); return d; };
  const zone = [], weights = [], cover = [];
  if (name === 'head') for (let i = 0; i < nv; i++) { // 顔の正面は法線を丸くならし、あごや口元に影が落ちないアニメ調の陰影にする
    const q = at(i), h = c.b.hk, w = 0.82 * ss(0.03, 0.062, q[2]) * ss(0.088, 0.066, Math.abs(q[0])) * ss(c.b.cy - 0.006, c.b.cy + 0.012, q[1]);
    if (w > 0) { const s = norm([q[0] * 0.75, (q[1] - c.b.cy - 0.095 * h) * 0.5, q[2] + 0.03]), n = norm([0, 1, 2].map((e) => m.normal[i * 3 + e] * (1 - w) + s[e] * w)); for (let e = 0; e < 3; e++) m.normal[i * 3 + e] = n[e]; }
  }
  for (let i = 0; i < nv; i++) {
    const q = at(i), n = [m.normal[i * 3], m.normal[i * 3 + 1], m.normal[i * 3 + 2]]; let o = 0;
    for (const [h, w] of [[0.006, 0.5], [0.014, 0.8], [0.03, 1], [0.06, 0.9]]) o += w * Math.max(0, h - scene(...add(q, n, h))) / h;
    const z = m.zone ? m.zone[i] : p.zone ? p.zone(...q) : [0.05, 0.05]; const zc = (v) => Math.max(-0.015, Math.min(0.015, v)); zone.push([zc(z[0]), zc(z[1]), Math.max(name.startsWith('bottom') ? 0.6 : 0.15, 1 - o * (name.startsWith('bottom') ? 0.26 : name === 'head' && q[2] > 0.05 && q[1] > c.b.cy ? 0.2 : 0.42))]);
    if (g !== 'clubs') {
      weights.push(p.w?.head ? { head: 1 } : c.b.weights(...q, p.w)); let bits = 0;
      if (!p.w?.head && p.name !== 'buckle') c.covers.forEach((k, j) => { if (k.name === p.name || k.name === p.name.split('__')[0]) return; const f = k.cover || k.f; if (f && f(...q) < -0.0016 && f(...add(q, n, 0.0)) < -0.0016 && inside(k, q, c)) bits |= 1 << j; });
      cover.push(bits);
    }
  }
  if (p.sink) for (let i = 0; i < nv; i++) { const k = p.sink(...at(i)); if (k > 0) for (let e = 0; e < 3; e++) m.position[i * 3 + e] -= m.normal[i * 3 + e] * k; } // 重なる継ぎ目は内側へ沈める
  const out = { name: p.name, mat: p.mat, ...m, zone, weights: weights.length ? weights : null, cover: cover.length ? cover : null };
  if (p.drape) drape(out, ...p.drape, c.b);
  if (p.mirror) mirror(out);
  return [out];
}
// 裾や袖口の近くは隠さない（隙間から見えるため）
function inside(k, q, c) { const f = k.cover || k.f; for (const d of [[0, 0.011, 0], [0, -0.011, 0], [0.011, 0, 0], [-0.011, 0, 0]]) if (f(q[0] + d[0], q[1] + d[1], q[2] + d[2]) > 0.0045) return false; return true; }
// スカートの揺れ骨。腰のまわりに 12 本、長さに合わせて 2〜3 段。布はとなりの 2 本の間で混ぜる
function drape(m, top, hem, b) {
  const N = 12, nl = top - hem > 0.42 ? 3 : 2, y0 = top - 0.05, st = (2 * Math.PI) / N, P = m.position, nv = P.length / 3; let cz = 0, n = 0; for (let i = 0; i < nv; i++) if (P[i * 3 + 1] > y0) { cz += P[i * 3 + 2]; n++; } cz /= n;
  const th = (x, z) => Math.atan2(x, z - cz), wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI)), lev = Array.from({ length: nl + 1 }, (_, l) => y0 - ((y0 - hem) * l) / nl), S = {};
  for (let k = 0; k < N; k++) { const a = k * st, pt = []; for (let l = 0; l <= nl; l++) { let r = 0, c = 0; for (let i = 0; i < nv; i++) if (Math.abs(P[i * 3 + 1] - lev[l]) < 0.022 && Math.abs(wrap(th(P[i * 3], P[i * 3 + 2]) - a)) < st / 2) { r += Math.hypot(P[i * 3], P[i * 3 + 2] - cz); c++; } const R = c ? r / c : l ? Math.hypot(pt[l - 1][0], pt[l - 1][2] - cz) + 0.012 : 0.16; pt.push([Math.sin(a) * R, lev[l], cz + Math.cos(a) * R]); }
    for (let l = 1; l <= nl; l++) S[`d${k}_${l}`] = { pos: pt[l - 1], parent: l > 1 ? `d${k}_${l - 1}` : 'hips', tail: pt[l] }; }
  m.weights = m.weights.map((_, i) => { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], s = (y0 - y) / (y0 - hem), w0 = ss(0, 0.2, s), o = {}; if (w0 < 1) for (const [q, v] of Object.entries(b.weights(x, y, z, { noArm: true, noLeg: true }))) o[q] = v * (1 - w0);
    const a = th(x, z) / st, k = Math.floor(a), f = a - k, u = s * nl, l = Math.max(1, Math.min(nl, 1 + Math.floor(u + 0.5))), g = ss(l - 1.5, l - 0.5, u), L = [[l, l > 1 ? g : 1], [l - 1, l > 1 ? 1 - g : 0]]; for (const [q, v] of [[k, 1 - f], [k + 1, f]]) for (const [e, r] of L) if (v * r * w0 > 0.004) { const nm = `d${((q % N) + N) % N}_${e}`; o[nm] = (o[nm] || 0) + v * r * w0; } return o; });
  m.springs = S;
}
function mirror(m) {
  const nv = m.position.length / 3, sw = (n) => (n.startsWith('left') ? 'right' + n.slice(4) : n.startsWith('right') ? 'left' + n.slice(5) : n);
  for (let i = 0; i < nv; i++) { m.position.push(-m.position[i * 3], m.position[i * 3 + 1], m.position[i * 3 + 2]); m.normal.push(-m.normal[i * 3], m.normal[i * 3 + 1], m.normal[i * 3 + 2]); m.zone.push(m.zone[i]); m.weights.push(Object.fromEntries(Object.entries(m.weights[i]).map(([k, v]) => [sw(k), v]))); m.cover.push(0); }
  const n = m.index.length; for (let t = 0; t < n; t += 3) m.index.push(m.index[t] + nv, m.index[t + 2] + nv, m.index[t + 1] + nv);
}
function ties(h) { // 髪ゴム（ふわっとしたシュシュ）
  const all = h.extra.map((e) => {
    const n = e.n, a = norm(cross(n, [1, 0, 0])), b = cross(n, a), V = [], I = [], uv = [], nu = 60, nv = 12, R = e.r;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = (i / nu) * 2 * Math.PI, v = (j / nv) * 2 * Math.PI, puff = 1 + 0.2 * Math.sin(u * 11) + 0.08 * Math.sin(u * 17 + v), r = R * 0.52 * puff, c = add([0, 0, 0], a, Math.cos(u)), dir = c.map((q, k) => q + b[k] * Math.sin(u)); const p = add(add(e.pos, dir, R + r * Math.cos(v)), n, r * 0.95 * Math.sin(v)); V.push(...p); uv.push(u * 0.02, v * 0.01); if (i && j) { const x = (i - 1) * (nv + 1) + j - 1, y = i * (nv + 1) + j - 1; I.push(x, y + 1, y, x, x + 1, y + 1); } }
    const N = normals(V, I, (p) => p.map((q) => Math.round(q * 1e5)).join()), k = V.length / 3; const hat = []; for (let i = 0; i < k; i++) hat.push(...e.drop([V[i * 3], V[i * 3 + 1], V[i * 3 + 2]]));
    // 裏返り防止
    const c0 = [V[0] - e.pos[0], V[1] - e.pos[1], V[2] - e.pos[2]]; if (c0[0] * N[0] + c0[1] * N[1] + c0[2] * N[2] < 0) { for (let i = 0; i < N.length; i++) N[i] *= -1; for (let t = 0; t < I.length; t += 3) [I[t + 1], I[t + 2]] = [I[t + 2], I[t + 1]]; }
    return { name: h.name + '__tie', position: V, normal: N, index: I, uv, hat, weights: Array(k).fill({ head: 1 }), zone: Array(k).fill([0.05, 0.05, 1]), cover: Array(k).fill(0) };
  });
  if (all.length < 2) return all; const m = all[0]; // 左右 2 つの髪ゴムは 1 つの部品にまとめる
  for (const q of all.slice(1)) { const o = m.position.length / 3; for (const k of ['position', 'normal', 'uv', 'hat', 'weights', 'zone', 'cover']) m[k] = m[k].concat(q[k]); m.index = m.index.concat(q.index.map((i) => i + o)); }
  return [m];
}

if (!isMainThread) {
  parentPort.on('message', ({ g, name }) => { try { const t = Date.now(), r = build(g, name); mkdirSync(CACHE, { recursive: true }); writeFileSync(`${CACHE}${g}.${name}.bin`, serialize(r)); parentPort.postMessage({ g, name, ms: Date.now() - t, tris: r.reduce((a, m) => a + m.index.length / 3, 0) }); } catch (e) { parentPort.postMessage({ g, name, err: e.stack }); } });
  parentPort.postMessage({ ready: 1 });
} else {
  const { writeGLB } = await import('./glb.mjs'); const { LIE } = await import('./clubs.mjs');
  const filt = process.argv.slice(2), jobs = [];
  for (const g of ['female', 'male', 'clubs']) for (const name of Object.keys(context(g).list)) if (!filt.length || filt.some((f) => (g + '.' + name).includes(f)) || !existsSync(`${CACHE}${g}.${name}.bin`)) jobs.push({ g, name });
  const heavy = (n) => (/body|blouson|mock|cardigan|head|glove|hand/.test(n) ? 0 : 1); jobs.sort((a, b) => heavy(a.name) - heavy(b.name));
  console.log(jobs.length + ' 部品を作成'); let left = jobs.length, bad = 0;
  if (left) await new Promise((res) => { for (let i = 0; i < Math.min(availableParallelism(), left); i++) { const w = new Worker(new URL(import.meta.url)); const next = () => { const j = jobs.shift(); j ? w.postMessage(j) : w.terminate(); }; w.on('message', (m) => { if (!m.ready) { console.log(m.err ? `✗ ${m.g}.${m.name} ${m.err}` : `${m.g}.${m.name} ${m.tris}tris ${(m.ms / 1000).toFixed(1)}s`); if (m.err) bad++; if (!--left) res(); } next(); }); } });
  if (bad) process.exit(1);
  mkdirSync(ROOT + 'public/models', { recursive: true });
  for (const g of ['female', 'male', 'clubs']) {
    const c = context(g), parts = Object.keys(c.list).flatMap((n) => deserialize(readFileSync(`${CACHE}${g}.${n}.bin`)));
    const springs = {}; for (const p of parts) for (const k in p.springs || {}) springs[p.name + '.' + k] = { ...p.springs[k], parent: p.springs[p.springs[k].parent] ? p.name + '.' + p.springs[k].parent : p.springs[k].parent };
    for (const p of parts) if (p.springs) p.weights = p.weights.map((w) => Object.fromEntries(Object.entries(w).map(([k, v]) => [p.springs[k] ? p.name + '.' + k : k, v])));
if (g === 'clubs') { // 特別なクラブ（その 2）は 1 本ずつ別のファイル
      const own = (p) => c.list[p.name].file, ids = [...new Set(parts.map(own).filter(Boolean))], dir = `${ROOT}public/models/clubs/`; mkdirSync(dir, { recursive: true }); await writeGLB(`${ROOT}public/models/clubs.glb`, { parts: parts.filter((p) => !own(p)), springs, extras: { lie: LIE } }); let sum = 0, big = 0;
      for (const i of ids) { const r = await writeGLB(`${dir}${i}.glb`, { parts: parts.filter((p) => own(p) === i), quiet: true }); sum += r.bytes; big = Math.max(big, r.tris); } console.log(`clubs/: ${ids.length} 本 ${(sum / 1048576).toFixed(1)} MB（いちばん細かいもので ${big} 三角形）`); continue; }
    // 体と骨は _core.glb、服や髪は 1 品ずつ別のファイル。使うものだけ読み込める
    const dir = `${ROOT}public/models/${g}/`, base = (p) => p.name.split('__')[0], CORE = /^(body|hand|head|buckle)$/, names = [...new Set(parts.map(base).filter((n) => !CORE.test(n)))], common = { rig: c.b.rig, springs };
    mkdirSync(dir, { recursive: true }); for (const f of readdirSync(dir)) if (/\.glb$/.test(f) && f !== '_core.glb' && !names.includes(f.slice(0, -4))) rmSync(dir + f);
    const extras = { gender: g, parts: names, armO: c.b.armO, covers: c.covers.map((p) => p.name), chin: c.b.cy, headH: c.b.S.headH, springTails: Object.fromEntries(Object.entries(springs).map(([k, v]) => [k, v.tail])) };
    let sum = (await writeGLB(dir + '_core.glb', { ...common, parts: parts.filter((p) => CORE.test(p.name)), extras })).bytes;
    for (const n of names) sum += (await writeGLB(dir + n + '.glb', { ...common, parts: parts.filter((p) => base(p) === n), bare: true, quiet: true })).bytes;
    console.log(`${g}: ${names.length} 品 ${(sum / 1048576).toFixed(1)} MB`);
  }
}
