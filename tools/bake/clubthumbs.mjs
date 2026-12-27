// npm run bake:thumbs … 特別なクラブの絵（public/thumbs/club_*.webp、背景は透明）を作る。お店とクラブ選びで使う
import { createServer } from 'vite';
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const ROOT = new URL('../../', import.meta.url).pathname, { chromium } = createRequire(import.meta.url)('playwright');
// 見る向き [x, y, z]、中心、距離
const VIEW = { fuwa: [[-0.16, 0.3, 0.5], [-0.055, 0.055, 0.045], 0.74], kujira: [[0.1, 0.24, 0.5], [-0.07, 0.052, 0.04], 0.72], rocket: [[-0.22, 0.3, 0.5], [-0.07, 0.045, 0.04], 0.72], neko: [[-0.5, -0.12, 0.2], [-0.02, 0.043, 0.024], 0.52], ichigo: [[-0.5, -0.08, 0.24], [-0.02, 0.036, 0.026], 0.5], kame: [[-0.5, -0.14, 0.2], [-0.02, 0.035, 0.032], 0.54], hiyoko: [[-0.5, 0.17, 0.2], [-0.035, 0.04, 0.036], 0.56] };
const server = await createServer({ root: ROOT, server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await browser.newPage(); p.on('pageerror', (e) => console.log('✗', e.message));
await p.goto(server.resolvedUrls.local[0] + '#studio'); await p.waitForSelector('#load.off', { state: 'attached', timeout: 60000 });
for (const [id, [dir, at, d]] of Object.entries(VIEW)) {
  const url = await p.evaluate(async ({ id, dir, at, d }) => {
    const { buildClub } = await import('/src/core/clubs.js'), R = app.renderer, sc = app.stage.scene; R.setAnimationLoop(null);
    const c = buildClub(id, app.heads), L = c.userData.spec, a = Math.PI / 2 - (L.lie * Math.PI) / 180; c.rotation.x = -a; c.position.set(0, L.L * Math.cos(a), -L.L * Math.sin(a));
    const hide = sc.children.filter((o) => !o.isLight && o.visible); for (const o of hide) o.visible = false; const bg = sc.background, fog = sc.fog; sc.background = null; sc.fog = null; sc.add(c);
    const cam = app.cam.clone(), l = Math.hypot(...dir); cam.clearViewOffset?.(); cam.fov = 17; cam.aspect = 4 / 3; cam.near = 0.05; cam.updateProjectionMatrix(); cam.position.set(...at.map((v, i) => v + (dir[i] / l) * d)); cam.lookAt(...at); cam.updateMatrixWorld();
    R.setPixelRatio(1); R.setSize(1280, 960, false); R.setClearColor(0, 0); R.render(sc, cam); const o = document.createElement('canvas'); o.width = 320; o.height = 240; const g = o.getContext('2d'); g.imageSmoothingQuality = 'high'; const h = document.createElement('canvas'); h.width = 640; h.height = 480; const q = h.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(R.domElement, 0, 0, 640, 480); g.drawImage(h, 0, 0, 320, 240);
    sc.remove(c); c.userData.dispose(); for (const k of hide) k.visible = true; sc.background = bg; sc.fog = fog; return o.toDataURL('image/webp', 0.9);
  }, { id, dir, at, d });
  const b = Buffer.from(url.split(',')[1], 'base64'); writeFileSync(`${ROOT}public/thumbs/club_${id}.webp`, b); console.log(id, (b.length / 1024).toFixed(1) + 'KB');
}
await browser.close(); await server.close();
