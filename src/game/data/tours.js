// トーナメント。course: コースの id / kind: PLANS の名前 / field: ほかの選手の、1 ホールあたりの平均（パーとの差）[うまい人, 苦手な人] / prize: 1〜5 位のコイン
//  前の大会で 5 位までに入ると、次の大会に出られる
export const TOURS = [
  { id: 'beginner', name: 'ひよっこカップ', course: 'yama', kind: 'h3', star: 1, field: [0.35, 1.7], prize: [200, 120, 80, 50, 30], note: 'はじめての大会。3ホールだけ', color: '#5fc24a' },
  { id: 'yama', name: 'やまびこオープン', course: 'yama', kind: 'f9', star: 1, field: [0.15, 1.35], prize: [500, 300, 200, 120, 80], note: '高原に、お祭り気分の選手が集まる', color: '#2f9ae0' },
  { id: 'umi', name: 'しおかぜマリンカップ', course: 'umi', kind: 'f9', star: 2, field: [0, 1.15], prize: [700, 420, 280, 170, 110], note: '海からの風と勝負', color: '#12b5c4' },
  { id: 'momiji', name: 'もみじ杯', course: 'momiji', kind: 'b9', star: 2, field: [-0.12, 1], prize: [900, 540, 360, 210, 140], note: '秋の夕ぐれの、静かな熱戦', color: '#e8743a' },
  { id: 'akane', name: 'あかねチャレンジ', course: 'akane', kind: 'f9', star: 3, field: [-0.22, 0.85], prize: [1200, 720, 480, 280, 180], note: 'まっすぐ打てる人が強い', color: '#d2503a' },
  { id: 'yuki', name: 'こなゆきクラシック', course: 'yuki', kind: 'b9', star: 4, field: [-0.32, 0.7], prize: [1500, 900, 600, 350, 220], note: '名手だけが残る、雪山の大会', color: '#6a8fe8' },
  { id: 'fuwa', name: 'ふわっと選手権', course: 'yama', kind: 'r18', star: 5, field: [-0.42, 0.55], prize: [3000, 1800, 1200, 700, 450], note: '18ホールで決める、年に一度の大一番', color: '#e8a51c' },
];
export const tourOf = (id) => TOURS.find((t) => t.id === id);
const NAMES = ['むぎ', 'ソラ', 'リン', 'タイガ', 'ことり', 'はやて', 'あんず', 'ごまお', 'シオン', 'なつめ', 'ドンちゃん', 'ユズ', 'カイ', 'まめ子', 'ロッキー'];
const rnd = (a, b, c) => { let h = Math.imul(a + 1, 374761393) ^ Math.imul(b + 7, 668265263) ^ Math.imul(c + 13, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
// ほかの選手の成績は、大会の番号（seed）と選手とホールだけで決まる。途中でやめて続けても同じ
export function scoreOf(tour, seed, i, hole, par) {
  const r = (k) => rnd(seed, i * 31 + k, hole), u = rnd(seed, i, 999), m = tour.field[0] + (tour.field[1] - tour.field[0]) * ((i + 0.5 + (u - 0.5) * 3) / NAMES.length), g = r(1) + r(2) + r(3) - 1.5;
  return Math.max(par === 3 ? 1 : par - 2, par + Math.max(-2, Math.min(4, Math.round(m + g * 1.35))));
}
// 順位表。scores はあなたの打数（終わったホールの分だけ）
export function board(tour, seed, holes, pars, scores, me = 'あなた') {
  const n = scores.length, row = (name, f, i) => { let d = 0; for (let k = 0; k < n; k++) d += f(k) - pars[k]; return { name, d, i }; };
  const L = [row(me, (k) => scores[k], -1), ...NAMES.map((nm, i) => row(nm, (k) => scoreOf(tour, seed, i, holes[k], pars[k]), i))].sort((a, b) => a.d - b.d || a.i - b.i); L.forEach((r) => { r.rank = 1 + L.filter((q) => q.d < r.d).length; r.tie = L.some((q) => q !== r && q.d === r.d); }); return L;
}
