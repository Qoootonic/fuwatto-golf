// 景色の置き物を組み立てる小さな道具
import * as THREE from 'three';
import { tint, box, cyl } from './homeset.js';
export { box, cyl, tint };
export const P2 = Math.PI * 2, sph = (r, x, y, z, c, sx = 1, sy = 1, sz = 1, n = 16) => tint(new THREE.SphereGeometry(r, n, Math.ceil(n * 0.7)).scale(sx, sy, sz).translate(x, y, z), c), cone = (r, h, x, y, z, c, n = 16) => tint(new THREE.ConeGeometry(r, h, n).translate(x, y + h / 2, z), c), lathe = (L, c, n = 18) => tint(new THREE.LatheGeometry(L.map(([x, y]) => new THREE.Vector2(x, y)), n), c), rod = (a, b, r, c, n = 8) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), g = new THREE.CylinderGeometry(r, r, A.distanceTo(B), n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); return tint(g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2), c); };
export const ring = (R, r, x, y, z, c, s = 32, rx = 0, arc = P2) => tint(new THREE.TorusGeometry(R, r, 8, s, arc).rotateX(rx).translate(x, y, z), c);
// 縦のしまもよう（テントなど）
export const stripes = (g, a, b, n) => { const q = tint(g, a), p = q.attributes.position, k = q.attributes.color, B = new THREE.Color(b); for (let i = 0; i < p.count; i += 3) { let x = 0, z = 0; for (let j = 0; j < 3; j++) { x += p.getX(i + j); z += p.getZ(i + j); } if (Math.floor(((Math.atan2(z, x) + Math.PI) / P2) * n + 0.001) % 2) for (let j = 0; j < 3; j++) k.setXYZ(i + j, B.r, B.g, B.b); } return q; };
