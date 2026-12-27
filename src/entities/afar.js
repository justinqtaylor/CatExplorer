import * as THREE from 'three';
import { buildCreature, instantiate } from '../world/creature.js';
import { clamp, noise2, smooth } from '../core/util.js';
import { once, skin } from './animals.js';
import { both, mix, pair } from './shore.js';

// Big animals that are only seen from far off on Salt Cay: brown pelicans and a humpback whale. They look toward +z.

export { makePelican } from './waterbirds.js';

/** A humpback whale, one tenth of its real size: scale it up by ten. The middle of its body is at 0. `pose(dt, s)`: s.flap moves the long white flippers, s.bend curves the back. */
export function makeWhale() {
  const m = once('humpback', () => {
    const bones = { body: { pos: [0, 0, 0] }, head: { parent: 'body', pos: [0, 0, 0.26] }, tail: { parent: 'body', pos: [0, 0, -0.30] }, fluke: { parent: 'tail', pos: [0, 0.01, -0.60] }, ...pair({ fin: ['body', 0.11, -0.055, 0.20], tip: ['fin', 0.27, -0.11, 0.10] }) };
    const prims = [{ a: [0, 0, 0.20], b: [0, 0.005, -0.18], r: 0.160, r2: 0.125, bone: 'body', sq: [1, 1.02, 1] }, { a: [0, -0.03, 0.30], b: [0, -0.015, 0.50], r: 0.140, r2: 0.082, bone: 'head', sq: [1, 0.95, 1] }, { a: [0, 0.03, 0.34], b: [0, 0.018, 0.60], r: 0.095, r2: 0.042, bone: 'head', sq: [1, 0.7, 1] }, { a: [0, -0.045, 0.40], b: [0, -0.02, 0.61], r: 0.085, r2: 0.040, bone: 'head', sq: [1.05, 0.8, 1] }, { a: [0, 0.005, -0.18], b: [0, 0.012, -0.58], r: 0.122, r2: 0.034, bone: 'tail', sq: [0.9, 1.05, 1] }, { a: [0, 0.115, -0.13], b: [0, 0.150, -0.19], r: 0.035, r2: 0.010, bone: 'body', sq: [0.45, 1, 1.3], k: 0.03 },
      ...both({ a: [0.10, -0.06, 0.20], b: [0.27, -0.12, 0.10], r: 0.040, r2: 0.040, bone: 'finl', boneR: 'finr', sq: [1, 0.4, 1], k: 0.02 }), ...both({ a: [0.27, -0.12, 0.10], b: [0.42, -0.16, -0.03], r: 0.038, r2: 0.016, bone: 'tipl', boneR: 'tipr', sq: [1, 0.4, 1], k: 0.02 }), ...both({ a: [0.0, 0.012, -0.585], b: [0.15, 0.016, -0.665], r: 0.040, r2: 0.034, bone: 'fluke', sq: [1, 0.28, 1], k: 0.02 }), ...both({ a: [0.15, 0.016, -0.665], b: [0.225, 0.020, -0.735], r: 0.032, r2: 0.008, bone: 'fluke', sq: [1, 0.28, 1], k: 0.02 }),
      // Knobs on the snout
      ...[[0.03, 0.55], [0.055, 0.50], [0.03, 0.45], [0.06, 0.42], [0, 0.52]].flatMap(([x, z]) => both({ a: [x, 0.075 - (z - 0.42) * 0.17, z], r: 0.0095, bone: 'head', k: 0.008 }))];
    return buildCreature({ prims, bones, cell: 0.0135, k: 0.05, skinSoft: 0.05, color: (x, y, z, n, bone) => { const s = noise2(x * 14 + 9, z * 14 + y * 9 + 9), a = Math.atan2(Math.abs(x), -(y + 0.02)), throat = (bone === 'body' || bone === 'head') && z > -0.10 && y < 0.00 && n[1] < 0.35; if (/fin|tip/.test(bone)) return n[1] > 0.3 && s > 0.55 ? [0.12, 0.13, 0.145] : [0.74, 0.76, 0.76]; if (bone === 'fluke' && n[1] < -0.2) return mix([0.72, 0.73, 0.73], [0.06, 0.065, 0.075], smooth(0.4, 0.6, s)); if (throat) { const g = 0.5 + 0.5 * Math.cos(a * 34); return mix([0.70, 0.71, 0.70], [0.085, 0.09, 0.10], clamp(smooth(0.35, 0.1, g) + smooth(0.62, 0.72, s) * 0.8)); } return [0.045, 0.050, 0.060].map((v) => v * (0.8 + s * 0.6)); } });
  });
  const { mesh, bones: b } = instantiate(m, once('whaleskin', () => skin({ roughness: 0.28 }))), group = new THREE.Group(); group.add(mesh); mesh.castShadow = false; mesh.frustumCulled = false; let ph = 0;
  return { group, pose(dt, s) { ph += dt; const f = s.flap || 0, q = s.bend || 0; b.head.rotation.x = -q * 0.25; b.tail.rotation.x = q * 0.45; b.fluke.rotation.x = q * 0.7 + Math.sin(ph * 2.4) * 0.12; for (const [k, d] of [['l', 1], ['r', -1]]) { b['fin' + k].rotation.set(0, d * -0.15 * f, d * (0.85 * f + Math.sin(ph * 3.1 + d) * 0.12 * f)); b['tip' + k].rotation.z = d * 0.30 * f; } } };
}
