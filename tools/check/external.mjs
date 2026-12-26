// 差し替えテスト用のモデルを作る: 内蔵モデルの骨を Mixamo 風の名前に変え、向きと大きさも変えた GLB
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
export async function makeExternal(out, { scale = 100 } = {}) {
  await MeshoptEncoder.ready; await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
  const doc = await io.read(ROOT + 'public/models/male.glb'), keep = /^(body|head|hand|top_polo|bottom_pants|shoes_sporty|hair_short)$/;
  for (const n of doc.getRoot().listNodes()) {
    if (n.getMesh()) { if (!keep.test(n.getName())) n.dispose(); else for (const p of n.getMesh().listPrimitives()) for (const s of p.listSemantics()) if (s.startsWith('_')) p.setAttribute(s, null); continue; }
    if (N[n.getName()]) n.setName('mixamorig:' + N[n.getName()]); else if (n.getName() === 'Armature') { n.setScale([scale, scale, scale]); } else n.setName('extra_' + n.getName());
  }
  writeFileSync(out, await io.writeBinary(doc)); return out;
}
