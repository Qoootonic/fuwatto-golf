import * as THREE from 'three';
import { Humanoid } from './humanoid.js';
import { Swinger } from './swing.js';
import { Springs } from './springs.js';
import { Face, FACE_RECT } from './face.js';
import { toon, setPattern } from './materials.js';
import { buildClub } from './clubs.js';
import { CLUBS } from './clubspec.js';
import { loadBuiltin, gltf } from './loader.js';
import { CHARACTERS, FRINGE_OF, tidy } from './catalog.js';
import { faceParams } from './looks.js';
import { SHAPE, DEFAULT_SHAPE, deform, deformHead, Follow } from './shape.js';

const KIND = { hair: 'hair', shoes: 'shoe', glove: 'plastic' };

class Base {
  constructor(id, heads) { this.id = id; this.heads = heads; this.root = new THREE.Group(); this.mode = 'idle'; this.t = 0; this.time = Math.random() * 5; this.clubId = null; }
  bind(h) { this.scale = 1; this.h = h; this.sw = new Swinger(h); this.root.add(h.root); }
  setClub(id, colors) {
    if (this.club) { this.club.removeFromParent(); this.club.userData.dispose(); }
    this.clubId = id; this.club = buildClub(id, this.heads, colors, this.sw.setup(id, CLUBS[id]).spec.L); this.club.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
    const m = this.sw.mount(id, CLUBS[id]); this.club.position.copy(m.p); this.club.quaternion.copy(m.q);
    this.h.socket.left.add(this.club); // 左手の骨に付ける
  }
  get spec() { return CLUBS[this.clubId]; }
  get duration() { return this.sw.duration(this.clubId, this.spec); }
  get ball() { return this.sw.setup(this.clubId, this.spec).ball; }
  update(dt) {
    this.time += dt; const r = this.mode === 'idle' ? this.sw.idle(this.clubId, this.spec, this.time, this.gender === 'male' ? 1 : 0) : this.sw.pose(this.clubId, this.spec, this.t);
    this.phase = r.phase; this.h.apply(); this.after?.(dt); return r;
  }
}

export class Character extends Base {
  static async load(id, heads, onProgress) { const c = new Character(id, heads); await c.init(onProgress); return c; }
  async init(onProgress) {
    const def = (this.def = CHARACTERS[this.id]); this.gender = def.gender; this.name = def.name; this.builtin = true;
    const { scene, meshes, extras } = await loadBuiltin(def.model, onProgress); this.meshes = meshes; this.extras = extras;
    this.bones = {}; scene.traverse((o) => { if (o.isBone) this.bones[o.userData.name || o.name] = o; });
    this.springs = new Springs(extras.springTails, (n) => this.bones[n] || this.bones[THREE.PropertyBinding.sanitizeNodeName(n)]);
    this.bind(new Humanoid(scene)); this.shape = { ...DEFAULT_SHAPE };
    this.jig = new Follow(2.6, 0.32, 0.009); this.flow = new Follow(2.2, 0.38, 0.011);
    const F = def.gender === 'female';
    this.face = new Face({ gender: def.gender, eye: def.eye, skin: def.skin, headK: extras.headH / 0.252, lash: '#2b1d2e', brow: '#6b3a4a' });
    this.skin = toon({ kind: 'skin', color: def.skin, a: '#eef1f8' }); this.headMat = toon({ kind: 'skin', color: def.skin, face: this.face.tex.open, faceRect: FACE_RECT(extras.chin) });
    for (const n in meshes) { const m = meshes[n]; m.visible = false; m.castShadow = m.receiveShadow = true; m.userData.index = m.geometry.index; const c = m.geometry.attributes._cover; m.userData.cover = c ? Uint32Array.from({ length: c.count }, (_, i) => c.getX(i)) : null; m.geometry.deleteAttribute('_cover'); const hat = m.geometry.attributes._hat; if (hat) { m.userData.pos = [m.geometry.attributes.position, hat]; m.geometry.deleteAttribute('_hat'); } if (!m.geometry.attributes.uv) m.geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(m.geometry.attributes.position.count * 2), 2)); }
    meshes.body.material = meshes.hand.material = this.skin; meshes.head.material = this.headMat; meshes.head.receiveShadow = true;
    this.headMat.userData.u.uAoAmt.value = 0.6; { const G = SHAPE[def.gender], A = (G.arm = extras.armO); if (!F) G.armL = 0.522; for (const m of [this.skin, this.headMat]) { m.userData.u.uJoint.value.set(F ? 0.485 : 0.52, A[0], A[1], F ? 0.245 : 0.272); m.userData.u.uNavel.value = F ? 1.022 : 1.09; } }
    this.mats = {}; for (const s of ['hair', 'hat', 'top', 'outer', 'bottom', 'socks', 'shoes', 'glove', 'acc']) this.mats[s] = toon({ kind: KIND[s] || 'cloth', double: s === 'bottom' || s === 'hair' });
    this.collarMat = toon({ kind: 'cloth' }); this.tieMat = toon({ kind: 'cloth' }); this.metal = toon({ kind: 'metal', color: '#ffe3a0' }); if (meshes.buckle) meshes.buckle.material = this.metal;
    const J = { value: this.jig.out }, A = { value: new THREE.Vector2(def.gender === 'female' ? SHAPE.female.bustX : 0, SHAPE.female.bustY) }, W = (this.uTime = { value: 0 }); for (const m of [this.skin, this.headMat, this.collarMat, ...Object.values(this.mats)]) Object.assign(m.userData.u, { uJig: J, uJigAt: A, uFlow: { value: this.flow.out }, uTime: W });
    this.outfit = {}; this.preset(Object.keys(def.presets)[0]);
    this.blink = 2; this.expr = 'open';
  }
  get heightCm() { return Math.round(this.shape.height || SHAPE[this.gender].base); }
  setShape(s) { // 身長: 標準の体格で動きを計算し、クラブごと拡大縮小する（握りと構えが崩れない）
    Object.assign(this.shape, s); const k = this.heightCm / SHAPE[this.gender].base;
    if (Math.abs(k - this.scale) > 1e-4) { this.scale = this.springs.sc = k; this.root.scale.setScalar(k); this.root.updateMatrixWorld(true); this.warp = true; }
    if (this.sw.setGirth(Math.max(0, this.shape.build, this.shape.arms * 0.6, this.shape.waist * 0.5)) && this.club) { this.setClub(this.clubId, this.colors?.[this.clubId]); this.warp = true; }
    this.refresh();
  }
  preset(name) { const p = this.def.presets[name]; this.presetName = name; this.outfit = JSON.parse(JSON.stringify(p)); this.look = { ...(this.look || { eye: this.def.eye, skin: this.def.skin, face: 'std', parts: {} }) }; this.refresh(); }
  apply(d) { this.presetName = null; this.outfit = JSON.parse(JSON.stringify(d.outfit)); this.look = JSON.parse(JSON.stringify(d.look)); this.setShape({ ...DEFAULT_SHAPE, ...d.shape }); }
  meshName(slot) { const o = this.outfit[slot]; return o ? (slot === 'glove' ? 'glove' : slot + '_' + o.id) : null; }
  refresh() { // 着せ替えの反映
    const O = tidy(this.outfit, this.gender), M = this.meshes, G = SHAPE[this.gender]; for (const n in M) M[n].visible = false;
    M.body.visible = M.hand.visible = M.head.visible = true; M.buckle.visible = !!O.bottom && !/swim|surf|pareo|bikini|resort/.test(O.bottom.id); const ty = faceParams(this.look); if (this.gender === 'female') { O.fringe ??= FRINGE_OF[O.hair.id] || 'sweep'; const f = M['hairf_' + O.fringe]; if (f) { f.visible = true; f.material = this.mats.hair; } } let mask = 0; const covers = this.extras.covers;
    for (const s in this.mats) {
      const o = O[s], n = this.meshName(s); if (!o || !M[n]) continue; const m = M[n], mat = this.mats[s]; m.visible = true; m.material = mat; mat.color.set(o.c); mat.userData.u.uA.value.set(o.a); mat.userData.u.uB.value.set(o.b);
      if (o.p === 'grad') { const g = m.geometry; if (!g.boundingBox) g.computeBoundingBox(); const q = g.boundingBox, h = q.max.y - q.min.y; mat.userData.u.uGrad.value.set(q.min.y + h * 0.12, q.max.y - h * 0.12); }
      setPattern(mat, o.p, o.p1, o.p2, o.ps || 1); if (s === 'top' || s === 'outer') mat.userData.u.uArm.value.set(...this.extras.armO, /vest|sleeveless/.test(o.id) ? 0 : this.gender === 'male' ? 0.082 : 0.062); const bit = covers.indexOf(n); if (bit >= 0) mask |= 1 << bit;
      const sub = M[n + '__collar']; if (sub && O.outer?.id !== 'blouson') { sub.visible = true; sub.material = this.collarMat; this.collarMat.color.set(o.a); this.collarMat.userData.u.uA.value.set(o.a); }
      const un = M[n + '__under']; if (un) { un.visible = true; un.material = mat; }
      const tie = M[n + '__tie']; if (tie) { tie.visible = true; tie.material = this.tieMat; this.tieMat.color.set(O.extra || '#ffffff'); }
    }
    for (const n in M) { const m = M[n], u = m.userData; if (!m.visible) continue; if (u.pos) m.geometry.setAttribute('position', u.pos[O.hat && !/visor|flower|band|ribbon|neko/.test(O.hat.id) ? 1 : 0]);
      if (u.cover) { if (u.mask !== mask) { u.mask = mask; const I = u.index.array, c = u.cover, out = []; for (let i = 0; i < I.length; i += 3) if (!((c[I[i]] & mask) && (c[I[i + 1]] & mask) && (c[I[i + 2]] & mask))) out.push(I[i], I[i + 1], I[i + 2]); m.geometry.setIndex(new THREE.BufferAttribute(new I.constructor(out), 1)); } } }
    for (const n in M) if (M[n].visible && !/^(hair|hat|acc|head|hand|glove|shoes)/.test(n)) deform(M[n], G, this.shape); deformHead(M.head, this.extras.chin, ty);
    const swimT = !O.top || /onepiece|swimtop|bikini|frill|resort/.test(O.top.id), swimB = !O.bottom || /swim|surf|pareo|bikini|resort/.test(O.bottom.id); this.skin.userData.u.uA.value.set(swimT ? this.look.skin : '#eef1f8'); this.skin.userData.u.uB.value.set(swimB ? this.look.skin : '#eef1f8'); // 水着のときは肌着を消す
    this.skin.userData.u.uBare.value = swimT ? 1 : 0; this.skin.color.set(this.look.skin); this.headMat.color.set(this.look.skin);
    const brow = new THREE.Color(O.hair?.c || '#553').lerp(new THREE.Color('#2b1520'), this.gender === 'male' ? 0.45 : 0.4), lash = brow.clone().lerp(new THREE.Color('#1c1026'), 0.72); const key = brow.getHexString() + JSON.stringify(this.look); if (this.faceKey !== key) { this.faceKey = key; this.face.redraw({ ty, eye: this.look.eye, eyeL: this.look.eyeL, lip: this.look.lip, shadow: this.look.shadow, skin: this.look.skin, brow: '#' + brow.getHexString(), lash: '#' + lash.getHexString() }); }
  }
  setExpr(e) { this.headMat.userData.u.uFace.value = this.face.tex[e] || this.face.tex.open; }
  after(dt) {
    // まばたきと表情
    this.blink -= dt; if (this.blink < -0.16) this.blink = 1.8 + Math.random() * 3.5; const bl = this.blink < 0 ? (this.blink > -0.04 || this.blink < -0.12 ? 'half' : 'closed') : null;
    const T = this.mode === 'swing' ? this.phase : ''; const e = /フィニッシュ/.test(T) ? 'happy' : /トップ|ダウン|タメ|インパクト/.test(T) ? 'focus' : /アドレス|テイク|静止|ハーフ/.test(T) ? 'down' : 'open';
    this.setExpr(e === 'focus' ? e : bl || e);
    // 髪
    const P = this.h.p, W = (v) => v.clone().applyMatrix4(this.h.root.matrixWorld), k = this.extras.headH / 0.252; const cap = (a, b, r) => { const p = W(a), d = W(b).sub(p); return { p, d, a: 1, l2: d.lengthSq(), r: r * this.scale }; };
    const up = P.upperChest.clone().sub(P.chest), M = this.gender === 'male' ? 1.25 : 1;
    this.springs.col = [cap(P.neck, P.head, 0.05 * k), cap(P.chest, P.upperChest.clone().add(up.multiplyScalar(0.4)), 0.1 * M), cap(P.leftShoulder, P.leftUpperArm, 0.058 * M), cap(P.rightShoulder, P.rightUpperArm, 0.058 * M), cap(P.leftUpperArm, P.leftLowerArm, 0.048 * M), cap(P.rightUpperArm, P.rightLowerArm, 0.048 * M)];
    // 体の揺れと、短い髪・前髪のなびき
    if (this.warp) { this.jig.reset(); this.flow.reset(); } this.uTime.value = this.time; const at = (b, y, z) => new THREE.Vector3(0, y, z).applyQuaternion(this.h.q[b]).add(P[b]).applyMatrix4(this.h.root.matrixWorld);
    if (this.gender === 'female') this.jig.step(dt, at('upperChest', -0.03, 0.07), this.h.q.upperChest, this.shape.sway * (1 + 0.35 * this.shape.bust)); this.flow.step(dt, at('head', 0.1, 0), this.h.q.head);
    if (this.warp) { this.springs.reset(); for (let i = 0; i < 40; i++) this.springs.step(1 / 60, this.meshName('hair'), this.time, 0); this.warp = false; }
    this.springs.step(dt, this.meshName('hair'), this.time);
  }
}

// 外部 GLB（AI で作ったモデルなど）。骨さえ入っていれば同じ動き・同じクラブが使える
export class ExternalCharacter extends Base {
  static async load(url, heads, opt = {}) {
    const c = new ExternalCharacter(opt.id || 'external', heads), g = await gltf.loadAsync(url); c.name = opt.name || '外部モデル'; c.gender = opt.gender || 'female';
    g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } });
    c.bind(new Humanoid(g.scene, { height: opt.height ?? 1.65, yaw: ((opt.yaw || 0) * Math.PI) / 180, bones: opt.bones })); return c;
  }
}
