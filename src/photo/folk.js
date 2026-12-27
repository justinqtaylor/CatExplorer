import * as THREE from 'three';
import { shared } from '../world/materials.js';
import { photo } from './state.js';

// Who on Salt Cay is waiting for a real model. In High and in Photo the models come over the network after the level has started, one after the other, and take the place of the sculpted figures
// of entities/islander.js while nobody is looking. Below High, or if a file does not come, the sculpted ones stay and nothing is fetched. The models and how they move: people.js.

const FAR = 25, at = new THREE.Vector3(), HERE = new THREE.Vector3();
let P = null, busy = false, wait = 1.5; const lost = new Set();
const hush = (e) => console.warn('Some people keep their old look:', e.message);
/** One step: the nearest one whose files are missing, else the first one who is ready and far enough away. */
async function step(rows, game) {
  P ||= await import('./people.js'); const next = rows.find((r) => !P.stock.has(r.who)); if (next) { await P.fetchOne(next.who, game.renderer).catch((e) => { lost.add(next.who); hush(e); }); return; }
  const r = rows.find((q) => q.d > FAR || !q.i.group.visible); if (!r) return; const p = P.person(r.i), g = r.i.group, R = game.renderer, old = R.getRenderTarget(); // the graphics card gets to know the new figure before it is shown
  p.group.position.copy(g.getWorldPosition(at)); R.setRenderTarget(game.composer?.renderTarget1 || null); const ready = R.compileAsync(p.group, game.camera, game.scene); R.setRenderTarget(old); await Promise.race([ready, new Promise((ok) => setTimeout(ok, 8000))]);
  if (g.getWorldPosition(at).distanceTo(HERE) > FAR || !g.visible) r.i.become(p);
}
export const folk = {
  all: new Set(), quick: false /* the sculpted ones only stand in: set by the level before it builds them */,
  update(dt, game) {
    if ((wait -= dt) > 0) return; wait = 0.2; const cam = game.camera.position, q = game.settings.quality, rows = [], coarse = { high: 1, medium: 1.5, low: 3 }[q]; HERE.copy(game.state === 'title' ? cam : shared.uCat.value);
    for (const i of this.all) { i.group.getWorldPosition(at); if (i.real) i.real.detail(at.distanceTo(cam) * coarse); else if (!lost.has(i.L.who)) rows.push({ i, who: i.L.who, d: Math.min(at.distanceTo(cam), at.distanceTo(HERE)) }); }
    if (busy || !rows.length || !(photo.on || q === 'high')) return; busy = true; rows.sort((a, b) => a.d - b.d); step(rows, game).catch((e) => { wait = 1e9; hush(e); }).finally(() => { busy = false; });
  },
};
