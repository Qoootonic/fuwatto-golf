// 特別なクラブの絵。開発中は 1 枚ずつ、公開用（vite build）では 1 つにまとめた thumbs/clubs.json から出す（まとめるのは vite.config.js）
let pack; const load = () => (pack ??= fetch('./thumbs/clubs.json').then((r) => { if (!r.ok) throw 0; return r.json(); }).catch(() => { pack = null; return {}; }));
export function clubPic(id, img = new Image(320, 240)) {
  img.alt = ''; img.dataset.club = id; if (import.meta.env.DEV) { img.src = `./thumbs/club_${id}.webp`; return img; }
  load().then((p) => { if (p[id] && img.dataset.club === id) img.src = p[id]; }); return img;
}
