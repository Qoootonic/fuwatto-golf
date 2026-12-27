// AI で作ったモデル（GLB）の置き場。大きいので IndexedDB に入れる
import { save } from './save.js';
let db; const open = () => (db ??= new Promise((ok, ng) => { const r = indexedDB.open('fuwatto-golf', 1); r.onupgradeneeded = () => r.result.createObjectStore('models'); r.onsuccess = () => ok(r.result); r.onerror = () => { db = null; ng(r.error); }; r.onblocked = () => ng(new Error('blocked')); }));
const run = async (mode, f) => { const d = await open(); return new Promise((ok, ng) => { const t = d.transaction('models', mode), r = f(t.objectStore('models')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => ng(t.error || new Error('保存できませんでした')); }); };
export const putModel = (id, buf) => run('readwrite', (s) => s.put(buf, id));
export const delModel = (id) => run('readwrite', (s) => s.delete(id)).catch(() => {});
export const modelIds = () => run('readonly', (s) => s.getAllKeys());
export async function getModel(id) {
  const local = await run('readonly', (s) => s.get(id)).catch(() => null); if (local) return local;
  if (save.server) { const r = await fetch(`./api/blob/${id}`).catch(() => null); if (r?.ok) { const b = await r.arrayBuffer(); putModel(id, b).catch(() => {}); return b; } }
  throw new Error('このモデルのデータは、作った端末か家のPCにあります。家のPCにつないで開いてください');
}
// 家の PC に無いモデルを送る
save.blobs = async (have) => { const ids = await modelIds().catch(() => []), H = new Set(have); for (const id of ids) if (!H.has(id) && save.get('char/' + id)) try { const b = await run('readonly', (s) => s.get(id)); await fetch(`./api/blob/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/octet-stream', 'X-Fuwatto': '1' }, body: b }); } catch { return; } };
