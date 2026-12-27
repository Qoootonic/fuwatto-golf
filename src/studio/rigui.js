// 骨入れの画面。モデルを正面（または横）から見て、関節の目印を指で合わせる
import * as THREE from 'three';
import { JOINTS, CENTER, BODY, jointName, read, guess, fromBones, depth } from '../core/autorig.js';
import { ExternalCharacter } from '../core/character.js';
import { mapBones } from '../core/humanoid.js';
import { REQUIRED } from '../core/skeleton.js';
const el = (t, p = {}, ...c) => { const e = document.createElement(t); for (const k in p) k in e ? (e[k] = p[k]) : e.setAttribute(k, p[k]); e.append(...c.filter((x) => x != null)); return e; };
const LINES = [['hip', 'tail'], ['chin', 'neck'], ['neck', 'shoulder'], ['shoulder', 'elbow'], ['elbow', 'wrist'], ['neck', 'hip'], ['hip', 'knee'], ['knee', 'ankle']];
export function openRig(app, scene, opt) {
  return new Promise((done) => {
    const o = { height: 1.65, yaw: 0, pitch: 0, body: 'human', ...opt }, own = mapBones(scene), boned = REQUIRED.every((b) => own[b]); let test = null, clock = 0, laid = false, m, J = o.joints ? JSON.parse(JSON.stringify(o.joints)) : null, mirror = true, side = false, zoom = 'all', drag = null, shape;
    const S = new THREE.Scene(); S.background = new THREE.Color('#dcebff'); S.environment = app.stage.scene.environment; S.environmentIntensity = 0.9; S.add(new THREE.HemisphereLight('#ffffff', '#c9d3ea', 1.6)); const sun = new THREE.DirectionalLight('#ffffff', 1.4); sun.position.set(1, 2, 3); S.add(sun);
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 20), mats = new Map();
    const pose = () => { // 向きと大きさをそろえた形を作り直す
      if (shape) { shape.traverse((x) => x.isMesh && x.geometry.dispose()); S.remove(shape); } m = read(scene, o); shape = new THREE.Group();
      m.list.forEach(({ o: src, P, I }) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); if (src.geometry.attributes.uv) g.setAttribute('uv', src.geometry.attributes.uv); if (src.geometry.attributes.color) g.setAttribute('color', src.geometry.attributes.color); if (I) g.setIndex(new THREE.BufferAttribute(I, 1)); for (const q of src.geometry.groups) g.addGroup(q.start, q.count, q.materialIndex); g.computeVertexNormals(); const wrap = (k) => { if (!mats.has(k)) { const c = k.clone(); c.transparent = true; c.opacity = 0.82; mats.set(k, c); } return mats.get(k); }; const x = new THREE.Mesh(g, Array.isArray(src.material) ? src.material.map(wrap) : wrap(src.material)); x.frustumCulled = false; shape.add(x); });
      S.add(shape);
    };
    if (!opt.yaw && !opt.pitch && !J) { const t = read(scene, o); if (t.upZ) { o.pitch = -90; laid = true; } } pose(); const first = () => { let q = null; if (boned) try { q = fromBones(m, own); } catch { /* 推測する */ } return q || guess(m); }; J ??= first();
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), dots = {}, names = {}, layer = el('div', { className: 'rigdots' }), hint = el('p', { className: 'note', role: 'status' });
    const btn = (t, fn, c = '') => el('button', { className: 'chip ' + c, onclick: fn }, t), bMir = btn('左右そろえる', () => { mirror = !mirror; draw(); }), bView = btn('横から見る', () => { side = !side; draw(); }), zs = [['all', '全身'], ['top', '上半身'], ['low', '下半身']].map(([k, t]) => [k, btn(t, () => { zoom = k; draw(); })]);
    const turn = (k, d) => { o[k] = (o[k] + d) % 360; pose(); J = k === 'yaw' ? first() : guess(m); draw(); }, setBody = (b) => { stopTest(); o.body = b; if (laid) o.pitch = b === 'four' ? 0 : -90; /* 横に長い形は、四本足なら起こさない */ pose(); J = b === 'human' ? first() : guess(m); if (b === 'four') { side = true; mirror = true; } draw(); };
    const bodies = Object.entries(BODY).map(([k, t]) => [k, btn(t, () => setBody(k))]), bTail = btn('しっぽ', () => { if (J.L.tail) { delete J.L.tail; delete J.R.tail; } else { const h = J.L.hip; J.L.tail = J.R.tail = [0, h[1] + 0.02 * m.H, h[2] - 0.2 * m.H]; side = true; } draw(); });
    const bTest = btn('動かして試す', () => { test ? stopTest() : startTest(); }, 'main');
    const panel = el('div', { className: 'rigpanel' }, el('h2', {}, '骨を入れる'), el('p', { className: 'note' }, '丸い目印を関節に合わせ、「動かして試す」で確かめます。あとからでも直せます。'), el('div', { className: 'row' }, ...bodies.map((z) => z[1])), hint,
      el('div', { className: 'row' }, btn('左へ90°', () => turn('yaw', 90)), btn('右へ90°', () => turn('yaw', -90)), btn('起こす', () => turn('pitch', -90)), btn('位置を推測しなおす', () => { J = guess(m); draw(); }), bTail), el('div', { className: 'row' }, ...zs.map((z) => z[1]), bView, bMir),
      el('div', { className: 'row' }, bTest, btn('この位置で決める', () => end({ ...o, joints: J }), 'go'), btn('やめる', () => end(null))));
    const box = el('div', { id: 'rig' }, svg, layer, panel); document.body.append(box); document.body.classList.add('rigging');
    const all = [...CENTER.map((k) => ['L', k]), ...['L', 'R'].flatMap((s) => Object.keys(JOINTS).filter((k) => !CENTER.includes(k)).map((k) => [s, k]))];
    for (const [s, k] of all) { const d = el('button', { className: 'dot ' + s, 'aria-label': (CENTER.includes(k) ? '' : s === 'L' ? '左' : '右') + jointName(k, o.body) }, (names[s + k] = el('span', {}))); if (k === 'tail') d.classList.add('tail'); d.onpointerdown = (e) => { drag = { s, k, x: e.clientX, y: e.clientY, p: [...J[s][k]] }; d.setPointerCapture(e.pointerId); d.classList.add('on'); hint.textContent = jointName(k, o.body); e.preventDefault(); }; d.onpointermove = (e) => { if (!drag || drag.k !== k || drag.s !== s) return; const u = view.h / view.ph, dx = (e.clientX - drag.x) * u, dy = -(e.clientY - drag.y) * u; move(s, k, dx, dy); }; d.onpointerup = d.onpointercancel = () => { d.classList.remove('on'); drag = null; draw(); };
      d.onkeydown = (e) => { const a = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (!a) return; e.preventDefault(); drag = { s, k, p: [...J[s][k]] }; move(s, k, a[0] * 0.004, a[1] * 0.004); drag = null; draw(); }; dots[s + k] = d; layer.append(d); }
    function move(s, k, dx, dy) {
      const p = drag.p, c = CENTER.includes(k), q = side ? [p[0], p[1] + dy, p[2] - dx] : [c ? 0 : p[0] + dx, p[1] + dy, p[2]]; if (!side && k !== 'tail') q[2] = depth(m, q[0], q[1], 0.022 * m.H); q[1] = Math.min(m.H, Math.max(0, q[1])); if (!c && !side) q[0] = s === 'L' ? Math.max(0.005, q[0]) : Math.min(-0.005, q[0]); J[s][k] = q;
      const t = s === 'L' ? 'R' : 'L'; if (c) J[t][k] = [...q]; else if (mirror) J[t][k] = [-q[0], q[1], side ? q[2] : depth(m, -q[0], q[1], 0.022 * m.H)]; place();
    }
    // その場で骨を入れて、振りと動きを見る
    function startTest() {
      try { test = ExternalCharacter.from(scene, app.heads, { ...o, joints: J }); } catch (e) { hint.textContent = '骨を入れられませんでした: ' + e.message; return; }
      test.colors = app.clubColors; test.setClub('iron', app.clubColors.iron); test.mode = 'swing'; test.t = 0; test.warp = true; S.add(test.root); shape.visible = false; clock = performance.now(); draw();
    }
    function stopTest() { if (!test) return; const c = test; test = null; c.fx?.dispose(); c.root.removeFromParent(); c.club?.userData.dispose(); c.root.traverse((x) => { if (x.isMesh && !c.isClub(x)) x.geometry.dispose(); }); shape.visible = true; draw(); } // 材質と絵は、もとのモデルと共有なので消さない
    let view = { h: 1, ph: 1 };
    function draw(again) {
      const w = innerWidth, h = innerHeight, r = panel.getBoundingClientRect(), wide = r.width < w * 0.8, ph = wide ? h : h - r.height, pw = wide ? r.left : w, H = m.H, [c, H2] = { all: [H * 0.5, H * 1.12], top: [H * 0.76, H * 0.6], low: [H * 0.24, H * 0.6] }[zoom], wx = side ? 1.12 * m.deep : H * 1.05, hh = Math.max(H2, (Math.max(H * 0.9, wx) * ph) / pw * (zoom === 'all' ? 1 : 0.8));
      const u = hh / ph; view = { h: hh, ph, pw, cx: pw / 2, cy: ph / 2, c, u }; cam.left = -view.cx * u; cam.right = (w - view.cx) * u; cam.top = view.cy * u; cam.bottom = -(h - view.cy) * u; cam.updateProjectionMatrix(); cam.position.set(side ? 5 : 0, c, side ? 0 : 5); cam.lookAt(0, c, 0);
      if (test) { cam.position.set(side ? 5 : 1.6, c + 0.5, side ? 0.6 : 5); cam.lookAt(0, c, 0); const k = (1.35 * Math.max(H, o.height)) / hh; if (k > 1) { cam.left *= k; cam.right *= k; cam.top *= k; cam.bottom *= k; } cam.updateProjectionMatrix(); }
      box.classList.toggle('testing', !!test); bTest.textContent = test ? '戻って直す' : '動かして試す'; for (const [k, b] of bodies) b.setAttribute('aria-pressed', o.body === k); bTail.setAttribute('aria-pressed', !!J.L.tail); for (const [s, k] of all) names[s + k].textContent = jointName(k, o.body);
      bMir.setAttribute('aria-pressed', mirror); bView.setAttribute('aria-pressed', side); for (const [k, b] of zs) b.setAttribute('aria-pressed', zoom === k); hint.textContent = test ? '振りと立ち姿をくり返します。' : o.body === 'four' ? '横から見て、頭が左を向くようにします。入れると、立ち上がってクラブを振ります。' : m.thin ? '横に長いモデルです。「起こす」で足を下にしてください。' : side ? '横からは、前後の位置だけを合わせます。' : '腕と脚の目印は、関節の真ん中に置くときれいに曲がります。'; place(); if (!again && Math.abs(panel.getBoundingClientRect().height - r.height) > 1) draw(true); // 説明の行数が変わったら、もう一度合わせる
    }
    function place() { const X = (p) => view.cx + (side ? -p[2] : p[0]) / view.u, Y = (p) => view.cy - (p[1] - view.c) / view.u; for (const [s, k] of all) { const d = dots[s + k]; if (!J[s][k]) { d.hidden = true; continue; } d.style.transform = `translate(${X(J[s][k])}px,${Y(J[s][k])}px)`; d.classList.toggle('flip', J[s][k][0] < 0); d.hidden = side && s === 'R' && mirror; } svg.setAttribute('width', innerWidth); svg.setAttribute('height', innerHeight); svg.innerHTML = ['L', 'R'].flatMap((s) => LINES.filter(([a, b]) => J[s][a] && J[s][b]).map(([a, b]) => `<line x1="${X(J[s][a])}" y1="${Y(J[s][a])}" x2="${X(J[s][b])}" y2="${Y(J[s][b])}"/>`)).join(''); }
    const rs = () => draw(); addEventListener('resize', rs);
    function end(r) { stopTest(); removeEventListener('resize', rs); box.remove(); document.body.classList.remove('rigging'); app.rig = null; shape.traverse((x) => x.isMesh && x.geometry.dispose()); for (const q of mats.values()) q.dispose(); done(r); }
    app.rig = { render: () => { if (test) { const n = performance.now(), dt = Math.min(0.05, (n - clock) / 1000); clock = n; if (test.mode === 'swing') { test.t += dt; if (test.t > test.duration + 0.5) { test.mode = 'idle'; test.t = 0; } } else if ((test.t += dt) > 2.5) { test.mode = 'swing'; test.t = 0; } test.update(dt); } app.renderer.render(S, cam); }, end, startTest, stopTest, setBody, get test() { return test; }, get m() { return m; }, get opt() { return o; }, get joints() { return J; } }; draw();
  });
}
