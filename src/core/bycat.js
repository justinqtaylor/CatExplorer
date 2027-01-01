// Cali and Tabby are not the same cat. Some people notice, once each, and Tabby leaves a little of herself on every lap.
// A cat of the player's own gets what everybody gets.
import { STRAW } from './particles.js';
const note = (G, id) => `bc_${id}_${G.who}`;
/** The line that somebody has only for this cat, as long as she hasn't heard it here. lines: { cali, tabby } */
export const own = (G, id, lines) => (lines[G.who] && !G.noted(note(G, id)) ? lines[G.who] : null);
export const heard = (G, id) => G.note(note(G, id));
/** A few loose hairs from a gray, fluffy coat: they rise from under the hand and take their time coming down */
export function fluff(G, pos, n = 3) {
  if (G.who !== 'tabby') return; const r = () => Math.random() - 0.5;
  G.particles.burst(n, pos, () => { const c = 0.42 + Math.random() * 0.22; return { x: pos.x + r() * 0.4, y: pos.y + 0.26 + Math.random() * 0.1, z: pos.z + r() * 0.4, vx: r() * 0.5, vy: 0.3 + Math.random() * 0.3, vz: r() * 0.5, g: -0.3, drag: 1.4, life: 2.4 + Math.random() * 1.4, size: 0.035 + Math.random() * 0.025, r: c, gr: c * 0.98, b: c * 0.95, a: 0.9, shape: STRAW, spin: r() * 2.4 }; });
}
