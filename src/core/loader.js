import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { SPECIALS } from './specials.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
export const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
export const BASE = import.meta.env?.BASE_URL ?? './';

// 量子化された値を普通の float に戻す（着せ替え時の頂点入れ替えや検査を単純にするため）
const Q = 2;
function plain(attr, k = 1) { const o = new Float32Array(attr.count * attr.itemSize); for (let i = 0; i < attr.count; i++) for (let j = 0; j < attr.itemSize; j++) o[i * attr.itemSize + j] = attr.getComponent(i, j) * k; return new THREE.BufferAttribute(o, attr.itemSize); }
// 着せ替え部品 1 品。骨は体のものを使うので、形と重みだけを返す
export async function loadPart(gender, name) {
  const g = await gltf.loadAsync(`${BASE}models/${gender}/${name}.glb`), out = [];
  g.scene.traverse((o) => { if (!o.isMesh) return; const a = o.geometry.attributes; o.geometry.setAttribute('position', plain(a.position, Q)); o.geometry.setAttribute('normal', plain(a.normal)); if (a._hat) o.geometry.setAttribute('_hat', plain(a._hat, Q)); if (a._vis) o.geometry.setAttribute('_vis', plain(a._vis, Q)); out.push({ name: o.userData.name || o.name, geometry: o.geometry }); });
  return out;
}
export async function loadBuiltin(name, onProgress) {
  const g = await gltf.loadAsync(`${BASE}models/${name}.glb`, onProgress), meshes = {}; const skels = new Set();
  g.scene.traverse((o) => {
    if (!o.isMesh) return; meshes[o.userData.name || o.name] = o; const a = o.geometry.attributes;
    o.geometry.setAttribute('position', plain(a.position, Q)); o.geometry.setAttribute('normal', plain(a.normal));
    if (a._hat) o.geometry.setAttribute('_hat', plain(a._hat, Q)); if (a._vis) o.geometry.setAttribute('_vis', plain(a._vis, Q));
    if (o.isSkinnedMesh) skels.add(o.skeleton); o.frustumCulled = false;
  });
  for (const s of skels) for (const m of s.boneInverses) { m.elements[0] /= Q; m.elements[5] /= Q; m.elements[10] /= Q; }
  const extras = g.scene.userData;
  return { scene: g.scene, meshes, extras };
}
let clubs; export const loadClubHeads = () => (clubs ??= loadBuiltin('clubs').then(({ meshes, extras }) => ({ heads: Object.fromEntries(Object.entries(meshes).map(([k, m]) => [k, m.geometry])), extras })).catch((e) => { clubs = null; throw e; }));
// 特別なクラブ（その 2）の形。使うときに 1 本だけ読み、heads に足す
const got = {}; export const hasClub = (id, heads) => { const X = SPECIALS[id]; return !X?.file || X.parts.every(([n]) => n in heads); };
export const loadClub = (id, heads) => { const X = SPECIALS[id]; if (hasClub(id, heads)) return Promise.resolve(true); return (got[id] ??= loadBuiltin('clubs/' + X.file).then(({ meshes }) => { for (const k in meshes) heads[k] = meshes[k].geometry; return true; }).catch((e) => { delete got[id]; console.error(e); return false; })); };
