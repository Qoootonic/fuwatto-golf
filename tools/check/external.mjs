// 差し替えテスト用のモデルを作る: 内蔵モデルの骨を Mixamo 風の名前に変え、向きと大きさも変えた GLB。
// makeBoneless は同じ形から骨を抜いたもの（骨入れのテスト用）
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import { writeFileSync } from 'node:fs';
const ROOT = new URL('../../', import.meta.url).pathname;
const N = { hips: 'Hips', spine: 'Spine', chest: 'Spine1', upperChest: 'Spine2', neck: 'Neck', head: 'Head' };
for (const [s, S] of [['left', 'Left'], ['right', 'Right']]) {
  Object.assign(N, { [s + 'Shoulder']: S + 'Shoulder', [s + 'UpperArm']: S + 'Arm', [s + 'LowerArm']: S + 'ForeArm', [s + 'Hand']: S + 'Hand', [s + 'UpperLeg']: S + 'UpLeg', [s + 'LowerLeg']: S + 'Leg', [s + 'Foot']: S + 'Foot', [s + 'Toes']: S + 'ToeBase' });
  for (const [f, F] of [['Index', 'Index'], ['Middle', 'Middle'], ['Ring', 'Ring'], ['Little', 'Pinky']]) ['Proximal', 'Intermediate', 'Distal'].forEach((g, i) => (N[s + f + g] = `${S}Hand${F}${i + 1}`));
  ['Metacarpal', 'Proximal', 'Distal'].forEach((g, i) => (N[s + 'Thumb' + g] = `${S}HandThumb${i + 1}`));
}
let io; const ready = async () => { if (io) return; await MeshoptEncoder.ready; await MeshoptDecoder.ready; io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }); };
async function dress(g, list) { // 体に服の部品を足した 1 つの GLB
  await ready(); const doc = await io.read(`${ROOT}public/models/${g}/_core.glb`), root = doc.getRoot(), skin = root.listSkins()[0], buf = root.listBuffers()[0], scene = root.listScenes()[0];
  for (const n of root.listNodes()) if (n.getName() === 'buckle') n.dispose();
  for (const f of list) { const q = await io.read(`${ROOT}public/models/${g}/${f}.glb`); for (const n of q.getRoot().listNodes()) { if (!n.getMesh()) continue; const src = n.getMesh().listPrimitives()[0], pr = doc.createPrimitive().setMaterial(doc.createMaterial(n.getName()).setBaseColorFactor(/hair/.test(f) ? [0.45, 0.2, 0.12, 1] : /top/.test(f) ? [0.9, 0.25, 0.35, 1] : [0.2, 0.3, 0.6, 1]).setRoughnessFactor(0.7)); const cp = (a) => doc.createAccessor().setType(a.getType()).setArray(a.getArray().slice()).setNormalized(a.getNormalized()).setBuffer(buf); for (const s of src.listSemantics()) pr.setAttribute(s, cp(src.getAttribute(s))); pr.setIndices(cp(src.getIndices())); scene.addChild(doc.createNode(n.getName()).setMesh(doc.createMesh(n.getName()).addPrimitive(pr)).setSkin(skin)); } }
  for (const n of root.listNodes()) if (n.getMesh()) for (const p of n.getMesh().listPrimitives()) { if (/^(body|head|hand)$/.test(n.getName())) p.setMaterial(doc.createMaterial('skin').setBaseColorFactor([0.95, 0.72, 0.6, 1]).setRoughnessFactor(0.8)); for (const s of p.listSemantics()) if (s.startsWith('_')) p.setAttribute(s, null); }
  return doc;
}
export async function makeExternal(out, { scale = 100 } = {}) {
  const doc = await dress('male', ['top_polo', 'bottom_pants', 'shoes_sporty', 'hair_short']);
  for (const n of doc.getRoot().listNodes()) { if (n.getMesh()) continue; if (N[n.getName()]) n.setName('mixamorig:' + N[n.getName()]); else if (n.getName() === 'Armature') n.setScale([scale, scale, scale]); else n.setName('extra_' + n.getName()); }
  writeFileSync(out, await io.writeBinary(doc)); return out;
}
export async function makeBoneless(out, { g = 'female', list = ['top_polo', 'bottom_skirt', 'shoes_sporty', 'hair_long', 'hairf_full'], scale = 0.7 } = {}) {
  const doc = await dress(g, list), root = doc.getRoot();
  for (const n of root.listNodes()) { if (!n.getMesh()) continue; n.setSkin(null); n.setScale([2 * scale, 2 * scale, 2 * scale]); for (const p of n.getMesh().listPrimitives()) { p.setAttribute('JOINTS_0', null); p.setAttribute('WEIGHTS_0', null); } } // 2 = 位置の量子化を戻す倍率
  for (const s of root.listSkins()) s.dispose(); for (const n of root.listNodes()) if (!n.getMesh()) n.dispose(); writeFileSync(out, await io.writeBinary(doc)); return out;
}
// 左右ちがう姿勢の、骨の無い GLB（左右ちがう形の骨入れの点検用）。ほんとうの関節の位置も返す
const D = Math.PI / 180;
export const POSES = {
  wave: { hips: [0, 0, 4], chest: [0, 0, -6], leftUpperArm: [0, 0, 105], leftLowerArm: [0, 0, 40], rightUpperArm: [0, 0, -12], rightLowerArm: [-35, 0, 0], leftUpperLeg: [0, 0, 6], rightUpperLeg: [-6, 0, -4], head: [0, 0, 10] }, // 左手を高く上げる
  hand: { hips: [0, 0, -6], spine: [0, 0, 5], chest: [0, -8, 6], rightUpperArm: [0, 25, -5], rightLowerArm: [0, 25, -95], leftUpperArm: [0, 0, -10], leftUpperLeg: [0, 0, 16], leftFoot: [0, 25, -10], rightUpperLeg: [0, 0, 3], head: [0, 10, -8] }, // 右手を腰に、左足を外へ
  hip: { hips: [0, 0, -5], spine: [0, 0, 4], chest: [0, 0, 5], rightUpperArm: [0, 0, -8], rightLowerArm: [0, 0, 88], leftUpperArm: [0, 0, -14], leftUpperLeg: [0, 0, 12], head: [0, 0, -7] }, // 右手が腰にさわっている
  plain: {}, // まっすぐ立つ（左右対称との見くらべ用）
  step: { spine: [6, 0, 0], leftUpperArm: [-45, 0, -8], rightUpperArm: [40, 0, 8], leftLowerArm: [-50, 0, 0], leftUpperLeg: [28, 0, 0], leftLowerLeg: [25, 0, 0], rightUpperLeg: [-30, 0, 0], rightLowerLeg: [12, 0, 0] }, // 歩く途中
};
export async function makePosed(out, pose, opt = {}) {
  const { g = 'female', list = ['top_polo', 'bottom_shorts', 'shoes_sporty', 'hair_long', 'hairf_full'] } = opt, doc = await dress(g, list), root = doc.getRoot(), T = await import('three'), q = new T.Quaternion(), v = new T.Vector3(), W = new Map(), roots = root.listScenes()[0].listChildren(), P = POSES[pose];
  const walk = (n, m) => { const l = new T.Matrix4().compose(new T.Vector3(...n.getTranslation()), new T.Quaternion(...n.getRotation()), new T.Vector3(...n.getScale())), w = m.clone().multiply(l), r = P[n.getName()]; if (r) { const p = new T.Vector3().setFromMatrixPosition(w), e = new T.Matrix4().makeRotationFromQuaternion(q.setFromEuler(new T.Euler(r[0] * D, r[1] * D, r[2] * D))); w.premultiply(new T.Matrix4().makeTranslation(-p.x, -p.y, -p.z)).premultiply(e).premultiply(new T.Matrix4().makeTranslation(p.x, p.y, p.z)); } W.set(n, w); n.listChildren().forEach((c) => walk(c, w)); };
  roots.forEach((n) => walk(n, new T.Matrix4())); const J = {}; for (const n of root.listSkins()[0].listJoints()) J[n.getName()] = new T.Vector3().setFromMatrixPosition(W.get(n)).toArray(); const buf = root.listBuffers()[0];
  for (const n of root.listNodes()) { const sk = n.getSkin(); if (!n.getMesh() || !sk) continue; const js = sk.listJoints(), ib = sk.getInverseBindMatrices(), M = js.map((j, i) => W.get(j).clone().multiply(new T.Matrix4().fromArray(ib.getElement(i, []))));
    for (const p of n.getMesh().listPrimitives()) { const A = p.getAttribute('POSITION'), JT = p.getAttribute('JOINTS_0'), WT = p.getAttribute('WEIGHTS_0'), c = A.getCount(), o = new Float32Array(c * 3); for (let i = 0; i < c; i++) { const a = A.getElement(i, []), j = JT.getElement(i, []), w = WT.getElement(i, []), s = w[0] + w[1] + w[2] + w[3] || 1; for (let k = 0; k < 4; k++) if (w[k]) { v.set(...a).applyMatrix4(M[j[k]]); for (let e = 0; e < 3; e++) o[i * 3 + e] += (v.getComponent(e) * w[k]) / s; } } for (const s of p.listSemantics()) if (s !== 'POSITION' && !s.startsWith('TEXCOORD')) p.setAttribute(s, null); p.setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(o).setBuffer(buf)); }
    n.setSkin(null); n.setTranslation([0, 0, 0]); n.setRotation([0, 0, 0, 1]); n.setScale([1, 1, 1]); if (n.getParentNode()) { n.detach?.(); root.listScenes()[0].addChild(n); } }
  for (const s of root.listSkins()) s.dispose(); for (const n of root.listNodes()) if (!n.getMesh()) n.dispose(); writeFileSync(out, await io.writeBinary(doc)); return J;
}
