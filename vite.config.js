import { defineConfig } from 'vite';
import { readdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
// 特別なクラブの絵（150 枚）を、公開用では 1 つのファイルにまとめる（読み込みの回数とファイルの数を減らす）。使う側は src/game/clubpic.js
const packClubs = () => { let dir; return { name: 'pack-clubs', apply: 'build', configResolved(c) { dir = resolve(c.root, c.build.outDir, 'thumbs') + '/'; }, closeBundle() {
  const L = readdirSync(dir).filter((f) => /^club_.+\.webp$/.test(f)); if (!L.length) return; writeFileSync(dir + 'clubs.json', JSON.stringify(Object.fromEntries(L.map((f) => [f.slice(5, -5), 'data:image/webp;base64,' + readFileSync(dir + f).toString('base64')])))); for (const f of L) rmSync(dir + f);
} }; };
export default defineConfig({ base: './', plugins: [packClubs()], build: { target: 'es2022', chunkSizeWarningLimit: 1200, assetsInlineLimit: 0 } });
