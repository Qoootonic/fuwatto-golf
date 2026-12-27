// 画面全体で 1 つだけ使う描画器。iPhone は同時に持てる数とメモリが少ないので、画面を切り替えても作り直さない
import * as THREE from 'three';
import { makeEnv } from './stage.js';
let gfx;
export function getGfx() {
  if (gfx) return gfx; const canvas = document.getElementById('view'), r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  r.shadowMap.enabled = true; r.toneMapping = THREE.NoToneMapping; r.setPixelRatio(Math.min(devicePixelRatio, 2)); return (gfx = { r, canvas, env: makeEnv(r) });
}
