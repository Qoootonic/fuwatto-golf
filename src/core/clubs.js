// クラブ: 原点=グリップ端, -Y=ヘッド方向, +X=フェースの向き, +Z=トウ側
import * as THREE from 'three';
import { toon } from './materials.js';
import { CLUBS } from './clubspec.js';
import { SPECIALS } from './specials.js';

const lathe = (pts, seg = 20) => { const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-5), y)), seg); const n = g.attributes.position.count; g.setAttribute('_zone', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); return g; };
export const FUWA = { fur: '#ffd6ec', fur2: '#ffffff', ribbon: '#ff6fa8', wing: '#ffffff' };

function furMaterial(i, n, c1, c2) {
  const m = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.95 }); const t = i / n;
  m.onBeforeCompile = (s) => {
    s.uniforms.c1 = { value: c1 }; s.uniforms.c2 = { value: c2 }; s.uniforms.uT = { value: t };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vR; varying vec3 vNo; uniform float uT;').replace('#include <begin_vertex>', 'vR=position; vNo=normal; float mk=smoothstep(-.012,-.03,position.x); vec3 bend=vec3(sin(position.y*90.+position.z*70.),-.55,cos(position.x*80.))*.35; vec3 transformed=position+(normal+bend*uT*uT)*uT*.0165*mk;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vR; varying vec3 vNo; uniform float uT; uniform vec3 c1; uniform vec3 c2;
float hh(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }`).replace('#include <color_fragment>', `
  vec3 q=vR*620.; vec3 ip=floor(q); float best=9., hv=0.; for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ vec3 g=ip+vec3(x,y,z); vec3 r=vec3(hh(g),hh(g+7.1),hh(g+13.7)); vec3 d=g+r-q; d-=vNo*dot(d,vNo); float l=dot(d,d); if(l<best){best=l;hv=hh(g+3.3);} }
  if(uT>0.&&(sqrt(best)>mix(.95,.16,uT)||hv<uT*.72)) discard;
  float up=smoothstep(.01,.075,vR.y); vec3 fc=mix(c1,c2,up*.85); diffuseColor.rgb=fc*mix(vec3(.74,.6,.78),vec3(1.06),smoothstep(0.,.75,uT));`);
  };
  m.customProgramCacheKey = () => 'fur'; return m;
}

export function buildClub(id, heads, colors = {}, len = CLUBS[id].L) {
  const X = SPECIALS[id], own = id; if (X) { id = X.base; colors = { ...Object.fromEntries(Object.entries(X.colors).map(([k, v]) => [k, v[1]])), ...colors }; }
  const spec = { ...CLUBS[own], L: len }, g = new THREE.Group(), fu = id === 'fuwa', C = { ...(fu ? { shaft: '#fff', grip: '#ff8fbd', ...FUWA } : { driver: { head: '#1c3fd6', metal: '#d3d0ca', trim: '#ffd23c', shaft: '#c3cad6', grip: '#20242f' }, iron: { head: '#c6cad2', trim: '#ff4f5e', shaft: '#c3cad6', grip: '#20242f' }, putter: { head: '#d2ccc0', trim: '#17b8a6', shaft: '#c3cad6', grip: '#17b8a6' } }[id]), ...colors };
  g.name = 'club_' + own; g.userData = { id: own, spec };
  const add = (geo, mat, name) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; m.name = name; g.add(m); return m; };
  const [r0, r1] = spec.r, GL = 0.27, lie = (spec.lie * Math.PI) / 180, hosel = { driver: 0.079, fuwa: 0.079, iron: 0.077, putter: 0.088 }[id]; // ソールからネックの上端まで
  // グリップ
  const gp = [[0, 0.0015], [r0 * 0.7, 0.0015], [r0 * 1.12, 0], [r0 * 1.14, -0.004]]; const n = 34; for (let i = 0; i <= n; i++) { const t = i / n; gp.push([THREE.MathUtils.lerp(r0, r1, t) * (i % 2 ? 0.965 : 1), -0.009 - t * (GL - 0.012)]); } gp.push([r1 * 0.8, -GL]);
  add(lathe(gp.reverse()), toon({ kind: 'cloth', color: C.grip, gloss: 0.55 }), 'grip');
  if (fu || X) for (const y of [-GL - 0.002, -0.0035]) { const t = new THREE.TorusGeometry(y < -0.1 ? r1 * 0.95 : r0 * 1.1, 0.0022, 10, 28); t.setAttribute('_zone', new THREE.BufferAttribute(new Float32Array(t.attributes.position.count * 3).fill(1), 3)); const m = add(t, toon({ kind: 'metal', color: X?.ring || '#ffcf5a' }), 'ring'); m.rotation.x = Math.PI / 2; m.position.y = y; }
  // シャフト
  const s0 = 0.0072, s1 = id === 'putter' ? 0.0056 : 0.0046, L = spec.L - hosel; const sm = toon({ kind: fu || X ? 'plastic' : 'metal', color: X ? '#ffffff' : C.shaft, gloss: fu || X ? 0.16 : 0.12 });
  const sp = []; for (let i = 0; i <= 16; i++) { const t = i / 16; const step = !X && (id === 'iron' || id === 'putter') ? Math.floor(t * 9) / 9 : t; sp.push([THREE.MathUtils.lerp(s0, s1, step), -GL + 0.01 - t * (L - GL + 0.012)]); }
  const sg = lathe(sp.reverse(), 16);
  const st = X?.shaft || (fu ? ['#ff9ecc', '#8cd1ff', 9] : null); // 2 色のしま模様
  if (st) { const base = sm.onBeforeCompile; sm.onBeforeCompile = (s, r) => { base(s, r); s.uniforms.sA = { value: new THREE.Color(st[0]) }; s.uniforms.sB = { value: new THREE.Color(st[1]) }; s.uniforms.sN = { value: st[2] }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 sA; uniform vec3 sB; uniform float sN;').replace('diffuseColor.rgb=c0;', 'float sw=fract(atan(vRest.x,vRest.z)/6.28318+vRest.y*sN); vec3 cA=mix(sA,sB,smoothstep(-.3,-1.,vRest.y)); c0*=mix(X_ONE?sB:cA,X_ONE?sA:vec3(1.),smoothstep(.45,.5,sw)-smoothstep(.95,1.,sw)); diffuseColor.rgb=c0;'.replaceAll('X_ONE', X ? 'true' : 'false')); }; sm.customProgramCacheKey = () => 'stripe' + !!X; }
  add(sg, sm, 'shaft');
  // フェルール
  if (id === 'putter') { /* パターは口金へ直接入る */ } else {
    const rh = id === 'iron' ? 0.0074 : id === 'fuwa' ? 0.0082 : 0.0078, h = 0.026; // 下はネックと同じ太さ、上はシャフトへ細くなる
    add(lathe([[rh * 0.8, -L - 0.0005], [rh, -L], [rh * 1.0, -L + h * 0.5], [rh * 0.9, -L + h * 0.8], [s1 * 1.3, -L + h], [s1 * 0.9, -L + h]], 28), toon({ kind: 'plastic', color: X?.ring || (fu ? '#ffcf5a' : '#15171f') }), 'ferrule');
    for (const [y, w] of fu ? [[0.0015, 0.001]] : id === 'iron' ? [[0.002, 0.0016]] : [[0.002, 0.0009], [0.0165, 0.0007]]) add(lathe([[rh * 0.9, -L + y - w], [rh * 1.035, -L + y - w], [rh * 1.035, -L + y + w], [rh * 0.9, -L + y + w]], 28), toon({ kind: 'metal', color: '#ffc93c', gloss: 0.25 }), 'ferrule_ring');
  }
  // ヘッド（地面基準で作った形をライ角だけ傾けて取り付け）
  const H = new THREE.Group(); H.name = 'head'; H.position.y = -spec.L; H.rotation.x = Math.PI / 2 - lie; g.add(H);
  const put = (n2, mat) => { const geo = heads[n2]; if (!geo) return null; const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; m.name = n2; H.add(m); return m; };
  if (X) { for (const [n2, o] of X.parts) { const { glow, glowColor, ...q } = o; for (const k of ['color', 'a', 'b']) if (q[k]?.[0] === '$') q[k] = C[q[k].slice(1)]; const m = put(n2, toon(q)); if (glow && m) { m.material.emissive.set(glowColor ? q.color : '#ff7a1a'); m.material.emissiveIntensity = glow; } } }
  else if (id === 'driver') { put('driver', toon({ kind: 'plastic', color: C.head, a: C.metal, b: C.trim, studio: true, metalA: [0.95, 0.36] })); put('driver_grooves', toon({ kind: 'plastic', color: '#ffffff' })); }
  else if (id === 'iron') { put('iron', toon({ kind: 'metal', color: C.head, a: C.trim, gloss: 0.13 })); put('iron_field', toon({ kind: 'metal', color: C.head, b: '#565d6b', gloss: 0.5 })); }
  else if (id === 'putter') { put('putter', toon({ kind: 'metal', color: C.head, a: '#ffffff', b: C.trim, gloss: 0.34 })); put('putter_field', toon({ kind: 'metal', color: C.head, b: '#8f897c', gloss: 0.45 })); }
  if (fu) {
    const c1 = new THREE.Color(C.fur), c2 = new THREE.Color(C.fur2), N = 15; for (let i = 0; i <= N; i++) { const m = put('fuwa_puff', furMaterial(i, N, c1, c2)); m.castShadow = i === 0 || i === 8; m.renderOrder = i; }
    put('fuwa_face', toon({ kind: 'plastic', color: '#ffd166', a: '#fff4fb', b: '#ff7fb2', gloss: 0.18 })); put('fuwa_wing', toon({ kind: 'plastic', color: C.wing, gloss: 0.35 })); put('fuwa_ribbon', toon({ kind: 'cloth', color: C.ribbon, gloss: 0.4 }));
  }
  g.userData.dispose = () => g.traverse((o) => { if (o.isMesh) { o.material.dispose(); if (o.parent === g) o.geometry.dispose(); } });
  return g;
}
