// マスコットのキャディ（public/models/mascots.glb）。足もとが原点、前は +Z。少しずつ体をゆらし、うれしいと跳ねる
import * as THREE from 'three';
import { gltf, BASE } from './loader.js';
let load; const file = () => (load ??= gltf.loadAsync(`${BASE}models/mascots.glb`).catch((e) => { load = null; throw e; }));
export async function makeMascot(id) {
  const src = (await file()).scene.getObjectByName(id); if (!src) throw new Error('マスコットがありません: ' + id);
  const root = src.clone(true), part = (k) => root.getObjectByName(`${id}_${k}`), head = part('head'), body = part('body'), L = part('armL'), R = part('armR'), y0 = head.position.y, slow = id === 'goro' ? 0.6 : id === 'penta' ? 1.1 : 1.25, wrap = new THREE.Group(); wrap.add(root);
  root.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } }); let t = Math.random() * 5, joy = 0;
  return { root: wrap, head: new THREE.Vector3(0, 0.66, 0), height: 0.92, cheer(d = 2.4) { joy = d; }, dispose() { wrap.removeFromParent(); },
    update(dt) {
      t += dt * slow; joy = Math.max(0, joy - dt); const b = Math.sin(t * 2.4), j = Math.min(1, joy * 3), hop = j * Math.abs(Math.sin(t * 6.5)), sq = 1 + b * 0.012 + j * 0.05 * Math.sin(t * 13), lift = Math.sin(t * 0.55) > 0.55 ? 1 : 0; this.w = (this.w || 0) + (Math.max(lift, j) - (this.w || 0)) * (1 - Math.exp(-6 * dt));
      root.position.y = hop * (id === 'goro' ? 0.07 : 0.16); body.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq)); head.position.y = y0 * sq; head.rotation.set(0.03 * Math.sin(t * 1.3) - j * 0.12, 0.16 * Math.sin(t * 0.7), 0.05 * Math.sin(t * 1.1)); // 手をふる
      L.rotation.set(0, 0, 0.08 + 0.05 * b + this.w * (id === 'penta' ? 1.25 : 2.1) + this.w * 0.3 * Math.sin(t * 8)); R.rotation.set(0, 0, -0.08 - 0.05 * b - j * (id === 'penta' ? 1.2 : 2.0));
    } };
}
