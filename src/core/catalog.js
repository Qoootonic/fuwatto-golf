// 着せ替えの一覧。id は GLB の中の部品名の後半（例: top_polo → polo）
export const SLOTS = {
  hair: { label: '髪型', items: { female: { pony: 'ポニーテール', long: 'ロング', bob: 'ボブ', wave: 'ゆるウェーブ', twin: 'ツインテール', braid: 'おさげ', bun: 'お団子', short: 'ショート' }, male: { short: 'ショート', center: 'センターパート', tied: '後ろ結び', wolf: 'ウルフ', buzz: 'ベリーショート', curl: 'パーマ' } } },
  hat: { label: '帽子', none: true, items: { visor: 'サンバイザー', cap: 'キャップ', bucket: 'バケットハット', beret: 'ベレー帽', straw: '麦わら帽子', band: 'ヘアバンド', ribbon: 'リボン', neko: 'ねこ耳', flower: '花の髪飾り' } },
  top: { label: 'トップス', none: { male: true }, items: { female: { polo: '半袖ポロ', tee: 'Tシャツ', sleeveless: 'ノースリーブポロ', mock: '長袖モックネック', shirt: 'ボタンシャツ', onepiece: '水着ワンピース', onepiece_belt: 'ベルトつき水着', swimtop: 'スポーツ水着トップ', bikini: 'ビキニ', bikini_tie: 'ひも結びビキニ', frill: 'フリルビキニ', resort: 'リゾートビキニ' }, male: { polo: '半袖ポロ', tee: 'Tシャツ', sleeveless: 'ノースリーブポロ', mock: '長袖モックネック', shirt: 'ボタンシャツ' } } },
  outer: { label: '上着', none: true, items: { vest: 'ニットベスト', cardigan: 'カーディガン', blouson: 'ブルゾン', jacket: 'オープンジャケット' } },
  bottom: { label: 'ボトムス', none: { female: /^onepiece/ }, items: { female: { skirt: 'プリーツスカート', flare: 'フレアスカート', midi: 'ロングスカート', shorts: 'ショートパンツ', pants: 'ロングパンツ', wide: 'ワイドパンツ', swim: '水着ボトム', bikini: 'リボンビキニ', bikini_tie: 'ひも結びビキニ', resort: 'フリルスカート水着', pareo: 'パレオ', surf: 'サーフパンツ' }, male: { pants: 'ロングパンツ', wide: 'ワイドパンツ', shorts: 'ハーフパンツ', cropped: 'クロップドパンツ', surf: 'サーフパンツ' } } },
  socks: { label: '靴下', none: true, items: { short: 'ショート', crew: 'クルー', high: 'ハイソックス' } },
  shoes: { label: '靴', items: { saddle: 'サドルシューズ', sporty: 'スポーティ', hicut: 'ハイカット', slide: 'ビーチサンダル' } },
  glove: { label: 'グローブ', none: true, items: { on: '左手グローブ' } },
  acc: { label: '小物', none: true, items: { round: '丸めがね', square: '四角めがね', sun: 'サングラス', earring: 'イヤリング' } },
};
export const FRINGE = { sweep: 'ななめ', sweepr: 'ななめ（逆）', full: 'ぱっつん', thin: 'うす前髪', part: 'センター分け', none: 'おでこ出し' };
export const FRINGE_OF = { bob: 'full', wave: 'sweepr', twin: 'full', braid: 'part', bun: 'thin', short: 'sweepr' }; // 決めていないときの前髪
export const items = (slot, gender) => SLOTS[slot].items[gender] || SLOTS[slot].items;
export const SKINS = { 色白: '#ffece3', 標準: '#ffe3d3', ナチュラル: '#f6cfb4', 小麦色: '#e2aa7e', 日焼け: '#c88c62', 褐色: '#9a6446', ダーク: '#6f4634' };
export const isSwim = (id) => /onepiece|swimtop|bikini|frill|resort|flower|^swim$|pareo|surf|slide/.test(id);
export const canNone = (slot, o, gender) => { const n = SLOTS[slot].none; return n === true || (n?.[gender] === true) || (n?.[gender] instanceof RegExp && n[gender].test(o.top?.id)); };
// 組み合わせの決まり: 水着ボトムは上下セットの水着トップとだけ。ワンピース以外ではボトムスを省けない
export function tidy(o, gender) {
  if (gender === 'female') {
    const two = /swimtop|bikini|frill|resort/.test(o.top?.id);
    if (/^(swim|bikini|bikini_tie|resort)$/.test(o.bottom?.id) && !two) o.bottom = /^onepiece/.test(o.top?.id) ? null : { ...o.bottom, id: 'shorts' };
    if (!o.bottom && !/^onepiece/.test(o.top?.id)) o.bottom = two ? { ...o.top, id: { swimtop: 'swim', resort: 'resort', bikini_tie: 'bikini_tie' }[o.top.id] || 'bikini' } : L('shorts', '#ffffff', '#4cb4ff');
  }
  return o;
}
// 色: c=本体, a=差し色, b=差し色2, p=柄の種類, p1/p2=柄の色
export const COLOR_LABEL = {
  hair: { c: '髪色', a: '毛先・ツヤ' }, hat: { c: '本体', a: 'つば', b: 'ライン' }, top: { c: '本体', a: '襟・袖口', b: 'ボタン' }, outer: { c: '本体', a: '切り替え', b: 'ライン' }, bottom: { c: '本体', a: 'ライン', b: 'ベルト' }, socks: { c: '本体', a: 'ライン' }, shoes: { c: '本体', a: '切り替え', b: '底・ひも' }, glove: { c: '本体', a: '切り替え' }, acc: { c: '本体', a: 'レンズ・飾り' },
};
export const PATTERNED = ['hat', 'top', 'outer', 'bottom'];

const L = (id, c, a, b, p = 'none', p1, p2) => ({ id, c, a: a || c, b: b || a || c, p, p1: p1 || a || '#ffffff', p2: p2 || b || '#ffffff' });
export const CHARACTERS = {
  mina: { name: 'ミナ', gender: 'female', age: '24歳', model: 'female', eye: '#1f9fd0', skin: '#ffe3d3', presets: {
    '青空ツアー': { hair: L('pony', '#ff5d7e', '#ffb3a0'), hat: L('visor', '#ffffff', '#2f7bff', '#ff5d7e'), top: L('polo', '#ffffff', '#2f7bff', '#2f7bff'), outer: L('vest', '#4cb4ff', '#ffffff', '#ffe066', 'argyle', '#ffffff', '#1c4fd0'), bottom: L('skirt', '#1f3fae', '#ffffff', '#ffffff', 'check', '#4f8bff', '#ffffff'), socks: L('high', '#ffffff', '#2f7bff'), shoes: L('saddle', '#ffffff', '#2f7bff', '#ffffff'), glove: L('on', '#ffffff', '#ff5d7e'), extra: '#2f7bff' },
    'ツインポップ': { hair: L('twin', '#ff8fc4', '#ffe0f2'), fringe: 'full', hat: L('ribbon', '#ffffff', '#5a49c9', '#ffd23c'), top: L('tee', '#ffffff', '#5a49c9', '#5a49c9', 'heart', '#ff8fc4'), outer: null, bottom: L('flare', '#5a49c9', '#ffffff', '#ffffff', 'grad', '#ff8fc4'), socks: L('high', '#ffffff', '#5a49c9'), shoes: L('sporty', '#ffffff', '#ff8fc4', '#5a49c9'), glove: L('on', '#ffffff', '#ff8fc4'), extra: '#5a49c9' },
    'カフェテラス': { hair: L('braid', '#7a4a35', '#c98a5e'), fringe: 'part', hat: L('beret', '#8a2f3b', '#6d2230', '#6d2230'), top: L('mock', '#f7ead6', '#8a2f3b', '#f7ead6'), outer: L('vest', '#c79a5b', '#8a2f3b', '#f7ead6', 'hound', '#8a5a34'), bottom: L('midi', '#5b3a2c', '#c79a5b', '#c79a5b'), socks: L('crew', '#f7ead6', '#8a2f3b'), shoes: L('saddle', '#f7ead6', '#6b4030', '#f7ead6'), glove: L('on', '#ffffff', '#8a2f3b'), acc: L('round', '#3a2a22', '#3a2a22'), extra: '#8a2f3b' },
    'レモンソーダ': { hair: L('bob', '#ffcf4a', '#fff0a8'), hat: L('cap', '#23c4b2', '#ffffff', '#ffffff'), top: L('sleeveless', '#fff27a', '#ffffff', '#23c4b2', 'none'), outer: null, bottom: L('shorts', '#ffffff', '#23c4b2', '#23c4b2'), socks: L('crew', '#ffffff', '#ffd23c'), shoes: L('sporty', '#ffffff', '#23c4b2', '#ffd23c'), glove: L('on', '#ffffff', '#23c4b2'), extra: '#23c4b2' },
    'ベリークラシック': { hair: L('long', '#4a5bd8', '#93b4ff'), hat: null, top: L('polo', '#ffe3ec', '#ffffff', '#d62d5b'), outer: L('cardigan', '#d62d5b', '#ffffff', '#ffffff'), bottom: L('flare', '#fff6f0', '#d62d5b', '#7a2b3e'), socks: L('crew', '#ffffff', '#d62d5b'), shoes: L('hicut', '#fff6f0', '#d62d5b', '#ffffff'), glove: L('on', '#ffffff', '#d62d5b'), extra: '#d62d5b' },
    'グレープウィンド': { hair: L('wave', '#9b5de5', '#f3a6ff'), hat: L('bucket', '#fff7ea', '#9b5de5', '#9b5de5'), top: L('mock', '#ffffff', '#9b5de5', '#dcc6ff'), outer: null, bottom: L('pants', '#5a3fc0', '#ffffff', '#ffffff'), socks: L('short', '#ffffff'), shoes: L('sporty', '#ffffff', '#9b5de5', '#ff9de0'), glove: L('on', '#ffffff', '#9b5de5'), extra: '#ffd166' },
    'マリンスイム': { hair: L('pony', '#ff5d7e', '#ffb3a0'), hat: L('visor', '#ffffff', '#1f74ff', '#ffd23c'), top: L('onepiece', '#1c3f9e', '#ffffff', '#4cb4ff'), outer: null, bottom: null, socks: null, shoes: L('slide', '#ffffff', '#1f74ff'), glove: L('on', '#ffffff', '#1f74ff'), extra: '#ffd23c' },
    'トロピカルビーチ': { hair: L('wave', '#ff8a2b', '#ffe08a'), hat: L('bucket', '#fff7ea', '#23c4b2', '#ff6fa8'), top: L('swimtop', '#23c4b2', '#ffffff', '#ffffff'), outer: null, bottom: L('pareo', '#23c4b2', '#ffffff', '#ffffff', 'star', '#ffe066'), socks: null, shoes: L('slide', '#ffffff', '#23c4b2'), glove: L('on', '#ffffff', '#23c4b2'), extra: '#ff6fa8' },
    'サマービキニ': { hair: L('long', '#4a5bd8', '#93b4ff'), hat: L('visor', '#ffffff', '#ff4f5e', '#ffd23c'), top: L('bikini', '#ff4f5e', '#ffffff', '#ffffff', 'dot', '#ffffff'), outer: null, bottom: L('bikini', '#ff4f5e', '#ffffff', '#ffffff', 'dot', '#ffffff'), socks: null, shoes: L('slide', '#ffffff', '#ff4f5e'), glove: L('on', '#ffffff', '#ff4f5e'), extra: '#ffffff' },
    'リゾートビーチ': { hair: L('pony', '#2b2436', '#7a6fa8'), hat: L('flower', '#ffffff', '#ff6fa8', '#ffe9a8'), top: L('resort', '#ffffff', '#27346e', '#9aa6bd'), outer: null, bottom: L('resort', '#ffffff', '#27346e', '#9aa6bd'), socks: null, shoes: L('slide', '#ffffff', '#27346e'), glove: L('on', '#ffffff', '#27346e'), extra: '#ffffff' },
    'コーラルビーチ': { hair: L('bun', '#6b3f34', '#c98a5e', '#ff8f86'), fringe: 'sweep', hat: null, top: L('bikini_tie', '#ff8f86', '#f0675f', '#ffffff'), outer: null, bottom: L('bikini_tie', '#ff8f86', '#f0675f', '#ffffff'), socks: null, shoes: L('slide', '#ffffff', '#f0675f', '#ffffff'), glove: L('on', '#ffffff', '#f0675f'), extra: '#f0675f' },
    '千鳥マリン': { hair: L('long', '#2b2436', '#6a6f8c'), fringe: 'sweep', hat: L('flower', '#dff1ff', '#8fc7ea', '#ffe9a8'), top: L('onepiece_belt', '#f4f8fc', '#ffffff', '#a9d6f2', 'hound', '#2f6fa8'), outer: null, bottom: null, socks: null, shoes: L('slide', '#ffffff', '#2f6fa8'), glove: L('on', '#ffffff', '#2f6fa8'), acc: L('earring', '#ffffff', '#ffffff'), extra: '#a9d6f2' },
    'フリルサマー': { hair: L('bob', '#ffcf4a', '#fff0a8'), hat: L('bucket', '#ffffff', '#4cb4ff', '#ffd23c'), top: L('frill', '#7cc8ff', '#ffffff', '#ffffff'), outer: null, bottom: L('bikini', '#7cc8ff', '#ffffff', '#ffffff'), socks: null, shoes: L('slide', '#ffffff', '#4cb4ff'), glove: L('on', '#ffffff', '#4cb4ff'), extra: '#ffd23c' } } },
  ren: { name: 'レン', gender: 'male', age: '27歳', model: 'male', eye: '#c9701c', skin: '#ffd8bb', presets: {
    'サンライズ': { hair: L('short', '#f2a72e', '#ffe08a'), hat: null, top: L('polo', '#ffffff', '#ff6a2b', '#ff6a2b', 'none'), outer: L('blouson', '#ffffff', '#ff6a2b', '#1d2f6f'), bottom: L('pants', '#24408f', '#ffffff', '#ffffff'), socks: L('short', '#ffffff'), shoes: L('sporty', '#ffffff', '#ff6a2b', '#24408f'), glove: L('on', '#ffffff', '#24408f'), extra: '#24408f' },
    'ストリート': { hair: L('wolf', '#e8ecf5', '#8fa6d8'), hat: null, top: L('tee', '#1c2140', '#ff4f5e', '#ffffff', 'diag', '#2f3a6b'), outer: null, bottom: L('cropped', '#e6e9f2', '#1c2140', '#1c2140'), socks: L('crew', '#ffffff', '#ff4f5e'), shoes: L('hicut', '#ff4f5e', '#ffffff', '#ffffff'), glove: L('on', '#1c2140', '#ff4f5e'), acc: L('sun', '#1c2140', '#3b2a66'), extra: '#ff4f5e' },
    'クラブハウス': { hair: L('center', '#7a4a35', '#d79a6b'), hat: null, top: L('polo', '#ffffff', '#1b6b5a', '#1b6b5a'), outer: L('vest', '#1b8a6f', '#fff2cf', '#ffcf5a', 'argyle', '#0f5f4d', '#fff2cf'), bottom: L('shorts', '#f3e6cc', '#c49a5a', '#8a4b2a'), socks: L('high', '#ffffff', '#1b8a6f'), shoes: L('saddle', '#ffffff', '#8a4b2a', '#ffffff'), glove: L('on', '#ffffff', '#1b8a6f'), extra: '#1b8a6f' },
    'ナイトブルー': { hair: L('tied', '#3f6fe0', '#a7d4ff'), hat: null, top: L('mock', '#1c2140', '#46d5ff', '#46d5ff'), outer: null, bottom: L('cropped', '#ffffff', '#46d5ff', '#1c2140'), socks: L('short', '#1c2140'), shoes: L('hicut', '#ffffff', '#46d5ff', '#ffffff'), glove: L('on', '#1c2140', '#46d5ff'), extra: '#46d5ff' },
    'トロピカル': { hair: L('short', '#d8403a', '#ffb08a'), hat: L('cap', '#ffffff', '#ff4f5e', '#ff4f5e'), top: L('polo', '#ff5a63', '#ffffff', '#ffffff', 'stripe', '#ffffff'), outer: null, bottom: L('shorts', '#2b3a78', '#ffffff', '#ffffff', 'none'), socks: L('crew', '#ffffff', '#ff4f5e'), shoes: L('sporty', '#ffffff', '#2b3a78', '#ff4f5e'), glove: L('on', '#ffffff', '#ff4f5e'), extra: '#ff4f5e' },
    'シティウォーク': { hair: L('curl', '#2a211f', '#6b4c3a'), hat: null, top: L('shirt', '#fbf7ee', '#fbf7ee', '#fbf7ee', 'multi', '#c98f3c', '#2f5f8a'), outer: L('jacket', '#7a5236', '#64412a', '#d9c39a'), bottom: L('wide', '#f3eee0', '#dcd3bd', '#2a211f'), socks: L('short', '#1c1a1f'), shoes: L('saddle', '#1f1d22', '#1f1d22', '#121114'), glove: L('on', '#ffffff', '#7a5236'), extra: '#2a211f' },
    'サーフデイ': { hair: L('short', '#f2a72e', '#ffe08a'), hat: null, top: null, outer: null, bottom: L('surf', '#1f74ff', '#ffffff', '#ffd23c', 'none'), socks: null, shoes: L('slide', '#1c2140', '#ffd23c'), glove: L('on', '#ffffff', '#1f74ff'), extra: '#24408f' } } },
};
