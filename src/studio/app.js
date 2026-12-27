import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { makeStage } from '../core/stage.js';
import { loadClubHeads } from '../core/loader.js';
import { Character, ExternalCharacter } from '../core/character.js';
import { CLUBS } from '../core/clubspec.js';
import { CHARACTERS, SLOTS, items, isSwim, PATTERNED } from '../core/catalog.js';
import { checkClub, fixClub, good } from '../core/check.js';
import { FACES, PARTS, MARKS, LIPS, SHADOWS } from '../core/looks.js';
import { Roster, snapshot, clean } from '../core/roster.js';
import { SKINS, FRINGE } from '../core/catalog.js';
import { PATTERNS as PATTERNS_FOR } from '../core/materials.js';
import { SHAPE } from '../core/shape.js';
import { ACTS } from '../core/emotes.js';
import { makeUI } from './ui.js';

let hook = () => {}; const $ = (i) => document.getElementById(i), msg = (t, k) => hook(t, k);
import { getGfx } from '../core/gfx.js';
import { gltf } from '../core/loader.js';
import { mapBones } from '../core/humanoid.js';
import { REQUIRED } from '../core/skeleton.js';
import { getModel } from '../core/models.js';
import { openRig } from './rigui.js';
import { save } from '../core/save.js';

class App {
  async start() {
    const G = getGfx(), canvas = G.canvas; this.renderer = G.r; this.off = new AbortController();
    this.stage = makeStage(G.env); this.cam = new THREE.PerspectiveCamera(24, 1, 0.05, 80); this.cam.position.set(0.5, 1.25, 6);
    const c = (this.ctl = new OrbitControls(this.cam, canvas)); c.enableDamping = true; c.dampingFactor = 0.1; c.minDistance = 0.35; c.maxDistance = 18; c.maxPolarAngle = Math.PI * 0.56; c.target.set(0, 0.9, 0); c.addEventListener('start', () => (this.fly = null));
    this.club = 'driver'; this.clubColors = {}; this.roster = new Roster(); this.mix = new Set(['hair', 'face', 'skin', 'wear', 'acc', 'act']); this.mode = 'idle'; this.t = 0; this.playing = false; this.speed = 1; this.loop = true; this.who = 'both'; this.chars = [];
    const prog = {}, on = (k) => (e) => { prog[k] = e; msg('キャラを準備しています…', (0.1 + ((prog.mina || 0) + (prog.ren || 0)) * 0.42)); };
    msg('クラブを準備しています…', 0.05); const { heads } = await loadClubHeads(); this.heads = heads;
    const D = this.drafts(); for (const ch of await Promise.all(Object.keys(CHARACTERS).map((id) => Character.load(id, heads, on(id), D[id]?.data)))) { Object.assign(ch, D[ch.id]?.meta || {}); this.add(ch); }
    this.active = this.chars[0]; this.ui = makeUI(this); this.place(); this.layout(); this.camTo('front', true);
    const sg = { signal: this.off.signal }; addEventListener('resize', () => this.layout(), sg); this.keepT = setInterval(() => document.visibilityState === 'visible' && this.keep(), 3000); addEventListener('pagehide', () => this.keep(), sg); document.addEventListener('visibilitychange', () => this.keep(), sg); this.ro = new ResizeObserver(() => this.layout()); this.ro.observe($('panel')); this.unsave = save.on((k) => { const n = document.getElementById('cnum'); if (n) n.textContent = this.ui.count(); return k.some((q) => q.startsWith('char/')) && !document.activeElement?.matches('input,textarea') && this.ui.draw(); });
    this.clock = performance.now(); this.renderer.setAnimationLoop(() => this.frame());
  }
  close() { this.keep(); this.renderer.setAnimationLoop(null); this.rig?.end(null); this.off.abort(); clearInterval(this.keepT); this.ro.disconnect(); this.unsave(); this.ctl.dispose(); for (const c of this.chars) c.dispose(); this.stage.scene.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose?.(); o.material.map?.dispose(); } if (o.shadow) o.shadow.dispose?.(); }); this.stage.scene.background?.dispose?.(); if (window.app === this) window.app = null; }
  add(ch) { ch.colors = this.clubColors; ch.setClub(this.club, this.clubColors[this.club]); ch.mode = this.mode; ch.warp = true; const b = { ball: this.stage.ball.clone(), tee: this.stage.tee.clone() }; ch.props = b; ch.root.add(b.ball, b.tee); this.stage.scene.add(ch.root); this.chars.push(ch); }
  // AI などで作ったモデル。骨が無ければ、骨入れの画面を開く
  async loadExternal(file) {
    this.extMsg = '読み込んでいます…'; this.ui.draw(); const name = file.name.replace(/\.(glb|gltf)$/i, '').slice(0, 12);
    try { const buf = await file.arrayBuffer(), g = await this.parse(buf), map = mapBones(g.scene); let opt = { height: 1.65, gender: 'female' };
      if (REQUIRED.some((b) => !map[b])) { opt = await openRig(this, g.scene, opt); if (!opt) { this.extMsg = '骨入れをやめました'; return; } opt.gender = 'female'; }
      await this.putExternal(buf, opt); this.active.saveName = name; this.extMsg = opt.joints ? '骨を入れました。スイングで動きを確かめ、曲がり方がおかしければ「骨の位置を直す」で合わせてください' : `読み込みました（骨 ${Object.values(this.active.h.map).filter(Boolean).length} 本を対応づけ）`;
    } catch (e) { console.error(e); this.extMsg = '読み込めませんでした: ' + (/JSON|magic|Unsupported|unexpected/i.test(e.message) ? 'GLB 形式のファイルではないか、壊れています' : /DRACO/i.test(e.message) ? 'Draco 圧縮には対応していません。圧縮なしで書き出してください' : e.message); } finally { this.ui.draw(); }
  }
  parse(buf) { return gltf.parseAsync(buf.slice(0), ''); }
  async putExternal(buf, opt) {
    const { id, thumb, kind, t, name, ...o } = opt, url = URL.createObjectURL(new Blob([buf])); let ch; try { ch = await ExternalCharacter.load(url, this.heads, { ...o, id: 'ext', name: 'AIキャラ' }); } finally { URL.revokeObjectURL(url); }
    const old = this.chars.find((c) => c.id === 'ext'); if (old) { ch.saveId = old.saveId; ch.saveName = old.saveName; old.sk?.removeFromParent(); old.dispose(); this.chars.splice(this.chars.indexOf(old), 1); } ch.buf = buf; ch.opt = o; this.add(ch); if (this.bonesOn) this.showBones(true); this.setWho('ext'); return ch;
  }
  async tuneExternal(o) { const c = this.active; await this.putExternal(c.buf, { ...c.opt, ...o }); this.ui.draw(); }
  async fixBones() { const c = this.active, g = await this.parse(c.buf), o = await openRig(this, g.scene, c.opt); if (o) await this.tuneExternal(o); else this.ui.draw(); }
  whoList() { return [['both', this.chars.length > 2 ? '全員' : '2人'], ...this.chars.map((c) => [c.id, c.name])]; }
  setWho(k) { this.who = k; if (k === 'both' && this.mode === 'swing') this.t = 0; if (k !== 'both') this.active = this.chars.find((c) => c.id === k); this.place(); this.camTo('front'); }
  setMode(m) { if (this.mode === m) return; this.mode = m; for (const c of this.chars) { c.mode = m; c.warp = true; } this.t = 0; this.playing = m === 'swing'; if (m === 'swing' && this.who === 'both') { this.who = this.active.id; } this.place(); this.camTo('front'); }
  setClub(id) { this.club = id; for (const c of this.chars) c.setClub(id, this.clubColors[id]); this.t = Math.min(this.t, this.dur); this.place(); }
  place() { const n = this.chars.length, gap = this.mode === 'swing' ? 2.7 : 0.98; this.chars.forEach((c, i) => { const on = this.who === 'both' || c.id === this.who; c.root.visible = on; c.root.position.x = this.who === 'both' ? (i - (n - 1) / 2) * gap : 0; c.warp = true; }); }
  get dur() { return this.active.duration; }
  phases() { const K = this.active.sw.setup(this.club, CLUBS[this.club]).tracks.keys, s = new Set(); return K.filter((k) => !s.has(k.n) && s.add(k.n)).map((k) => [k.n, k.t]); }
  toggle() { if (!this.playing && this.t >= this.dur - 0.01) this.t = 0; this.playing = !this.playing; }
  nudge(d) { this.playing = false; this.t = THREE.MathUtils.clamp(this.t + d, 0, this.dur); this.ui.upd(); }
  jump(q) { this.setMode('swing'); this.setClub(q.id); this.playing = false; { const w = q.was && !q.shaft.hit && q.arm.depth <= 0.012 ? q.was : q; this.t = w.shaft.hit ? w.shaft.t : w.arm.t; } this.ui.draw(); }
  // 点検。fix なら、引っかかったクラブをその場で直して、もう一度調べる
  async runCheck(fix) {
    const c = this.active, out = [], turn = () => new Promise((k) => setTimeout(k)), say = (t, k) => { const e = $('chk'), b = $('chkbar'); if (e) e.textContent = t; if (b) b.style.width = k * 100 + '%'; }; this.stop = false; await c.ready(); this.busy = true; let k = 0; const N = Object.keys(CLUBS).length;
    const run = async (g, f) => { let r, last = performance.now(); while (!(r = g.next()).done) if (performance.now() - last > 60) { f(r.value); await turn(); if (this.stop) return null; last = performance.now(); } return r.value; };
    try {
      for (const id in CLUBS) { const r = await run(checkClub(c, id), () => say(`${CLUBS[id].label}を調べています…`, k / N)); if (!r) break; out.push(r); k++; }
      const ng = out.filter((r) => !good(r)); if (fix && !this.stop && ng.length) { this.push(c); let n = 0; for (const r of ng) { const q = await run(fixClub(c, r.id, r), (v) => say(`${r.club}を直しています…（${n + 1}/${ng.length}本め・${v.round + 1}回め）`, (n + v.k * 0.9) / ng.length)); if (!q) break; out[out.indexOf(r)] = { ...q, was: r }; n++; } if (!c.builtin) c.opt.fit = c.fit; }
    } finally { this.busy = false; for (const q of this.chars) { q.setClub(this.club, this.clubColors[this.club]); q.mode = this.mode; q.warp = true; } }
    out.who = c.name; out.stop = this.stop; out.fix = fix; out.id = c.id; this.report = out;
  }
  unfix() { const c = this.active; this.push(c); c.setFit({}); if (!c.builtin) c.opt.fit = {}; this.report = null; }
  showBones(v) { this.bonesOn = v; for (const c of this.chars) { if (c.sk) { c.sk.removeFromParent(); c.sk = null; } if (v) { c.sk = new THREE.SkeletonHelper(c.h.model); c.sk.material.depthTest = false; c.sk.material.linewidth = 2; this.stage.scene.add(c.sk); } } }
  // ── キャラ作り ──
  push(c) { const h = (c.undoList ??= []); h.push(snapshot(c)); if (h.length > 30) h.shift(); }
  undo(c) { const d = c.undoList?.pop(); if (d) c.apply(d); return !!d; }
  fresh(c) { const p = Object.values(c.def.presets)[0]; return { outfit: p, look: { eye: c.def.eye, skin: c.def.skin, face: 'std', parts: {} }, shape: {}, voice: null }; }
  async openChar(e) { if (e.kind === 'model') { try { await this.putExternal(await getModel(e.id), e); this.active.saveId = e.id; this.active.saveName = e.name; this.ui.draw(); } catch (q) { this.extMsg = q.message; } return; } const c = this.chars.find((q) => q.id === e.base); if (!c) return; this.push(c); c.apply(e); c.saveId = e.id; c.saveName = e.name; this.setWho(c.id); }
  async saveChar(c, fresh) { await c.ready(); const name = (c.saveName || '').trim() || `${c.name}${this.roster.list.length + 1}`; const base = { id: fresh ? undefined : c.saveId, name, thumb: this.thumb(c) }; let e; try { e = c.builtin ? this.roster.put({ ...snapshot(c), ...base }) : await this.roster.putModel({ ...c.opt, ...base }, c.saveId && !fresh ? null : c.buf); } catch (q) { return '保存できませんでした。モデルが大きすぎるか、この端末では大きなデータを残せない設定です'; } c.saveId = e.id; c.saveName = name; return this.roster.ok ? `「${name}」を保存しました` : `「${name}」を一覧に入れましたが、この端末には残せません。下の「控えを作る」で文字を控えてください`; }
  thumb(c) { // 顔まわりを小さな絵にする
    const V = this.chars.map((q) => q.root.visible), m = c.mode, cam = new THREE.PerspectiveCamera(20, this.cam.aspect, 0.05, 60), cv = document.createElement('canvas'), S = 132; try {
      this.chars.forEach((q) => (q.root.visible = q === c)); c.calm(); c.mode = 'idle'; c.update(0); c.root.updateMatrixWorld(true); const h = c.h.p.head.clone().multiplyScalar(c.scale); h.x += c.root.position.x; const land = innerWidth > innerHeight, d = 1.75 * (land ? 1 : innerHeight / innerWidth);
      cam.position.set(h.x + d * 0.2, h.y + 0.05, h.z + d); cam.lookAt(h.x, h.y + 0.04, h.z); this.renderer.render(this.stage.scene, cam); const q = this.renderer.domElement, s = Math.min(q.width, q.height); cv.width = cv.height = S; cv.getContext('2d').drawImage(q, (q.width - s) / 2, (q.height - s) / 2, s, s, 0, 0, S, S); return cv.toDataURL('image/jpeg', 0.82);
    } catch { return ''; } finally { this.chars.forEach((q, i) => (q.root.visible = V[i])); c.mode = m; }
  }
  // ── 喜怒哀楽 ── kinds を順番に見せる
  show(...kinds) { this.playlist = kinds; this.active.calm(); if (!this.active.root.visible) return; this.camTo('act'); }
  setAct(c, o) { this.push(c); c.acts = { ...c.acts, ...o }; if (!c.builtin) c.opt.acts = c.acts; }
  setVoice(c, v) { this.push(c); c.voice = v; if (!c.builtin) c.opt.voice = v; }
  // 作りかけも覚えておく
  keep() { try { localStorage.setItem('fuwatto-golf.draft.v1', JSON.stringify(this.chars.filter((c) => c.builtin).map((c) => ({ ...snapshot(c), saveId: c.saveId, saveName: c.saveName, presetName: c.presetName })))); } catch { /* 残せない環境では何もしない */ } }
  drafts() { const o = {}; try { for (const d of JSON.parse(localStorage.getItem('fuwatto-golf.draft.v1') || '[]')) { const k = clean(d); if (k) o[d.base] = { data: k, meta: { saveId: d.saveId, saveName: typeof d.saveName === 'string' ? d.saveName.slice(0, 12) : '', presetName: d.presetName } }; } } catch { /* 壊れていれば最初の姿で始める */ } return o; }
  random(c) {
    this.push(c); const R = Math.random, pick = (a) => a[(R() * a.length) | 0], has = (k) => this.mix.has(k), O = c.outfit, F = c.gender === 'female', hsl = (h, s, l) => '#' + new THREE.Color().setHSL(((h % 1) + 1) % 1, s, l).getHexString();
    // 配色は、合う組み合わせから選ぶか、色相をずらして作る
    const SETS = [['#ffffff', '#1f74ff', '#ff4f5e', '#1c2140'], ['#fff6ea', '#d62d5b', '#ffc2d1', '#5a2338'], ['#23c4b2', '#ffffff', '#ffd23c', '#12514d'], ['#f3e6cc', '#1b8a6f', '#c49a5a', '#3f2a20'], ['#1c2140', '#46d5ff', '#ffffff', '#5a6bb0'], ['#9b5de5', '#ffffff', '#ffd166', '#3a2470'], ['#ff8a2b', '#fff7ea', '#24408f', '#7a3512'], ['#ffd1e3', '#8a6cf0', '#ffffff', '#473a86'], ['#e6e9f2', '#3b3f52', '#ff6a5c', '#20242f'], ['#8fd14f', '#ffffff', '#2f6b3a', '#ffe066'], ['#7cc8ff', '#ffffff', '#ffb3c8', '#2f5fae'], ['#a8643c', '#f7ead6', '#6b8f71', '#3a2a22']];
    const h = R(), pal = R() < 0.7 ? pick(SETS) : [hsl(h, 0.8, 0.58), '#ffffff', hsl(h + pick([0.08, 0.5, 0.33]), 0.85, 0.62), hsl(h, 0.55, 0.26)], pats = Object.keys(PATTERNS_FOR).filter((k) => k !== 'none');
    const part = (s, id) => { const m = pick(pal), rest = pal.filter((x) => x !== m), a = pick(rest), on = PATTERNED.includes(s) && R() < 0.32; return { id, c: m, a, b: pick(rest), p: on ? pick(pats) : 'none', p1: a, p2: pick(rest), ps: pick([0.5, 1, 1, 2]) }; };
    const hatNo = R() < 0.4;
    for (const s in SLOTS) {
      if (!has(s === 'hair' ? 'hair' : s === 'acc' || s === 'hat' ? 'acc' : 'wear')) continue; const ids = Object.keys(items(s, c.gender)).filter((i) => !isSwim(i));
      if (s === 'hair') { const n = R() < 0.55, k = n ? pick(['#2b2436', '#4a3026', '#7a4a35', '#b5793f', '#ffcf4a', '#e8ecf5', '#8d2f2a']) : hsl(R(), 0.75, 0.6); O.hair = { ...part(s, pick(ids)), c: k, a: '#' + new THREE.Color(k).lerp(new THREE.Color(n ? '#ffe2b8' : '#ffffff'), 0.45).getHexString(), p: 'none' }; if (F) O.fringe = pick(Object.keys(FRINGE)); continue; }
      if ((s === 'hat' && hatNo) || (s === 'outer' && R() < 0.5) || (s === 'acc' && R() < 0.6) || (s === 'socks' && R() < 0.1)) { O[s] = null; continue; }
      const q = part(s, pick(ids)); if (s === 'socks' || s === 'glove') q.c = '#ffffff'; O[s] = q;
    }
    if (O.top && O.outer && O.top.p !== 'none' && O.outer.p !== 'none') O.top.p = 'none'; if (O.bottom && (O.outer?.p ?? 'none') !== 'none') O.bottom.p = 'none'; // 柄どうしを重ねない
    if (has('wear') || has('hair')) O.extra = pick(pal);
    if (has('face')) { const P = {}; for (const k in PARTS) if (R() < 0.6) P[k] = pick(Object.keys(PARTS[k].items).filter((q) => !(k === 'brows' && q === 'none'))); if (R() < 0.7) delete P.pupil; const u = () => Math.round((R() * 1.6 - 0.8) * 10) / 10, marks = Object.keys(MARKS).filter((k) => (/stubble|goatee/.test(k) ? !F && R() < 0.12 : R() < 0.09)), eye = hsl(R(), 0.6 + R() * 0.3, 0.38 + R() * 0.16); c.look = { ...c.look, face: pick(Object.keys(FACES)), parts: P, marks, eye, eyeL: R() < 0.07 ? hsl(R(), 0.8, 0.48) : null, size: u(), gap: u(), high: u(), blush: Math.round(R() * 14) / 10, lip: F && R() < 0.4 ? pick(Object.values(LIPS)) : null, shadow: F && R() < 0.3 ? pick(Object.values(SHADOWS)) : null }; }
    if (has('skin')) c.look.skin = pick(Object.values(SKINS));
    c.setFit({}); c.presetName = null; c.saveId = null; c.saveName = '';
    if (has('act')) c.acts = Object.fromEntries(Object.entries(ACTS).map(([k, a]) => [k, pick(Object.keys(a))]));
    if (has('body')) { const G = SHAPE[c.gender], u = (k) => Math.round((R() + R() - 1) * k * 20) / 20; c.setShape({ height: Math.round(G.base + (R() + R() - 1) * (G.height[1] - G.base)), build: u(0.9), waist: u(0.8), arms: u(0.5), legs: u(0.5) }); } else c.refresh();
  }
  // ── カメラ ──
  layout() {
    const w = innerWidth, h = innerHeight, p = $('panel').getBoundingClientRect(), side = p.width < w * 0.8; this.renderer.setSize(w, h, false); this.cam.aspect = w / h;
    const vw = side ? p.left : w, vh = side ? h : Math.max(h * 0.4, $('panel').classList.contains('shut') ? h - 84 : h - p.height); const top = 54; this.free = { w: vw, h: vh - top }; this.cam.setViewOffset(w, h, (w - vw) / 2, (h - vh - top) / 2, w, h); // 上の見出しと下（横）のパネルを避けて中央に置く this.cam.updateProjectionMatrix();
  }
  dist(H, W) { const f = this.free, t = Math.tan((this.cam.fov * Math.PI) / 360); return Math.max((H / 2 / t) * (innerHeight / f.h), (W / 2 / t) * (innerHeight / f.w)); }
  camTo(k, now) {
    const c = this.active, P = { leftHand: c.h.p.leftHand.clone().multiplyScalar(c.scale), head: (c.act ? c.h.restPos : c.h.p).head.clone().multiplyScalar(c.scale) }, x = c.root.position.x, sw = this.mode === 'swing', both = this.who === 'both', v = new THREE.Vector3(), H = both ? Math.max(...this.chars.map((q) => q.h.p.head.y * q.scale)) : P.head.y; let tgt, dir, d;
    if (k === 'face') { tgt = v.copy(P.head).add(new THREE.Vector3(x, 0.09, 0)); dir = new THREE.Vector3(0.22, 0.03, 1).applyQuaternion(c.h.q.head); d = this.dist(0.5, 0.42); }
    else if (k === 'act') { tgt = new THREE.Vector3(x, H * 0.72, 0); dir = new THREE.Vector3(0.16, 0.08, 1); d = this.dist(2.9 * (H / 1.5), 2.2); }
    else if (k === 'hand') { tgt = v.copy(P.leftHand).add(new THREE.Vector3(x, -0.04, 0)); dir = new THREE.Vector3(0.35, 0.25, 1); d = this.dist(0.42, 0.42); }
    else if (k === 'head') { const o = c.club.getObjectByName('head'); tgt = o.getWorldPosition(v.clone()); tgt.y += 0.04; dir = new THREE.Vector3(0.7, 0.6, 1); d = this.dist(0.34, 0.34); }
    else { const n = this.chars.length; tgt = new THREE.Vector3(both ? 0 : x + (sw ? 0.05 : 0.08), H * (sw ? 0.64 : 0.585), sw ? 0.25 : 0.05); dir = { front: [0.12, 0.07, 1], side: sw ? [-1, 0.1, 0.02] : [1, 0.08, 0.1], back: [-0.15, 0.1, -1] }[k]; dir = new THREE.Vector3(...dir); d = this.dist((sw ? 2.6 : 2.15) * (H / 1.5), both ? n * (sw ? 2.8 : 1.02) + 0.2 : sw ? 2.3 : 1.2); }
    const to = { p: tgt.clone().addScaledVector(dir.normalize(), d), t: tgt.clone() }; if (now) { this.cam.position.copy(to.p); this.ctl.target.copy(to.t); } else this.fly = to;
  }
  frame() {
    const n = performance.now(), dt = Math.min(0.05, (n - this.clock) / 1000); this.clock = n; if (this.busy) return; if (this.rig) { this.rig.render(); return; }
    if (this.mode === 'swing' && this.playing) { this.t += dt * this.speed; if (this.t >= this.dur + (this.loop ? 0.5 : 0)) { if (this.loop) this.t = 0; else { this.t = this.dur; this.playing = false; } } this.ui.upd(); }
    if (this.playlist?.length && this.mode === 'idle' && !this.active.act) { const k = this.playlist.shift(); this.active.emote(k, { lv: 2, delay: 0.25 }); this.ui.acting(k); }
    for (const c of this.chars) { if (!c.root.visible) { if (c.sk) c.sk.visible = false; continue; } if (c.sk) c.sk.visible = true; c.t = Math.min(this.t, c.duration); c.update(this.mode === 'swing' ? (this.playing ? dt * this.speed : dt * 0.5) : dt); this.props(c); }
    $('info').textContent = this.mode === 'swing' ? `${CLUBS[this.club].label}\n${this.active.phase}` : '';
    if (this.fly) { const k = 1 - Math.pow(0.0015, dt * 1.6); this.cam.position.lerp(this.fly.p, k); this.ctl.target.lerp(this.fly.t, k); if (this.cam.position.distanceTo(this.fly.p) < 0.004) this.fly = null; }
    this.ctl.update(); this.renderer.render(this.stage.scene, this.cam);
  }
  props(c) { // ボールとティー
    const sw = this.mode === 'swing', { ball, tee } = c.props, S = c.sw.setup(this.club, CLUBS[this.club]), sp = S.spec, ti = c.sw.impact(this.club, sp), b = S.ball, u = c.t - ti; ball.visible = sw; tee.visible = sw && sp.tee > 0; if (!sw) return;
    ball.scale.setScalar(1 / c.scale); ball.position.set(b.x, sp.tee + 0.0225 / c.scale, b.z); tee.scale.y = sp.tee + 0.004; tee.position.set(b.x, (sp.tee + 0.004) / 2, b.z);
    if (u > 0) { if (sp.clip === 'putt') ball.position.x += Math.min(1.9, 1.9 * (1 - Math.exp(-u * 1.5))); else { ball.position.x += u * 38; ball.position.y += u * (this.club === 'iron' ? 17 : 10) - 4.9 * u * u; ball.visible = u < 1.2; } }
  }
}
const HTML = `<header><div><h1>ふわっとGOLF<small>キャラとクラブの試着室</small></h1><button id="home">タイトルへ</button></div><div id="who" class="seg" role="group" aria-label="表示するキャラ"></div></header>
<div id="cams" role="group" aria-label="視点"></div><div id="info" aria-live="polite"></div>
<section id="panel"><button id="fold" aria-label="パネルを開閉"></button><nav id="tabs" role="tablist"></nav><div id="body"></div></section>`;
export async function openStudio({ loading, home }) { hook = loading; $('screen').innerHTML = HTML; $('home').onclick = home; const app = (window.app = new App()); await app.start(); return app; }
