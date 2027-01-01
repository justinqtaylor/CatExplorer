import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth, wrapAngle } from '../../core/util.js';
import { Toy } from '../toy.js';
import { DECK } from './plan.js';
import { place } from './furnish.js';

// Juno's mouse is made of felt and has a key in its back. A paw winds it up, and it runs through the passage and round Juno's cabin until its spring has run down. When the cat is in its way it turns round.
// She can catch it three times, and every time it is a little faster. cab_m1 to cab_m3: how often she has.

const V = THREE.Vector3, w = new V(), PI = Math.PI, Y = DECK.cabins.y, FAST = [2.7, 3.4, 4.1], SECS = 24, SAY = ['Got it', 'Quick, but not quick enough', 'Three times'];
export const CARD = () => ({ id: 'mouse', name: 'Juno\u2019s mouse', hint: 'In the passage in front of the cabins. It has to be wound up', cap: 10, got: 0 });

// Where it can run: places as [side, how far from the middle, how far along], and what is next to what. The cart, the shoes and the chair are not in its way
const AT = [[-2, 4.75, -0.7], [-2, 4.6, 0.5], [-1, 4.75, -0.6], [-1, 4.6, 0.6], [0, 4.9, -0.75], [0, 5.35, 0], [0, 4.9, 0.75], [1, 4.6, -0.6], [1, 4.75, 0.6], [2, 4.6, -0.5], [2, 4.75, 0.7], [0, 6.05, 0], [0, 7.05, 0], [0, 8.3, 0.4], [0, 9.6, 0.35], [0, 10.95, 0.0], [0, 11.15, -1.3], [0, 8.35, -0.6]];
const NEXT = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [4, 6], [6, 7], [7, 8], [8, 9], [9, 10], [5, 11], [11, 12], [12, 13], [13, 14], [14, 15], [15, 16], [12, 17], [17, 13]].reduce((o, [a, b]) => { o[a].push(b); o[b].push(a); return o; }, AT.map(() => []));
const DOTS = AT.map((k) => { const q = place(k, 'cabins'); return new V(q.x, Y, q.z); });

export class Mouse extends Toy {
  constructor(level) { super(level, 'mouse'); const G = this.game; this.n = [1, 2, 3].filter((k) => G.noted('cab_m' + k)).length; this.pos = DOTS[5].clone(); this.pos.x += 0.25; this.yaw = 0.9; this.v = 0; this.left = 0; this.from = 4; this.to = 5; this.rest = 0; this.up = 0; this.top = this.pos.clone(); }
  get runs() { return this.left > 0; }
  join(group) { const g = (this.g = new THREE.Group()), m = this.level.picture.piece('mouse', 'cabins'), k = (this.key = this.level.picture.piece('mousekey', 'cabins')); m.matrixAutoUpdate = k.matrixAutoUpdate = true; k.position.set(0, 0.066, 0.012); g.add(m, k); g.scale.setScalar(1.35); g.rotation.order = 'YXZ'; group.add(g); this.#puts(); }
  #puts() { const g = this.g; if (!g) return; g.position.copy(this.pos).setY(this.pos.y + this.up); g.rotation.set(this.up ? this.tip * 0.8 : 0, this.yaw + PI, this.up ? this.tip : 0); }
  off() { if (this.left) { this.left = 0; this.v = 0; } }
  #winds() { const A = this.game.audio; this.rest = 0.5; for (let i = 0; i < 7; i++) this.level.later(0.10 + i * 0.07, () => { this.key.rotation.y += 0.8; A.from(this.pos, () => A.tick(0.7)); }); this.level.later(0.7, () => { this.left = SECS; this.#starts(); }); }
  /** From where it lies to the nearest of its places, but not toward the cat */
  #starts() { const p = this.cat.pos; let best = 5, m = 1e9; DOTS.forEach((d, i) => { const near = d.distanceTo(this.pos); if (near > 2.2) return; const k = near - 0.8 * Math.hypot(d.x - p.x, d.z - p.z); if (k < m && this.#free(d)) { m = k; best = i; } }); this.from = this.to = best; }
  /** Is there a wall between it and there? Through the door it only goes in the middle */
  #free(d) { const deep = (q) => q.z * Math.cos(0) > 6.05 && Math.abs(Math.atan2(q.x, q.z)) < 0.27; return deep(d) === deep(this.pos) || Math.abs(this.pos.x) < 0.3; }
  /** Where to go next: rather away from her, and not back the same way if there is another */
  #turns() { const p = this.cat.pos, here = this.to; let best = this.from, m = -1e9; for (const i of NEXT[here]) { const d = DOTS[i], k = Math.min(4, Math.hypot(d.x - p.x, d.z - p.z)) + Math.random() * 1.6 - (i === this.from ? 1.9 : 0); if (k > m) { m = k; best = i; } } this.from = here; this.to = best; }
  #caught() {
    const G = this.game, A = G.audio; if (!this.runs || this.rest > 0) return; this.left = 0; this.v = 0; this.rest = 1.4; A.squeak?.(); if (this.n < 3) { this.n++; G.note('cab_m' + this.n); this.earn(this.n > 2 ? 4 : 3, SAY[this.n - 1], this.pos.clone().setY(this.pos.y + 0.3)); if (this.n > 2) { A.fanfare?.(); this.level.crew.minds(this.level.crew.juno, [['juno', 'You caught my mouse three times! It\u2019s never been caught before.'], ['juno', 'You can play with it whenever you like. It always wants to go again.']]); } } else G.particles.sparkle(w.copy(this.pos).setY(this.pos.y + 0.2), 6, [2.4, 1.6, 0.8], 0.4);
  }
  target(p) {
    if (p.host || !this.g || this.rest > 0 || this.level.drift.floating) return null; const d = Math.hypot(this.pos.x - p.pos.x, this.pos.z - p.pos.z); if (Math.abs(p.pos.y - this.pos.y) > 0.6) return null;
    if (this.runs) return d < 2.3 ? { pos: this.top, label: 'Catch the mouse', range: 2.3, weight: -1.2, pounce: true, act: () => { p.swat(); if (d < 0.75) this.#caught(); } } : null;
    return d < 1.2 ? { pos: this.top, label: 'Wind up the mouse', range: 1.3, weight: -0.5, act: () => { p.swat(); this.#winds(); } } : null;
  }
  update(dt) {
    if (!this.g) return; const p = this.cat, D = this.level.drift, A = this.game.audio, t = this.level.time; this.rest -= dt; const air = D.weight < 0.4 ? 1 : 0; this.air = damp(this.air || 0, air, air ? 0.7 : 5, dt); this.up = this.air < 0.01 ? 0 : this.air * (0.42 + 0.06 * Math.sin(t * 0.7)); this.tip = Math.sin(t * 0.5) * 0.9 * this.air;
    if (this.runs) {
      this.left -= dt; const low = smooth(0, 4, this.left), d = DOTS[this.to], dx = d.x - this.pos.x, dz = d.z - this.pos.z, far = Math.hypot(dx, dz); this.key.rotation.y -= dt * 9 * low;
      if (!this.up) {
        if (far < 0.32) this.#turns(); const px = p.pos.x - this.pos.x, pz = p.pos.z - this.pos.z, near = Math.hypot(px, pz), ahead = near > 0.01 ? (px * Math.sin(this.yaw) + pz * Math.cos(this.yaw)) / near : 0; if (near < 1.35 && ahead > 0.45 && !((this.shy = (this.shy || 0) - dt) > 0)) { this.shy = 0.9; [this.from, this.to] = [this.to, this.from]; if (this.from === this.to) this.#turns(); }
        const to = Math.atan2(DOTS[this.to].x - this.pos.x, DOTS[this.to].z - this.pos.z) + Math.sin(t * 5.2) * 0.22 * smooth(0.4, 1, far), off = Math.abs(wrapAngle(to - this.yaw)); this.yaw = dampAngle(this.yaw, to, 11, dt); this.v = damp(this.v, FAST[Math.min(2, this.n)] * (near < 1.6 ? 1.25 : 1) * low * (off > 0.9 ? 0.35 : 1), 7, dt); this.pos.x += Math.sin(this.yaw) * this.v * dt; this.pos.z += Math.cos(this.yaw) * this.v * dt;
      }
      if ((this.whir = (this.whir || 0) - dt) < 0) { this.whir = 0.055 + 0.05 * (1 - low); A.from(this.pos, () => A.hiss({ f0: 2300 + 500 * low, t: 0.022, g: 0.026, q: 3 })); } if (this.left <= 0) { this.left = 0; this.v = 0; }
      const nose = p.front(w, 0.24).setY(p.pos.y), m = Math.hypot(nose.x - this.pos.x, nose.z - this.pos.z); if (!this.up && !p.host && m < 0.40 && ((p.lunging && p.pos.y - Y < 0.45) || p.swatT > 0)) this.#caught();
    }
    this.top.copy(this.pos).setY(this.pos.y + this.up + 0.09); this.#puts();
  }
  markers() { return this.n > 2 ? [] : [this.level.lead(this.top.clone(), 'Juno\u2019s mouse')]; }
}
