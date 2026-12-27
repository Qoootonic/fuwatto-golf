import * as THREE from 'three';
import { Humanoid, mapBones } from './humanoid.js';
import { REQUIRED } from './skeleton.js';
import { Swinger } from './swing.js';
import { smooth } from './math.js';
import { ACTS, actsOf, cleanActs, relax } from './emotes.js';
import { MoodFx } from './moodfx.js';
import { Springs } from './springs.js';
import { Face, FACE_RECT } from './face.js';
import { toon, setPattern } from './materials.js';
import { buildClub } from './clubs.js';
import { CLUBS } from './clubspec.js';
import { loadBuiltin, loadPart, gltf, hasClub, loadClub } from './loader.js';
import { autoRig } from './autorig.js';
import { CHARACTERS, FRINGE_OF, tidy } from './catalog.js';
import { faceParams } from './looks.js';
import { SHAPE, DEFAULT_SHAPE, deform, deformHead, Follow } from './shape.js';

const KIND = { hair: 'hair', shoes: 'shoe', glove: 'plastic' };

class Base {
  constructor(id, heads) { this.id = id; this.heads = heads; this.root = new THREE.Group(); this.mode = 'idle'; this.t = 0; this.time = Math.random() * 5; this.clubId = null; }
  bind(h) { this.scale = 1; this.h = h; this.sw = new Swinger(h); this.root.add(h.root); }
  setFit(f) { this.fit = f || {}; this.sw.setFit(this.fit); if (this.club) this.setClub(this.clubId, this.colors?.[this.clubId]); this.warp = true; }
  setClub(id, colors) {
    if (this.club) { this.club.removeFromParent(); this.club.userData.dispose(); }
    this.clubId = id; const ok = hasClub(id, this.heads); this.club = buildClub(ok ? id : CLUBS[id].base, this.heads, ok ? colors : {}, this.sw.setup(id, CLUBS[id]).spec.L); if (!ok) loadClub(id, this.heads).then((k) => k && this.clubId === id && this.club && this.setClub(id, colors)); // 形を読む間は、もとのクラブを持つ
    this.club.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
    const m = this.sw.mount(id, CLUBS[id]); this.club.position.copy(m.p); this.club.quaternion.copy(m.q);
    this.h.socket.left.add(this.club); // 左手の骨に付ける
  }
  isClub(o) { while (o) { if (o === this.club) return true; o = o.parent; } return false; }
  async ready() {}
  get spec() { return CLUBS[this.clubId]; }
  get duration() { return this.sw.duration(this.clubId, this.spec); }
  get ball() { return this.sw.setup(this.clubId, this.spec).ball; }
  update(dt) {
    this.time += dt; const e = this.act, t0 = e?.t; if (e && ((e.t += dt) > e.len || this.mode !== 'idle')) this.calm(); const a = this.act, v = this.gender === 'male' ? 1 : 0, t = a && Math.max(0, a.t), P = a?.def.pose && relax(a.def.pose(t, a.lv), t, a.len); let r;
    if (P) r = this.sw.act(this.clubId, this.spec, this.time, v, P, smooth(0, 0.22, t) * (1 - smooth(a.len - 0.4, a.len, t))); else r = this.mode === 'idle' ? this.sw.idle(this.clubId, this.spec, this.time, v, a ? a.def.hop(t, a.lv) : null) : this.sw.pose(this.clubId, this.spec, this.t);
    const g = this.h.root, W = P && this.sw.whole; if (W) { g.quaternion.copy(W.q); g.position.copy(W.p); this.moved = true; } else if (this.moved) { g.quaternion.identity(); g.position.set(0, 0, 0); this.moved = false; }
    this.phase = r.phase; this.h.apply(); if (P?.flat || P?.toss) { const m = this.sw.juggle(this.clubId, this.spec, P, g.quaternion.clone().multiply(this.h.q.leftHand)); this.club.position.copy(m.p); this.club.quaternion.copy(m.q); this.loose = true; } else if (this.loose) this.grab();
    this.after?.(dt); if (a || this.fx?.live.length) { const k = this.h.m.height / 1.41, p = (b, y) => this.h.p[b].clone().applyMatrix4(g.matrix).add(new THREE.Vector3(0, y * k, 0)); (this.fx ??= new MoodFx(this.root)).step(dt, a?.def.fx, t0, a?.t, { head: p('head', 0.06), body: p('spine', 0), foot: new THREE.Vector3(0, 0, 0) }, k); }
    return r;
  }
  grab() { const m = this.sw.mount(this.clubId, this.spec); this.club.position.copy(m.p); this.club.quaternion.copy(m.q); this.loose = false; }
  // 喜怒哀楽: kind = joy | anger | sad | fun, lv = 1〜3（大きいほど派手）, id を省くと、このキャラに決めた動き。長さ(秒)を返す
  emote(kind, { lv = 1, delay = 0, id = this.acts[kind] } = {}) { this.calm(); const def = ACTS[kind][id]; this.act = { def, lv, t: -delay, len: typeof def.len === 'function' ? def.len(lv) : def.len }; return delay + this.act.len; }
  calm() { this.act = null; this.fx?.stop(); if (this.loose) this.grab(); }
}

export class Character extends Base {
  // data を渡すと、最初からその姿で読み込む（余計な服を読まない）
  static async load(id, heads, onProgress, data) { const c = new Character(id, heads); await c.init(onProgress, data); return c; }
  async init(onProgress, data) {
    const def = (this.def = CHARACTERS[this.id]); this.gender = def.gender; this.name = def.name; this.builtin = true; this.acts = actsOf(def.gender);
    const { scene, meshes, extras } = await loadBuiltin(def.model + '/_core', (e) => onProgress?.(e.total ? 0.3 * e.loaded / e.total : 0.15)); this.meshes = meshes; this.extras = extras; this.scene3 = scene; this.onProgress = onProgress; this.have = new Set(); this.lost = new Set();
    this.bones = {}; scene.traverse((o) => { if (o.isBone) this.bones[o.userData.name || o.name] = o; });
    this.springs = new Springs(extras.springTails, (n) => this.bones[n] || this.bones[THREE.PropertyBinding.sanitizeNodeName(n)]);
    this.bind(new Humanoid(scene)); this.shape = { ...DEFAULT_SHAPE };
    this.jig = new Follow(2.6, 0.32, 0.009); this.flow = new Follow(2.2, 0.38, 0.011);
    const F = def.gender === 'female';
    this.face = new Face({ gender: def.gender, eye: def.eye, skin: def.skin, headK: extras.headH / 0.252, lash: '#2b1d2e', brow: '#6b3a4a' });
    this.skin = toon({ kind: 'skin', color: def.skin, a: '#eef1f8' }); this.headMat = toon({ kind: 'skin', color: def.skin, face: this.face.tex.open, faceRect: FACE_RECT(extras.chin) });
    for (const n in meshes) this.prep(meshes[n]);
    meshes.body.material = meshes.hand.material = this.skin; meshes.head.material = this.headMat; meshes.head.receiveShadow = true;
    this.headMat.userData.u.uAoAmt.value = 0.6; { const G = SHAPE[def.gender], A = (G.arm = extras.armO); if (!F) G.armL = 0.522; for (const m of [this.skin, this.headMat]) { m.userData.u.uJoint.value.set(F ? 0.485 : 0.52, A[0], A[1], F ? 0.245 : 0.272); m.userData.u.uNavel.value = F ? 1.022 : 1.09; } }
    this.mats = {}; for (const s of ['hair', 'hat', 'top', 'outer', 'bottom', 'socks', 'shoes', 'glove', 'acc']) this.mats[s] = toon({ kind: KIND[s] || 'cloth', double: s === 'bottom' || s === 'hair' });
    this.collarMat = toon({ kind: 'cloth' }); this.tieMat = toon({ kind: 'cloth' }); this.metal = toon({ kind: 'metal', color: '#ffe3a0' }); if (meshes.buckle) meshes.buckle.material = this.metal;
    const J = { value: this.jig.out }, A = { value: new THREE.Vector2(def.gender === 'female' ? SHAPE.female.bustX : 0, SHAPE.female.bustY) }, W = (this.uTime = { value: 0 }); for (const m of [this.skin, this.headMat, this.collarMat, ...Object.values(this.mats)]) Object.assign(m.userData.u, { uJig: J, uJigAt: A, uFlow: { value: this.flow.out }, uTime: W });
    this.blink = 2; this.expr = 'open'; this.outfit = {}; if (data) { this.look = data.look; this.apply(data); } else this.preset(Object.keys(def.presets)[0]);
    await this.ready(); this.onProgress = null;
  }
  prep(m) {
    m.visible = false; m.castShadow = m.receiveShadow = true; m.userData.index = m.geometry.index; const c = m.geometry.attributes._cover; m.userData.cover = c ? Uint32Array.from({ length: c.count }, (_, i) => c.getX(i)) : null; m.geometry.deleteAttribute('_cover'); const hat = m.geometry.attributes._hat; if (hat) { m.userData.pos = [m.geometry.attributes.position, hat]; m.geometry.deleteAttribute('_hat'); } if (!m.geometry.attributes.uv) m.geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(m.geometry.attributes.position.count * 2), 2));
  }
  // 着ているものに必要な部品のうち、まだ読んでいないもの
  missing() { const O = this.outfit, n = Object.keys(this.mats).map((s) => this.meshName(s)); if (this.gender === 'female') n.push('hairf_' + O.fringe); return n.filter((k) => k && this.extras.parts.includes(k) && !this.have.has(k) && !this.lost.has(k)); }
  async fetchParts(list) {
    let k = 0; await Promise.all(list.map(async (n) => {
      try {
        const body = this.meshes.body; for (const { name, geometry } of await loadPart(this.gender, n)) { const m = new THREE.SkinnedMesh(geometry, this.skin); m.name = name; m.userData.name = name; m.frustumCulled = false; m.bind(body.skeleton, body.bindMatrix); body.parent.add(m); this.meshes[name] = m; this.prep(m); }
        this.have.add(n);
      } catch (e) { this.lost.add(n); console.error('部品を読めませんでした', n, e); }
      this.onProgress?.(0.3 + (0.7 * ++k) / list.length);
    }));
  }
  // 服の読み込みがすべて終わるまで待つ
  async ready() { while (this.pending) await this.pending; }
  dispose() { this.fx?.dispose(); this.root.removeFromParent(); this.club?.userData.dispose(); const done = new Set(); this.root.traverse((o) => { if (o.isMesh) { if (!done.has(o.geometry) && !this.isClub(o)) o.geometry.dispose(); done.add(o.geometry); for (const m of [].concat(o.material)) m.dispose(); } if (o.isSkinnedMesh) o.skeleton.dispose(); }); this.face?.dispose?.(); }
  get heightCm() { return Math.round(this.shape.height || SHAPE[this.gender].base); }
  setShape(s) { // 身長: 標準の体格で動きを計算し、クラブごと拡大縮小する（握りと構えが崩れない）
    Object.assign(this.shape, s); const k = this.heightCm / SHAPE[this.gender].base;
    if (Math.abs(k - this.scale) > 1e-4) { this.scale = this.springs.sc = k; this.root.scale.setScalar(k); this.root.updateMatrixWorld(true); this.warp = true; }
    if (this.sw.setGirth(Math.max(0, this.shape.build, this.shape.arms * 0.6, this.shape.waist * 0.5)) && this.club) { this.setClub(this.clubId, this.colors?.[this.clubId]); this.warp = true; }
    this.refresh();
  }
  preset(name) { const p = this.def.presets[name]; this.presetName = name; this.outfit = JSON.parse(JSON.stringify(p)); this.look = { ...(this.look || { eye: this.def.eye, skin: this.def.skin, face: 'std', parts: {} }) }; this.refresh(); }
  apply(d) { this.presetName = null; this.outfit = JSON.parse(JSON.stringify(d.outfit)); this.look = JSON.parse(JSON.stringify(d.look)); if (d.acts) this.acts = cleanActs(d.acts, this.gender); this.setFit(d.fit); this.setShape({ ...DEFAULT_SHAPE, ...d.shape }); }
  meshName(slot) { const o = this.outfit[slot]; return o ? (slot === 'glove' ? 'glove' : slot + '_' + o.id) : null; }
  refresh() { // 着せ替えの反映
    const O = tidy(this.outfit, this.gender), M = this.meshes, G = SHAPE[this.gender]; if (this.gender === 'female') O.fringe ??= FRINGE_OF[O.hair.id] || 'sweep';
    if (this.pending) return; const need = this.missing(); if (need.length) { this.pending = this.fetchParts(need).then(() => { this.pending = null; this.refresh(); }); return; }
    for (const n in M) M[n].visible = false;
    M.body.visible = M.hand.visible = M.head.visible = true; M.buckle.visible = !!O.bottom && !/swim|surf|pareo|bikini|resort/.test(O.bottom.id); const ty = faceParams(this.look); if (this.gender === 'female') { const f = M['hairf_' + O.fringe]; if (f) { f.visible = true; f.material = this.mats.hair; } } let mask = 0; const covers = this.extras.covers;
    for (const s in this.mats) {
      const o = O[s], n = this.meshName(s); if (!o || !M[n]) continue; const m = M[n], mat = this.mats[s]; m.visible = true; m.material = mat; mat.color.set(o.c); mat.userData.u.uA.value.set(o.a); mat.userData.u.uB.value.set(o.b);
      if (o.p === 'grad') { const g = m.geometry; if (!g.boundingBox) g.computeBoundingBox(); const q = g.boundingBox, h = q.max.y - q.min.y; mat.userData.u.uGrad.value.set(q.min.y + h * 0.12, q.max.y - h * 0.12); }
      setPattern(mat, o.p, o.p1, o.p2, o.ps || 1); if (s === 'top' || s === 'outer') mat.userData.u.uArm.value.set(...this.extras.armO, /vest|sleeveless/.test(o.id) ? 0 : this.gender === 'male' ? 0.082 : 0.062); const bit = covers.indexOf(n); if (bit >= 0) mask |= 1 << bit;
      const sub = M[n + '__collar']; if (sub && !/blouson|jacket/.test(O.outer?.id)) { sub.visible = true; sub.material = this.collarMat; this.collarMat.color.set(o.a); this.collarMat.userData.u.uA.value.set(o.a); }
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
  setExpr(e) { this.headMat.userData.u.uFace.value = this.face.get(e); }
  after(dt) {
    // まばたきと表情
    this.blink -= dt; if (this.blink < -0.16) this.blink = 1.8 + Math.random() * 3.5; const bl = this.blink < 0 ? (this.blink > -0.04 || this.blink < -0.12 ? 'half' : 'closed') : null;
    const T = this.mode === 'swing' ? this.phase : ''; const e = /フィニッシュ/.test(T) ? 'happy' : /トップ|ダウン|タメ|インパクト/.test(T) ? 'focus' : /アドレス|テイク|静止|ハーフ/.test(T) ? 'down' : 'open';
    const A = this.act, f = A && A.t > 0.05 && (typeof A.def.face === 'function' ? A.def.face(A.t) : A.def.face); this.setExpr(f || this.mood || (e === 'focus' ? e : bl || e));
    // 髪
    const P = this.h.p, W = (v) => v.clone().applyMatrix4(this.h.root.matrixWorld), k = this.extras.headH / 0.252; const cap = (a, b, r) => { const p = W(a), d = W(b).sub(p); return { p, d, a: 1, l2: d.lengthSq(), r: r * this.scale }; };
    const up = P.upperChest.clone().sub(P.chest), M = this.gender === 'male' ? 1.25 : 1;
    this.springs.col = [cap(P.neck, P.head, 0.05 * k), cap(P.chest, P.upperChest.clone().add(up.multiplyScalar(0.4)), 0.1 * M), cap(P.leftShoulder, P.leftUpperArm, 0.058 * M), cap(P.rightShoulder, P.rightUpperArm, 0.058 * M), cap(P.leftUpperArm, P.leftLowerArm, 0.048 * M), cap(P.rightUpperArm, P.rightLowerArm, 0.048 * M)];
    // 体の揺れと、短い髪・前髪のなびき
    if (this.warp) { this.jig.reset(); this.flow.reset(); } this.uTime.value = this.time; const RQ = (q) => this.h.root.quaternion.clone().multiply(q), at = (b, y, z) => new THREE.Vector3(0, y, z).applyQuaternion(this.h.q[b]).add(P[b]).applyMatrix4(this.h.root.matrixWorld);
    if (this.gender === 'female') this.jig.step(dt, at('upperChest', -0.03, 0.07), RQ(this.h.q.upperChest), this.shape.sway * (1 + 0.35 * this.shape.bust)); this.flow.step(dt, at('head', 0.1, 0), RQ(this.h.q.head));
    if (this.warp) { this.springs.reset(); for (let i = 0; i < 40; i++) this.springs.step(1 / 60, this.meshName('hair'), this.time, 0); this.warp = false; }
    this.springs.step(dt, this.meshName('hair'), this.time);
  }
}

// 外部 GLB（AI で作ったモデルなど）。骨さえ入っていれば同じ動き・同じクラブが使える
export class ExternalCharacter extends Base {
  static async load(url, heads, opt = {}) { const g = await gltf.loadAsync(url); return ExternalCharacter.from(g.scene, heads, opt); }
  static from(scene, heads, opt = {}) { // opt.joints があれば、もとの骨は使わず、置いた目印から骨を入れる
    const c = new ExternalCharacter(opt.id || 'external', heads); c.name = opt.name || '外部モデル'; c.gender = opt.gender || 'female'; c.acts = cleanActs(opt.acts, c.gender); c.opt = opt; const own = mapBones(scene, opt.bones); c.ownBones = REQUIRED.every((b) => own[b]);
    const model = opt.joints ? autoRig(scene, opt) : scene, rig = model.userData.rig, body = (opt.joints && opt.body) || 'human';
    model.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } });
    c.bind(new Humanoid(model, opt.joints ? { four: body === 'four' } : { height: opt.height ?? 1.65, yaw: ((opt.yaw || 0) * Math.PI) / 180, bones: opt.bones })); c.rigged = !!opt.joints; c.sw.headR = Math.max(rig?.headR || 0, 0.098 * (opt.height ?? 1.65) * (body === 'human' ? 1 : 0.7)); c.sw.wide = rig?.wide || 0; c.setFit(opt.fit); if (body !== 'human') c.sw.lean = Math.min(1, 0.45 + 0.75 * (c.h.m.leg / c.h.m.height)); // 脚が短いほど、前に倒さない
    if (rig?.tail) { const B = {}; model.traverse((o) => { if (o.isBone) B[o.name] = o; }); c.tail = new Springs(rig.tail, (n) => B[n]); for (const s of c.tail.b) s.stiff = 0.11; }
    return c;
  }
  after(dt) { if (!this.tail) return; if (this.warp) { this.tail.reset(); this.warp = false; } this.tail.step(dt, 'tail', this.time); } // しっぽが揺れる
  dispose() { this.fx?.dispose(); this.root.removeFromParent(); this.club?.userData.dispose(); this.root.traverse((o) => { if (o.isMesh && !this.isClub(o)) { o.geometry.dispose(); for (const m of [].concat(o.material)) { for (const k in m) if (m[k]?.isTexture) m[k].dispose(); m.dispose(); } } }); }
}
