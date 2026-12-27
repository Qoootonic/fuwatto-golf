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
