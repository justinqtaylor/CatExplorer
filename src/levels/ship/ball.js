import * as THREE from 'three';
import { clamp, damp } from '../../core/util.js';
import { Toy } from '../toy.js';
import { DO } from './crew.js';

// Juno's ball. Under way it rolls about like any other. When the engines rest and she has nothing else to do, she pushes it over to the cat, and the cat hits it back, and so on, for as long as it stays in the air between them: a ball that never comes down.
// Every hit of the cat's that Juno gets counts. If it goes past somebody, the cat can fetch it and begin again.

const V = THREE.Vector3, v = new V(), w = new V(), u = new V(), R = 0.105, GOALS = [[1, 2, 'Juno\u2019s got it'], [4, 2, 'Four in a row'], [8, 4, 'Eight in a row']];
export const CARD = { id: 'ball', name: 'The ball that never comes down', hint: 'In the commons. It lies next to the girl with the book. While the engines rest, hit it over to her', cap: 8, got: 0, again: true };
/** A ball of six felt strips, three colors */
function felt() { const g = new THREE.SphereGeometry(R, 36, 24), c = new Float32Array(g.attributes.position.count * 3), p = g.attributes.position, C = [[0.60, 0.10, 0.05], [0.78, 0.70, 0.54], [0.07, 0.20, 0.36]]; for (let i = 0; i < p.count; i++) { const a = ((Math.atan2(p.getX(i), p.getZ(i)) + Math.PI + 0.001) / (2 * Math.PI)) * 6, k = Math.floor(a) % 3, seam = Math.abs(a - Math.round(a)) < 0.03 ? 0.6 : 1; C[k].forEach((x, j) => { c[i * 3 + j] = x * seam; }); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }

export class Ball extends Toy {
  constructor(level) {
    super(level, 'ball'); const s = (this.girl = level.crew.juno), m = new THREE.Mesh(felt(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })); m.castShadow = true; m.userData.noWall = true; s.f.world(m.position.set(-0.52, R, 0.62)); level.scene.add(m); this.o = level.loose.add(m, { h: [R, R, R], round: true, foot: [170, 0.03], kind: 'ball' }); this.row = 0; this.turn = null; this.arm = 0; this.hit = 0; this.n = [1, 2, 3].filter((k) => this.game.noted('ball' + k)).length; this.plays = (...a) => this.#plays(...a);
  }
  /** Has she got time for it? */
  get free() { const s = this.girl, L = this.level; return !s.away && !s.talks && !s.lays && !L.parting && !L.farewell?.on && !L.home?.up && !L.crew.grave && (!s.role || s.role === this.plays); }
  /** In front of her chest, where her hands are */
  #chest(out) { return this.girl.f.world(out.set(this.girl.f.side || 0, this.girl.f.rise + 0.52, (this.girl.f.back || 0) + 0.44)); }
  /** What she does anyway, and one hand for the ball */
  #plays(s, dt, n, f) {
    DO.juno(s, dt, n, f); const o = this.o, d = f.local(o.pos, u), near = clamp((1.5 - Math.hypot(d.x, d.y - f.rise - 0.5, d.z - 0.3)) / 0.8) * (this.turn === 'her' ? 1 : 0.35); this.arm = damp(this.arm, near, 7, dt); this.hit = Math.max(0, this.hit - dt * 2.6); if (this.arm > 0.06 || this.hit > 0) { const k = this.hit, x = clamp(d.x, -0.45, 0.2), y = clamp(d.y, f.rise + 0.25, f.rise + 0.85); v.set(-0.24, f.rise + 0.46, 0.34).lerp(w.set(x, y, clamp(d.z - R - 0.09, 0.3, 0.52)), this.arm); v.z += Math.sin(k * Math.PI) * 0.12; s.hand('R', v, [0.05, 0.75, 0.55], [-0.1, 0.45, -0.85], [0.2, 0.25, 0.5]); } f.look = o.pos; f.glad = 0.9;
  }
  /** Somebody hits it: over to `to`, as fast as `speed` */
  #goes(to, speed, off) { const o = this.o; this.level.loose.wake(o); v.copy(to).sub(o.pos).normalize(); o.v.copy(v).multiplyScalar(speed); o.v.x += (Math.random() - 0.5) * off; o.v.y += (Math.random() - 0.5) * off * 0.6; o.v.z += (Math.random() - 0.5) * off; o.w.set(Math.random() * 3 - 1.5, Math.random() * 3 - 1.5, Math.random() * 3 - 1.5); const A = this.game.audio; A.from(o.pos, () => { A.tone({ f: 190, f1: 120, t: 0.10, g: 0.10 }); A.hiss({ f0: 700, t: 0.05, g: 0.05, q: 0.8 }); }); }
  #hers() {
    const L = this.level, p = this.cat, pd = L.drift.paddler, near = p.host === pd; this.hit = 1; w.copy(near ? pd.c : p.pos); w.addScaledVector(pd.v, near ? 0.5 : 0); if (!near) w.y += 0.4; if (this.turn === 'her' && this.mine && this.from > 0.75) { this.row++; const g = GOALS[this.n]; if (g && this.row >= g[0]) { this.n++; this.game.note('ball' + this.n); this.earn(g[1], g[2], this.o.pos.clone()); } else this.game.hud.pop(0, `${this.row} in a row`, this.o.pos); if (this.row === 8 && !this.told) { this.told = true; L.crew.minds(this.girl, [['juno', 'Eight in a row! Dario and I only ever get to five.'], ['juno', 'He always hits it too hard.']]); } }
    /* at least a good two meters, however close the cat is: pushing it back and forth between two noses would be no game */ v.copy(w).sub(this.#chest(u)); const far = v.length(); if (far < 2.3) w.copy(u).addScaledVector(v, 2.3 / Math.max(far, 0.2)); this.#goes(w, 0.85 + Math.min(0.5, this.row * 0.05), 0.10 + this.row * 0.012); this.turn = 'cat'; this.mine = false; this.idle = 0;
  }
  #mine(p) {
    const D = this.level.drift, o = this.o, fly = p.host === D.paddler; p.swat(); if (D.weight < 0.4) { const far = this.free && o.pos.distanceTo(this.girl.f.pos) < 7; if (far) { this.from = o.pos.distanceTo(this.#chest(w)); this.#goes(this.#chest(w), 1.5, 0.12); this.turn = 'her'; this.mine = true; this.idle = 0; if (fly) D.paddler.v.addScaledVector(v, -0.55); /* and it pushes her back just as much */ } else { v.copy(o.pos).sub(fly ? D.paddler.c : p.pos).normalize(); this.#goes(w.copy(o.pos).add(v), 1.2, 0.1); } return; }
    v.set(o.pos.x - p.pos.x, 0, o.pos.z - p.pos.z).normalize(); this.level.loose.wake(o); o.v.copy(v).multiplyScalar(2.1).setY(0.5); this.game.audio.from(o.pos, () => this.game.audio.tone({ f: 170, f1: 110, t: 0.1, g: 0.08 }));
  }
  target(p) {
    const D = this.level.drift, fly = p.host === D.paddler, o = this.o; if (p.host && !fly) return null; const d = fly ? o.pos.distanceTo(D.paddler.c) : Math.hypot(o.pos.x - p.pos.x, o.pos.z - p.pos.z); if (d > (fly ? 1.35 : 1) || (!fly && Math.abs(o.pos.y - p.pos.y - 0.2) > 0.6)) return null; if (this.turn === 'her' && this.level.time - this.at < 0.5) return null; return { pos: o.pos, label: 'Hit the ball', range: 1.4, weight: -0.6, act: () => { this.at = this.level.time; this.#mine(p); } };
  }
  update(dt) {
    const L = this.level, D = L.drift, s = this.girl, o = this.o, on = D.phase === 'drift' && D.left > 3 && this.free; if (on !== !!this.on) { this.on = on; if (on && !s.role) s.role = this.plays; else if (!on) { if (s.role === this.plays) s.role = null; if (!D.floating || this.row) this.row = 0; this.turn = null; this.arm = this.hit = 0; } } if (!on || L.game.state !== 'play') return;
    const p = this.cat, d = o.pos.distanceTo(this.#chest(w)), here = p.host === D.paddler && s.near < 6.5; this.idle = (this.idle || 0) + dt;
    if (this.turn === null) { /* it still lies next to her: she takes it and starts */ if (here && D.t > 3.5 && (d < 1.5 || this.drawn)) { this.drawn = true; w.sub(o.pos); const l = w.length(); o.v.lerp(w.multiplyScalar(Math.min(1, 1.4 * l) / Math.max(l, 0.01)), 1 - Math.exp(-5 * dt)); if (l < 0.14 && D.t > 5) { this.drawn = false; this.turn = 'start'; this.#hers(); } } return; }
    if (this.turn === 'her') { const close = this.was !== undefined && d > this.was; if (d < 0.36 || (d < 0.75 && close)) { if (here || p.host === D.paddler) this.#hers(); } else if (this.idle > 6) this.#lost(); } else if (this.idle > 9 || (this.idle > 2 && o.v.length() < 0.06 && o.pos.distanceTo(D.paddler.c) > 2.5)) this.#lost(); this.was = d;
  }
  /** It has gone past somebody: the next hit begins from one */
  #lost() { if (this.row) this.game.hud.pop(0, `${this.row} in a row`, this.o.pos); this.row = 0; this.turn = 'cat'; this.mine = false; this.idle = 0; if (this.o.pos.distanceTo(this.#chest(w)) < 1.5) this.turn = null; }
  markers() { return [this.level.lead(this.o.pos, 'Juno\u2019s ball')]; }
}
