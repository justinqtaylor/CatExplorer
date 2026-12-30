import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth } from '../../core/util.js';
import { Toy } from '../toy.js';
import { R, apart } from './ball.js';
import { Springs } from './basins.js';
import { Mats } from './bog.js';
import { Ice } from './ice.js';
import { SPRINGS, dunesAt } from './forms.js';

// One thing to come across in every part of the world. Nothing leads there, and it isn't in the list before she has found the first one: springs in the hills that rise and sink, sand that hums when somebody runs down it, moss that floats, and ice that sings.

const V = THREE.Vector3, v = new V(), w = new V(), N = new V(), DRINK = 3.8;
export const LANDS = { id: 'lands', name: 'Odd places', hint: 'Every part of this world has something odd in it. Just look around', cap: 20 };

export class Lands extends Toy {
  exit = ['Space', 'Enough']; stands = true;
  constructor(level) { super(level, 'lands'); this.springs = new Springs(level); this.mats = new Mats(level); this.ice = new Ice(level); this.t = this.hum = this.slid = this.beat = this.next = this.paw = this.brook = 0; level.meadow.beds = [...level.meadow.beds, ...this.springs.list.map((s) => [s.top, s.r + 0.35])]; this.middle = new V(...SPRINGS[2].d); }
  /** The first time for each: from the first one on there is a line for them in the list. */
  #found(id, points, label, hint) {
    const G = this.game, L = this.level; if (G.noted('land_' + id)) return; G.note('land_' + id); if (!this.activity) { G.note('lands'); L.activities.push({ ...LANDS, got: 0 }); L.log.all = null; } this.earn(points, label); if (hint) G.hud.hint(hint, 6);
  }

  // ---- The springs ----
  target(p) {
    if (p.host || !p.grounded || this.rest > 0 || apart(this.level.top, this.middle) > 22) return null; let best = null, bd = 0.75; for (const s of this.springs.list) { const m = apart(this.level.top, s.d) - s.r; if (m < bd) { bd = m; best = s; } } if (!best) return null;
    const pos = this.level.frame.here(v.copy(best.top), new V()); const dx = pos.x - p.pos.x, dz = pos.z - p.pos.z, l = Math.hypot(dx, dz) || 1, m = Math.min(l, Math.max(0.3, bd + 0.35)); pos.x = p.pos.x + (dx / l) * m; pos.z = p.pos.z + (dz / l) * m; return { pos, label: 'Have a drink', range: 2, act: () => this.drink(best) };
  }
  drink(s) { const p = this.cat; this.s = s; this.t = this.lap = 0; const q = this.level.frame.here(v.copy(s.top), v); this.way = Math.atan2(q.x - p.pos.x, q.z - p.pos.z); /* from the edge, not from far behind it */ this.go = clamp(Math.hypot(q.x - p.pos.x, q.z - p.pos.z) - s.r - 0.10, 0, 0.8); p.attach(this); }
  control(dt, p, input, mv) {
    const F = this.level.frame, A = this.game.audio, t = (this.t += dt), k = Math.min(this.go, dt * 0.9); p.vel.set(0, 0, 0); p.yaw = dampAngle(p.yaw, this.way, 7, dt); if (k > 0) { this.go -= k; p.pos.x += Math.sin(this.way) * k; p.pos.z += Math.cos(this.way) * k; p.speed = p.hostSpeed = 0.9; } else p.speed = p.hostSpeed = 0; p.pos.y = this.level.physics.ground(p.pos.x, p.pos.z, p.pos.y + 0.25).y;
    if (this.go <= 0) { p.pose = 'drink'; if ((this.lap -= dt) < 0 && t > 0.7) { this.lap = 0.27; A.lap(); F.ball(p.pos.x + Math.sin(this.way) * 0.34, p.pos.y, p.pos.z + Math.cos(this.way) * 0.34, w); this.springs.ring(w.setLength(R + this.s.y)); } } else p.pose = 'walk';
    if (t > DRINK || (t > 0.5 && (mv.mag > 0.4 || input.hit('jump') || input.hit('act')))) { if (t > 1.8) this.#found('spring', 5, 'Cold and clear', 'Cold and clear. In the highest one the water rises and sinks all the time'); return false; } return true;
  }
  released() { this.rest = 0.8; this.s = null; }
  #water(dt, p) {
    const S = this.springs, time = this.level.time, near = apart(this.level.top, this.middle); S.group.visible = near < 90; if (near > 40) return; const b = 0.5 + 0.5 * Math.sin(time * 0.56), up = b * b * (3 - 2 * b), s = S.list[0], A = this.game.audio; s.m.position.copy(s.d).multiplyScalar(up * 0.035 - 0.012); s.m.updateMatrix(); S.flow.value = 0.72 + 0.5 * up;
    if ((this.next -= dt) < 0) { this.next = 0.16 + Math.random() * 0.4 * (1.3 - up); const i = Math.random() < 0.5 ? 0 : 1 + (Math.random() * 4 | 0), o = S.list[i], a = i ? S.list[i - 1].d : null; if (a) w.copy(a).multiplyScalar(R).sub(v.copy(o.d).multiplyScalar(R)).setLength(o.r * 0.8).add(o.top); else w.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(o.r).addScaledVector(o.d, 0).add(o.top); S.ring(w.setLength(R + o.y)); }
    if (near < 24 && (this.brook -= dt) < 0) { this.brook = 0.13 + Math.random() * 0.1; let o = S.list[0], d = 99; for (const q of S.list) { const m = apart(this.level.top, q.d); if (m < d) { d = m; o = q; } } const g = 0.020 * S.flow.value / (1 + d * d * 0.05); A.from(this.level.frame.here(v.copy(o.top), v), () => { A.hiss({ f0: 700 + Math.random() * 1300, f1: 500 + Math.random() * 900, t: 0.34, g, q: 1.1 }); if (Math.random() < 0.3) A.tone({ f: 420 + Math.random() * 500, f1: 700 + Math.random() * 500, t: 0.06, g: g * 0.55, a: 0.01 }); }); }
    if (near < 24 && p.grounded && !p.host && p.speed > 0.3 && (this.paw -= dt) < 0) { const q = S.at(this.level.frame.ball(p.pos.x, p.pos.y, p.pos.z, w)); if (q && q.deep > 0.03) { this.paw = 0.55 / Math.max(1, p.speed * 0.8); S.ring(w.setLength(R + q.s.y)); A.hiss({ f0: 1500 + Math.random() * 700, f1: 700, t: 0.09, g: 0.03, q: 1.2 }); if (p.speed > 3) this.game.particles.splash({ x: p.pos.x, y: p.pos.y + q.deep, z: p.pos.z }, 4); } }
  }

  /** The camera stays above the water, like everybody else who doesn't want to get wet. */
  lift(camera) { const S = this.springs; if (!S.group.visible || apart(this.level.top, this.middle) > 22) return; const c = camera.position, q = this.level.frame.ball(c.x, c.y, c.z, w), l = q.length(); for (const s of S.list) { const m = Math.acos(Math.min(1, q.dot(s.d) / l)) * R, k = smooth(s.r + 0.5, s.r - 0.1, m), d = R + s.y + 0.16 - l; if (k > 0 && d > 0 && d < 1.2) { c.y += d * k; camera.updateMatrixWorld(); return; } } }

  // ---- The sand ----
  /** Sand that slides down the steep side of a dune really does this, somewhere between a drone and an engine. */
  #sand(dt, p) {
    const T = this.level.top, d = dunesAt(T.x, T.y, T.z); let k = 0; if (d > 0.4 && p.grounded && !p.host && p.speed > 1) { this.level.physics.normalAt(p.pos.x, p.pos.z, N); const l = Math.hypot(N.x, N.z); if (N.y < 0.955 && l > 0) k = smooth(0.8, 3.2, (p.vel.x * N.x + p.vel.z * N.z) / l) * smooth(0.955, 0.90, N.y) * d; }
    this.hum = damp(this.hum, k, k > this.hum ? 3.5 : 1.1, dt); if (this.hum < 0.06) { this.slid = Math.max(0, this.slid - dt * 0.3); return; } const A = this.game.audio, h = this.hum;
    if ((this.beat -= dt) < 0) { this.beat = 0.15; const f = 96 + 7 * h; for (const [m, g] of [[1, 0.13], [2, 0.075], [3, 0.036], [4.02, 0.014]]) A.tone({ f: f * m, f1: f * m * 0.995, t: 0.55, g: g * h, type: 'triangle', a: 0.14 }); A.hiss({ f0: 420, f1: 300, t: 0.4, g: 0.05 * h, q: 0.7 }); if (k > 0.2) this.game.particles.dust({ x: p.pos.x - Math.sin(p.yaw) * 0.2, y: p.pos.y + 0.03, z: p.pos.z - Math.cos(p.yaw) * 0.2 }, 3, [0.62, 0.46, 0.28]); }
    if ((this.slid += dt * h) > 0.9) this.#found('dune', 5, 'The sand hums', 'The whole slope hums when the sand slides');
  }
  update(dt) { const p = this.cat; if (this.rest > 0) this.rest -= dt; if (this.level.cavern.k > 0.5) { this.springs.group.visible = false; return; } this.#water(dt, p); this.#sand(dt, p); if (this.ice.update(dt, p) === 'sings') this.#found('ice', 5, 'The ice sings', 'Clear ice sings when somebody jumps on it. It\u2019s much too thick to break'); if (this.mats.update(dt, p) === 'up') this.#found('bog', 5, 'It gives way', 'The moss floats on the water. Jump again just as you land, and it takes you higher'); }
}
