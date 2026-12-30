// npm run check:story … ストーリーモードのデータの点検（コース・ホール・ぬし・ごほうび・会話・絵があるか）
import { existsSync, readFileSync } from 'node:fs';
import { CHAPTERS, BOSSES, ENDING, ENDING2, MAIN, bossOf, sayOf } from '../../src/game/data/story.js';
import { BOSS_LOOK } from '../../src/game/data/bosslook.js';
import { COURSES } from '../../src/game/data/courses.js';
import { PUTTS } from '../../src/game/data/putts.js';
import { CLUB } from '../../src/game/data/clubs.js';
import * as catalog from '../../src/core/catalog.js';
import { PARTS, MARKS } from '../../src/core/looks.js';
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('✗ ' + t); } };
ok(CHAPTERS.length === COURSES.length && new Set(CHAPTERS.map((c) => c.course)).size === COURSES.length, 'コースごとに 1 章'); const gifts = new Set();
CHAPTERS.forEach((C, i) => { const n = `第${i + 1}章`, K = COURSES.find((c) => c.id === C.course), b = bossOf(C.boss), g = CLUB[C.gift]; ok(K, n + ' コース'); ok(b, n + ' ぬし'); ok(g?.special && !gifts.has(C.gift), n + ' ごほうび'); gifts.add(C.gift); ok(existsSync(`public/thumbs/${C.boss}.webp`), n + ' ぬしの絵'); ok(C.stages.length === 4 && C.stages[3].k === 'full' && C.stages[3].holes.length === 18 && C.stages[3].win, n + ' 寄り道が 3 つと、18 ホールの勝負'); ok(C.intro.length && C.intro.every(([k, j]) => C.stages[k].say[j]) && sayOf(i, 3, true).some((q) => q[0] === 'boss' && q[2]?.startsWith('s3') === false), n + ' はじめのあいさつ');
  for (const G of C.stages) { const k = G.course ? PUTTS.find((c) => c.id === G.course) : K, t = `${n}「${G.name}」`; ok(k, t + ' コース'); ok(!!G.course === (G.k === 'putt'), t + ' 種類'); if (['par', 'putt', 'full'].includes(G.k)) ok(G.holes?.length && G.holes.every((h) => k.holes.some((x) => x.no === h)), t + ' ホール'); else ok(['near', 'drive', 'target'].includes(G.k), t + ' ミニゲーム'); ok(G.k === 'full' || Number.isFinite(G.goal), t + ' 目標'); ok(G.say?.length && G.say.every(([w, x]) => (w === 'cad' || w === 'boss') && x.length <= 60), t + ' 会話'); } });
// ぬしのせりふに、ぜんぶ録音があるか
CHAPTERS.forEach((C) => { const j = `public/audio/voice_${C.boss}.json`, v = existsSync(j) && existsSync(j.replace('.json', '.mp3')) ? JSON.parse(readFileSync(j)) : null; ok(v, C.boss + ' 録音'); if (v) [...C.stages.flatMap((G, s) => G.say.filter((q) => q[0] === 'boss').map((_, i) => `s${s}_${i}`)), 'win_0'].forEach((k) => ok(v[k]?.[1] > 0.4 && v[k][1] < 16, `${C.boss} ${k} の録音`)); });
ok(ENDING.length && ENDING2.length && CHAPTERS[MAIN], 'おわりの会話'); BOSSES.forEach((b, i) => { if (i) ok(b.err <= BOSSES[i - 1].err && b.pow <= BOSSES[i - 1].pow, b.name + ' だんだん強くなる'); const w = BOSS_LOOK[b.id]; ok(w, b.name + ' 見た目'); const G = w.base === 'mina' ? 'female' : 'male'; for (const [s, v] of Object.entries(w.outfit)) if (v?.id) ok(catalog.items(s, G)[v.id], `${b.name} ${s} ${v.id}`); for (const [s, v] of Object.entries(w.look.parts || {})) ok(PARTS[s].items[v], `${b.name} ${s} ${v}`); for (const m of w.look.marks || []) ok(MARKS[m], `${b.name} ${m}`); });
console.log(bad ? '不合格があります' : `すべて合格（${CHAPTERS.length} 章・${CHAPTERS.length * 4} 場面）`); process.exit(bad ? 1 : 0);
