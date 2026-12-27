// ゲームの進行: タイトル → 遊び方を選ぶ → 狙う → 打つ → 飛ぶ → … → 結果
import { LEAN } from './flora.js';
import * as THREE from 'three';
import { getGfx } from '../core/gfx.js';
import { loadClubHeads } from '../core/loader.js';
import { Roster, makeCharacter } from '../core/roster.js';
import { CLUBS } from '../core/clubspec.js';
import { save } from '../core/save.js';
import { clamp, lerp } from '../core/math.js';
import { RIVALS } from './data/rivals.js';
import { COURSES, RANGE, PLANS, courseOf } from './data/courses.js';
import { CLUB, CLUB_LIST, BAG_MAX } from './data/clubs.js';
import { effect, levelOf, GEAR } from './data/gear.js';
import { Terrain, S, LABEL } from './terrain.js';
import { Sim, YD, DT, R, speedFor } from './physics.js';
import { shoot, dist, puttRange, windFix, powerFor, clubBySim, clubByDistance, aimPoint, cpuShot, lieOf } from './shot.js';
import { World } from './world.js';
import { Fx, Ribbon, AimLine, SlopeDots } from './fx.js';
import { Control, STYLES } from './controls.js';
import { makeHud, SCORE } from './hud.js';
import { play, unlock, music, birds, ambient, setAudio, stopAudio } from './audio.js';
import { Caddie } from './caddie.js';
import { CADDIE_LOOK } from './data/caddielook.js';
import { TOURS, tourOf, board } from './data/tours.js';
import { THEMES } from './data/themes.js';
import { HomeSet } from './homeset.js';
import { makeMascot } from '../core/mascot.js';
export const MODES = {
  easy: { label: '初心者', lead: 'まかせて楽しく', list: ['クラブを自動で選ぶ', '風の分を自動で直す', '落ちる所と弾道が見える', 'ゲージに目安の印が出る', 'タイミングが広め'], width: 2, rate: 0.72 },
  assist: { label: 'アシストあり', lead: 'ふつうの遊び方', list: ['フルパワーの弾道線だけ見える', '線は無風のとき。風は自分で読む'], width: 1, rate: 1 },
  pro: { label: 'アシストなし', lead: '全部自分で', list: ['弾道線なし', '風・高低差・距離を自分で読む'], width: 1, rate: 1.08 },
};
const V = (x, y, z) => new THREE.Vector3(x, y, z), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

class Game {
  async start({ loading, studio }) {
    const G = getGfx(); this.r = G.r; this.canvas = G.canvas; this.studio = studio; this.off = new AbortController(); this.cam = new THREE.PerspectiveCamera(45, 1, 0.12, 1800); this.look = V(0, 0, 0); this.shake = 0; this.pr = Math.min(devicePixelRatio, 2);
    this.set = { mode: null, style: 'click', char: 'mina', se: true, bgm: true, env: true, voice: true, caddie: true, cad: 'koharu', ...save.get('set/game', {}) }; if (!STYLES[this.set.style]) this.set.style = 'click'; setAudio(this.set); this.roster = new Roster();
    loading('コースを作っています…', 0.05); await new Promise((r) => setTimeout(r, 30)); this.course = courseOf(save.get('set/plan', {})?.course); for (const c of this.bag) if (!c.putter) speedFor(c, 1); this.build(this.course.holes[0]);
    this.ctl = new Control({ fire: (p, e, n) => this.fire(p, e, n), tick: (k) => play(k ? 'set' : 'tap') }); this.hud = makeHud(this); this.cad = new Caddie(this); this.phase = 'load'; const e = this.roster.find(this.set.char); await this.setChar(e, (k) => loading('キャラを読み込んでいます…', 0.2 + 0.75 * k));
    this.title(); this.setCaddie(this.set.cad); this.input(); this.layout(); this.clock = performance.now(); try { await this.r.compileAsync(this.scene, this.cam); } catch { /* 先に準備できなくても描画時に作られる */ } this.unsave = save.on((k) => { if (k.some((q) => q.startsWith('char/')) && this.hud.sheet === 'chars') this.hud.chars(); this.hud.sync(); }); this.r.setAnimationLoop(() => this.frame());
  }
  close() { this.r.setAnimationLoop(null); this.off.abort(); this.unsave?.(); stopAudio(); this.home?.dispose(); this.cb?.dispose(); this.ch?.dispose(); this.W?.dispose(); if (window.app === this) window.app = null; }
  keep(o) { Object.assign(this.set, o); save.set('set/game', this.set); setAudio(this.set); this.applyMode(); }
  applyMode() { const m = MODES[this.set.mode] || MODES.assist; this.ctl.style = this.set.style; this.ctl.width = m.width * this.eff.width * (CLUB[this.club]?.width ?? 1); this.ctl.rate = m.rate; if (this.phase === 'aim') this.aim(); this.hud?.controls(); }
  get eff() { return effect(save.get('equip', {})); }
  async setChar(e, on) { const heads = (this.heads ??= (await loadClubHeads()).heads); let c; try { c = await makeCharacter(e, heads, on); } catch (x) { console.error(x); this.hud.toast(x.message); if (this.ch) return false; e = this.roster.find('mina'); c = await makeCharacter(e, heads, on); } if (this.ch) this.ch.dispose(); this.ch = c; this.who = e; this.scene.add(c.root); this.shown = null; this.setModel(); c.mode = this.phase === 'title' ? 'idle' : 'swing'; this.stand(); return true; }
  // キャディ。最初の画面では、となりに立つ
  async setCaddie(id, say) { this.cad.pick(id); this.keep({ cad: this.cad.who.id }); const k = this.cad.who; if (say) this.cad.say('hello', { rank: 9 }); if (this.cbId === k.id) { this.cb?.cheer?.(); return; } this.cbId = k.id; let c = null; try { c = CADDIE_LOOK[k.id] ? await makeCharacter({ id: 'cad_' + k.id, kind: 'studio', name: k.name, ...CADDIE_LOOK[k.id] }, this.heads) : await makeMascot(k.id); } catch (x) { console.error(x); } if (this.cbId !== k.id) { c?.dispose(); return; } this.cb?.dispose(); this.cb = c; if (c) { c.setClub?.('iron'); if ('mode' in c || c.setClub) c.mode = 'idle'; c.root.traverse((o) => { if (o.isMesh) o.receiveShadow = false; }); this.placeCaddie(); if (say) c.cheer?.(); } }
  placeCaddie() { const c = this.cb; if (!c) return; const on = this.phase === 'title'; if (!on) { c.root.removeFromParent(); return; } this.scene.add(c.root); const x = this.pos.x + 0.6, z = this.pos.z - 1.42; c.root.position.set(x, this.T.height(x, z), z); c.root.rotation.y = 0.62; }
  // ── 配置 ──
  ballAt(p) { const y = this.T.height(p.x, p.z), tee = this.T.surface(p.x, p.z) === S.TEE; this.pos = { x: p.x, y: y + R + (tee ? 0.03 : 0), z: p.z }; this.W.ball.position.set(this.pos.x, this.pos.y, this.pos.z); this.W.ball.visible = true; }
  setModel() { const c = CLUB[this.club || '1w'], k = c.id; if (this.shown === k || !this.ch) return; this.shown = k; this.ch.setClub(c.model, c.colors); }
  stand() { // キャラをボールの横に立たせる
    const c = this.ch; if (!c) return; const b = c.ball, k = c.scale, a = -(this.dir || 0), co = Math.cos(a), s = Math.sin(a), bx = b.x * k, bz = b.z * k; c.root.rotation.y = a; c.root.position.set(this.pos.x - (bx * co + bz * s), this.T.height(this.pos.x, this.pos.z) + 0.004, this.pos.z - (-bx * s + bz * co));
    const sp = c.spec, onTee = this.T.surface(this.pos.x, this.pos.z) === S.TEE, th = onTee && !CLUB[this.club || '1w'].putter ? Math.max(sp.tee * k, 0.012) : 0, y = this.T.height(this.pos.x, this.pos.z); this.W.tee.visible = th > 0 && !this.flying; this.W.tee.scale.y = th + 0.004; this.W.tee.position.set(this.pos.x, y + th / 2, this.pos.z); if (!this.flying) { this.pos.y = y + th + R; this.W.ball.position.y = this.pos.y; }
  }
  newWind() { const [a, b] = this.hole.wind, v = a + Math.random() * (b - a), t = Math.random() * 6.283; this.wind = [Math.cos(t) * v, Math.sin(t) * v]; this.W.setWind(this.wind); }
  // ── タイトルと開始 ──
  async showHole(course) { if (this.busy) return; const h = course.holes[0]; this.course = course; if (this.hole !== h) await this.open(h, course.name + 'へ…'); this.title(true); }
  title(keep) { if (this.phase !== 'load' && !keep && this.hole !== this.course.holes[0]) { if (this.course === RANGE) this.course = courseOf(this.hud.plan.course); this.hud.cover('クラブハウスへ…'); this.phase = 'title'; this.hud.play(); return this.showHole(this.course); } this.phase = 'title'; this.cad.stop(); this.rm.visible = false; this.rv = null; this.calm(); this.flying = false; this.ballAt({ x: this.hole.tee.x, z: this.hole.tee.z }); this.dir = 0; this.club = '1w'; this.setModel(); this.ch.mode = 'idle'; this.stand(); this.aimLine.show(false); this.arc.show = false; this.dots.m.visible = false; this.trail.pts = []; this.W.ball.visible = false; this.W.tee.visible = false; this.W.flag.visible = true; this.home ??= new HomeSet(this.scene, this.T, this.hole.tee, this.course.name); this.placeCaddie(); this.hud.title(); this.camNow = true; }
  // ── ラウンド ── plan: { kind: 'one'|'range'|PLANS の名前, no: 1 ホールのときの番号, rival: ライバルの id, match: マッチプレーか }
  begin(mode, style, plan = this.plan || { kind: 'one', no: 1 }) {
    this.keep({ mode, style }); this.plan = plan; const range = plan.kind === 'range'; this.round = { kind: plan.kind, course: courseOf(plan.course).id, tour: plan.tour ? { id: plan.tour, seed: (Math.random() * 1e6) | 0 } : null, holes: range ? [0] : plan.kind === 'one' ? [plan.no] : PLANS[plan.kind].holes, i: 0, scores: [], rs: [], rival: (!range && !plan.tour && plan.rival) || null, match: !!plan.match }; return this.play();
  }
  resume() { const r = save.get('round/now'); if (!this.saved) return; this.round = JSON.parse(JSON.stringify(r)); this.plan = { kind: r.kind, course: r.course, tour: r.tour?.id, rival: r.rival, match: r.match }; return this.play(); }
  get saved() { const r = save.get('round/now'); return r && PLANS[r.kind] && (!r.tour || tourOf(r.tour.id)) && Array.isArray(r.scores) && Array.isArray(r.holes) && r.i < r.holes.length && r.scores.length === r.i ? r : null; }
  async play() {
    const q = this.round, course = q.kind === 'range' ? RANGE : courseOf(q.course), hole = course.holes.find((h) => h.no === q.holes[q.i]); this.course = course; this.home?.dispose(); this.home = null; this.cb?.root.removeFromParent(); if (PLANS[q.kind]) save.set('round/now', q); if (this.hole !== hole) await this.open(hole);
    this.strokes = 0; this.nices = 0; this.bonus = 0; this.calm(); this.place = null; this.pin = this.hole.pins[(Math.random() * this.hole.pins.length) | 0]; this.W.setPin(this.pin); this.newWind(); this.ballAt({ x: this.hole.tee.x, z: this.hole.tee.z }); music(q.kind === 'range' ? 'relax' : q.rival || q.tour ? 'rival' : hole.no > 9 ? 'back' : 'front'); birds(true, THEMES[course.theme].birds); const r = RIVALS.find((k) => k.id === q.rival); this.rv = r ? { r, n: 0, done: false, log: [{ n: 0, ...this.pos }] } : null; this.rm.visible = false; if (r) this.rm.material.color.set(r.color);
    this.phase = 'intro'; this.t = 0; this.hud.play(); this.hud.banner(q.kind === 'range' ? '練習場' : `${this.hole.no}番 ${this.hole.name}`, q.kind === 'range' ? '何度でも打てます。置く場所はメニューで変えられます' : `PAR ${this.hole.par}　${Math.round(dist(this.pos, this.P) / YD)}ヤード`); this.ch.mode = 'swing'; this.ch.t = 0; this.face(); this.stand(); this.cad.stop(); const first = !q.scores.length; this.cad.say(q.kind === 'range' ? 'range' : first ? 'hello' : 'par' + hole.par, { delay: 0.6 }); if (first && hole.no) this.cad.say('par' + hole.par, { keep: true });
  }
  async open(hole, msg) { // ホールの切り替え
    this.busy = true; this.hud.cover(msg || (hole.no ? `${hole.no}番ホールへ…` : '練習場へ…')); await new Promise((r) => setTimeout(r, 60)); this.build(hole); this.hud.newHole(); try { await this.r.compileAsync(this.scene, this.cam); } catch { /* 描画時に作られる */ } this.busy = false; this.camNow = true; this.clock = performance.now(); this.hud.cover('');
  }
  build(hole) {
    this.home?.dispose(); this.home = null; this.cb?.root.removeFromParent(); this.ch?.root.removeFromParent(); this.W?.dispose(); this.hole = hole; this.T = new Terrain(hole); this.W = new World(this.T, getGfx().env); this.scene = this.W.scene; this.fx = new Fx(this.scene, this.T); this.trail = new Ribbon(this.scene, 240, { w: 0.0034, fade: true, opacity: 0.85 }); this.arc = new Ribbon(this.scene, 200, { color: '#5fe0ff', w: 0.0026, opacity: 0.8, dash: true }); this.aimLine = new AimLine(this.scene, this.T); this.dots = new SlopeDots(this.scene, this.T);
    { const g = new THREE.Group(), mk = (r0, r1, c, y) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: c, transparent: true, depthTest: false })); m.renderOrder = 5; m.position.y = y; g.add(m); }; mk(0.62, 1, '#ffffff', 0); mk(0.7, 0.92, '#1f8bff', 0.001); mk(0.0, 0.2, '#1f8bff', 0.001); g.visible = false; this.gm = g; this.scene.add(g); }
    this.rm = new THREE.Mesh(new THREE.SphereGeometry(0.0225, 16, 12), new THREE.MeshBasicMaterial({ color: '#ffffff' })); this.rm.visible = false; this.scene.add(this.rm); if (this.ch) this.scene.add(this.ch.root); this.pin = hole.pins[0]; this.W.setPin(this.pin); this.newWind(); this.ballAt({ x: hole.tee.x, z: hole.tee.z }); this.paintBall();
    if (!hole.no) for (const yd of [50, 100, 150, 200]) { const x = yd * YD, z = this.T.cz(x) + (yd % 100 ? -1 : 1) * (10 + x * 0.05), c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#1f74ff'; g.beginPath(); g.roundRect(4, 4, 248, 120, 26); g.fill(); g.fillStyle = '#fff'; g.font = '900 86px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(yd), 128, 68); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, fog: false })); const w = 2.6 + yd / 36; m.scale.set(w, w / 2, 1); m.position.set(x, this.T.height(x, z) + w * 0.3, z); this.scene.add(m); }
  }
  paintBall() { const b = GEAR.ball.find((q) => q.id === (save.get('equip', {}) || {}).ball), c = b?.color || '#ffffff', m = this.W.ball.material; m.color.set(c); m.emissive.set(c); }
  face() { const a = aimPoint(this.T, this.pos, this.P); this.dir = Math.atan2(a.z - this.pos.z, a.x - this.pos.x); }
  // 練習場: 球を置く場所
  put(k) { const T = this.T, h = this.hole, x = this.pin[0] - 92; let p = null; if (k === 'app') p = { x, z: T.cz(x) }; else if (k === 'sand') p = { x: h.bunkers[0][0], z: h.bunkers[0][1] }; else if (k === 'putt') { const a = Math.random() * 6.283, d = 3.5 + Math.random() * 4; p = { x: this.pin[0] + Math.cos(a) * d, z: this.pin[1] + Math.sin(a) * d }; } this.placeKind = k; this.place = p; this.again(); }
  again() { this.strokes = 0; if (this.placeKind === 'putt' && this.b?.holed) { this.b = null; return this.put('putt'); } this.ballAt(this.place || { x: 0, z: 0 }); this.W.flag.visible = true; this.ready(); }
  // ライバル: 演出の合間に 1 打ずつ計算しておき、こちらの打数に合わせて見せる
  rivalStep() { const v = this.rv, f = v.log.at(-1), q = cpuShot(this.T, this.wind, f, this.P, v.r, Math.random); v.n++; const b = q.b; if (b.holed) { v.done = true; v.log.push({ n: v.n, holed: true, x: this.pin[0], y: f.y, z: this.pin[1] }); } else if (b.end === S.WATER || b.end === S.OB) { v.n++; v.log.push({ ...f, n: v.n }); } else v.log.push({ n: v.n, x: b.x, y: b.y, z: b.z }); if (v.n >= this.hole.par * 2 + 2) { v.n = this.hole.par * 2 + 2; v.done = true; } }
  rivalMark() { const q = this.rivalNow, on = !!q && !q.holed && this.strokes > 0 && ['aim', 'swing', 'flight', 'settle'].includes(this.phase); this.rm.visible = on; if (on) { this.rm.position.set(q.x, q.y, q.z); this.rm.scale.setScalar(Math.max(1, (this.cam.position.distanceTo(this.rm.position) / 4) * (this.cam.fov / 45))); } }
  get rivalNow() { const v = this.rv; return v ? v.log[Math.min(this.strokes, v.log.length - 1)] : null; }
  get P() { return { x: this.pin[0], z: this.pin[1] }; }
  get remain() { return dist(this.pos, this.P); }
  get climb() { return this.T.height(...this.pin) - (this.pos.y - R); }
  // ── 狙う ──
  ready() { // 次の 1 打の準備
    this.calm(); this.phase = 'aim'; this.flying = false; this.top = false; this.goal = null; this.ctl.reset(); this.spin = [0, 0]; this.face(); this.lie = this.T.surface(this.pos.x, this.pos.z); this.trail.pts = []; this.fix = 0; this.W.lawn.place(this.pos, this.dir);
    this.club = this.set.mode === 'easy' ? clubBySim(this.T, this.wind, this.pos, this.P, this.dir, this.eff).club : clubByDistance(this.T, this.pos, this.P); if (this.club === 'pt') this.club = this.bag.find((c) => c.putter).id; this.setModel(); this.ch.mode = 'swing'; this.ch.t = 0; this.ch.warp = true; this.camNow = true; this.aim(); this.hud.play(); this.cad.advise(); if (this.strokes) for (const t of [0, 190, 400]) setTimeout(() => this.phase === 'aim' && play('step'), t);
  }
  // バッグの中身: ふつうのクラブ全部と、持っていて入れてある特別なクラブ（遠くへ飛ぶ順）。パターは 1 本だけ
  get bag() { const out = save.get('bag', {}) || {}; let n = 0; const L = CLUB_LIST.filter((c) => !c.special || (this.owns('club', c) && out[c.id] !== 0 && n++ < BAG_MAX)), pt = L.filter((c) => c.putter).at(-1); return [...L.filter((c) => !c.putter).sort((a, b) => b.yd - a.yd), pt]; }
  buyClub(id) { const c = CLUB[id], put = (v) => save.set('bag', { ...save.get('bag', {}), ...(v && c.putter ? Object.fromEntries(CLUB_LIST.filter((q) => q.special && q.putter).map((q) => [q.id, 0])) : {}), [id]: v }), full = () => this.bag.filter((q) => q.special && !(c.putter && q.putter)).length >= BAG_MAX; // パターを入れると、前の特別なパターは出る
    if (!this.owns('club', c)) { if (!this.pay(c.price, `own/club.${id}`)) return; play('buy'); if (this.bag.filter((q) => q.special).length > BAG_MAX || (full() && !this.bag.includes(c))) { put(0); this.hud.toast(`バッグがいっぱいです（特別なクラブは${BAG_MAX}本まで）`); } else put(1); return; }
    if (this.bag.includes(c)) return put(0); if (full()) { play('no'); return this.hud.toast(`バッグがいっぱいです。どれかを出してください（特別なクラブは${BAG_MAX}本まで）`); } put(1); if (!c.putter) speedFor(c, 1); }
  get putting() { return !!CLUB[this.club].putter; }
  shotOf(o) { return { club: this.club, dir: this.dir, power: 1, err: 0, top: this.spin[1], curve: this.spin[0], range: this.range, ...o }; }
  aim() { // 向きやクラブが変わるたびに、線と目安を作り直す
    const T = this.T, pin = this.P, easy = this.set.mode === 'easy', putt = this.putting; this.range = puttRange(this.remain); this.stand(); this.fix = 0; this.ctl.mark = null; const from = { ...this.pos }, sim = (w) => new Sim(T, { wind: w });
    const goalDir = Math.atan2(pin.z - from.z, pin.x - from.x), full = this.shotOf({}); let mark = 1; this.ctl.width = (MODES[this.set.mode] || MODES.assist).width * this.eff.width * (CLUB[this.club].width ?? 1);
    if (easy) { if (!putt) this.fix = windFix(T, this.wind, null, from, full, this.eff); const near = Math.abs(wrap(this.dir - goalDir)) < 0.6; mark = near ? powerFor(T, this.wind, from, { ...full, dir: this.dir + this.fix }, pin, this.eff) : 1; if (!putt && mark < 1) this.fix = windFix(T, this.wind, null, from, { ...full, power: mark }, this.eff);
      if (!putt && mark === 1) { const b = sim(this.wind).run(shoot(T, from, { ...full, dir: this.dir + this.fix }, this.eff)); if (b.end === S.WATER || b.end === S.OB) for (const p of [0.92, 0.84, 0.76, 0.68]) { const q = sim(this.wind).run(shoot(T, from, { ...full, power: p, dir: this.dir + this.fix }, this.eff)); if (q.end !== S.WATER && q.end !== S.OB) { mark = p; break; } } } this.ctl.mark = mark; }
    const path = [], b = sim(easy ? this.wind : [0, 0]).run(shoot(T, from, { ...full, power: easy ? mark : 1, dir: this.dir + this.fix }, this.eff), path, 4, putt ? null : 'land'), end = b.land || b;
    this.arc.show = !putt && this.set.mode !== 'pro'; this.arc.set(path); const len = putt ? Math.min(this.remain * 1.05, this.range * YD) : this.set.mode === 'pro' ? this.reach * YD : dist(from, end); this.aimLine.set(from, this.dir, len); this.aimLine.show(true); this.aimLine.land(easy && !putt ? end : null);
    if (putt && CLUB[this.club].guide) { const g = [], q = powerFor(T, [0, 0], from, full, pin, this.eff); new Sim(T, { pin: this.pin }).run(shoot(T, from, { ...full, power: q }, this.eff), g, 4); this.arc.show = true; this.arc.set(g.map(([x, y, z]) => [x, y + 0.02, z])); }
    this.W.flag.visible = !(putt && this.remain < 7); this.dots.m.visible = this.lie === S.GREEN || putt; if (this.dots.m.visible) this.dots.set(from, pin); this.target = putt ? pin : end; const key = [this.club, this.pos.x, this.pos.z, this.spin[1]].join(); if (this.realKey !== key) { this.realKey = key; this.real = putt || this.set.mode === 'pro' ? null : this.flatYards(goalDir); } this.hud.update();
  }
  // いまの場所（ラフなど）と道具で、100% のときに出る距離（ヤード）
  get reach() { return this.reachOf(CLUB[this.club]); }
  reachOf(c) { return c.putter ? this.range : c.yd * lieOf(this.T, this.pos, c, this.eff) * this.eff.power; }
  // 高低差を入れると、平らな所の何ヤード分か（無風）
  flatYards(dir) { const s = { ...this.shotOf({}), dir, top: 0, curve: 0 }, p = powerFor(this.T, [0, 0], this.pos, s, this.P, this.eff); if (p < 1) return p * this.reach; const b = new Sim(this.T).run(shoot(this.T, this.pos, s, this.eff)), d = b.land ? dist(this.pos, b.land) / YD + CLUB[this.club].yd * 0.06 : this.reach; return this.remain / YD + (this.reach - d); }
  turn(d) { if (this.phase !== 'aim' || this.ctl.active) return; this.dir = wrap(this.dir + d); this.goal = null; this.aimDirty = true; }
  pick(d) { if (this.phase !== 'aim' || this.ctl.active) return; const L = this.bag, i = L.findIndex((c) => c.id === this.club); this.club = L[(i + d + L.length) % L.length].id; this.setModel(); this.ch.warp = true; play('tick'); this.aim(); this.hud.showClub(CLUB[this.club]); }
  useClub(id) { if (this.phase !== 'aim' || this.ctl.active || id === this.club) return; this.club = id; this.setModel(); this.ch.warp = true; play('tick'); this.aim(); this.hud.showClub(CLUB[id]); }
  setSpin(x, y) { this.spin = [x, y]; this.aimDirty = true; }
  // ── 打つ ──
  fire(power, err, nice) {
    this.hud.showClub(null);
    const c = CLUB[this.club], sp = c.model, k = this.ch.sw.setup(sp, CLUBS[sp]).tracks.keys; this.phase = 'swing'; this.shot = { power, err, nice }; this.flagOut = this.putting; this.impT = this.ch.sw.impact(sp, this.ch.spec); this.topT = Math.max(...k.filter((q) => q.t < this.impT && /トップ/.test(q.n)).map((q) => q.t), 0) || this.impT * 0.6; this.ch.t = Math.max(this.ch.t, this.topT * 0.72); if (this.ch.t < this.topT * 0.75) this.ch.t = this.topT * 0.75; this.whooshed = false; this.hud.play(); this.aimLine.show(false); this.arc.show = false;
  }
  strike() { // 当たった瞬間
    const { power, err, nice } = this.shot, c = CLUB[this.club]; if (this.aimDirty) this.aim(); this.strokes++; this.from = { ...this.pos }; this.sim = new Sim(this.T, { wind: this.wind, pin: this.pin }); const putt = c.putter; if (nice && (power > 0.2 || putt)) { this.nices++; if (c.coin && this.round.kind !== 'range') { this.bonus += c.coin; play('coin'); } }
    this.b = shoot(this.T, this.pos, this.shotOf({ power, err, dir: this.dir + this.fix }), this.eff); this.acc = 0; this.flying = true; this.phase = 'flight'; this.ft = 0; this.dry = { ...this.pos }; this.trail.pts = []; this.trail.u.c.value.set(nice ? c.fx?.[0] || '#ffd23c' : '#8fe3ff'); this.W.flag.visible = !putt || this.remain >= 7; this.dots.m.visible = false; this.W.tee.visible = false; this.landed = false; this.slow = nice && !putt && power > 0.75 ? 0.16 : 0; this.shake = putt ? 0 : 0.25 + 0.5 * power * (nice ? 1 : 0.5);
    const p = this.W.ball.position, s = this.lie; if (c.sound) play(c.sound, 0.45 + 0.55 * power); if (putt) play('putt', power); else { if (c.sound !== 'fuwa' || s === S.SAND) play(s === S.SAND ? 'sandhit' : c.wood || c.model === 'driver' ? 'driver' : 'iron', 0.45 + 0.55 * power); const d = V(Math.cos(this.dir), 0, Math.sin(this.dir)); if (s === S.SAND) this.fx.burst(p, { n: 46, colors: ['#ffe9b8', '#f0cf8c'], v: 3.4, up: 1.3, size: 0.07, life: 0.8, dx: d.x * 2.5, dz: d.z * 2.5, g: 9 }); else if (s !== S.TEE) this.fx.burst(p, { n: 22, colors: ['#5fbf3f', '#3f8f2f', '#8a5f3a'], v: 2.6, up: 1.2, size: 0.05, life: 0.7, dx: d.x * 2.4, dz: d.z * 2.4, g: 9, shape: 2 });
      if (nice) { play('nice'); this.fx.burst(p, { n: 34, colors: c.fx || ['#fff6b0', '#ffd23c', '#ff8fc0', '#8fe3ff'], v: 5, up: 0.8, size: 0.16, life: 0.6, g: 0, shape: 1, drag: 3 }); this.fx.ring(p, '#fff2a0', 1.5, 0.4); this.fx.ring(p, '#ffffff', 2.3, 0.5); } else this.fx.ring(p, '#ffffff', 0.9, 0.35); }
    this.hud.shot(nice ? (putt ? 'ナイスタッチ!' : power > 0.985 ? 'ふわっと会心!' : 'ナイスショット!') : Math.abs(err) > 0.6 ? (err > 0 ? '右へ…!' : '左へ…!') : '', nice); this.cad.hit(nice, power, err, putt);
  }
  flight(dt) {
    const b = this.b; this.ft += dt; this.acc += dt; const ball = this.W.ball; let n = 0; while (this.acc >= DT && !b.stop && n++ < 14) { this.acc -= DT; const ox = b.x, oz = b.z; this.sim.step(b); for (const e of b.events) this.event(e, b); if (!b.stop && !b.air) { const s = this.T.surface(b.x, b.z); if (s !== S.OB && s !== S.WATER) this.dry = { x: b.x, z: b.z }; } else if (b.air) { const s = this.T.surface(ox, oz); if (s !== S.OB && s !== S.WATER) this.dry = { x: ox, z: oz }; } }
    const v = Math.hypot(b.vx, b.vy, b.vz); ball.rotation.z -= v * dt * 8 * Math.cos(this.dir); ball.rotation.x += v * dt * 8 * Math.sin(this.dir); ball.position.set(b.x, b.y, b.z); if (!b.stop && (b.air || v > 1)) this.trail.push(b.x, b.y, b.z); this.hud.fly(dist(this.from, b) / YD, Math.max(0, b.y - this.from.y));
    if (b.stop) this.settle();
  }
  event(e, b) {
    if (e.k === 'bounce') { play('bounce', e.s, e.v); if (e.n < 4 && e.v > 1.2) { const col = { bunker: ['#ffe9b8', '#e9c582'], green: ['#c9f7b0', '#ffffff'], rough: ['#4fa53a', '#2f7f2a'] }[e.s] || ['#9be36f', '#ffffff']; this.fx.burst(b, { n: Math.min(38, 8 + e.v * 2.5), colors: col, v: 1 + e.v * 0.22, up: 1.1, size: 0.13, life: 0.6, g: 5, drag: 2 }); if (e.n === 0) { this.fx.ring(b, '#ffffff', 2.2 + e.v * 0.12, 0.6); this.landed = true; if (e.s === S.GREEN) { this.hud.shot('グリーンオン!', true); this.fx.ring(b, '#ffe27a', 4.5, 0.9); this.fx.burst(b, { n: 26, colors: ['#ffe27a', '#ffffff', '#9ff0ff'], v: 3, up: 1.6, size: 0.2, life: 0.9, g: 3, shape: 1 }); play('nice'); } } } }
    else if (e.k === 'splash') { play('splash'); this.fx.burst(b, { n: 80, colors: ['#ffffff', '#bfeeff', '#7fd6f5'], v: 4.6, up: 2.1, size: 0.2, life: 1.1, g: 11, flat: 0.35 }); this.fx.ring(b, '#ffffff', 3.5, 1); this.fx.ring(b, '#d9f6ff', 6, 1.5); }
    else if (e.k === 'skip') { play('skip'); this.fx.burst(b, { n: 34, colors: ['#ffffff', '#bfeeff', '#7fd6f5'], v: 3.2, up: 1.6, size: 0.15, life: 0.8, g: 11, flat: 0.4 }); this.fx.ring(b, '#ffffff', 2.8, 0.7); this.hud.shot('水の上ではねた!', true); }
    else if (e.k === 'leaf') { play('leaf'); this.fx.burst(b, { n: 24, colors: ['#4fae4a', '#8fd35f', '#2f7f3a'], v: 2, size: 0.2, life: 1.3, g: 2.5, shape: 2, drag: 2.5 }); }
    else if (e.k === 'wood') { play('wood'); this.hud.shot('木に当たった!', false); this.cad.say('tree', { rank: 2 }); } else if (e.k === 'flag') { play('flag'); this.hud.shot('旗に当たった!', true); } else if (e.k === 'lip') { play('lip'); this.hud.shot('おしいっ!', false); this.cad.say('lip', { rank: 3 }); }
    else if (e.k === 'cup') { play('cup'); }
  }
  // ── 喜怒哀楽 ── 球の近くや打った場所のキャラへ画面を切りかえて、アクションを見せる
  calm() { this.ch.mood = null; this.ch.calm(); this.cue = null; this.acting = false; }
  emote(kind, lv = 1, delay = 0) { const c = this.ch; c.mode = 'idle'; c.warp = true; this.base = c.root.position.y; this.acting = true; this.camNow = true; return c.emote(kind, { lv, delay }); }
  later(kind, at) { if (this.round.kind === 'range') return; this.cue = { kind, at }; this.wait = 9; }
  skip() { if ((this.phase === 'settle' && this.cue && this.t > 0.6) || (this.phase === 'holed' && this.t > 1.2)) { this.cue = null; this.wait = 0; return true; } return false; }
  settle() { // ボールが止まった
    const b = this.b; this.phase = 'settle'; this.t = 0; this.wait = 1.1; if (b.holed) { this.phase = 'holed'; this.cad.holed(this.strokes, this.hole.par, this.round.kind === 'range'); this.cheer(); const p = this.W.cup.position, d = this.strokes - this.hole.par; this.W.ball.visible = false; for (let i = d > 0 && this.round.kind !== 'range' ? 3 : 0; i < 4; i++) this.fx.burst({ x: p.x, y: p.y + 0.2, z: p.z }, { n: 45, colors: ['#ff4f86', '#ffd23c', '#4cb4ff', '#8fe36f', '#ffffff', '#b48cff'], v: 3 + i, up: 1.7, size: 0.12, life: 2.4, g: 3.2, shape: 1 + (i % 2), drag: 1.4, flat: 0.5 }); this.fx.ring(p, '#fff2a0', 2.4, 0.8); this.fx.ring(p, '#ff8fc0', 4, 1.1); play(d < 0 ? 'great' : d === 0 ? 'win' : d === 1 ? 'sad' : 'lose'); if (d <= 0) play('clap'); this.hud.big(this.round.kind === 'range' ? 'カップイン!' : this.strokes === 1 ? 'ホールインワン!!' : SCORE(d), d); return; }
    this.cad.result(b, dist(b, this.P)); const yd = Math.round(dist(this.from, b) / YD); if (b.end === S.WATER) { this.strokes++; this.hud.shot('池ポチャ… 1打罰', false); play('sad'); this.next = this.drop(); this.wait = 1.9; this.later('sad', 1.1); } else if (b.end === S.OB) { this.strokes++; this.hud.shot('OB… 1打罰で打ち直し', false); play('sad'); this.next = { ...this.from }; this.wait = 1.9; this.later('anger', 1); } else { this.next = { x: b.x, z: b.z }; this.hud.shot(`${LABEL[b.end]}　${CLUB[this.club].putter ? (dist(this.from, b)).toFixed(1) + 'm' : yd + 'ヤード'}`, false, true); if (b.end === S.GREEN && !b.putt && dist(b, this.P) < 3) this.later('fun', 1.2); }
  }
  cheer() { // カップのそばで、結果に合わせて喜怒哀楽
    const c = this.ch, g = this.W.cup.position, rx = -Math.sin(this.dir), rz = Math.cos(this.dir); c.root.position.set(g.x - rx * 0.95, this.T.height(g.x - rx * 0.95, g.z - rz * 0.95), g.z - rz * 0.95); const d = this.strokes - this.hole.par, range = this.round.kind === 'range', [k, lv] = range ? ['joy', 1] : this.strokes === 1 || d <= -2 ? ['joy', 3] : d === -1 ? ['joy', 2] : d === 0 ? ['joy', 1] : d === 1 ? ['anger', 1] : ['sad', 1]; c.mood = d <= 0 || range ? 'happy' : null; this.wait = Math.max(3, this.emote(k, lv, 0.15)); // よい結果ほど派手に
  }
  drop() { // 池に入る前の、いちばん近い陸から少し手前
    const d = this.dry, dx = this.from.x - d.x, dz = this.from.z - d.z, l = Math.hypot(dx, dz) || 1; for (let k = 2; k < l; k += 1) { const x = d.x + (dx / l) * k, z = d.z + (dz / l) * k, s = this.T.surface(x, z), g = this.T.grad(x, z); if ([S.FAIR, S.SEMI, S.ROUGH, S.TEE].includes(s) && Math.hypot(...g) < 0.35 && !(this.T.cells.get(Math.floor(x / 10) + ',' + Math.floor(z / 10)) || []).some((t) => Math.hypot(t.x - x, t.z - z) < t.r)) return { x, z }; } return { ...this.from };
  }
  after() {
    if (this.round.kind === 'range') return this.again(); if (this.phase === 'holed') return this.finish(); if (this.strokes >= this.hole.par * 2 + 2) { this.hud.shot('ギブアップ', false); return this.finish(true); } this.ballAt(this.next); this.W.flag.visible = true; this.ready();
  }
  finish(give) {
    if (give) this.emote('sad'); const q = this.round, v = this.rv; this.phase = 'result'; if (v) while (!v.done) this.rivalStep(); q.scores.push(this.strokes); if (v) q.rs.push(v.n);
    const d = this.strokes - this.hole.par, k = `${this.course.id}/${this.hole.no}`, best0 = this.best(k), xp = give ? 5 : Math.max(10, 45 - d * 10) + this.nices * 4, coin = give ? 10 : Math.max(20, 90 - d * 20) + this.nices * 5 + this.bonus, L0 = levelOf(save.sum('total').xp); save.add('total', { xp, coin, plays: 1, nices: this.nices }); if (!give) this.mark(k, this.strokes); const tot = save.sum('total');
    const left = q.holes.length - q.scores.length, over = !left || (q.match && Math.abs(this.lead) > left); if (PLANS[q.kind]) save.set('round/now', over ? null : { ...q, i: q.i + 1 });
    this.hud.result({ give, d, strokes: this.strokes, best: this.best(k), record: !give && (best0 == null || this.strokes < best0), xp, coin, L0, L: levelOf(tot.xp), coins: tot.coin, over, tour: q.tour && this.board(), rival: v && { name: v.r.name, n: v.n }, more: q.kind !== 'one' || !!v });
  }
  // トーナメントの順位表
  board() { const q = this.round, t = q.tour && tourOf(q.tour.id); return t ? board(t, q.tour.seed, q.holes, q.holes.map((n) => this.course.holes[n - 1].par), q.scores) : null; }
  tourOpen(t) { const i = TOURS.indexOf(t); return i <= 0 || (this.best('tour.' + TOURS[i - 1].id) ?? 99) <= 5; }
  mark(k, n) { const m = save.get(`best/${k}/${save.dev}`); if (!m || n < m) save.set(`best/${k}/${save.dev}`, n); }
  get lead() { const q = this.round; return q.rs.reduce((a, r, i) => a + (q.match ? Math.sign(r - q.scores[i]) : r - q.scores[i]), 0); } // 正なら勝っている
  nextHole() { this.round.i++; return this.play(); }
  total() { // ラウンドの終わり
    const q = this.round, n = q.scores.length, r = RIVALS.find((k) => k.id === q.rival), win = r ? Math.sign(this.lead) : 0, sum = q.scores.reduce((a, b) => a + b, 0), T = q.tour && tourOf(q.tour.id), L = T && this.board(), me = L?.find((x) => x.i < 0), full = PLANS[q.kind] && n === q.holes.length, k = `${this.course.id}/${q.kind}`, b0 = full ? this.best(k) : null, coin = (full ? n * 12 : 0) + (win > 0 ? r.coin * n : 0) + (T && full ? T.prize[me.rank - 1] || 0 : 0), xp = full ? n * 10 : 0; if (coin || xp) save.add('total', { coin, xp, ...(win > 0 ? { wins: 1 } : {}) }); const next = T && full && me.rank <= 5 && TOURS[TOURS.indexOf(T) + 1], opened = next && !this.tourOpen(next) ? next : null; if (full) this.mark(k, sum); if (T && full) { this.mark('tour.' + T.id, me.rank); this.emote(me.rank <= 3 ? 'joy' : me.rank <= 8 ? 'fun' : 'sad', me.rank === 1 ? 3 : 2, 0.3); } if (r) this.emote(win > 0 ? 'joy' : win < 0 ? 'sad' : 'fun', win > 0 ? 3 : 1, 0.3); this.cad.say(win > 0 || me?.rank === 1 ? 'win' : win < 0 || me?.rank > 8 ? 'lose' : 'end', { rank: 4, delay: 1.2 }); this.hud.total({ tour: T, board: L, me, opened, sum, par: this.pars(), win, r, coin, xp, full, best: full ? this.best(k) : null, record: full && (b0 == null || sum < b0) });
  }
  pars() { const q = this.round; return q.scores.reduce((a, _, i) => a + courseOf(q.course).holes[q.holes[i] - 1].par, 0); }
  // ── お店 ──
  owns(k, g) { return !g.price || !!save.get(`own/${k}.${g.id}`); }
  pay(n, key) { if ((save.sum('total').coin || 0) < n) { this.hud.toast(`コインがあと${n - (save.sum('total').coin || 0)}足りません`); play('no'); return false; } save.add('total', { coin: -n }); save.set(key, 1); return true; }
  buy(k, id) { const g = GEAR[k].find((q) => q.id === id); if (!g) return; if (!this.owns(k, g)) { if (!this.pay(g.price, `own/${k}.${id}`)) return; play('buy'); } save.set('equip', { ...save.get('equip', {}), [k]: id }); this.paintBall(); this.applyMode(); }
  best(k) { const a = save.list(`best/${k}/`).map((q) => q[1]).filter(Number.isFinite); return a.length ? Math.min(...a) : null; }
  // ── カメラ ──
  camera(dt) {
    const c = this.cam, T = this.T, port = innerHeight > innerWidth, f = V(Math.cos(this.dir), 0, Math.sin(this.dir)), rt = V(-f.z, 0, f.x), B = this.W.ball.position; let p, l, k = 4, fov = port ? 58 : 42;
    if (this.phase === 'title') { const a = -0.42 + Math.sin(this.ct * 0.16) * 0.12, q = this.ch.root.position, h = this.ch.h.p.head.y * this.ch.scale, d = port ? 5.6 : 4.8; fov = port ? 46 : 40; const s = V(Math.sin(a + 1.3), 0, -Math.cos(a + 1.3)); p = V(q.x + Math.cos(a + 1.3) * d, q.y + h * 0.86, q.z + Math.sin(a + 1.3) * d).addScaledVector(s, port ? 0.42 : 0); l = V(q.x, q.y + h * (port ? 0.42 : 0.74), q.z).addScaledVector(s, port ? 0.42 : -0.55); if (this.hud.sheet === 'caddies' && this.cb) { const c = this.cb.root.position, H = this.cb.height || this.cb.h.p.head.y * this.cb.scale, D = port ? 6.4 : 4.4; p = V(c.x + Math.sin(0.62) * D, c.y + H * 0.62, c.z + Math.cos(0.62) * D); l = V(c.x, c.y + H * 0.5 - (port ? 1.35 : 0), c.z); if (!port) l.addScaledVector(V(Math.cos(0.62), 0, -Math.sin(0.62)), 0.8); } }
    else if (this.phase === 'intro') { const u = clamp(this.t / 4.6, 0, 1), e = u * u * (3 - 2 * u), g = this.P, x = lerp(g.x + 26, this.pos.x - 6, e), z = lerp(g.z + 16, this.pos.z + 1, e); p = V(x, Math.max(T.height(clamp(x, T.x0, T.x1), clamp(z, T.z0, T.z1)) + lerp(9, 3, e), lerp(T.height(g.x, g.z) + 11, this.pos.y + 3, e)) + Math.sin(u * 3.14) * 17, z); l = V(lerp(g.x, this.pos.x + 60, e), lerp(T.height(g.x, g.z), this.pos.y - 3, e), lerp(g.z, this.pos.z + 2, e)); k = this.t < 0.05 ? 99 : 6; }
    else if (this.phase === 'aim' || this.phase === 'swing') {
      if (this.top) { fov = 42; const g = this.target || this.P, m = this.tv ? V(this.tv.x, 0, this.tv.z) : V((this.pos.x + g.x) / 2, 0, (this.pos.z + g.z) / 2), d = this.tv ? this.tv.d : dist(this.pos, g) + 24, tn = Math.tan((fov * Math.PI) / 360), need = Math.max(d / 2 / tn * (port ? 1.35 : 1.45), (22 / tn) / Math.min(1, innerWidth / innerHeight)); const my = T.height(clamp(m.x, T.x0, T.x1), clamp(m.z, T.z0, T.z1)), tl = this.tilt; const F = this.tv ? V(Math.cos(this.tv.a), 0, Math.sin(this.tv.a)) : f; p = V(m.x - F.x * need * tl, my + need, m.z - F.z * need * tl); l = V(m.x, my, m.z).addScaledVector(F, port ? -d * 0.06 : -d * 0.1); this.topNeed = need; }
      else { const pt = this.putting, h = this.ch.h.p.head.y * this.ch.scale, R0 = this.remain, back = pt ? 2.7 + Math.min(R0, 14) * 0.1 : port ? 5.3 : 5, up = pt ? 1.55 + Math.min(R0, 14) * 0.05 : h * 1.18; p = V(this.pos.x, this.pos.y + up, this.pos.z).addScaledVector(f, -back).addScaledVector(rt, pt ? 0.42 - (port ? 0.5 : 0) : port ? -0.34 : 0.1); const far = pt ? clamp(R0 * 0.62, 1.4, 9) : 30; l = V(this.pos.x, 0, this.pos.z).addScaledVector(f, far); const hy = T.height(clamp(l.x, T.x0, T.x1), clamp(l.z, T.z0, T.z1)), pg = T.height(...this.pin); l.y = pt ? hy - 0.1 - (port ? 0.35 : 0.1) - (this.set.style === 'pull' ? 0.09 * far + 0.3 : 0) : this.pos.y + 1.1 + clamp((pg - this.pos.y) / Math.max(40, R0), -0.13, 0.13) * 30 * 0.8 - (port ? 4.2 : 5.6) - (this.set.style === 'pull' ? (port ? 5.2 : 4.4) : 0); k = 9; }
    } else if (this.phase === 'settle' && this.acting) { this.cheerCam(p = V(0, 0, 0), l = V(0, 0, 0), port, this.t - this.actAt); k = 3; }
    else if (this.phase === 'flight' || this.phase === 'settle') {
      const b = this.b, putt = b.putt, v = Math.hypot(b.vx, b.vz); if (putt) { const g = V(this.pin[0], T.height(...this.pin), this.pin[1]), d = Math.max(0.6, B.distanceTo(g)); p = V(B.x, B.y, B.z).addScaledVector(f, -2.1 - Math.min(2, d * 0.12)); p.y += 1.05 + Math.min(1.4, d * 0.1); l = V(B.x, B.y, B.z).lerp(g, 0.42); k = 3.2; }
      else if (this.ft < 0.55) { this.camHold ??= this.cam.position.clone(); p = this.camHold; l = V(B.x, B.y, B.z); k = 7; }
      else { const h = B.y - T.height(clamp(B.x, T.x0, T.x1), clamp(B.z, T.z0, T.z1)), fall = b.vy < 0 || !b.air, rolling = !b.air, d = rolling ? 5.5 + Math.min(4, v * 0.6) : fall ? 11 : 13; const g = V(b.vx, 0, b.vz); if (g.length() > 3) this.fdir = g.normalize().clone(); const e = this.fdir || f; p = V(B.x, B.y, B.z).addScaledVector(e, -d); p.y = Math.max(B.y + (rolling ? 2.5 : fall ? 4.5 : 2.6), T.height(clamp(p.x, T.x0, T.x1), clamp(p.z, T.z0, T.z1)) + 1.6); l = V(B.x, B.y + (fall ? 0 : 0.6), B.z).addScaledVector(e, rolling ? 1.2 : 4); k = this.ft < 1.1 ? 3.2 : 5; } }
    else if (this.phase === 'holed') { this.cheerCam(p = V(0, 0, 0), l = V(0, 0, 0), port, Math.min(this.t, 3)); k = 3; }
    else { this.cheerCam(p = V(0, 0, 0), l = V(0, 0, 0), port, 3); l.y -= port ? 0.85 : 0; if (!port) l.addScaledVector(V(p.z - l.z, 0, l.x - p.x).normalize(), -0.7); k = 2; }
    if (this.phase !== 'flight' && this.phase !== 'settle') { this.camHold = null; if (this.phase !== 'holed') this.fdir = null; }
    if (this.camNow) { c.position.copy(p); this.look.copy(l); this.camNow = false; } else { const e = 1 - Math.exp(-k * dt), e2 = 1 - Math.exp(-(k * 1.5) * dt); c.position.lerp(p, e); this.look.lerp(l, e2); if (this.phase === 'flight' && this.ft > 0.55 && !this.b.putt) { const d = c.position.distanceTo(B); if (d > 34) c.position.lerp(B, 1 - 34 / d); } }
    const x = clamp(c.position.x, T.x0, T.x1), z = clamp(c.position.z, T.z0, T.z1), gy = T.height(x, z) + 0.45; if (c.position.y < gy) c.position.y = gy; c.fov += (fov - c.fov) * (1 - Math.exp(-6 * dt)); if (Math.abs(c.fov - fov) > 14) c.fov = fov; this.shake *= Math.exp(-9 * dt); const s = this.shake * 0.06; c.up.set(0, 1, 0); c.lookAt(this.look.x + Math.sin(this.ct * 91) * s, this.look.y + Math.cos(this.ct * 77) * s, this.look.z); c.updateProjectionMatrix();
  }
  cheerCam(p, l, port, t) { const q = this.ch.root.position, h = this.ch.h.restPos.head.y * this.ch.scale, a = Math.atan2(Math.cos(this.dir), -Math.sin(this.dir)) + 0.42 - t * 0.09, d = (port ? 4.5 : 3.9) - t * 0.12; p.set(q.x + Math.cos(a) * d, this.base + h * 0.92, q.z + Math.sin(a) * d); l.set(q.x, this.base + h * 0.62, q.z); }
  // ── 毎フレーム ──
  frame() {
    if (this.busy) return; const n = performance.now(); let dt = Math.min(0.05, (n - this.clock) / 1000); this.clock = n; this.ct = (this.ct || 0) + dt; if (this.hud.paused) { this.r.render(this.scene, this.cam); return; }
    this.cad.update(dt); this.air(dt); this.t = (this.t || 0) + dt; let k = 1; if (this.slow > 0) { this.slow -= dt; k = 0.12; } const g = dt * k; this.keys(dt);
    if (this.aimDirty && this.phase === 'aim' && n - (this.aimed || 0) > (this.set.mode === 'easy' ? 90 : 30)) { this.aimDirty = false; const t = performance.now(); this.aim(); this.aimed = performance.now(); this.aimMs = this.aimed - t; } else if (this.aimDirty && this.phase === 'aim') this.stand();
    if (this.rv && !this.rv.done && (this.phase === 'intro' ? this.t > 0.5 : this.phase === 'aim' && !this.ctl.active) && (this.rf = (this.rf || 0) + 1) % 8 === 0) { this.rivalStep(); if (this.phase === 'aim') this.hud.rival(); } this.rivalMark();
    const c = this.ch; if (this.phase === 'aim') { this.ctl.update(dt); const tp = this.topOf(); if (this.ctl.active) { const u = this.ctl.state === 'aim' ? this.ctl.p : this.ctl.g; c.t += (tp * (this.ctl.state === 'aim' ? 0.9 : clamp(u, 0, 1) * 0.85) - c.t) * (1 - Math.exp(-14 * dt)); } else c.t += (tp * 0.045 * (1 + Math.sin(this.ct * 2.2)) - c.t) * (1 - Math.exp(-8 * dt)); this.hud.meter(); }
    else if (this.phase === 'swing') { const sp = c.t < this.topT ? 1.5 : 1; c.t += dt * sp; if (!this.whooshed && c.t > this.topT) { this.whooshed = true; if (!this.putting) play('whoosh', this.shot.power); } if (c.t >= this.impT) { c.t = this.impT; this.strike(); } }
    else if (['flight', 'settle', 'holed'].includes(this.phase)) c.t = Math.min(c.duration, c.t + g);
    if (this.phase === 'settle' && this.cue && !this.acting && this.t > this.cue.at) { this.actAt = this.t; this.wait = this.t + this.emote(this.cue.kind) - 0.3; }
    if (this.phase === 'intro' && this.t > 4.9) this.ready(); if (this.phase === 'flight') this.flight(g); else if ((this.phase === 'settle' || this.phase === 'holed') && this.t > this.wait) this.after();
    const seen = this.acting || this.ch.root.position.distanceTo(this.cam.position) < 60; c.root.visible = seen && !(this.phase === 'aim' && this.top && false); if (seen) c.update(g); this.camera(dt);
    const near = (this.acting && this.phase === 'settle') || ['title', 'aim', 'swing'].includes(this.phase) || (this.phase === 'flight' && this.ft < 0.5), fo = near ? c.root.position : this.phase === 'intro' ? this.look : this.phase === 'result' || this.phase === 'holed' ? this.W.cup.position : this.W.ball.position; this.W.shadow(near && !this.top ? 9 : 30); this.W.update(g, this.cam, fo);
    if (this.phase === 'title') { this.home?.update(dt); this.cb?.update(dt); } this.goalMark(); this.trail.update(this.cam); this.arc.u.t.value += dt * 1.6; this.arc.update(this.cam); this.aimLine.update(dt, this.cam); this.dots.update(dt, this.cam); this.fx.update(g, innerHeight * this.pr / 2); this.r.render(this.scene, this.cam); this.adapt(n);
  }
  goalMark() { const g = this.phase === 'aim' && this.goal, m = this.gm; m.visible = !!g; if (!g) return; m.position.set(g.x, this.T.height(g.x, g.z) + 0.1, g.z); m.scale.setScalar(Math.max(0.1, this.cam.position.distanceTo(m.position) * 0.026 * (this.cam.fov / 45) * (1 + 0.06 * Math.sin(this.ct * 5)))); }
  air(dt) { // 環境音。カメラのいる所の、木の多さと水辺までの近さで変わる
    if (this.phase === 'title') return; if (!((this.an = (this.an || 0) + 1) % 20) || !this.near) { const p = this.cam.position, T = this.T; let n = 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) n += (T.cells.get(Math.floor(p.x / 10) + i + ',' + (Math.floor(p.z / 10) + j)) || []).length; this.near = { trees: Math.min(1, n / 7), pond: T.hole.water.length || T.hole.sea ? Math.max(0, T.sdWater(p.x, p.z)[0]) : 99, up: Math.max(0, p.y - T.height(clamp(p.x, T.x0, T.x1), clamp(p.z, T.z0, T.z1)) - 2) }; }
    ambient(dt, { wind: Math.hypot(...this.wind), ...this.near });
  }
  topOf() { const m = CLUB[this.club].model; if (this.tk !== m) { this.tk = m; const k = this.ch.sw.setup(m, CLUBS[m]).tracks.keys, im = this.ch.sw.impact(m, this.ch.spec); this.tt = Math.max(...k.filter((q) => q.t < im && /トップ/.test(q.n)).map((q) => q.t), 0) || im * 0.6; } return this.tt; }
  adapt(n) { // 重いときは画面の細かさを下げる
    this.fc = (this.fc || 0) + 1; if (!this.fs) this.fs = n; if (n - this.fs < 2500) return; const fps = (this.fc * 1000) / (n - this.fs); this.fs = n; this.fc = 0; this.fps = fps; if (document.visibilityState !== 'visible') return; const lo = fps < 40, hi = fps > 57; this.lows = lo ? (this.lows || 0) + 1 : 0; if (this.lows >= 2 && this.pr > 1) { this.pr = Math.max(1, this.pr - 0.25); this.lows = 0; this.cap = this.pr; this.layout(); } else if (this.lows >= 2 && !LEAN.on) { LEAN.on = true; this.lows = 0; if (this.W) { this.W.lawn.trim(); this.W.forest.near.x = 1e9; } } else if (hi && !this.cap && this.pr < Math.min(devicePixelRatio, 2)) { this.pr = Math.min(this.pr + 0.25, Math.min(devicePixelRatio, 2)); this.layout(); }
  }
  layout() { const w = innerWidth, h = innerHeight; this.r.setPixelRatio(this.pr); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.clearViewOffset(); this.cam.updateProjectionMatrix(); this.hud?.controls(); }
  // ── 入力 ──
  input() {
    const o = { signal: this.off.signal }, el = this.canvas; addEventListener('resize', () => this.layout(), o); for (const e of ['pointerdown', 'pointerup', 'click', 'keydown', 'touchend']) addEventListener(e, unlock, o); let d = null;
    el.addEventListener('pointerdown', (e) => { if (this.phase === 'intro' && this.t > 0.4) { this.t = 9; return; } if (this.skip()) return; if (this.phase !== 'aim' || this.ctl.active) return; if (this.top) { tp.set(e.pointerId, [e.clientX, e.clientY]); if (tp.size === 1) mv = 0; else mv = 99; try { el.setPointerCapture(e.pointerId); } catch { /* 合成イベント */ } return; } d = { x: e.clientX, id: e.pointerId }; try { el.setPointerCapture(e.pointerId); } catch { /* 合成イベント */ } }, o);
    const tp = new Map(); let mv = 0; el.addEventListener('pointermove', (e) => { const q = tp.get(e.pointerId); if (q) { if (!this.top) { tp.clear(); return; } const L = [...tp.values()], w0 = L.length > 1 ? Math.hypot(L[0][0] - L[1][0], L[0][1] - L[1][1]) : 0, dx = e.clientX - q[0], dy = e.clientY - q[1]; mv += Math.hypot(dx, dy); q[0] = e.clientX; q[1] = e.clientY; if (w0 > 10) this.zoom(clamp(w0 / Math.max(10, Math.hypot(L[0][0] - L[1][0], L[0][1] - L[1][1])), 0.8, 1.25)); if (mv > 7) this.pan(dx / L.length, dy / L.length); return; } if (!d || e.pointerId !== d.id) return; const s = this.putting ? 0.0011 : this.top ? 0.0025 : 0.0016; this.turn((e.clientX - d.x) * s); d.x = e.clientX; }, o); for (const k of ['pointerup', 'pointercancel']) el.addEventListener(k, (e) => { d = null; if (tp.delete(e.pointerId) && k === 'pointerup' && !tp.size && mv <= 7 && this.top) this.point(this.pick3(e.clientX, e.clientY)); }, o); el.addEventListener('wheel', (e) => { if (!this.top) return; e.preventDefault(); this.zoom(Math.exp(clamp(e.deltaY, -120, 120) * 0.0016)); }, { ...o, passive: false });
    this.down = new Set(); addEventListener('keydown', (e) => { if (e.target.matches?.('input,textarea') || this.hud.paused) return; if (e.code === 'Space' || (e.code === 'Enter' && this.phase === 'aim')) { if (this.phase !== 'aim') { if (this.phase === 'intro') this.t = 9; else if (!e.repeat) this.skip(); if (this.phase === 'title' || this.phase === 'result') return; e.preventDefault(); return; } e.preventDefault(); if (!e.repeat && this.set.style !== 'pull') this.ctl.down(0, 0); } else if (e.code === 'KeyW' || e.code === 'ArrowUp') { if (!e.repeat) this.pick(-1); } else if (e.code === 'KeyS' || e.code === 'ArrowDown') { if (!e.repeat) this.pick(1); } else if (e.code === 'KeyT' || e.code === 'KeyV') { if (!e.repeat) this.view(); } else if (e.code === 'Escape') { if (this.ctl.active) this.ctl.cancel(); else if (this.top) this.view(false); else this.hud.menu(); } this.down.add(e.code); }, o);
    addEventListener('keyup', (e) => { this.down.delete(e.code); if ((e.code === 'Space' || e.code === 'Enter') && this.set.style === 'hold') this.ctl.up(); }, o); addEventListener('blur', () => { this.down.clear(); this.ctl.cancel(); }, o); document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') this.ctl.cancel(); this.clock = performance.now(); }, o);
  }
  keys(dt) { const d = this.down; if (!d?.size || this.phase !== 'aim') return; const s = (d.has('ShiftLeft') || d.has('ShiftRight') ? 0.08 : 0.4) * (this.putting ? 0.45 : 1) * dt; if (d.has('ArrowLeft') || d.has('KeyA')) this.turn(-s); if (d.has('ArrowRight') || d.has('KeyD')) this.turn(s); }
  // ── 上からながめて狙う ── tv: 見ている所と広さ（m）、goal: 指でさした所
  get tilt() { return 0.3; }
  view(on = !this.top) { if (this.phase !== 'aim' || this.ctl.active) return; this.top = on; if (on) this.see('all'); play('tap'); this.hud.update(); }
  see(k) { // all: 球からねらいまで / pin: グリーンのまわり / ball: 球のまわり
    const g = this.goal || this.target || this.P, a = this.dir; this.tv = k === 'pin' ? { x: this.pin[0], z: this.pin[1], d: 52, a } : k === 'ball' ? { x: this.pos.x + Math.cos(a) * 22, z: this.pos.z + Math.sin(a) * 22, d: 60, a } : { x: (this.pos.x + g.x) / 2, z: (this.pos.z + g.z) / 2, d: dist(this.pos, g) + 24, a }; this.hud.update();
  }
  zoom(k) { if (this.top && this.tv) this.tv.d = clamp(this.tv.d * k, 22, Math.max(120, dist({ x: 0, z: 0 }, this.P) * 1.25)); }
  pan(dx, dy) { const v = this.tv; if (!v) return; const m = (2 * this.topNeed * Math.hypot(1, this.tilt) * Math.tan((this.cam.fov * Math.PI) / 360)) / innerHeight, c = Math.cos(v.a), s = Math.sin(v.a), T = this.T, e = m * Math.hypot(1, this.tilt); v.x = clamp(v.x + c * dy * e + s * dx * m, -20, this.hole.green.x + 40); v.z = clamp(v.z + s * dy * e - c * dx * m, T.z0 + 20, T.z1 - 20); }
  pick3(px, py) { // 画面の点 → 地面の点
    const T = this.T, c = this.cam, o = c.position, d = V((px / innerWidth) * 2 - 1, 1 - (py / innerHeight) * 2, 0.5).unproject(c).sub(o).normalize(); if (d.y > -0.05) return null; let y = this.pos.y; for (let i = 0; i < 12; i++) { const t = (y - o.y) / d.y, x = o.x + d.x * t, z = o.z + d.z * t; const h = T.height(clamp(x, T.x0, T.x1), clamp(z, T.z0, T.z1)); if (Math.abs(h - y) < 0.05) return { x, z }; y += (h - y) * 0.8; } const t = (y - o.y) / d.y; return { x: o.x + d.x * t, z: o.z + d.z * t };
  }
  point(q) { // さした所へ向きを合わせる
    if (!q || this.phase !== 'aim' || this.ctl.active) return; if (Math.hypot(q.x - this.pin[0], q.z - this.pin[1]) < Math.max(1.5, this.tv ? this.tv.d * 0.025 : 0)) q = this.P; const d = dist(this.pos, q); if (d < 0.5) return; this.goal = { x: q.x, z: q.z }; this.dir = Math.atan2(q.z - this.pos.z, q.x - this.pos.x); play('set'); this.aim();
  }
  get goalInfo() { const g = this.goal; if (!g) return null; const T = this.T, up = T.height(g.x, g.z) - (this.pos.y - R); return { yd: dist(this.pos, g) / YD, m: dist(this.pos, g), up, on: LABEL[T.surface(g.x, g.z)], pin: dist(g, this.P) / YD }; }
}
export async function openGame(o) { const g = (window.app = new Game()); await g.start(o); return g; }
