// Windows 版（exe）の自動アップデートの表示。取って入れかえるのは win/update.go。ここは、ようすを聞いて出し、「切りかえる」を伝えるだけ
import { save } from '../core/save.js';
const ask = async (p, o) => { const r = await fetch('./api/' + p, { cache: 'no-store', signal: AbortSignal.timeout(4000), ...o }); if (!r.ok) throw 0; return r.json(); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const TEXT = { check: () => '新しい版を調べています', latest: (q) => `第${q.build}版・最新です`, load: (q) => `新しい版を受けとり中 ${q.percent}%`, ready: () => '新しい版に切りかえる', fail: (q) => `第${q.build}版（つながったら調べます）`, manual: () => '新しい版をダウンロード' };
// タイトルに出す札。ready なら切りかえ、manual（書きこめない場所にある）ならダウンロードの案内
export function exePill(el, icon, { onReady, onManual }) {
  const t = el('span', {}), b = el('button', { className: 'hdl exe', hidden: true }, icon('dl'), t); let st = '';
  b.onclick = () => (st === 'ready' ? onReady() : st === 'manual' ? onManual() : null);
  (async () => { do { try { const q = await ask('update'); st = q.state; b.hidden = !TEXT[st]; t.textContent = TEXT[st]?.(q) || ''; b.dataset.st = st; b.disabled = st !== 'ready' && st !== 'manual'; } catch { b.hidden = true; } await wait(st === 'load' || st === 'check' ? 1000 : 10000); } while (b.isConnected); })();
  return b;
}
// 保存を送りきってから新しい exe に引きつぎ、動き出したら読み直す。だめなら false
export async function exeSwitch() {
  try {
    const { build } = await ask('update'); for (let i = 0; i < 20 && save.dirty().length; i++) { save.flush(); await wait(300); } await ask('restart', { method: 'POST', headers: { 'X-Fuwatto': '1' } });
    for (let i = 0; i < 80; i++) { await wait(500); try { if ((await ask('who')).build > build) { try { sessionStorage.setItem('exe-new', '1'); } catch { /* 知らせが出ないだけ */ } location.reload(); return true; } } catch { /* まだ */ } }
  } catch { /* 下で知らせる */ }
  return false;
}
export const exeNew = () => { try { const v = sessionStorage.getItem('exe-new'); sessionStorage.removeItem('exe-new'); return !!v; } catch { return false; } };
