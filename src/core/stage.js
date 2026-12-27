// 空・芝・光
import * as THREE from 'three';
import { shared } from './materials.js';
export function makeEnv(renderer) {
  // 映り込み用の環境（明るい上面・白い水平帯）
  const env = new THREE.Scene(); env.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p; void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p; void main(){ float y=p.y; vec3 c=mix(vec3(.95,.97,1.),vec3(.45,.72,1.),smoothstep(.05,.8,y)); c=mix(c,vec3(.62,.72,.5),smoothstep(.0,-.25,y)); c+=vec3(3.2)*smoothstep(.86,.93,dot(p,normalize(vec3(.5,.75,.6))))+vec3(1.5)*smoothstep(.8,.86,dot(p,normalize(vec3(-.85,.35,.35)))); gl_FragColor=vec4(c,1.);}' })));
  const pm = new THREE.PMREMGenerator(renderer); shared.env = pm.fromScene(env, 0.02).texture;
  // 金属用の映り込み: 暗い地に縦長の照明。クロムらしい明暗の筋が出る
  env.children[0].material = new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: env.children[0].material.vertexShader, fragmentShader: 'varying vec3 p; float b(float a,float c,float w){ float d=abs(atan(sin(a-c),cos(a-c))); return 1.-smoothstep(w*.75,w,d); } void main(){ float a=atan(p.x,p.z),y=p.y; vec3 c=mix(vec3(.3,.34,.42),vec3(.6,.68,.8),smoothstep(-.2,.9,y)); c=mix(c,vec3(.2,.24,.24),smoothstep(-.05,-.5,y)); float v=smoothstep(-.35,-.1,y)*(1.-smoothstep(.75,.95,y)); c+=vec3(1.25)*b(a,.55,.3)*v+vec3(1.)*b(a,-1.1,.24)*v+vec3(1.1)*b(a,2.5,.45)*v+vec3(.8)*smoothstep(.8,.93,y); gl_FragColor=vec4(c,1.); }' }); shared.studio = pm.fromScene(env, 0.01).texture;
  return shared.env;
}
// 空と雲（1 枚絵を球に貼る）。sea: 水平線より下の色
export function makeSky(sea = ['#6fc3ea', '#3f9f6a'], { g: G4 = ['#1557d6', '#2f8df2', '#8fd3ff', '#e6f8ff'], cloud: CL = '#ffffff', shade: SH = '#a9cdf5', n: CN = 17 } = {}) {
  const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 1024; const c = cv.getContext('2d'); const g = c.createLinearGradient(0, 0, 0, 1024);
  g.addColorStop(0, G4[0]); g.addColorStop(0.3, G4[1]); g.addColorStop(0.46, G4[2]); g.addColorStop(0.505, G4[3]); g.addColorStop(0.51, sea[0]); g.addColorStop(1, sea[1]); c.fillStyle = g; c.fillRect(0, 0, 2048, 1024);
  let s = 11; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const puff = (X, y, r, col, a) => { for (const x of X < r ? [X, X + 2048] : X > 2048 - r ? [X, X - 2048] : [X]) { const q = c.createRadialGradient(x, y, r * 0.25, x, y, r); q.addColorStop(0, col + a); q.addColorStop(0.65, col + a); q.addColorStop(1, col + '00'); c.fillStyle = q; c.fillRect(x - r, y - r, r * 2, r * 2); } };
  const cloud = (x, y, w) => { const n = Math.round(9 + w / 18), P = []; for (let i = 0; i < n; i++) { const u = R() * 2 - 1, h = Math.sqrt(1 - u * u); P.push([x + u * w, y - h * w * 0.34 * R(), w * (0.13 + 0.17 * h * R() + 0.05)]); } for (const p of P) puff(p[0], p[1] + p[2] * 0.42, p[2] * 1.02, SH, 'b0'); for (const p of P) puff(p[0], p[1], p[2], CL, 'f2'); };
  for (let i = 0; i < CN; i++) cloud(R() * 2048, 200 + R() * 270, 50 + R() * 95);
  for (let i = 0; i < 26; i++) cloud(R() * 2048, 485 + R() * 14, 26 + R() * 40);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.mapping = THREE.EquirectangularReflectionMapping; return tex;
}
export function makeStage(env) {
  const scene = new THREE.Scene();
  scene.background = makeSky(); scene.backgroundRotation.y = 0.6; let s = 11; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  scene.environment = env; scene.environmentIntensity = 0.35;
  // 芝の台
  const turf = document.createElement('canvas'); turf.width = turf.height = 1024; const t = turf.getContext('2d'); t.fillStyle = '#62c944'; t.fillRect(0, 0, 1024, 1024); for (let i = 0; i < 8; i++) { t.fillStyle = i % 2 ? '#6fd64f' : '#5bc23f'; t.fillRect(i * 128, 0, 128, 1024); }
  for (let i = 0; i < 26000; i++) { t.strokeStyle = ['#8bea6455', '#3f9f2f55', '#b4f58644'][i % 3]; t.lineWidth = 1.2; const x = R() * 1024, y = R() * 1024; t.beginPath(); t.moveTo(x, y); t.lineTo(x + R() * 5 - 2.5, y - 5 - R() * 7); t.stroke(); }
  const tt = new THREE.CanvasTexture(turf); tt.colorSpace = THREE.SRGBColorSpace; tt.wrapS = tt.wrapT = THREE.RepeatWrapping; tt.anisotropy = 8;
  const top = new THREE.Mesh(new THREE.CircleGeometry(3.6, 96), new THREE.MeshStandardMaterial({ map: tt, roughness: 0.95, envMapIntensity: 0.35 })); top.rotation.x = -Math.PI / 2; top.receiveShadow = true; const uv = top.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, uv.getY(i) * 3); scene.add(top);
  const pts = [[3.6, 0], [3.68, -0.03], [3.66, -0.1], [3.5, -0.24], [3.0, -0.55], [2.2, -0.95], [0, -1.2]].map(([x, y]) => new THREE.Vector2(x, y)); const rock = new THREE.Mesh(new THREE.LatheGeometry(pts.reverse(), 72), new THREE.MeshStandardMaterial({ color: '#d8b684', roughness: 0.9, envMapIntensity: 0.4 })); scene.add(rock);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.075, 12, 120), new THREE.MeshStandardMaterial({ color: '#57bf3d', roughness: 0.95 })); rim.rotation.x = Math.PI / 2; rim.position.y = -0.055; scene.add(rim);
  // 光
  const sun = new THREE.DirectionalLight('#fff4e2', 1.9); sun.position.set(1.7, 4.6, 3.4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0002; sun.shadow.normalBias = 0.022; sun.shadow.radius = 2.2; Object.assign(sun.shadow.camera, { left: -2.6, right: 2.6, top: 2.7, bottom: -2.2, near: 0.5, far: 12 }); scene.add(sun, sun.target); sun.target.position.set(0, 0.9, 0);
  scene.add(new THREE.HemisphereLight('#eef3ff', '#e8cdc6', 1.3));
  // ボール
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.0225, 24, 16), new THREE.MeshPhysicalMaterial({ color: '#fff', roughness: 0.3, clearcoat: 1 })); ball.castShadow = true;
  const tee = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.002, 1, 12), new THREE.MeshStandardMaterial({ color: '#ff5d7e', roughness: 0.4 }));
  return { scene, sun, ball, tee };
}
