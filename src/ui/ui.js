import { SLOTS, items, canNone, SKINS, COLOR_LABEL, PATTERNED } from '../core/catalog.js';
import { PATTERNS } from '../core/materials.js';
import { CLUBS } from '../core/clubspec.js';
import { SHAPE, DEFAULT_SHAPE, FACES } from '../core/shape.js';
const $ = (i) => document.getElementById(i);
const el = (t, p = {}, ...c) => { const e = document.createElement(t); for (const k in p) k in e && k !== 'list' ? (e[k] = p[k]) : e.setAttribute(k, p[k]); e.append(...c.filter((x) => x != null)); return e; };
const chip = (label, on, fn, cls = '') => el('button', { className: 'chip ' + cls, 'aria-pressed': on, onclick: fn }, label);
const SW = ['#ffffff', '#1c2140', '#1f74ff', '#4cb4ff', '#23c4b2', '#1b8a6f', '#8fd14f', '#ffd23c', '#ff8a2b', '#ff4f5e', '#ff6fa8', '#9b5de5', '#8a4b2a', '#f3e6cc'];
const HAIR = ['#ff5d7e', '#ff8a2b', '#ffcf4a', '#7a4a35', '#2b2436', '#3f6fe0', '#23c4b2', '#9b5de5', '#e8ecf5', '#d8403a'];
const ICON = { play: '<svg viewBox="0 0 24 24"><path d="M7 4l14 8-14 8z"/></svg>', pause: '<svg viewBox="0 0 24 24"><path d="M6 4h4.5v16H6zM13.500 4H18v16h-4.500z"/></svg>' };

export function makeUI(app) {
  let tab = 'wear', slot = 'hair', colorKey = 'c';
  const TABS = { wear: '着せ替え', body: '体型', club: 'クラブ', swing: 'スイング', check: '点検' };
  const seg = () => $('who').replaceChildren(...app.whoList().map(([k, l]) => el('button', { 'aria-pressed': app.who === k, onclick: () => { app.setWho(k); draw(); } }, l)));
  $('cams').replaceChildren(...Object.entries({ front: '正面', side: '横', back: '後ろ', face: '顔', hand: '手元' }).map(([k, l]) => el('button', { onclick: () => app.camTo(k) }, l)));
  $('fold').onclick = () => { $('panel').classList.toggle('shut'); app.layout(); };
  const draw = () => { seg(); $('tabs').replaceChildren(...Object.entries(TABS).map(([k, l]) => el('button', { role: 'tab', 'aria-selected': tab === k, onclick: () => { tab = k; $('panel').classList.remove('shut'); app.setMode(k === 'swing' ? 'swing' : k === 'check' ? app.mode : 'idle'); draw(); app.layout(); $('body').scrollTop = 0; } }, l))); $('body').replaceChildren(...{ wear, body, club, swing, check }[tab]()); };
  const active = () => app.active;
  const pick = () => (app.who === 'both' ? [el('div', { className: 'row' }, ...app.chars.filter((c) => c.builtin).map((c) => chip(c.name, app.active === c, () => { app.active = c; draw(); })))] : []);

  function wear() {
    const c = active(); if (!c.builtin) return [el('p', { className: 'note' }, '読み込んだモデルは着せ替えに対応していません。クラブとスイングは使えます。')];
    const O = c.outfit, cur = O[slot], ch = () => { c.presetName = null; c.refresh(); draw(); };
    const set = (id) => { if (!id) O[slot] = null; else { const old = O[slot] || Object.values(c.def.presets).map((p) => p[slot]).find(Boolean); O[slot] = { ...old, id }; } ch(); };
    const lab = { ...COLOR_LABEL[slot] }, keys = Object.keys(lab); if (cur && PATTERNED.includes(slot) && cur.p && cur.p !== 'none') { lab.p1 = '柄の色1'; keys.push('p1'); if (['check', 'argyle', 'camo'].includes(cur.p)) { lab.p2 = '柄の色2'; keys.push('p2'); } }
    if (slot === 'hair' && (cur.id === 'pony' || cur.id === 'tied')) { lab.tie = '髪どめ'; keys.push('tie'); } if (!keys.includes(colorKey)) colorKey = 'c';
    const get = (k) => (k === 'tie' ? O.extra : cur[k]), put = (k, v) => { if (k === 'tie') O.extra = v; else cur[k] = v; c.refresh(); };
    return [...pick(), el('h2', {}, 'コーディネート'), el('div', { className: 'scroll' }, ...Object.keys(c.def.presets).map((p) => chip(p, c.presetName === p, () => { c.preset(p); draw(); })), chip('おまかせ', false, () => { app.random(c); draw(); }, 'main')),
      el('h2', {}, 'パーツ'), el('div', { className: 'scroll' }, ...Object.entries(SLOTS).map(([k, s]) => chip(s.label, slot === k, () => { slot = k; draw(); }))),
      el('div', { className: 'row' }, canNone(slot, O, c.gender) ? chip('なし', !cur, () => set(null)) : null, ...Object.entries(items(slot, c.gender)).map(([id, l]) => chip(l, cur?.id === id, () => set(id)))),
      ...(cur ? [el('h2', {}, '色'), el('div', { className: 'row' }, ...keys.map((k) => { const b = chip(lab[k], colorKey === k, () => { colorKey = k; draw(); }); b.style.borderBottom = `5px solid ${get(k)}`; return b; })),
        el('div', { className: 'sw' }, ...(slot === 'hair' && colorKey !== 'tie' ? HAIR : SW).map((v) => { const b = el('button', { 'aria-label': v, 'aria-pressed': get(colorKey)?.toLowerCase() === v, onclick: () => { put(colorKey, v); draw(); } }); b.style.background = v; return b; }), el('div', { className: 'col' }, el('label', {}, el('input', { type: 'color', id: 'pickc', value: get(colorKey), oninput: (e) => put(colorKey, e.target.value) }), '自由に選ぶ')))] : []),
      ...(cur && PATTERNED.includes(slot) ? [el('h2', {}, '柄'), el('div', { className: 'scroll' }, ...Object.entries(PATTERNS).map(([k, l]) => chip(l, (cur.p || 'none') === k, () => { cur.p = k; if (cur.p1 === cur.c) cur.p1 = cur.c === '#ffffff' ? '#4cb4ff' : '#ffffff'; c.refresh(); draw(); })))] : []),
      el('h2', {}, '顔の種類'), el('div', { className: 'scroll' }, ...Object.entries(FACES).map(([k, f]) => chip(f.label, c.look.face === k, () => { c.look.face = k; c.refresh(); draw(); }))),
      el('h2', {}, '肌の色'), el('div', { className: 'scroll' }, ...Object.entries(SKINS).map(([l, v]) => { const b = chip(l, c.look.skin === v, () => { c.look.skin = v; c.refresh(); draw(); }); b.style.borderBottom = `7px solid ${v}`; return b; })),
      el('h2', {}, '目と肌を自由に選ぶ'), el('div', { className: 'cols' }, ...[['eye', '目の色'], ['skin', '肌の色']].map(([k, l]) => el('div', { className: 'col' }, el('label', {}, el('input', { type: 'color', id: 'look' + k, value: c.look[k], onchange: (e) => { c.look[k] = e.target.value; c.refresh(); } }), l))))];
  }
  function body() {
    const c = active(); if (!c.builtin) return [...pick(), el('p', { className: 'note' }, '読み込んだモデルの体型は変えられません。')];
    const G = SHAPE[c.gender], s = c.shape, F = c.gender === 'female', pct = (v) => (v > 0 ? '+' : '') + Math.round(v * 100);
    const row = (id, label, min, max, step, val, show, live, set) => { const out = el('output', {}, show(val)), i = el('input', { type: 'range', id, min, max, step, 'aria-label': label, oninput: (e) => { out.textContent = show(+e.target.value); if (live) set(+e.target.value); }, onchange: (e) => set(+e.target.value) }); i.value = val; return el('div', { className: 'slide' }, el('div', {}, el('b', {}, label), out), i); };
    return [...pick(), row('sh', '身長', ...G.height, 1, c.heightCm, (v) => v + 'cm', true, (v) => { c.setShape({ height: v }); }),
      row('sf', '体の太さ', -1, 1, 0.05, s.build, pct, true, (v) => c.setShape({ build: v })), row('sb', F ? '胸の大きさ' : '胸板の厚さ', -1, 1, 0.05, s.bust, pct, true, (v) => c.setShape({ bust: v })), ...(G.sway ? [row('sw', '胸の揺れ', 0, 1, 0.05, s.sway, (v) => (v ? Math.round(v * 100) : 'なし'), true, (v) => c.setShape({ sway: v }))] : []),
      row('sp', 'お尻の大きさ', -1, 1, 0.05, s.hips, pct, true, (v) => c.setShape({ hips: v })), el('div', { className: 'row' }, chip('標準に戻す', false, () => { c.setShape({ ...DEFAULT_SHAPE }); draw(); }), chip('正面', false, () => app.camTo('front')), chip('横', false, () => app.camTo('side'))),
      el('p', { className: 'note' }, '服も体型に合わせて変わります。身長を変えると、クラブの長さと構えも合わせ直します。')];
  }
  const clubRow = () => el('div', { className: 'row' }, ...Object.entries(CLUBS).map(([k, s]) => chip(s.label, app.club === k, () => { app.setClub(k); draw(); })));
  function club() {
    const cc = app.clubColors[app.club] || (app.clubColors[app.club] = {}), D = { driver: { head: ['ヘッド', '#1c3fd6'], trim: ['ライン', '#ffd23c'], shaft: ['シャフト', '#c3cad6'], grip: ['グリップ', '#20242f'] }, iron: { head: ['ヘッド', '#c6cad2'], trim: ['バッジ', '#ff4f5e'], shaft: ['シャフト', '#c3cad6'], grip: ['グリップ', '#20242f'] }, putter: { head: ['ヘッド', '#d2ccc0'], trim: ['目印', '#17b8a6'], shaft: ['シャフト', '#c3cad6'], grip: ['グリップ', '#17b8a6'] }, fuwa: { fur: ['ふわふわ下', '#ffd6ec'], fur2: ['ふわふわ上', '#ffffff'], ribbon: ['リボン', '#ff6fa8'], grip: ['グリップ', '#ff8fbd'] } }[app.club];
    return [el('h2', {}, 'クラブ'), clubRow(), el('div', { className: 'row', style: 'margin-top:8px' }, chip('ヘッドを見る', false, () => app.camTo('head'), 'main'), chip('全体を見る', false, () => app.camTo('front'))), el('h2', {}, '色'), el('div', { className: 'cols' }, ...Object.entries(D).map(([k, [l, d]]) => el('div', { className: 'col' }, el('label', {}, el('input', { type: 'color', id: 'club' + k, value: cc[k] || d, onchange: (e) => { cc[k] = e.target.value; app.setClub(app.club); } }), l)))),
      el('h2', {}, 'AIで作ったモデルを試す'), el('p', { className: 'note' }, '骨の入った GLB を選ぶと、同じクラブとスイングで動かせます。ファイルは端末の外へ送られません。'), el('label', { className: 'chip', style: 'display:inline-flex;align-items:center' }, 'GLBを選ぶ', el('input', { type: 'file', id: 'glb', accept: '.glb,model/gltf-binary', style: 'display:none', onchange: (e) => e.target.files[0] && app.loadExternal(e.target.files[0]).then(draw) })), el('p', { className: 'note', id: 'glbmsg' }, app.extMsg || '')];
  }
  function swing() {
    const P = app.phases();
    const seek = el('input', { type: 'range', id: 'seek', min: 0, max: 1000, step: 1, value: Math.round((app.t / app.dur) * 1000), 'aria-label': 'スイングの位置', oninput: (e) => { app.playing = false; app.t = (e.target.value / 1000) * app.dur; upd(); } });
    const big = el('button', { className: 'big', id: 'playb', onclick: () => { app.toggle(); upd(); } });
    setTimeout(upd);
    return [clubRow(), el('div', { className: 'play', style: 'margin-top:8px' }, big, seek), el('div', { className: 'row' }, ...[[1, '等速'], [0.5, '1/2'], [0.25, '1/4'], [0.1, '1/10']].map(([v, l]) => chip(l, app.speed === v, () => { app.speed = v; draw(); })), chip('くり返す', app.loop, () => { app.loop = !app.loop; draw(); })), el('h2', {}, 'この瞬間で止める'), el('div', { className: 'scroll' }, ...P.map(([n, t]) => chip(n, false, () => { app.playing = false; app.t = t; upd(); }))), el('div', { className: 'row', style: 'margin-top:4px' }, chip('1コマ戻す', false, () => app.nudge(-1 / 60)), chip('1コマ進める', false, () => app.nudge(1 / 60)))];
  }
  function check() {
    const r = app.report; const rows = r ? r.map((q) => el('tr', {}, el('td', {}, q.club), el('td', {}, (q.grip * 1000).toFixed(1) + 'mm'), el('td', { className: q.shaft.hit ? 'ng' : 'ok' }, q.shaft.hit ? 'あたり' : 'なし'), el('td', { className: q.arm.depth > 0.012 ? 'ng' : 'ok' }, q.arm.depth > 0.0005 ? (q.arm.depth * 1000).toFixed(0) + 'mm' : 'なし'), el('td', {}, el('button', { onclick: () => { app.jump(q); } }, '見る')))) : [];
    return [el('p', { className: 'note' }, `${active().name}が今の服装で全クラブを振り、握りのずれ・クラブと体の接触・腕と胴のめり込みを調べます。`), el('div', { className: 'row' }, chip('点検する', false, async () => { $('chk').textContent = '調べています…'; await app.runCheck(); draw(); }, 'go'), chip('骨を表示', app.bonesOn, () => { app.showBones(!app.bonesOn); draw(); })), el('p', { className: 'note', id: 'chk' }, r ? `${r.who}の結果` : ''), r ? el('table', {}, el('tr', {}, ...['クラブ', '握りのずれ', 'クラブと体', '腕と胴', ''].map((t) => el('th', {}, t))), ...rows) : null].filter(Boolean);
  }
  function upd() { const s = $('seek'); if (s) s.value = Math.round((app.t / app.dur) * 1000); const b = $('playb'); if (b) { const k = app.playing ? 'pause' : 'play'; if (b.dataset.k !== k) { b.dataset.k = k; b.innerHTML = ICON[k]; b.setAttribute('aria-label', app.playing ? '一時停止' : '再生'); } } }
  draw(); return { draw, upd };
}
