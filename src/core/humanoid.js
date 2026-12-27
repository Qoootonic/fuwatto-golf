// どんな人型モデルでも「標準の骨組み」で動かすための層。
// 内蔵キャラも、あとから入れる AI 製 GLB も、必ずここを通る。
//  1. 骨の名前を標準名へ対応づける（VRM / Mixamo / Unreal 風 / Blender 風）
//  2. モデルの初期姿勢（A ポーズでも T ポーズでも）との差を補正
//  3. 動きは標準の骨組み（rig）だけで計算し、結果をモデルの骨へ写す
import { Object3D, Quaternion, Vector3, Matrix4, Box3, Group } from 'three';
import { PARENT, BONES, HELPERS, REQUIRED } from './skeleton.js';
import { V, AX, arc, rot, twistAngle, clamp } from './math.js';

const strip = (n) => n.replace(/^.*[:|]/, '').replace(/^(mixamorig\d*|cc_base_|bip0*1|def-|j_bip_[clr]_|valvebiped)/i, '').replace(/[\s_.\-]/g, '').toLowerCase();
const CORE = {
  hips: ['hips', 'pelvis', 'hip'], spine: ['spine', 'spine0', 'spine01', 'waist'], chest: ['chest', 'spine1', 'spine02'], upperChest: ['upperchest', 'spine2', 'spine3', 'spine03'], neck: ['neck', 'neck1', 'neck01', 'necktwist01'], head: ['head'],
};
const LIMB = {
  Shoulder: ['shoulder', 'clavicle', 'collarbone'], UpperArm: ['upperarm', 'arm', 'uparm'], LowerArm: ['lowerarm', 'forearm'], Hand: ['hand', 'wrist'],
  UpperLeg: ['upperleg', 'upleg', 'thigh'], LowerLeg: ['lowerleg', 'leg', 'calf', 'shin'], Foot: ['foot', 'ankle'], Toes: ['toes', 'toebase', 'toe', 'ball'],
};
const FN = { Thumb: ['thumb'], Index: ['index', 'handindex', 'findex'], Middle: ['middle', 'handmiddle', 'fmiddle'], Ring: ['ring', 'handring', 'fring'], Little: ['little', 'pinky', 'handpinky', 'fpinky'] };

export function mapBones(root, custom = {}) {
  const byName = {}, map = {};
  root.traverse((o) => { if (o.isBone || o.type === 'Bone' || o.type === 'Object3D') { byName[o.name] ??= o; const k = strip(o.name); (byName['~' + k] ??= o); } });
  const find = (cands) => { for (const c of cands) if (byName['~' + c]) return byName['~' + c]; return null; };
  for (const b in CORE) map[b] = byName[b] || find(CORE[b]);
  for (const [S, l] of [['left', 'l'], ['right', 'r']]) {
    const side = (ns) => ns.flatMap((n) => [S + n, n + S, l + n, n + l]);
    for (const b in LIMB) map[S + b] = byName[S + b] || find(side(LIMB[b]));
    for (const f in FN) {
      const seg = f === 'Thumb' ? ['Metacarpal', 'Proximal', 'Distal'] : ['Proximal', 'Intermediate', 'Distal'];
      seg.forEach((g, i) => { map[S + f + g] = byName[S + f + g] || find(FN[f].flatMap((n) => side([n + (i + 1), n + '0' + (i + 1), n + ['proximal', 'intermediate', 'distal'][i], 'hand' + n + (i + 1)]).concat([n + '0' + (i + 1) + l, n + (i + 1) + l]))); });
    }
  }
  for (const h in HELPERS) map[h] = byName[h] || null;
  for (const k in custom) map[k] = byName[custom[k]] || map[k];
  // 同じ骨の二重割り当てを避ける
  const used = new Set(); for (const b of BONES) { if (map[b] && used.has(map[b])) map[b] = null; if (map[b]) used.add(map[b]); }
  return map;
}

export class Humanoid {
  constructor(model, { height = null, yaw = 0, bones = {}, four = false } = {}) {
    this.root = new Group(); this.model = model; this.holder = new Group(); this.holder.add(model); this.root.add(this.holder);
    this.holder.rotation.y = yaw;
    this.map = mapBones(model, bones);
    this.missing = REQUIRED.filter((b) => !this.map[b]);
    if (this.missing.length) throw new Error('必要な骨が見つかりません: ' + this.missing.join(', '));
    this.root.updateMatrixWorld(true);
    if (height) {
      const box = new Box3().setFromObject(model, true), h = box.max.y - box.min.y;
      this.holder.scale.setScalar(height / h); this.root.updateMatrixWorld(true);
      this.holder.position.y = -new Box3().setFromObject(model, true).min.y; this.root.updateMatrixWorld(true);
    }
    const rp = (this.restPos = {}), rq = (this.restQ = {}), K = (this.K = {}), off = (this.off = {});
    const mt = new Matrix4(), s = new Vector3();
    for (const b in this.map) if (this.map[b]) { rp[b] = V(); rq[b] = new Quaternion(); mt.copy(this.map[b].matrixWorld).decompose(rp[b], rq[b], s); }
    // 初期姿勢 → T ポーズへの補正 K
    for (const b of BONES) K[b] = new Quaternion();
    const has = (b) => !!rp[b], dir = (a, b) => rp[b].clone().sub(rp[a]);
    for (const [S, sg] of [['left', 1], ['right', -1]]) {
      const X = V(sg, 0, 0), dn = V(0, -1, 0), c = { U: S + 'UpperArm', L: S + 'LowerArm', H: S + 'Hand' };
      K[c.U] = arc(dir(c.U, c.L), X); K[c.L] = arc(dir(c.L, c.H), X);
      const m = S + 'MiddleProximal', ix = S + 'IndexProximal', lt = S + 'LittleProximal';
      let kh = K[c.L].clone();
      if (has(m)) { kh = arc(dir(c.H, m), X); if (has(ix) && has(lt)) { const v = dir(lt, ix).applyQuaternion(kh); const a = Math.atan2(v.y, v.z); kh.premultiply(rot(AX.x, a)); } }
      K[c.H] = kh; for (const b of BONES) if (b.startsWith(S) && /Thumb|Index|Middle|Ring|Little/.test(b)) K[b] = kh;
      K[S + 'UpperLeg'] = arc(dir(S + 'UpperLeg', S + 'LowerLeg'), dn); K[S + 'LowerLeg'] = arc(dir(S + 'LowerLeg', S + 'Foot'), dn);
    }
    if (four) { // 四本足: 寝ている胴を起こし、前足を腕として使う
      const R = arc(dir('hips', 'neck'), V(0, 1, 0)); for (const b of ['hips', 'spine', 'chest', 'upperChest', 'leftShoulder', 'rightShoulder']) K[b] = R; K.neck = new Quaternion().slerp(R, 0.45);
      for (const [S, sg] of [['left', 1], ['right', -1]]) { const d = dir(S + 'UpperArm', S + 'LowerArm').applyQuaternion(R); K[S + 'UpperArm'].slerp(arc(d, V(sg, 0, 0)).multiply(R), 0.5); K[S + 'UpperArm'].premultiply(arc(dir(S + 'UpperArm', S + 'LowerArm').applyQuaternion(K[S + 'UpperArm']), V(sg, 0, 0))); }
    }
    // T ポーズでの骨の相対位置
    this.near = {};
    for (const b of BONES) {
      if (b === 'hips') { off[b] = rp.hips.clone(); continue; }
      if (!has(b)) { off[b] = V(); continue; }
      let p = PARENT[b]; while (!has(p)) p = PARENT[p]; off[b] = dir(p, b).applyQuaternion(K[p]);
    }
    this.fingers = {};
    for (const S of ['left', 'right']) this.fingers[S] = has(S + 'IndexProximal') && has(S + 'MiddleIntermediate');
    this.q = {}; this.p = {}; for (const b of BONES) { this.q[b] = new Quaternion(); this.p[b] = V(); }
    this.order = this.sorted(); this.helpers = Object.keys(HELPERS).filter((h) => this.map[h]);
    this.twist = {};
    this.measure();
    // クラブを付ける手元の金具（標準の手の向きに合わせてある）
    this.socket = {};
    for (const S of ['left', 'right']) { const o = new Object3D(), b = S + 'Hand', w = new Vector3(); this.map[b].getWorldScale(w); o.name = S + 'ClubSocket'; o.quaternion.copy(K[b]).multiply(rq[b]).invert(); o.scale.set(1 / w.x, 1 / w.y, 1 / w.z); this.map[b].add(o); this.socket[S] = o; }
    this.fk();
  }
  sorted() { const d = (o) => { let n = 0; while (o.parent) { n++; o = o.parent; } return n; }; return BONES.filter((b) => this.map[b]).sort((a, b) => d(this.map[a]) - d(this.map[b])); }
  measure() {
    const o = this.off, l = (b) => o[b].length(); this.fk();
    const M = (this.m = { upperArm: l('leftLowerArm'), foreArm: l('leftHand'), thigh: l('leftLowerLeg'), shin: l('leftFoot') });
    M.arm = M.upperArm + M.foreArm; M.leg = M.thigh + M.shin; M.knuckle = this.fingers.left ? Math.max(0.05, Math.abs(o.leftMiddleProximal.x)) : M.foreArm * 0.34; M.hand = M.knuckle / 0.085;
    M.hipY = o.hips.y; M.height = this.p.head.y;
  }
  // 標準の骨組みの順運動学（q は世界向き）
  fk(from) {
    let on = !from;
    for (const b of BONES) { const p = PARENT[b]; if (!p) { if (!from) this.p[b].copy(this.off[b]); continue; } if (b === from) on = true; if (on || true) this.p[b].copy(this.off[b]).applyQuaternion(this.q[p]).add(this.p[p]); }
  }
  setHips(pos) { this.off.hips.copy(pos); }
  // 標準の骨組み → モデルの骨
  apply() {
    const inv = new Quaternion(), pw = new Quaternion(), t = new Quaternion(), m = new Matrix4(), v = V();
    this.root.updateMatrixWorld(true);
    const rootQ = this.root.getWorldQuaternion(new Quaternion()), rootInv = this.root.matrixWorld.clone();
    for (const b of this.order) {
      const o = this.map[b]; o.parent.updateWorldMatrix(false, false); o.parent.getWorldQuaternion(pw);
      const lw = b.endsWith('LowerArm') && !this.map[b + 'Twist1'] && this.twist[b.slice(0, -8)]; // 補助骨の無いモデルは前腕で半分ひねる
      t.copy(rootQ).multiply(this.q[b]); if (lw) t.multiply(rot(AX.x, lw.lower * 0.5 * (b[0] === 'l' ? 1 : -1)));
      t.multiply(this.K[b]).multiply(this.restQ[b]);
      o.quaternion.copy(inv.copy(pw).invert().multiply(t));
      if (b === 'hips') { v.copy(this.p.hips).applyMatrix4(rootInv); m.copy(o.parent.matrixWorld).invert(); o.position.copy(v.applyMatrix4(m)); }
      o.updateMatrixWorld(false);
    }
    // ねじれ補助骨
    for (const S of ['left', 'right']) {
      const tw = this.twist[S]; if (!tw) continue;
      const set = (h, base, ang) => { const o = this.map[h]; if (!o) return; const ax = V(S === 'left' ? 1 : -1, 0, 0); const w = this.q[base].clone().multiply(rot(ax, ang)); o.parent.getWorldQuaternion(pw); o.quaternion.copy(pw.invert()).multiply(t.copy(rootQ).multiply(w).multiply(this.K[base]).multiply(this.restQ[h])); };
      set(S + 'UpperArmTwist0', S + 'UpperArm', -tw.upper); set(S + 'UpperArmTwist1', S + 'UpperArm', -tw.upper * 0.5);
      set(S + 'LowerArmTwist1', S + 'LowerArm', tw.lower * 0.5); set(S + 'LowerArmTwist2', S + 'LowerArm', tw.lower);
    }
    this.root.updateMatrixWorld(true);
  }
  // 2 本の骨の IK。side: 'left'|'right', target: 手首の目標, pole: ひじを向ける方向
  arm(S, target, pole, handQ) {
    const sg = S === 'left' ? 1 : -1, U = S + 'UpperArm', L = S + 'LowerArm', H = S + 'Hand', a = this.m.upperArm, b = this.m.foreArm;
    const d = target.clone().sub(this.p[U]), full = a + b, dist = clamp(d.length(), Math.abs(a - b) + 0.01, full * 0.9995); const n = d.normalize();
    const c = clamp((a * a + dist * dist - b * b) / (2 * a * dist), -1, 1), pp = pole.clone().addScaledVector(n, -pole.dot(n)).normalize();
    const up = n.clone().multiplyScalar(c).addScaledVector(pp, Math.sqrt(1 - c * c)), elbow = this.p[U].clone().addScaledVector(up, a), end = this.p[U].clone().addScaledVector(n, dist), lo = end.clone().sub(elbow).normalize();
    // 曲げ平面: 肘は +Z 側へ曲がる
    const hinge = up.clone().cross(lo); if (hinge.lengthSq() < 1e-6) hinge.copy(n).cross(pp).negate(); hinge.normalize();
    const fr = (x) => { const z = hinge.clone().cross(x).normalize(), X = x.clone().multiplyScalar(sg); return basis3(X, z.clone().cross(X), z); };
    this.q[U].copy(fr(up)); this.q[L].copy(fr(lo));
    if (handQ) this.q[H].copy(handQ);
    this.fk();
    // ひねり量: 上腕は「ひねり無しで腕を向けた姿勢」との差、前腕は手との差
    const X = V(sg, 0, 0), ref = this.q[S + 'Shoulder'].clone(), swing = arc(X.clone().applyQuaternion(ref), up).multiply(ref);
    this.twist[S] = { upper: twistAngle(swing.invert().multiply(this.q[U]), X), lower: twistAngle(this.q[L].clone().invert().multiply(this.q[H]), X) };
    const f = X.clone().applyQuaternion(this.q[H]); this.twist[S].wrist = f.angleTo(lo);
    return Math.max(0, this.p[U].distanceTo(target) - full * 0.9995);
  }
  leg(S, target, pole, footQ, toeQ) {
    const U = S + 'UpperLeg', L = S + 'LowerLeg', a = this.m.thigh, b = this.m.shin, d = target.clone().sub(this.p[U]), dist = clamp(d.length(), 0.1, (a + b) * 0.9995), n = d.normalize();
    const c = clamp((a * a + dist * dist - b * b) / (2 * a * dist), -1, 1), pp = pole.clone().addScaledVector(n, -pole.dot(n)).normalize();
    const up = n.clone().multiplyScalar(c).addScaledVector(pp, Math.sqrt(1 - c * c)), knee = this.p[U].clone().addScaledVector(up, a), lo = this.p[U].clone().addScaledVector(n, dist).sub(knee).normalize();
    const fr = (dn) => { const y = dn.clone().negate(), z = pp.clone().addScaledVector(y, -pp.dot(y)).normalize(); return basis3(y.clone().cross(z), y, z); };
    this.q[U].copy(fr(up)); this.q[L].copy(fr(lo)); this.q[S + 'Foot'].copy(footQ); this.q[S + 'Toes'].copy(toeQ || footQ); this.fk();
  }
}
const mm = new Matrix4();
const basis3 = (x, y, z) => new Quaternion().setFromRotationMatrix(mm.makeBasis(x, y, z));
