import { read } from './read.js';

// Pictures that are needed as bytes, for stacks of textures. Reading them back takes a while, so it is done beside the page, by up to four at a time. Where that does not work it is done here, as slowly as it takes.

const wait = new Map(), PATIENCE = 12000; let crew = null, next = 1, bye = 0;
function hire() { try { crew = Array.from({ length: Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 2)) }, () => { const w = new Worker(new URL('./pixels.worker.js', import.meta.url), { type: 'module' }), k = { w, busy: 0 }; w.onmessage = ({ data }) => { const f = wait.get(data.id); wait.delete(data.id); f?.(data.fail ? null : data); }; w.onerror = () => dismiss(); return k; }); } catch { crew = []; } }
/** Nobody works any more: whatever is still open is done in the page. */
function dismiss() { for (const k of crew || []) k.w.terminate(); crew = []; for (const f of wait.values()) f(null); wait.clear(); }
/** { d, W, H }, see read.js for `how`. */
export async function pixels(url, how) {
  if (!crew) hire(); if (!crew.length) return read(url, how); clearTimeout(bye); const k = crew.reduce((a, b) => (b.busy < a.busy ? b : a)), id = next++; k.busy++;
  const o = await new Promise((ok) => { const late = setTimeout(() => { wait.delete(id); ok(null); }, PATIENCE); wait.set(id, (r) => { clearTimeout(late); ok(r); }); k.w.postMessage({ id, url: new URL(url, location.href).href, how }); }); k.busy--;
  if (!wait.size) bye = setTimeout(() => { if (wait.size || !crew?.length) return; for (const q of crew) q.w.terminate(); crew = null; }, 20000); return o || read(url, how);
}
