// 名前つきの特別なクラブの見た目。形は tools/bake/specials.mjs。
//  base  : 握り方・振り方・長さを借りる普通のクラブ（clubspec.js）
//  colors: 試着室で変えられる色 { 名前: [表示名, 色] }。下の parts から '$名前' で使う
//  parts : [形の名前, 材質の設定]。a / b は形についている 1 つめ・2 つめの模様の色
//  shaft : しま模様の 2 色（上の色, 下の色）と、しまの細かさ
import { SPECIALS2 } from './specials2.js';
const METAL = '#dfe3ea';
export const SPECIALS = {
  kujira: {
    label: 'くじらドライバー', base: 'driver', shaft: ['#7fd0ff', '#2f7de0', 7], ring: '#ffd166',
    colors: { main: ['からだ', '#3f8fe8'], belly: ['おなか', '#f4fbff'], jet: ['しぶき', '#a9e8ff'], grip: ['グリップ', '#2459b8'] },
    parts: [['kujira_face', { kind: 'metal', color: METAL, a: '#ffd166', b: '#6d7f97', gloss: 0.24 }], ['kujira_body', { kind: 'plastic', color: '$main', a: '$belly', b: '#b9d6ee', gloss: 0.26 }], ['kujira_eye', { kind: 'plastic', color: '#1b2338', a: '#ffffff', gloss: 0.08 }], ['kujira_cheek', { kind: 'plastic', color: '#ff9dbb', gloss: 0.4 }], ['kujira_jet', { kind: 'plastic', color: '$jet', gloss: 0.08 }]],
  },
  rocket: {
    label: 'ロケットウッド', base: 'driver', shaft: ['#ffffff', '#ff5a4d', 5], ring: '#ffd166',
    colors: { main: ['からだ', '#ffffff'], fin: ['羽根と先', '#ff4b45'], window: ['窓', '#3fb6ff'], grip: ['グリップ', '#d8332f'] },
    parts: [['rocket_face', { kind: 'metal', color: METAL, a: '$fin', b: '#6d7f97', gloss: 0.24 }], ['rocket_body', { kind: 'plastic', color: '$main', a: '$fin', b: '#ffc640', gloss: 0.2 }], ['rocket_ring', { kind: 'metal', color: '#ffcf5a', gloss: 0.18 }], ['rocket_window', { kind: 'plastic', color: '$window', a: '#ffffff', gloss: 0.05 }], ['rocket_nozzle', { kind: 'metal', color: '#7d879a', gloss: 0.3 }], ['rocket_flame', { kind: 'plastic', color: '#ffd840', a: '#ff7a22', gloss: 0.3, glow: 0.55 }]],
  },
  neko: {
    label: 'にくきゅうアイアン', base: 'iron', shaft: ['#ffe9cf', '#f0a860', 6], ring: '#ff5d7a',
    colors: { main: ['手', '#fff6ea'], arm: ['うで', '#f6b26b'], pad: ['肉球', '#ff8fab'], collar: ['首輪', '#ff4f6d'], grip: ['グリップ', '#e8924a'] },
    parts: [['neko_paw', { kind: 'plastic', color: '$main', a: '$arm', gloss: 0.62 }], ['neko_face', { kind: 'metal', color: METAL, b: '#7b8496', gloss: 0.3 }], ['neko_pad', { kind: 'plastic', color: '$pad', gloss: 0.34 }], ['neko_collar', { kind: 'cloth', color: '$collar', gloss: 0.5 }], ['neko_bell', { kind: 'metal', color: '#ffc93c', gloss: 0.16 }]],
  },
  ichigo: {
    label: 'いちごウェッジ', base: 'iron', shaft: ['#ffffff', '#ff9db4', 6], ring: '#ffd166',
    colors: { main: ['実', '#f0243f'], seed: ['種', '#ffe28a'], leaf: ['葉', '#4cc257'], grip: ['グリップ', '#2f9440'] },
    parts: [['ichigo_berry', { kind: 'plastic', color: '$main', gloss: 0.16 }], ['ichigo_face', { kind: 'plastic', color: '#ff9aa8', a: '#fff4ee', b: '#ee5c74', gloss: 0.34 }], ['ichigo_seed', { kind: 'plastic', color: '$seed', gloss: 0.3 }], ['ichigo_leaf', { kind: 'plastic', color: '$leaf', gloss: 0.4 }]],
  },
  kame: {
    label: 'かめさんサンド', base: 'iron', shaft: ['#eef7c8', '#58b368', 6], ring: '#ffd166',
    colors: { main: ['こうら', '#2f9e5b'], rim: ['ふち', '#f2dc8c'], skin: ['からだ', '#a9dc6a'], grip: ['グリップ', '#2b7a48'] },
    parts: [['kame_neck', { kind: 'metal', color: METAL, gloss: 0.26 }], ['kame_face', { kind: 'metal', color: METAL, b: '#7b8496', gloss: 0.34 }], ['kame_shell', { kind: 'plastic', color: '$main', a: '$rim', b: '#17653a', gloss: 0.24 }], ['kame_skin', { kind: 'plastic', color: '$skin', a: '#ff9f9f', b: '#3f6b2c', gloss: 0.45 }], ['kame_eye', { kind: 'plastic', color: '#1b2338', a: '#ffffff', gloss: 0.08 }]],
  },
  hiyoko: {
    label: 'ひよこパター', base: 'putter', shaft: ['#fff6c9', '#ffc93c', 5],
    colors: { main: ['ひよこ', '#ffe04a'], shell: ['から', '#fffaf0'], beak: ['くちばし', '#ff8a2b'], grip: ['グリップ', '#ff9f2e'] },
    parts: [['hiyoko_blade', { kind: 'metal', color: METAL, gloss: 0.28 }], ['putter_field', { kind: 'metal', color: METAL, b: '#8f97a6', gloss: 0.45 }], ['hiyoko_body', { kind: 'plastic', color: '$main', b: '#ff8a2b', gloss: 0.6 }], ['hiyoko_shell', { kind: 'plastic', color: '$shell', gloss: 0.42 }], ['hiyoko_eye', { kind: 'plastic', color: '#1b2338', a: '#ffffff', gloss: 0.08 }], ['hiyoko_cheek', { kind: 'cloth', color: '#ff9a8a', gloss: 0.7 }], ['hiyoko_beak', { kind: 'plastic', color: '$beak', b: '#c65a10', gloss: 0.35 }]],
  },
};
Object.assign(SPECIALS, SPECIALS2);
