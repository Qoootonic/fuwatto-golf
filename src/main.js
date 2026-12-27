// 画面の切り替え: タイトルとゲーム（game/） ⇄ 試着室（studio/）
import { save } from './core/save.js';
import './core/models.js';
const $ = (i) => document.getElementById(i);
export const loading = (t, k) => { const e = $('load'); if (t === null) { e.classList.add('off'); return; } e.classList.remove('off'); $('loadmsg').textContent = t; if (k != null) $('bar').style.width = k * 100 + '%'; };
let cur = null, busy = false;
async function go(name) {
  if (busy) return; busy = true; loading('読み込み中…', 0.02);
  try {
    cur?.close(); cur = null; $('screen').replaceChildren(); document.body.dataset.screen = name;
    if (name === 'studio') { const { openStudio } = await import('./studio/app.js'); cur = await openStudio({ loading, home: () => { location.hash = ''; } }); }
    else { const { openGame } = await import('./game/app.js'); cur = await openGame({ loading, studio: () => { location.hash = 'studio'; } }); }
    loading(null);
  } catch (e) { console.error(e); loading('読み込みに失敗しました: ' + e.message, 0); }
  busy = false; if (want() !== name) go(want());
}
const want = () => (location.hash === '#studio' ? 'studio' : 'game');
addEventListener('hashchange', () => { if (document.body.dataset.screen !== want()) go(want()); });
save.connect(); go(want());
