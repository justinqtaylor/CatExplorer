import * as THREE from 'three';
import { damp } from '../../core/util.js';
import { Toy } from '../toy.js';
import { DECK, RIM, STEP } from './plan.js';

// Juno's five hoops. Each of them is tied to the railing of a gallery with two threads, one below the other all the way down the shaft, once on the left and once on the right.
// Under way they hang against the edge of the gallery. When the engines rest they float out as far as the threads let them, and turn so that somebody who comes from the one above looks right through: she flies through them. Every one counts once, and all five in one pause count extra.

const V = THREE.Vector3, Q = THREE.Quaternion, Z = new V(0, 0, 1), R = 0.50, THIN = 0.016, v = new V(), w = new V(), q = new Q(), Y = new V(0, 1, 0);
/** Which gallery, and on which side of it */
const AT = [['garden', 2], ['commons', 10], ['cabins', 2], ['lab', 10], ['hold', 2]], SAY = ['Right through the middle', 'Two of them', 'Three of them', 'Four of them', 'That was the last one'];
const COLORS = [[[0.62, 0.10, 0.06], [0.70, 0.64, 0.52]], [[0.74, 0.48, 0.07], [0.09, 0.20, 0.42]], [[0.10, 0.30, 0.16], [0.70, 0.64, 0.52]], [[0.09, 0.20, 0.42], [0.60, 0.26, 0.06]], [[0.42, 0.10, 0.30], [0.74, 0.48, 0.07]]];
/** A tube with two colors of tape wound round it */
function tube([a, b]) { const n = 120, g = new THREE.TorusGeometry(R, THIN, 8, n), c = new Float32Array(g.attributes.position.count * 3); for (let j = 0, k = 0; j <= 8; j++) for (let i = 0; i <= n; i++, k++) (((i + j * 0.9) / n) * 20 % 2 < 1 ? a : b).forEach((x, l) => { c[k * 3 + l] = x; }); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }

export class Hoops extends Toy {
  constructor(level) {
    super(level, 'hoops'); const S = level.scene, G = this.game, string = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.55, 0.50, 0.40), roughness: 0.9 }), line = new THREE.CylinderGeometry(0.0022, 0.0022, 1, 5); this.out = 0; this.run = new Set(); this.was = null;
    this.list = AT.map(([deck, side], i) => { const a = side * STEP, y = DECK[deck].y, o = { i, got: G.noted('hoop' + i), a, to: new V(Math.sin(a) * 0.95, y + 0.8, Math.cos(a) * 0.95), rest: new V(Math.sin(a) * (RIM - 0.03), y + 1.03 - R, Math.cos(a) * (RIM - 0.03)), pos: new V(), q0: new Q().setFromAxisAngle(Y, a), q1: new Q(), side: 0, lit: 0, spin: 0 }; o.m = new THREE.Mesh(tube(COLORS[i]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, emissive: new THREE.Color(1, 0.72, 0.32), emissiveIntensity: 0 })); o.lines = [-1, 1].map((s) => { const m = new THREE.Mesh(line, string); m.userData.noWall = true; S.add(m); return { m, s, tie: new V(Math.sin(a) * (RIM + 0.02) + Math.cos(a) * 0.3 * s, y + 1.05, Math.cos(a) * (RIM + 0.02) - Math.sin(a) * 0.3 * s) }; }); o.m.userData.noWall = true; o.m.castShadow = false; S.add(o.m); return o; });
    // In the air each of them looks along the way from the one above it to the one below it
    this.list.forEach((o, i) => { const L = this.list; v.copy(L[Math.max(0, i - 1)].to).sub(L[Math.min(4, i + 1)].to); v.normalize(); v.x -= Math.sin(o.a) * 0.55; v.z -= Math.cos(o.a) * 0.55; /* leaning a little toward the middle, so that one sees it from everywhere */ o.q1.setFromUnitVectors(Z, v.normalize()); }); this.#place(0);
    level.drift.on.drift.push(() => { this.run.clear(); }); level.drift.on.back.push(() => { this.was = null; });
  }
  get n() { return this.list.filter((o) => o.got).length; }
  #place(t) {
    const k = this.out; for (const o of this.list) {
      const s = o.i * 1.7; o.pos.lerpVectors(o.rest, o.to, k); o.pos.y += Math.sin(t * 0.6 + s) * 0.05 * k + Math.sin(k * Math.PI) * 0.12; o.pos.x += Math.sin(t * 0.43 + s) * 0.04 * k; o.pos.z += Math.cos(t * 0.37 + s) * 0.04 * k;
      const m = o.m; m.position.copy(o.pos); m.quaternion.copy(o.q0).slerp(o.q1, k); m.quaternion.multiply(q.setFromAxisAngle(v.set(Math.sin(s), Math.cos(s), 0), Math.sin(t * 0.5 + s) * 0.09 * k)).multiply(q.setFromAxisAngle(Z, o.spin)); m.updateMatrixWorld(); q.copy(m.quaternion).invert();
      for (const l of o.lines) { /* to the nearest place on the tube */ w.copy(l.tie).sub(o.pos).applyQuaternion(q).setZ(0).normalize().multiplyScalar(R).applyQuaternion(m.quaternion).add(o.pos); v.copy(w).sub(l.tie); const n = Math.max(v.length(), 0.004); l.m.position.copy(l.tie).add(w).multiplyScalar(0.5); l.m.scale.set(1, n, 1); l.m.quaternion.setFromUnitVectors(Y, v.divideScalar(n)); }
    }
  }
  #through(o) {
    const G = this.game, A = G.audio, again = this.run.has(o.i); o.lit = 1; o.turn = 5; if (again) return; this.run.add(o.i); const n = this.run.size; A.tone({ f: [523, 587, 659, 784, 1047][n - 1], t: 0.5, g: 0.05, type: 'triangle', wet: 0.8 }); const all = n > 4 && !G.noted('hoops_all'); if (all) G.note('hoops_all'); if (!o.got) { o.got = true; G.note('hoop' + o.i); this.earn(all ? 8 : 2, all ? 'All five in one go' : SAY[this.n - 1], o.pos.clone()); } else if (all) this.earn(6, 'All five in one go', o.pos.clone()); else if (n < 5) G.hud.pop(0, `${n} of 5`, o.pos);
    if (n < 5) return; [659, 784, 1047, 1319].forEach((f, i) => A.tone({ f, t: 0.6, g: 0.045, type: 'triangle', wet: 0.9, delay: 0.18 + i * 0.12 })); if (!all) { G.hud.pop(0, 'All five', o.pos); return; } this.level.crew.remark('juno', 'You went through all five hoops! I\u2019ve only ever done three in one go.', true);
  }
  update(dt) {
    const L = this.level, D = L.drift, p = this.cat, near = Math.hypot(p.pos.x, p.pos.z) < 8 && p.pos.y < 29; for (const o of this.list) { o.m.visible = near; for (const l of o.lines) l.m.visible = near; } this.out = damp(this.out, D.phase === 'drift' ? 1 : 0, D.phase === 'drift' ? 0.9 : 2.6, dt); if (!near) { this.was = null; return; }
    const fly = p.host === D.paddler && D.phase === 'drift', c = D.paddler.c; for (const o of this.list) { o.turn = damp(o.turn || 0, 0, 0.8, dt); o.spin += o.turn * dt; o.lit = damp(o.lit, 0, 1.1, dt); o.m.material.emissiveIntensity = o.lit * 0.35 + (fly && !this.run.has(o.i) ? 0.030 + 0.015 * Math.sin(L.time * 3 + o.i) : 0); }
    if (this.out > 0.002 || this.still !== true) { this.#place(L.time); this.still = this.out <= 0.002; }
    // Which side of each one she is on, and where she went through
    if (!fly || this.out < 0.6) { this.was = null; return; } for (const o of this.list) { v.copy(c).sub(o.pos).applyQuaternion(q.copy(o.m.quaternion).invert()); const s = Math.sign(v.z) || 1; if (this.was && o.side && s !== o.side && Math.hypot(v.x, v.y) < R - 0.04) this.#through(o); o.side = Math.abs(v.z) < 1.2 ? s : 0; } this.was = true;
  }
  markers() { return this.list.filter((o) => !o.got).map((o) => ({ pos: o.pos, label: 'One of Juno\u2019s hoops, in the shaft' })); }
}
