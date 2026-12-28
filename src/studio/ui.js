import { STARTERS, clean } from '../core/roster.js';
import { VOICES, VOICE } from '../core/voices.js';
import { voiceIdOf, voiceTry, voiceStop } from '../core/voiceplay.js';
import { SLOTS, items, canNone, SKINS, FRINGE, COLOR_LABEL, PATTERNED } from '../core/catalog.js';
import { PATTERNS, TWO } from '../core/materials.js';
import { CLUBS } from '../core/clubspec.js';
import { SPECIALS } from '../core/specials.js';
import { SHAPE, DEFAULT_SHAPE } from '../core/shape.js';
import { ACTS, KINDS, NATURES, canAct, sexOf } from '../core/emotes.js';
import { NG, good } from '../core/check.js';
import { save } from '../core/save.js';
import { FACES, PARTS, MARKS, LIPS, SHADOWS, faceParams } from '../core/looks.js';
const $ = (i) => document.getElementById(i);
const el = (t, p = {}, ...c) => { const e = document.createElement(t); for (const k in p) k in e && k !== 'list' ? (e[k] = p[k]) : e.setAttribute(k, p[k]); e.append(...c.filter((x) => x != null)); return e; };
const chip = (label, on, fn, cls = '') => el('button', { className: 'chip ' + cls, 'aria-pressed': on, onclick: fn }, label);
const SW = ['#ffffff', '#1c2140', '#1f74ff', '#4cb4ff', '#23c4b2', '#1b8a6f', '#8fd14f', '#ffd23c', '#ff8a2b', '#ff4f5e', '#ff6fa8', '#9b5de5', '#8a4b2a', '#f3e6cc'];
const HAIR = ['#ff5d7e', '#ff8a2b', '#ffcf4a', '#7a4a35', '#2b2436', '#3f6fe0', '#23c4b2', '#9b5de5', '#e8ecf5', '#d8403a'];
const ICON = { play: '<svg viewBox="0 0 24 24"><path d="M7 4l14 8-14 8z"/></svg>', pause: '<svg viewBox="0 0 24 24"><path d="M6 4h4.5v16H6zM13.500 4H18v16h-4.500z"/></svg>' };

export function makeUI(app) {
  let tab = 'chara', msg = '', armDel = null, slot = 'hair', colorKey = 'c';
  const TABS = { chara: 'キャラ', wear: '服', face: '顔', body: '体型', act: '動き・声', club: 'クラブ', swing: 'スイング' };
  const seg = () => $('who').replaceChildren(...app.whoList().map(([k, l]) => el('button', { 'aria-pressed': app.who === k, onclick: () => { app.setWho(k); draw(); } }, l)));
  $('cams').replaceChildren(...Object.entries({ front: '正面', side: '横', back: '後ろ', face: '顔', hand: '手元' }).map(([k, l]) => el('button', { onclick: () => app.camTo(k) }, l)));
  $('fold').onclick = () => { $('panel').classList.toggle('shut'); app.layout(); };
  const count = () => `保存したキャラ（${app.roster.list.length}人・${save.label}）`;
  const draw = () => { seg(); $('tabs').replaceChildren(...Object.entries(TABS).map(([k, l]) => el('button', { role: 'tab', 'aria-selected': (tab === 'check' ? 'swing' : tab) === k, onclick: () => { const was = tab; tab = k; msg = ''; armDel = null; $('panel').classList.remove('shut'); app.setMode(k === 'swing' ? 'swing' : 'idle'); if (k === 'face') { if (app.who === 'both') app.setWho(app.active.id); app.camTo('face'); } else if (k === 'act') { if (app.who === 'both') app.setWho(app.active.id); app.camTo('act'); } else if (was === 'face' || was === 'act') { app.playlist = null; app.camTo('front'); } draw(); app.layout(); $('body').scrollTop = 0; } }, l))); $('body').replaceChildren(...{ chara, wear, face, body, act, club, swing, check }[tab]()); };
  const active = () => app.active;
  const pick = () => (app.who === 'both' ? [el('div', { className: 'row' }, ...app.chars.filter((c) => c.builtin).map((c) => chip(c.name, app.active === c, () => { app.active = c; draw(); })))] : []);

  const say = (t) => { msg = t; draw(); };
  function chara() {
    const c = active(), R = app.roster, out = [...pick()];
    if (c.builtin) {
      const name = el('input', { type: 'text', id: 'cname', maxLength: 12, placeholder: '名前（12文字まで）', value: c.saveName || '', 'aria-label': 'キャラの名前', oninput: (e) => { c.saveName = e.target.value; } });
      out.push(el('h2', {}, 'おまかせで作る'), el('div', { className: 'row' }, chip('おまかせ', false, () => { app.random(c); draw(); }, 'go'), chip('ひとつ戻す', false, () => { say(app.undo(c) ? '' : 'これ以上は戻せません'); }), chip('見本に戻す', false, () => { app.push(c); c.apply(app.fresh(c)); draw(); }), ...STARTERS.filter((e) => e.base === c.id && e.id !== c.id).map((e) => chip(`${e.name}の姿にする`, false, () => { app.push(c); c.apply(clean(e)); draw(); }))),
        el('p', { className: 'note' }, 'おまかせで変えるところ'), el('div', { className: 'row' }, ...Object.entries({ hair: '髪', face: '顔', skin: '肌', wear: '服', acc: '小物', body: '体型', act: '動き' }).map(([k, l]) => chip(l, app.mix.has(k), () => { app.mix.has(k) ? app.mix.delete(k) : app.mix.add(k); draw(); }))),
        el('h2', {}, 'キャラとして保存'), el('div', { className: 'row' }, name, c.saveId && R.list.some((e) => e.id === c.saveId) ? chip('上書き', false, async () => say(await app.saveChar(c, false)), 'main') : null, chip('新しく保存', false, async () => say(await app.saveChar(c, true)), c.saveId ? '' : 'main')));
    }
    else {
      const o = c.opt, sl = el('input', { type: 'range', id: 'exth', min: 130, max: 200, step: 1, 'aria-label': '身長', onchange: (e) => app.tuneExternal({ height: e.target.value / 100 }) }); sl.value = Math.round((o.height || 1.65) * 100);
      const name = el('input', { type: 'text', id: 'cname', maxLength: 12, placeholder: '名前（12文字まで）', value: c.saveName || '', 'aria-label': 'キャラの名前', oninput: (e) => { c.saveName = e.target.value; } });
      out.push(el('h2', {}, 'AIキャラを整える'), el('div', { className: 'slide' }, el('div', {}, el('b', {}, '身長（髪や帽子を含む）'), el('output', {}, sl.value + 'cm')), sl), el('div', { className: 'row' }, chip('立ち方：女性', o.gender !== 'male', () => app.tuneExternal({ gender: 'female' })), chip('立ち方：男性', o.gender === 'male', () => app.tuneExternal({ gender: 'male' })), chip(o.joints ? '骨の位置を直す' : '骨を入れなおす', false, () => app.fixBones(), 'main'), o.joints && c.ownBones ? chip('もとの骨に戻す', false, () => app.tuneExternal({ joints: null, body: 'human' })) : null, o.joints ? null : chip('後ろを向いている', false, () => app.tuneExternal({ yaw: ((o.yaw || 0) + 180) % 360 }))),
        el('h2', {}, 'キャラとして保存'), el('div', { className: 'row' }, name, c.saveId ? chip('上書き', false, async () => say(await app.saveChar(c, false)), 'main') : null, chip('新しく保存', false, async () => say(await app.saveChar(c, true)), c.saveId ? '' : 'main')));
    }
    if (msg) out.push(el('p', { className: 'note', role: 'status' }, msg));
    out.push(el('h2', { id: 'cnum' }, count()));
    if (!R.list.length) out.push(el('p', { className: 'note' }, 'まだいません。服・顔・体型を決めて「新しく保存」を押すと、ここに並びます。'));
    out.push(el('div', { className: 'cards' }, ...R.list.map((e) => el('div', { className: 'card' }, el('button', { className: 'open', 'aria-label': e.name + 'を開く', 'aria-pressed': c.saveId === e.id, onclick: async () => { await app.openChar(e); draw(); } }, e.thumb ? el('img', { src: e.thumb, alt: '' }) : el('span', { className: 'noimg' }, e.name.slice(0, 1)), el('b', {}, e.name)), el('button', { className: 'del', onclick: () => { if (armDel === e.id) { R.remove(e.id); armDel = null; } else armDel = e.id; draw(); } }, armDel === e.id ? '本当に消す' : '消す')))));
    out.push(el('h2', {}, 'ほかの端末へ移す・控えを取る'), el('p', { className: 'note' }, '保存したキャラは、ゲームの「キャラを選ぶ」に並びます。下の文字を控えておくと、ほかの端末や、データが消えたときに戻せます（AIキャラは控えに入りません。元のファイルを残してください）。'),
      el('textarea', { id: 'codebox', rows: 3, spellcheck: false, 'aria-label': 'キャラの控え', placeholder: 'ここに控えの文字を貼り付けて「読み込む」' }), el('div', { className: 'row' }, chip('控えを作る', false, async () => { const b = $('codebox'); b.value = R.export(); b.select(); try { await navigator.clipboard.writeText(b.value); $('codemsg').textContent = 'コピーしました。メモなどに貼り付けてください。'; } catch { $('codemsg').textContent = '上の文字を選んでコピーしてください。'; } }), chip('読み込む', false, () => { try { say(`${R.import($('codebox').value)}人を読み込みました`); } catch (e) { $('codemsg').textContent = '読み込めませんでした。文字が全部入っているか確かめてください。'; } })), el('p', { className: 'note', id: 'codemsg', role: 'status' }),
      el('h2', {}, 'AIで作ったキャラを入れる'), el('p', { className: 'note' }, '人型か動物の GLB を選びます。骨が入っていなければ、骨を入れる画面が開きます。服ごとひとつのキャラとして保存でき、ゲームでも使えます。向いているのは、腕を体から離して立ち、手に何も持っていないモデルです。'), el('label', { className: 'chip', style: 'display:inline-flex;align-items:center' }, 'GLBを選ぶ', el('input', { type: 'file', id: 'glb', accept: '.glb,model/gltf-binary', style: 'display:none', onchange: (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) app.loadExternal(f); } })), el('p', { className: 'note', id: 'glbmsg' }, app.extMsg || ''));
    return out;
  }
  function face() {
    const c = active(); if (!c.builtin) return [...pick(), el('p', { className: 'note' }, '読み込んだモデルの顔は変えられません。')];
    const l = c.look, ch = () => { c.refresh(); draw(); }, P = (l.parts ??= {}), ty = faceParams(l), dot = (b, v, w = 5) => { b.style.borderBottom = `${w}px solid ${v || 'transparent'}`; return b; };
    const color = (k, label, cur) => el('div', { className: 'col' }, el('label', {}, el('input', { type: 'color', id: 'look' + k, value: cur, onchange: (e) => { l[k] = e.target.value; ch(); } }), label));
    const range = (k, label, a, b, cur) => { const i = el('input', { type: 'range', id: 'f' + k, min: a, max: b, step: 0.1, 'aria-label': label, onchange: (e) => { l[k] = +e.target.value; c.refresh(); } }); i.value = cur; return el('div', { className: 'slide' }, el('div', {}, el('b', {}, label)), i); };
    const marks = () => Object.keys(MARKS).filter((k) => ty[k]);
    return [...pick(), el('h2', {}, '顔の種類'), el('div', { className: 'scroll' }, ...Object.entries(FACES).map(([k, t]) => chip(t, l.face === k && !Object.keys(P).length, () => { l.face = k; l.parts = {}; l.marks = undefined; l.blush = undefined; ch(); }))),
      ...Object.entries(PARTS).flatMap(([k, p]) => [el('h2', {}, p.label), el('div', { className: 'scroll' }, ...Object.entries(p.items).map(([id, [t]]) => chip(t, P[k] === id, () => { if (P[k] === id) delete P[k]; else P[k] = id; ch(); })))]),
      range('size', '目の大きさ', -1, 1, l.size || 0), range('gap', '目の間隔', -1, 1, l.gap || 0), range('high', '目の高さ', -1, 1, l.high || 0),
      el('h2', {}, '肌の色'), el('div', { className: 'scroll' }, ...Object.entries(SKINS).map(([t, v]) => dot(chip(t, l.skin === v, () => { l.skin = v; ch(); }), v, 7))),
      el('h2', {}, '目と肌の色'), el('div', { className: 'cols' }, color('eye', '目の色', l.eye), color('skin', '肌の色', l.skin), color('eyeL', '左目だけ別の色', l.eyeL || l.eye)), l.eyeL ? el('div', { className: 'row' }, chip('左右を同じ色にする', false, () => { l.eyeL = null; ch(); })) : null,
      el('h2', {}, 'くちびる'), el('div', { className: 'scroll' }, ...Object.entries(LIPS).map(([t, v]) => dot(chip(t, (l.lip || null) === v, () => { l.lip = v; ch(); }), v))),
      el('h2', {}, 'アイシャドウ'), el('div', { className: 'scroll' }, ...Object.entries(SHADOWS).map(([t, v]) => dot(chip(t, (l.shadow || null) === v, () => { l.shadow = v; ch(); }), v))),
      range('blush', 'ほおの赤み', 0, 2, ty.blush), el('h2', {}, '顔の飾り（いくつでも）'), el('div', { className: 'row' }, ...Object.entries(MARKS).map(([k, t]) => chip(t, !!ty[k], () => { const m = marks(); l.marks = m.includes(k) ? m.filter((q) => q !== k) : [...m, k]; ch(); })))].filter(Boolean);
  }
  function wear() {
    const c = active(); if (!c.builtin) return [el('p', { className: 'note' }, '読み込んだモデルは着せ替えに対応していません。クラブとスイングは使えます。')];
    const O = c.outfit, cur = O[slot], ch = () => { c.presetName = null; c.refresh(); draw(); };
    const set = (id) => { if (!id) O[slot] = null; else { const old = O[slot] || Object.values(c.def.presets).map((p) => p[slot]).find(Boolean); O[slot] = { ...old, id }; } ch(); };
    const lab = { ...COLOR_LABEL[slot] }, keys = Object.keys(lab); if (cur && PATTERNED.includes(slot) && cur.p && cur.p !== 'none') { lab.p1 = '柄の色1'; keys.push('p1'); if (TWO.includes(cur.p)) { lab.p2 = '柄の色2'; keys.push('p2'); } }
    if (slot === 'hair' && /pony|tied|twin|braid|bun/.test(cur.id)) { lab.tie = '髪どめ'; keys.push('tie'); } if (!keys.includes(colorKey)) colorKey = 'c';
    const get = (k) => (k === 'tie' ? O.extra : cur[k]), put = (k, v) => { if (k === 'tie') O.extra = v; else cur[k] = v; c.refresh(); };
    return [...pick(), el('h2', {}, 'コーディネート'), el('div', { className: 'scroll' }, ...Object.keys(c.def.presets).map((p) => chip(p, c.presetName === p, () => { app.push(c); c.preset(p); draw(); }))),
      el('h2', {}, 'パーツ'), el('div', { className: 'scroll' }, ...Object.entries(SLOTS).map(([k, s]) => chip(s.label, slot === k, () => { slot = k; draw(); }))),
      el('div', { className: 'row' }, canNone(slot, O, c.gender) ? chip('なし', !cur, () => set(null)) : null, ...Object.entries(items(slot, c.gender)).map(([id, l]) => chip(l, cur?.id === id, () => set(id)))),
      ...(slot === 'hair' && c.gender === 'female' ? [el('h2', {}, '前髪'), el('div', { className: 'row' }, ...Object.entries(FRINGE).map(([k, l]) => chip(l, O.fringe === k, () => { O.fringe = k; ch(); })))] : []),
      ...(cur ? [el('h2', {}, '色'), el('div', { className: 'row' }, ...keys.map((k) => { const b = chip(lab[k], colorKey === k, () => { colorKey = k; draw(); }); b.style.borderBottom = `5px solid ${get(k)}`; return b; })),
        el('div', { className: 'sw' }, ...(slot === 'hair' && colorKey !== 'tie' ? HAIR : SW).map((v) => { const b = el('button', { 'aria-label': v, 'aria-pressed': get(colorKey)?.toLowerCase() === v, onclick: () => { put(colorKey, v); draw(); } }); b.style.background = v; return b; }), el('div', { className: 'col' }, el('label', {}, el('input', { type: 'color', id: 'pickc', value: get(colorKey), oninput: (e) => put(colorKey, e.target.value) }), '自由に選ぶ')))] : []),
      ...(cur && PATTERNED.includes(slot) ? [el('h2', {}, '柄'), el('div', { className: 'scroll' }, ...Object.entries(PATTERNS).map(([k, l]) => chip(l, (cur.p || 'none') === k, () => { cur.p = k; if (cur.p1 === cur.c) cur.p1 = cur.c === '#ffffff' ? '#4cb4ff' : '#ffffff'; c.refresh(); draw(); })))] : []),
      ...(cur && PATTERNED.includes(slot) && cur.p && !['none', 'grad', 'half'].includes(cur.p) ? [el('h2', {}, '柄の大きさ'), el('div', { className: 'row' }, ...[[0.5, '小'], [1, '中'], [2, '大']].map(([v, l]) => chip(l, (cur.ps || 1) === v, () => { cur.ps = v; c.refresh(); draw(); })))] : [])];
  }
  function body() {
    const c = active(); if (!c.builtin) return [...pick(), el('p', { className: 'note' }, '読み込んだモデルの体型は変えられません。')];
    const G = SHAPE[c.gender], s = c.shape, F = c.gender === 'female', pct = (v) => (v > 0 ? '+' : '') + Math.round(v * 100);
    const row = (id, label, min, max, step, val, show, live, set) => { const out = el('output', {}, show(val)), i = el('input', { type: 'range', id, min, max, step, 'aria-label': label, oninput: (e) => { out.textContent = show(+e.target.value); if (live) set(+e.target.value); }, onchange: (e) => set(+e.target.value) }); i.value = val; return el('div', { className: 'slide' }, el('div', {}, el('b', {}, label), out), i); };
    return [...pick(), row('sh', '身長', ...G.height, 1, c.heightCm, (v) => v + 'cm', true, (v) => { c.setShape({ height: v }); }),
      row('sf', '体の太さ', -1, 1, 0.05, s.build, pct, true, (v) => c.setShape({ build: v })), row('sq', 'ウエスト', -1, 1, 0.05, s.waist, pct, true, (v) => c.setShape({ waist: v })), row('sa', '腕の太さ', -1, 1, 0.05, s.arms, pct, true, (v) => c.setShape({ arms: v })), row('sl', '脚の太さ', -1, 1, 0.05, s.legs, pct, true, (v) => c.setShape({ legs: v })), row('sb', F ? '胸の大きさ' : '胸板の厚さ', -1, 1, 0.05, s.bust, pct, true, (v) => c.setShape({ bust: v })), ...(G.sway ? [row('sw', '胸の揺れ', 0, 1, 0.05, s.sway, (v) => (v ? Math.round(v * 100) : 'なし'), true, (v) => c.setShape({ sway: v }))] : []),
      row('sp', 'お尻の大きさ', -1, 1, 0.05, s.hips, pct, true, (v) => c.setShape({ hips: v })), el('div', { className: 'row' }, chip('標準に戻す', false, () => { c.setShape({ ...DEFAULT_SHAPE }); draw(); }), chip('正面', false, () => app.camTo('front')), chip('横', false, () => app.camTo('side'))),
      el('p', { className: 'note' }, '服も体型に合わせて変わります。身長を変えると、クラブの長さと構えも合わせ直します。')];
  }
  function act() { // 喜怒哀楽
    const c = active(), A = c.acts, same = (n) => Object.keys(KINDS).every((k) => n[k] === A[k]), all = Object.keys(KINDS);
    return [...pick(), el('p', { className: 'note' }, '押すと、その場で動いて見せます。保存すると、ゲームでもこの動きをします。'), el('h2', {}, '性格（4つまとめて選ぶ）'), el('div', { className: 'scroll' }, ...Object.entries(NATURES[sexOf(c.gender)]).map(([n, o]) => chip(n, same(o), () => { app.setAct(c, o); app.show(...all); draw(); }))),
      ...Object.entries(KINDS).flatMap(([k, [ch, l, when]]) => [el('h2', { className: 'kind ' + k }, el('i', {}, ch), l, el('small', {}, when)), el('div', { className: 'scroll' }, ...Object.entries(ACTS[k]).filter(([id]) => canAct(k, id, c.gender)).map(([id, a]) => chip(a.name, A[k] === id, () => { if (A[k] !== id) app.setAct(c, { [k]: id }); app.show(k); draw(); })))]),
      el('div', { className: 'row', style: 'margin-top:8px' }, chip('4つ続けて見る', false, () => app.show(...all), 'go')), ...voice(c)];
  }
  function voice(c) { // 声。押すと、あいさつを話す
    const id = voiceIdOf(c), v = VOICE[id], G = [...new Set(VOICES.map((q) => q.group))], NM = { hello: 'あいさつ', start: 'はじまり', shot: '打つとき', nice: 'ナイス', miss: 'ずれた', ob: '池・OB', in: 'カップイン', great: '大喜び', sad: 'くやしい', win: '勝ち', lose: '負け' };
    return [el('h2', {}, '声', el('small', {}, v ? `${v.name}（${v.note}）` : 'なし')), el('div', { className: 'row' }, chip('声なし', !v, () => { app.setVoice(c, 'off'); voiceStop(); draw(); })), ...G.flatMap((g) => [el('p', { className: 'note' }, g), el('div', { className: 'scroll' }, ...VOICES.filter((q) => q.group === g).map((q) => chip(q.name, id === q.id, () => { if (id !== q.id) app.setVoice(c, q.id); voiceTry(q.id); draw(); })))]),
      ...(v ? [el('h2', {}, 'ことばを聞く'), el('div', { className: 'scroll' }, ...Object.entries(NM).map(([k, l]) => chip(l, false, () => { voiceTry(id, k); say(`「${v.lines[k]}」`); }))), el('p', { className: 'note' }, '保存すると、ゲームの中でも場面に合わせて話します。')] : [])];
  }
  const acting = (k) => { for (const e of document.querySelectorAll('.kind')) e.classList.toggle('now', e.classList.contains(k)); };
  const CK = Object.entries(CLUBS), clubRow = () => el('div', {}, el('div', { className: 'row' }, ...CK.filter(([k]) => !SPECIALS[k]).map(([k, s]) => chip(s.label, app.club === k, () => { app.setClub(k); draw(); }))),
    el('label', { style: 'display:grid;gap:4px;margin-top:8px' }, '特別なクラブ', el('select', { onchange: (e) => { if (e.target.value) { app.setClub(e.target.value); draw(); } }, style: 'min-height:44px;font-size:16px;border-radius:12px;padding:0 10px' }, el('option', { value: '' }, 'えらぶ'), ...Object.entries({ driver: 'ウッド', iron: 'アイアン・ウェッジ', putter: 'パター' }).map(([b, l]) => el('optgroup', { label: l }, ...CK.filter(([k]) => SPECIALS[k]?.base === b).map(([k, s]) => el('option', { value: k, selected: app.club === k }, s.label)))))));
  function club() {
    const cc = app.clubColors[app.club] || (app.clubColors[app.club] = {}), D = { driver: { head: ['ヘッド', '#1c3fd6'], trim: ['ライン', '#ffd23c'], shaft: ['シャフト', '#c3cad6'], grip: ['グリップ', '#20242f'] }, iron: { head: ['ヘッド', '#c6cad2'], trim: ['バッジ', '#ff4f5e'], shaft: ['シャフト', '#c3cad6'], grip: ['グリップ', '#20242f'] }, putter: { head: ['ヘッド', '#d2ccc0'], trim: ['目印', '#17b8a6'], shaft: ['シャフト', '#c3cad6'], grip: ['グリップ', '#17b8a6'] }, fuwa: { fur: ['ふわふわ下', '#ffd6ec'], fur2: ['ふわふわ上', '#ffffff'], ribbon: ['リボン', '#ff6fa8'], grip: ['グリップ', '#ff8fbd'] } }[app.club] || SPECIALS[app.club].colors;
    return [el('h2', {}, 'クラブ'), clubRow(), el('div', { className: 'row', style: 'margin-top:8px' }, chip('ヘッドを見る', false, () => app.camTo('head'), 'main'), chip('全体を見る', false, () => app.camTo('front'))), el('h2', {}, '色'), el('div', { className: 'cols' }, ...Object.entries(D).map(([k, [l, d]]) => el('div', { className: 'col' }, el('label', {}, el('input', { type: 'color', id: 'club' + k, value: cc[k] || d, onchange: (e) => { cc[k] = e.target.value; app.setClub(app.club); } }), l))))];
  }
  function swing() {
    const P = app.phases();
    const seek = el('input', { type: 'range', id: 'seek', min: 0, max: 1000, step: 1, value: Math.round((app.t / app.dur) * 1000), 'aria-label': 'スイングの位置', oninput: (e) => { app.playing = false; app.t = (e.target.value / 1000) * app.dur; upd(); } });
    const big = el('button', { className: 'big', id: 'playb', onclick: () => { app.toggle(); upd(); } });
    setTimeout(upd);
    return [clubRow(), el('div', { className: 'play', style: 'margin-top:8px' }, big, seek), el('div', { className: 'row' }, ...[[1, '等速'], [0.5, '1/2'], [0.25, '1/4'], [0.1, '1/10']].map(([v, l]) => chip(l, app.speed === v, () => { app.speed = v; draw(); })), chip('くり返す', app.loop, () => { app.loop = !app.loop; draw(); })), el('h2', {}, 'この瞬間で止める'), el('div', { className: 'scroll' }, ...P.map(([n, t]) => chip(n, false, () => { app.playing = false; app.t = t; upd(); }))), el('div', { className: 'row', style: 'margin-top:4px' }, chip('1コマ戻す', false, () => app.nudge(-1 / 60)), chip('1コマ進める', false, () => app.nudge(1 / 60))), el('h2', {}, '持ち方と体の当たり'), el('div', { className: 'row' }, chip('点検と自動の直し', false, () => { tab = 'check'; draw(); }))];
  }
  // 点検中は、ほかのボタンを押せなくして「やめる」だけを出す
  const inspect = async (fix) => { const L = ['tabs', 'who', 'cams', 'home'].map($); L.forEach((e) => (e.inert = true)); $('body').replaceChildren(el('p', { id: 'chk', role: 'status' }, '準備しています…'), el('div', { className: 'bar' }, el('u', { id: 'chkbar' })), el('div', { className: 'row' }, chip('やめる', false, () => { app.stop = true; }))); try { await app.runCheck(fix); } catch (e) { console.error(e); msg = '点検の途中で止まりました。もう一度押してください'; } finally { L.forEach((e) => (e.inert = false)); draw(); $('body').scrollTop = 0; } };
  function check() {
    const c = active(), r = app.report?.id === c.id ? app.report : null, bad = r ? r.filter((q) => !good(q)) : [], done = r ? r.filter((q) => q.was && good(q)) : [], mm = (v) => (v * 1000).toFixed(v < 0.01 ? 1 : 0) + 'mm', was = (q, t) => (q.was && t ? el('small', {}, t + ' → ') : null), hit = (q) => (q.shaft.hit ? 'あたり' : 'なし'), arm = (q) => (q.arm.depth > 0.0005 ? mm(q.arm.depth) : 'なし');
    const sum = !r ? '' : `${r.who}の結果: ` + (r.stop ? `途中でやめました（${r.length}本まで）。` : '') + (bad.length ? `${done.length ? `${done.length}本を直しました。` : ''}${bad.length}本が引っかかっています。${r.fix && !r.stop ? '振り方だけでは直しきれないので、服か体型（腕・体の太さ）を少し変えてみてください。' : ''}` : done.length ? `引っかかった${done.length}本を、すべて直しました。「キャラ」で保存すると、ゲームでもこの振り方になります。` : 'すべて問題ありません。');
    const rows = r ? [...r].sort((a, b) => good(a) - good(b) || !!b.was - !!a.was).map((q) => el('tr', {}, el('td', {}, q.club), el('td', { className: q.grip > NG.grip ? 'ng' : '' }, mm(q.grip)), el('td', { className: q.shaft.hit ? 'ng' : 'ok' }, was(q, q.was?.shaft.hit && !q.shaft.hit && 'あたり'), hit(q)), el('td', { className: q.arm.depth > NG.arm ? 'ng' : 'ok' }, was(q, q.was && q.was.arm.depth > NG.arm && arm(q.was)), arm(q)), el('td', {}, el('button', { 'aria-label': q.club + 'を見る', onclick: () => { app.jump(q); } }, '見る')))) : [];
    return [el('p', { className: 'note' }, `${c.name}が今の服装で全クラブを振り、握りのずれ・クラブと体の接触・腕と胴のめり込みを調べます。引っかかったクラブは、手元の通り道や構えの距離を少し変えて自動で直します。`), el('div', { className: 'row' }, chip('点検して自動で直す', false, () => inspect(true), 'go'), chip('点検だけ', false, () => inspect(false)), Object.keys(c.fit || {}).length ? chip('直しを取り消す', false, () => { app.unfix(); draw(); }) : null, chip('骨を表示', app.bonesOn, () => { app.showBones(!app.bonesOn); draw(); })), msg ? el('p', { className: 'note' }, msg) : null, r ? el('p', { id: 'chk', role: 'status', className: bad.length ? 'ng' : 'ok' }, sum) : null, r ? el('table', {}, el('tr', {}, ...['クラブ', '握りのずれ', 'クラブと体', '腕と胴', ''].map((t) => el('th', {}, t))), ...rows) : null].filter(Boolean);
  }
  function upd() { const s = $('seek'); if (s) s.value = Math.round((app.t / app.dur) * 1000); const b = $('playb'); if (b) { const k = app.playing ? 'pause' : 'play'; if (b.dataset.k !== k) { b.dataset.k = k; b.innerHTML = ICON[k]; b.setAttribute('aria-label', app.playing ? '一時停止' : '再生'); } } }
  draw(); return { draw, upd, count, acting };
}
