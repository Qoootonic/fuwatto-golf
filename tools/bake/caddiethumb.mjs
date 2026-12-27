// npm run bake:caddie … キャディ「こはる」の顔の絵（public/thumbs/caddie.webp、背景は透明）を作る
import { createServer } from 'vite';
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const ROOT = new URL('../../', import.meta.url).pathname, { chromium } = createRequire(import.meta.url)('playwright');
const L = (id, c, a, b) => ({ id, c, a, b, p: 'none', p1: '#ffffff', p2: '#ffffff', ps: 1 });
const WHO = { base: 'mina', id: 'x', kind: 'studio', name: 'こはる', outfit: { hair: L('bob', '#8a5638', '#d9a06a', '#d9a06a'), fringe: 'thin', hat: L('cap', '#1d8f6a', '#ffffff', '#ffd23c'), top: L('polo', '#ffffff', '#1d8f6a', '#1d8f6a'), outer: L('vest', '#1d8f6a', '#ffffff', '#ffd23c'), bottom: L('pants', '#f4ead6', '#ffffff', '#ffffff'), socks: L('short', '#ffffff', '#ffffff', '#ffffff'), shoes: L('sporty', '#ffffff', '#1d8f6a', '#ffffff'), glove: null, acc: null, extra: '#ffd23c' }, look: { eye: '#8a5a2a', skin: '#ffe3d3', face: 'gentle', parts: { mouth: 'grin', eyes: 'droop' }, blush: 1.3 }, shape: {} };
const server = await createServer({ root: ROOT, server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await browser.newPage({ viewport: { width: 640, height: 640 } }); p.on('pageerror', (e) => console.log('✗', e.message));
await p.goto(server.resolvedUrls.local[0] + '#studio'); await p.waitForSelector('#load.off', { state: 'attached', timeout: 60000 });
const url = await p.evaluate(async (who) => {
  const { makeCharacter, clean } = await import('/src/core/roster.js'), R = app.renderer, sc = app.stage.scene; R.setAnimationLoop(null); const c = await makeCharacter({ ...who, ...clean(who) }, app.heads);
  const hide = sc.children.filter((o) => !o.isLight && o.visible); for (const o of hide) o.visible = false; sc.traverse((o) => { if (o.isLight) o.castShadow = false; }); sc.background = null; sc.fog = null; sc.add(c.root); c.setClub('iron'); c.mode = 'idle'; for (let i = 0; i < 40; i++) c.update(0.03); c.root.updateMatrixWorld(true);
  const h = c.h.p.head.clone().multiplyScalar(c.scale), cam = app.cam.clone(); cam.clearViewOffset?.(); cam.fov = 15; cam.aspect = 1; cam.near = 0.05; cam.updateProjectionMatrix(); cam.position.set(h.x + 0.34, h.y + 0.1, h.z + 1.75); cam.lookAt(h.x, h.y + 0.03, h.z); cam.updateMatrixWorld();
  R.setPixelRatio(1); R.setSize(768, 768, false); R.setClearColor(0, 0); R.render(sc, cam); const h2 = document.createElement('canvas'); h2.width = h2.height = 384; const q = h2.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(R.domElement, 0, 0, 384, 384); const o = document.createElement('canvas'); o.width = o.height = 192; const g = o.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(h2, 0, 0, 192, 192); return o.toDataURL('image/webp', 0.92);
}, WHO);
const b = Buffer.from(url.split(',')[1], 'base64'); writeFileSync(`${ROOT}public/thumbs/caddie.webp`, b); console.log('caddie', (b.length / 1024).toFixed(1) + 'KB'); await browser.close(); await server.close();
