// 写真モード。文字を消して、キャラのまわりを自由に見ながらとる
import { clamp } from '../core/math.js';
import { save } from '../core/save.js';
import { play } from './audio.js';
export const POSES = [['joy', 'よろこぶ'], ['fun', 'たのしい'], ['anger', 'おこる'], ['sad', 'かなしい'], ['stand', '立つ'], ['club', '構える']];
export class Photo {
  constructor(app) {
    this.app = app; this.on = false; const T = new Map(), o = { signal: app.off.signal }, el = app.canvas; let w0 = 0;
    el.addEventListener('pointerdown', (e) => { if (!this.on) return; T.set(e.pointerId, [e.clientX, e.clientY]); w0 = 0; try { el.setPointerCapture(e.pointerId); } catch { /* 合成イベント */ } }, o);
    el.addEventListener('pointermove', (e) => { const q = T.get(e.pointerId); if (!this.on || !q) return; const dx = e.clientX - q[0], dy = e.clientY - q[1]; q[0] = e.clientX; q[1] = e.clientY; if (T.size > 1) { const [a, b] = [...T.values()], w = Math.hypot(a[0] - b[0], a[1] - b[1]); if (w0) this.zoom(w0 / Math.max(20, w)); w0 = w; this.y = clamp(this.y + dy * 0.0022, 0.1, 1.7); } else { this.a += dx * 0.008; this.h = clamp(this.h + dy * 0.005, -0.12, 1.1); } }, o);
    for (const k of ['pointerup', 'pointercancel']) el.addEventListener(k, (e) => { T.delete(e.pointerId); w0 = 0; }, o); el.addEventListener('wheel', (e) => { if (!this.on) return; e.preventDefault(); this.zoom(Math.exp(clamp(e.deltaY, -120, 120) * 0.0014)); }, { ...o, passive: false });
  }
  zoom(k) { this.d = clamp(this.d * k, 1.1, 9); }
  open(back) { // back: 終わったときに戻る所
    const a = this.app; this.back = back; this.on = true; this.d = innerHeight > innerWidth ? 4.3 : 3.6; this.h = 0.12; this.y = a.ch.h.p.head.y * a.ch.scale * 0.6; this.a = -a.ch.root.rotation.y + Math.PI / 2 - 0.35; this.pose = 'club'; this.keep = { arc: a.arc.show, ball: a.W.ball.visible, trail: a.trail.pts, flag: a.W.flag.visible, mood: a.ch.mood, pos: a.ch.root.position.clone(), rot: a.ch.root.rotation.y, mode: a.ch.mode, t: a.ch.t }; a.arc.show = false; a.aimLine.show(false); a.dots.m.visible = false; a.gm.visible = false; a.rm.visible = false; a.trail.pts = []; a.W.flag.visible = Math.hypot(a.pin[0] - this.keep.pos.x, a.pin[1] - this.keep.pos.z) > 4; a.hud.paused = false; a.hud.photo(); if (a.phase === 'result' || a.phase === 'title') this.act('stand'); this.look();
  }
  close() { if (!this.on) return; const a = this.app, k = this.keep; this.on = false; a.ch.calm(); a.ch.mood = k.mood; a.ch.mode = k.mode; a.ch.warp = true; a.ch.root.position.copy(k.pos); a.ch.root.rotation.y = k.rot; a.arc.show = k.arc; a.W.ball.visible = k.ball; a.W.flag.visible = k.flag; a.trail.pts = k.trail; a.camNow = true; a.hud.photo(null); this.back(); }
  act(k) { const c = this.app.ch; this.pose = k; c.calm(); c.warp = true; c.mood = null; c.root.position.y = this.keep.pos.y; if (k === 'club') { c.mode = 'swing'; c.t = 0; } else { c.mode = 'idle'; if (k !== 'stand') c.emote(k, { lv: 1 }); } this.t = 0; }
  look() { const a = this.app, q = this.keep.pos, T = a.T, c = a.cam, e = this.h, x = q.x + Math.cos(this.a) * Math.cos(e) * this.d, z = q.z + Math.sin(this.a) * Math.cos(e) * this.d, y = q.y + this.y + Math.sin(e) * this.d; c.position.set(x, Math.max(y, T.height(clamp(x, T.x0, T.x1), clamp(z, T.z0, T.z1)) + 0.12), z); c.fov = innerHeight > innerWidth ? 44 : 34; c.up.set(0, 1, 0); c.lookAt(q.x, q.y + this.y, q.z); c.updateProjectionMatrix(); }
  frame(dt) { const a = this.app; this.t = (this.t || 0) + dt; if (!['stand', 'club'].includes(this.pose) && !a.ch.act) a.ch.emote(this.pose, { lv: 1 }); a.ch.root.visible = true; a.ch.update(dt); this.look(); a.W.shadow(9); a.W.update(dt, a.cam, a.ch.root.position); if (a.phase === 'title') { a.home?.update(dt); a.cb?.update(dt); } a.trail.update(a.cam); a.arc.update(a.cam); a.aimLine.update(dt, a.cam); a.fx.update(dt, (innerHeight * a.pr) / 2); a.r.render(a.scene, a.cam); }
  async shoot() { // いまの画面を 1 枚の絵にする
    const a = this.app; a.r.render(a.scene, a.cam); const s = a.r.domElement, c = document.createElement('canvas'), k = Math.min(1, 2400 / Math.max(s.width, s.height)); c.width = Math.round(s.width * k); c.height = Math.round(s.height * k); const g = c.getContext('2d'); g.drawImage(s, 0, 0, c.width, c.height); const f = Math.round(Math.min(c.width, c.height) * 0.042); g.font = `900 ${f}px "M PLUS Rounded 1c","Hiragino Maru Gothic ProN",sans-serif`; g.textAlign = 'right'; g.lineJoin = 'round'; g.lineWidth = f * 0.28; g.strokeStyle = '#17305e'; g.fillStyle = '#ffffff'; const t = `ふわっとGOLF　${a.course.name}`, x = c.width - f * 0.8, y = c.height - f * 0.9; g.strokeText(t, x, y); g.fillText(t, x, y);
    play('set'); const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.92)); if (!b) return a.hud.toast('写真をとれませんでした'); save.add('total', { photos: 1 }); a.checkTitles(); a.hud.shotDone(b);
  }
}
