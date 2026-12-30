// npm run check:extras … 天気（どの天気でもホールアウトできるか・飛距離の落ち方）、リプレイの再現、称号と道具のデータの点検
import { readFileSync, existsSync } from 'node:fs';
import { LOOP } from '../../src/game/audio.js';
import { VOICES, KEYS } from '../../src/core/voices.js';
import { voiceIdOf } from '../../src/core/voiceplay.js';
import { cleanVoice, STARTERS } from '../../src/core/roster.js';
import { PUTTS } from '../../src/game/data/putts.js';
import { Terrain, S } from '../../src/game/terrain.js';
import { COURSES, courseOf } from '../../src/game/data/courses.js';
import { SKIES, pickSky, skyLook } from '../../src/game/data/skies.js';
import { THEMES } from '../../src/game/data/themes.js';
import { ITEMS } from '../../src/game/data/items.js';
import { TITLES } from '../../src/game/data/titles.js';
import { ICON2 } from '../../src/game/hud2.js';
import { Sim, YD } from '../../src/game/physics.js';
import { cpuShot, shoot, snap, revive, dist } from '../../src/game/shot.js';
import { RIVALS } from '../../src/game/data/rivals.js';
let bad = 0; const ok = (c, t) => { console.log((c ? '✓ ' : '✗ ') + t); if (!c) bad++; }, rng = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647), D = {};
for (const v of VOICES) { // 作ったキャラに付ける声が、全部の場面にそろっているか
  const j = `public/audio/voice_c_${v.id}.json`, m = existsSync(j) && existsSync(j.replace('.json', '.mp3')) ? JSON.parse(readFileSync(j)) : {}, no = KEYS.filter((k) => !v.lines[k] || !(m[k + '_0']?.[1] > 0.3 && m[k + '_0'][1] < 9)); ok(!no.length, `声「${v.name}」 ${KEYS.length}個のことば${no.length ? '　足りない・長さがおかしい: ' + no.join(' ') : ''}`);
}
ok(VOICES.length === 20 && new Set(VOICES.map((v) => v.id)).size === 20 && cleanVoice('neko') === 'neko' && cleanVoice('off') === 'off' && cleanVoice('toString') === null && voiceIdOf({ voice: 'off' }) === null && voiceIdOf({ gender: 'male' }) === 'seinen' && STARTERS.every((e) => cleanVoice(e.voice) === (e.voice ?? null)), '声の選び方（なし・決めていないとき・知らない名前）');
for (const sky in SKIES) { // 腕のよいライバルが回って、打ち切りにならないか
  let sum = 0, par = 0, over = 0; const R = rng(77); for (const [c, n] of [['yama', 1], ['kobito', 4], ['umi', 3], ['machi', 8], ['kazan', 9]]) { const h = courseOf(c).holes[n - 1], T = new Terrain(h), K = SKIES[sky], w = Math.max(K.min || 0, Math.min(9.5, h.wind[1] * (K.wind ?? 1))); T.wx = K.phys || null; const a = R() * 6.28, wind = [Math.cos(a) * w, Math.sin(a) * w], pin = { x: h.pins[0][0], z: h.pins[0][1] }; let p = { x: h.tee.x, y: T.height(h.tee.x, h.tee.z) + 0.05, z: h.tee.z }, k = 0; while (k < h.par * 2 + 2) { k++; const { b } = cpuShot(T, wind, p, pin, RIVALS[2], R); if (b.holed) break; if (b.end === S.WATER || b.end === S.OB) k++; else p = { x: b.x, y: b.y, z: b.z }; } if (k >= h.par * 2 + 2) over++; sum += k; par += h.par; }
  const T = new Terrain(courseOf('yama').holes[0]); T.wx = SKIES[sky].phys || null; const from = { x: 0, y: T.height(0, 0) + 0.05, z: 0 }, b = new Sim(T).run(shoot(T, from, { club: '1w', dir: 0, power: 1 })); D[sky] = dist(from, b) / YD; const r = D[sky] / D.sunny; ok(!over && sum - par < 12 && Math.abs(r - (SKIES[sky].yd ?? 1)) < 0.05, `${SKIES[sky].name}: 5ホール ${sum}打（PAR ${par}） ドライバー ${D[sky].toFixed(0)}ヤード（晴れの${(r * 100).toFixed(0)}%）`);
}
for (const c of COURSES) { const seen = new Set(), R = rng(9); for (let i = 0; i < 400; i++) seen.add(pickSky(c.theme, R)); let good = [...seen].every((k) => SKIES[k]) && seen.has('sunny'); for (const k in SKIES) { const L = skyLook(THEMES[c.theme], k); if (![...L.sky.g, ...L.sky.sea, L.sky.cloud, L.fog[0], L.sun[0]].every((q) => /^#[0-9a-f]{6}$/i.test(q))) good = false; } ok(good, `${c.name} の天気: ${[...seen].map((k) => SKIES[k].name).join('・')}`); }
{ const T = new Terrain(courseOf('yama').holes[2]); T.wx = SKIES.rain.phys; let same = true; for (const gel of [false, true]) for (const club of ['1w', '7i', 'kabuto', 'penguin']) { const b = shoot(T, { x: 0, y: T.height(0, 0) + 0.05, z: 0 }, { club, dir: 0.03, power: 0.9, err: 0.2, curve: 0.3 }, { gel }), q = JSON.parse(JSON.stringify(snap(b))), o = { wind: [2, -3], pin: T.hole.pins[0] }, x = new Sim(T, o).run(b), y = new Sim(T, o).run(revive(q, club, gel)); same &&= x.x === y.x && x.z === y.z && x.t === y.t; } ok(same, 'リプレイは、保存して読みなおしても同じ所に止まる'); const run = (gel) => { const b = new Sim(T).run(shoot(T, { x: 0, y: T.height(0, 0) + 0.05, z: 0 }, { club: '7i', dir: 0, power: 1 }, { gel })); return dist(b.land, b); }; ok(run(true) < run(false) * 0.7, `ピタッとジェル: 落ちてから ${run(false).toFixed(1)}m → ${run(true).toFixed(1)}m`); }
ok(new Set(TITLES.map((t) => t.id)).size === TITLES.length && new Set(TITLES.map((t) => t.name)).size === TITLES.length, `称号 ${TITLES.length}個`); { const a = { best: () => null, owns: () => false, cleared: () => false }; ok(TITLES.every((t) => !t.test(a, {})), '始めたばかりでは、どの称号もない'); } ok(ITEMS.every((i) => ICON2[i.icon] && i.price > 0), `使いきりの道具 ${ITEMS.length}種類`);
{ const all = [...COURSES, ...PUTTS].map((c) => c.music || c.id), info = JSON.parse(readFileSync(new URL('../../public/audio/info.json', import.meta.url))); ok(new Set(all).size === all.length && all.every((k) => LOOP[k] && existsSync(new URL(`../../public/audio/${k}.mp3`, import.meta.url))), `コースの曲: ${all.length}コースに 1 曲ずつ、音声がある`); ok(Object.entries(LOOP).every(([k, v]) => Math.abs(v - info[k]) < 1e-4), 'くり返しの長さが、録音と合っている'); }
{ const { tallies } = await import('../../src/game/data/courses.js'), f = [3, 2, 4, 3, 3, 2, 5, 3, 2], b = [2, 2, 3, 2, 4, 3, 2, 2, 3], J = JSON.stringify; ok(J(tallies('putt18', [...f, ...b])) === J([['putt', 27], ['puttb', 23], ['putt18', 50]]) && J(tallies('putt', f)) === J([['putt', 27]]) && J(tallies('puttb', b)) === J([['puttb', 23]]), 'パターゴルフの18ホールは、前半・後半・18ホールを別々に数える'); }
console.log(bad ? '不合格があります' : 'すべて合格'); process.exit(bad ? 1 : 0);
