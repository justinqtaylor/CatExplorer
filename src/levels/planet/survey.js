import { W, heights, survey } from './ball.js';
import { cover, survey2 } from './cover.js';

// The heights of the whole ball and what grows where: more than three seconds of arithmetic. It is done beside the page, by as many helpers as the computer has room for, while the page itself makes the cats.

const L = W * W, crew = [], n = Math.max(1, Math.min(6, (navigator.hardwareConcurrency || 4) - 1)); let left = 12, done, fail;
const all = new Promise((ok, no) => { done = ok; fail = no; }); all.catch(() => {});
const up = []; try {
  const ports = Array.from({ length: n }, () => []); for (let a = 0; a < n; a++) for (let b = 0; b < a; b++) { const c = new MessageChannel(); ports[a].push(c.port1); ports[b].push(c.port2); }
  ports.forEach((p, k) => { const w = new Worker(new URL('./survey.worker.js', import.meta.url), { type: 'module' }); crew.push(w); up.push(new Promise((ok) => { w.onerror = (e) => { fail(e); ok(); }; w.onmessage = ({ data: { s, h, c } }) => { if (s === undefined) return ok(); if (h) heights.set(h, s * L); else cover.set(c, s * L * 4); if (!--left) done(); }; })); w.postMessage({ sides: [0, 1, 2, 3, 4, 5].filter((s) => s % n === k), ports: p }, p); });
} catch (e) { fail(e); }
// A worker cannot begin while the page is busy, and right after this the page is busy with the cats for more than a second. So whoever imports this file waits a moment until they are up
await Promise.race([Promise.all(up), new Promise((ok) => setTimeout(ok, 800))]);

/** Until `heights` and `cover` are filled. Without workers, or if one of them fails, the page does it itself. */
export async function surveyed() {
  let late; try { await Promise.race([all, new Promise((_, no) => { late = setTimeout(() => no(new Error('late')), 15000); })]); } catch { for (const w of crew) w.terminate(); for (let s = 0; s < 6; s++) survey(s); for (let s = 0; s < 6; s++) survey2(s); } clearTimeout(late);
}
