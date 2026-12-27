// メッシュ群を 1 つの GLB に書き出す
import { Document, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import { BONES, HELPERS, PARENT } from '../../src/core/skeleton.js';
import { writeFileSync } from 'node:fs';
await MeshoptEncoder.ready; await MeshoptDecoder.ready;

const i16 = (a, s) => Int16Array.from(a, (v) => Math.max(-32767, Math.min(32767, Math.round((v / s) * 32767))));
const Q = 2; // 位置の量子化範囲 ±2m（誤差 0.03mm）

// bare=true のときは骨を書かず、頂点の重みだけを持つ「着せ替え部品」にする（骨は _core.glb のものを使う）
export async function writeGLB(file, { rig, parts, springs = {}, extras = {}, bare = false, quiet = false }) {
  const doc = new Document(), buf = doc.createBuffer(), root = doc.getRoot();
  doc.createExtension(KHRMeshQuantization).setRequired(true);
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: 'filter' in EXTMeshoptCompression ? 'filter' : 'quantize' });
  const scene = doc.createScene('scene'), arma = doc.createNode('Armature'); if (!bare) scene.addChild(arma); else arma.dispose();
  root.setExtras(extras); scene.setExtras(extras);
  const names = rig ? [...BONES, ...Object.keys(HELPERS), ...Object.keys(springs)] : ['root'];
  const J = rig ? { ...rig.J, ...Object.fromEntries(Object.entries(springs).map(([k, v]) => [k, v.pos])) } : { root: [0, 0, 0] };
  const par = { ...PARENT, ...HELPERS, ...Object.fromEntries(Object.entries(springs).map(([k, v]) => [k, v.parent])), root: null };
  const N = {}, skin = doc.createSkin('skin'), ibm = [];
  if (!bare) for (const n of names) {
    N[n] = doc.createNode(n); const p = par[n] && J[par[n]], j = J[n];
    N[n].setTranslation(p ? [j[0] - p[0], j[1] - p[1], j[2] - p[2]] : j); (par[n] ? N[par[n]] : arma).addChild(N[n]);
    skin.addJoint(N[n]); ibm.push(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -j[0], -j[1], -j[2], 1);
  }
  // 量子化を戻す行列を逆バインドに含める
  const ib = []; for (let i = 0; i < ibm.length; i += 16) { const m = ibm.slice(i, i + 16); m[0] = m[5] = m[10] = Q; ib.push(...m); }
  if (bare) skin.dispose(); else skin.setInverseBindMatrices(doc.createAccessor().setType('MAT4').setArray(new Float32Array(ib)).setBuffer(buf));
  const id = Object.fromEntries(names.map((n, i) => [n, i])); let tv = 0, tt = 0;
  for (const p of parts) {
    const nv = p.position.length / 3, pr = doc.createPrimitive(); tv += nv; tt += p.index.length / 3;
    const acc = (type, arr, nrm) => doc.createAccessor().setType(type).setArray(arr).setNormalized(!!nrm).setBuffer(buf);
    const p4 = i16(p.position, Q);
    pr.setAttribute('POSITION', acc('VEC3', p4, true));
    pr.setAttribute('NORMAL', acc('VEC3', i16(p.normal, 1), true));
    if (p.uv) pr.setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(p.uv)));
    if (p.zone) pr.setAttribute('_ZONE', acc('VEC3', i16(p.zone.flatMap(([a, b, c]) => [a / 0.05, b / 0.05, c]), 1), true));
    if (p.strand) pr.setAttribute('_STRAND', acc('VEC3', i16(p.strand, 1), true));
    if (p.hat) pr.setAttribute('_HAT', acc('VEC3', i16(p.hat, Q), true));
    if (p.vis) pr.setAttribute('_VIS', acc('VEC3', i16(p.vis, Q), true));
    if (p.cover) pr.setAttribute('_COVER', acc('SCALAR', new Float32Array(p.cover)));
    if (rig) {
    const jo = new Uint8Array(nv * 4), we = new Uint8Array(nv * 4);
    p.weights.forEach((w, i) => {
      const e = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 4), s = e.reduce((a, b) => a + b[1], 0); let rem = 255;
      e.forEach(([b, v], k) => { if (!(b in id)) throw Error('no bone ' + b); const q = k === e.length - 1 ? rem : Math.min(rem, Math.round((v / s) * 255)); rem -= q; jo[i * 4 + k] = q ? id[b] : 0; we[i * 4 + k] = q; });
    });
    pr.setAttribute('JOINTS_0', acc('VEC4', jo)); pr.setAttribute('WEIGHTS_0', acc('VEC4', we, true)); }
    pr.setIndices(acc('SCALAR', nv < 65535 ? new Uint16Array(p.index) : new Uint32Array(p.index)));
    pr.setMaterial(doc.createMaterial(p.mat || p.name));
    const node = doc.createNode(p.name).setMesh(doc.createMesh(p.name).addPrimitive(pr)).setExtras(p.extras || {}); if (rig && !bare) node.setSkin(skin); scene.addChild(node);
  }
  const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
  const out = await io.writeBinary(doc); writeFileSync(file, out);
  if (!quiet) console.log(`${file}: ${parts.length} parts, ${tv} verts, ${tt} tris, ${(out.length / 1024) | 0} KB`);
  return { tris: tt, bytes: out.length };
}
