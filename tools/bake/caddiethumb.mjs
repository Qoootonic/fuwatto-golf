// npm run bake:caddie … キャディの顔の絵（public/thumbs/caddie_<id>.webp、背景は透明）を作る。名前を付けると、その 1 人だけ
import { createServer } from 'vite';
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const ROOT = new URL('../../', import.meta.url).pathname, { chromium } = createRequire(import.meta.url)('playwright');
import { CADDIES } from '../../src/game/data/caddie.js'; import { CADDIE_LOOK } from '../../src/game/data/caddielook.js'; import { BOSS_LOOK } from '../../src/game/data/bosslook.js';
const only = process.argv[2]; // boss と書くと、ストーリーモードの「ぬし」全員（public/thumbs/b_<id>.webp）
const LOOKS = { ...CADDIE_LOOK, ...BOSS_LOOK }, LIST = only === 'boss' ? Object.keys(BOSS_LOOK).map((id) => ({ id })) : [...CADDIES, ...(only?.startsWith('b_') ? [{ id: only }] : [])];
const server = await createServer({ root: ROOT, server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await browser.newPage({ viewport: { width: 640, height: 640 } }); p.on('pageerror', (e) => console.log('✗', e.message));
await p.goto(server.resolvedUrls.local[0] + '#studio'); await p.waitForSelector('#load.off', { state: 'attached', timeout: 60000 });
for (const c of LIST) { if (only && only !== 'boss' && only !== c.id) continue;
const url = await p.evaluate(async ([id, look]) => {
  const { makeCharacter, clean } = await import('/src/core/roster.js'), { makeMascot } = await import('/src/core/mascot.js'), R = app.renderer, sc = app.stage.scene; R.setAnimationLoop(null); const who = look && { id: 'x', kind: 'studio', name: 'x', ...look }, c = who ? await makeCharacter({ ...who, ...clean(who) }, app.heads) : await makeMascot(id);
  if (!window.bare) { window.bare = 1; for (const o of sc.children) if (!o.isLight) o.visible = false; sc.traverse((o) => { if (o.isLight) o.castShadow = false; }); sc.background = null; sc.fog = null; } sc.add(c.root); if (who) { c.setClub('iron'); c.mode = 'idle'; for (let i = 0; i < 40; i++) c.update(0.03); } c.root.updateMatrixWorld(true);
  const h = who ? c.h.p.head.clone().multiplyScalar(c.scale) : c.head.clone(), cam = app.cam.clone(), k = who ? 1 : 2.1; if (!who) h.y += id === 'mimi' ? 0.17 : 0.03; cam.clearViewOffset?.(); cam.fov = who ? 15 : id === 'mimi' ? 14.5 : 11.5; cam.aspect = 1; cam.near = 0.05; cam.updateProjectionMatrix(); cam.position.set(h.x + 0.34 * k, h.y + 0.1 * k, h.z + 1.75 * k); cam.lookAt(h.x, h.y + (who ? 0.03 : 0), h.z); cam.updateMatrixWorld();
  R.setPixelRatio(1); R.setSize(768, 768, false); R.setClearColor(0, 0); R.render(sc, cam); c.root.removeFromParent(); const h2 = document.createElement('canvas'); h2.width = h2.height = 384; const q = h2.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(R.domElement, 0, 0, 384, 384); const o = document.createElement('canvas'); o.width = o.height = 192; const g = o.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(h2, 0, 0, 192, 192); return o.toDataURL('image/webp', 0.92);
}, [c.id, LOOKS[c.id] || null]);
const b = Buffer.from(url.split(',')[1], 'base64'); writeFileSync(`${ROOT}public/thumbs/${c.id.startsWith('b_') ? '' : 'caddie_'}${c.id}.webp`, b); console.log(c.id, (b.length / 1024).toFixed(1) + 'KB'); }
await browser.close(); await server.close();
