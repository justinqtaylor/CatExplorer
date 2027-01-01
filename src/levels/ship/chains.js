import * as THREE from 'three';
import { clamp } from '../../core/util.js';
import { Toy } from '../toy.js';
import { DECK, STEP } from './plan.js';

// Three chains of paper rings under the ceiling of the commons, glued by a child. From the floor nobody with four feet can reach them. While the engines rest she can: then one end comes off, the chain floats through the room like a snake, and when the weight is back it hangs down to the floor.

const V = THREE.Vector3, LINK = 0.067, SAG = 0.3, a = new V(), b = new V(), c = new V(), M = new THREE.Matrix4(), COLORS = [[0.62, 0.10, 0.06], [0.74, 0.48, 0.07], [0.10, 0.30, 0.16], [0.09, 0.20, 0.42], [0.70, 0.64, 0.52], [0.60, 0.26, 0.06]];
const beam = (i, r) => new V(Math.sin((i + 0.5) * STEP) * r, DECK.commons.y + 2.85, Math.cos((i + 0.5) * STEP) * r), ENDS = [[beam(0, 9), beam(1, 9), 'The paper chain over the long table'], [beam(-1, 9.9), beam(0, 9.9), 'The paper chain in front of the round window'], [beam(-2, 7.6), beam(-1, 7.6), 'The paper chain next to the chessboard']];
/** One ring: a strip of paper, longer than wide */
function ring() { const g = new THREE.CylinderGeometry(1, 1, 0.023, 18, 1, true).rotateZ(Math.PI / 2).scale(1, 0.034, 0.046); g.computeVertexNormals(); return g; }

export class Chains extends Toy {
  constructor(level) {
    super(level, 'chains'); const G = this.game; this.list = ENDS.map(([p, q, name], i) => { const L = p.distanceTo(q) * (1 + 2.6 * (SAG / p.distanceTo(q)) ** 2), n = Math.round(L / LINK) + 1, P = new Float32Array(n * 3); for (let k = 0; k < n; k++) { const t = k / (n - 1); a.lerpVectors(p, q, t); P.set([a.x, a.y - 4 * SAG * t * (1 - t), a.z], k * 3); } return { p, q, name, n, P, O: P.slice(), i, got: G.noted('chain' + i), loose: null, still: 0, mid: new V() }; });
    const all = this.list.reduce((s, o) => s + o.n - 1, 0), m = (this.mesh = new THREE.InstancedMesh(ring(), new THREE.MeshStandardMaterial({ roughness: 0.92, side: THREE.DoubleSide, envMapIntensity: 0.3 }), all)); let k = 0; const col = new THREE.Color(); for (const o of this.list) { o.k0 = k; for (let i = 0; i < o.n - 1; i++) m.setColorAt(k++, col.setRGB(...COLORS[(i + o.i) % 6])); if (o.got) { o.loose = 'q'; for (let s = 0; s < 400; s++) this.#step(o, 1 / 60, 1); } this.#draw(o); } m.frustumCulled = false; m.userData.noWall = true; level.scene.add(m);
  }
  /** Where a chain is nearest to her: how far, and which ring */
  #near(o, x, y, z) { let best = 1e9, at = 0; for (let k = 0; k < o.n; k++) { const d = (o.P[k * 3] - x) ** 2 + (o.P[k * 3 + 1] - y) ** 2 + (o.P[k * 3 + 2] - z) ** 2; if (d < best) { best = d; at = k; } } return [Math.sqrt(best), at]; }
  target(p) {
    const D = this.level.drift, fly = p.host === D.paddler, y = p.pos.y + 0.34; if (p.host && !fly) return null; if (Math.abs(p.pos.y - DECK.commons.y) > 3.5) return null; let best = null, bd = fly ? 1.15 : 0.95, k = 0; for (const o of this.list) { const [d, i] = this.#near(o, p.pos.x, y, p.pos.z); if (d < bd) { bd = d; best = o; k = i; } } if (!best) return null; const o = best, pos = a.fromArray(o.P, k * 3).clone(); return { pos, label: o.loose ? 'Bat the paper chain' : 'Catch the paper chain', range: 1.3, weight: o.loose ? 0.8 : -0.3, act: () => this.#catch(o, k, p, fly) };
  }
  #catch(o, k, p, fly) {
    p.swat(); this.level.sound.card(0.25); const y = this.game.rig.yaw; for (let i = 0; i < o.n; i++) { const w = Math.exp(-(((i - k) / 5) ** 2)) * 0.034; o.O[i * 3] += Math.sin(y) * w; o.O[i * 3 + 1] += w * 0.5; o.O[i * 3 + 2] += Math.cos(y) * w; } o.still = 0; if (o.loose) return;
    o.loose = k < o.n / 2 ? 'p' : 'q'; this.level.sound.rip(); if (!o.got) { o.got = true; this.game.note('chain' + o.i); const n = this.list.filter((q) => q.got).length; this.earn(4, ['It\u2019s come loose', 'That one as well', 'That was the last one'][n - 1], a.fromArray(o.P, k * 3).clone()); if (n === 1) this.level.later(1.5, () => this.level.crew.remark('table2', this.level.crew.grave ? 'Take it down, because nobody wants to look at it tonight.' : 'We put that up on Sunday. It took three of us and a ladder.')); }
  }
  #step(o, dt, g) {
    const { P, O, n } = o, f = Math.exp(-(g > 0.5 ? 1.1 : 0.7) * dt), t = this.level.time || 0, y0 = DECK.commons.y + 0.02, y1 = DECK.commons.y + 2.93; for (let i = 0; i < n; i++) { const k = i * 3, x = P[k], y = P[k + 1], z = P[k + 2], w = (1 - g) * 0.05; P[k] += (x - O[k]) * f + Math.sin(t * 0.7 + i * 0.13 + o.i) * w * dt * dt * 6; P[k + 1] += (y - O[k + 1]) * f - 9 * g * dt * dt + Math.sin(t * 0.5 + i * 0.09) * w * dt * dt * 6; P[k + 2] += (z - O[k + 2]) * f; O[k] = x; O[k + 1] = y; O[k + 2] = z; if (P[k + 1] < y0) { P[k + 1] = y0; O[k] += (P[k] - O[k]) * 0.6; O[k + 2] += (P[k + 2] - O[k + 2]) * 0.6; } else if (P[k + 1] > y1) P[k + 1] = y1; }
    for (let j = 0; j < 14; j++) { if (o.loose !== 'p') o.p.toArray(P, 0); if (o.loose !== 'q') o.q.toArray(P, (n - 1) * 3); for (let i = 0; i < n - 1; i++) { const k = i * 3, dx = P[k + 3] - P[k], dy = P[k + 4] - P[k + 1], dz = P[k + 5] - P[k + 2], l = Math.hypot(dx, dy, dz) || 1e-6, e = ((l - LINK) / l) * 0.5; if (l < LINK && l > LINK * 0.55) continue; P[k] += dx * e; P[k + 1] += dy * e; P[k + 2] += dz * e; P[k + 3] -= dx * e; P[k + 4] -= dy * e; P[k + 5] -= dz * e; } }
  }
  #draw(o) {
    const { P, n } = o; for (let i = 0; i < n - 1; i++) { a.fromArray(P, i * 3); b.fromArray(P, i * 3 + 3); c.copy(b).sub(a).normalize(); const s = i % 2 ? Math.PI / 2 + Math.sin(i * 3.1) * 0.25 : Math.sin(i * 5.3) * 0.25; const ux = Math.abs(c.y) > 0.92 ? 1 : 0; b.set(ux, 1 - ux, 0).cross(c).normalize(); const vx = c.y * b.z - c.z * b.y, vy = c.z * b.x - c.x * b.z, vz = c.x * b.y - c.y * b.x, C = Math.cos(s), S = Math.sin(s), ex = b.x * C + vx * S, ey = b.y * C + vy * S, ez = b.z * C + vz * S, fx = c.y * ez - c.z * ey, fy = c.z * ex - c.x * ez, fz = c.x * ey - c.y * ex; M.set(ex, fx, c.x, a.x + c.x * LINK * 0.5, ey, fy, c.y, a.y + c.y * LINK * 0.5, ez, fz, c.z, a.z + c.z * LINK * 0.5, 0, 0, 0, 1); this.mesh.setMatrixAt(o.k0 + i, M); } this.mesh.instanceMatrix.needsUpdate = true;
  }
  update(dt) {
    const D = this.level.drift, g = D.weight, p = this.cat, here = Math.abs(p.pos.y - DECK.commons.y) < 5; this.mesh.visible = here || this.level.picture.from !== 'hold'; if (!here) return; for (const o of this.list) { if (o.loose && here) this.#push(o, p); if (g > 0.99 && o.still > 1.5) continue; const n = clamp(Math.ceil(dt / 0.017), 1, 3); let far = 0; for (let k = 0; k < n; k++) this.#step(o, dt / n, g); for (let i = 0; i < o.n * 3; i += 9) far = Math.max(far, Math.abs(o.P[i] - o.O[i]) + Math.abs(o.P[i + 1] - o.O[i + 1])); o.still = far < 6e-4 && g > 0.99 ? o.still + dt : 0; this.#draw(o); }
  }
  /** She walks or drifts through what hangs down */
  #push(o, p) { const fly = p.host === this.level.drift.paddler, x = p.pos.x, y = p.pos.y + (fly ? 0.3 : 0.22), z = p.pos.z, R = 0.2, P = o.P; for (let i = 0; i < o.n; i++) { const k = i * 3, dx = P[k] - x, dy = P[k + 1] - y, dz = P[k + 2] - z, d = Math.hypot(dx, dy, dz); if (d < R && d > 1e-4) { const e = (R - d) / d; P[k] += dx * e; P[k + 1] += dy * e * 0.4; P[k + 2] += dz * e; o.still = 0; } } }
  markers() { const l = this.list.filter((o) => !o.got); return l.map((o) => this.level.lead(a.fromArray(o.P, Math.floor(o.n / 2) * 3).clone(), o.name)); }
}
