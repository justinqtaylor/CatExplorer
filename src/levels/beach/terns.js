import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth, wrapAngle } from '../../core/util.js';
import { makeTern, makeTurnstone } from '../../entities/shorebirds.js';
import { Toy } from '../toy.js';
import { AT, SEA } from './layout.js';
import { flat } from './toys.js';
import { SEAWALL } from './town/seawall.js';

// Royal terns, resting in a row with the bill into the wind, and two turnstones that never rest. When a cat comes too close they all go up at once, fly their rounds over the water, and come back when it is quiet again.
// There is one flock. It is always at the place that is nearest to the cat: the low end of the sea wall, or one of three rocks far from the town.

const V = THREE.Vector3, tmp = new V(), rnd = (a, b) => a + (b - a) * Math.random(), WIND = 0.9;
/** x, z: the middle; w, d: how far they stand from it along x and z; sea: which way the water is. */
const SPOTS = [
  { x: (SEAWALL.x0 + SEAWALL.a) / 2 + AT.yard[0] + 0.35, z: (SEAWALL.front + SEAWALL.back) / 2 + AT.yard[1], w: 2.0, d: 0.2, sea: [0, -1] },
  { x: -2510, z: 5.8, w: 1.1, d: 0.5, sea: [-0.58, -0.82] }, { x: 1992, z: 2975, w: 1.1, d: 0.5, sea: [0.34, 0.94] }, { x: 980, z: 2555.9, w: 0.8, d: 0.8, sea: [-0.72, -0.69] },
];

export class Terns extends Toy {
  constructor(level) {
    super(level, 'terns'); this.state = 'rest'; this.t = 0; this.quiet = 0; this.list = Array.from({ length: 9 }, (_, i) => { const small = i > 6, b = small ? makeTurnstone() : makeTern(); b.group.rotation.order = 'YXZ'; b.group.scale.setScalar(rnd(0.96, 1.04)); level.scene.add(b.group); return { b, i, small, pos: new V(), home: new V(), v: new V(), yaw: 0, bank: 0, up: false, t: rnd(0, 6), s: {} }; }); this.#settle(SPOTS[0]);
  }
  markers() { return this.state === 'rest' && flat(this.cat.pos, this.spot) < 170 ? [{ pos: this.list[3].pos, label: 'Royal terns' }] : []; }
  #floor(x, z) { return this.level.physics.ground(x, z, Math.max(this.level.heightAt(x, z) + 1.6, SEA + 3.4)).y; }
  #settle(s) { this.spot = s; this.state = 'rest'; for (const m of this.list) { const u = m.small ? rnd(-1, 1) : (m.i + 0.5) / 3.5 - 1; m.home.set(s.x + u * s.w + rnd(-0.06, 0.06), 0, s.z + (s.d > 0.4 ? (m.i % 2 ? 1 : -1) * s.d * rnd(0.4, 1) : rnd(-1, 1) * s.d)); m.home.y = this.#floor(m.home.x, m.home.z); m.pos.copy(m.home); m.yaw = WIND + rnd(-0.3, 0.3); m.up = false; m.v.set(0, 0, 0); } }
  /** They talk all the time while they are in the air. */
  #call(m, g = 1) { const A = this.game.audio, k = g * smooth(75, 6, flat(this.cat.pos, m.pos)); if (k > 0.03) for (let i = 0; i < 2; i++) A.tone({ f: rnd(1750, 1950) + i * 330, f1: 1500 + i * 250, t: 0.09, g: 0.03 * k, a: 0.012, type: 'triangle', delay: i * 0.085, wet: 1, bus: A.air }); }
  #flush(paid) { this.state = 'air'; this.t = 0; for (const m of this.list) { m.wait = 0.05 + 0.11 * m.i * Math.random() + flat(this.cat.pos, m.pos) * 0.05; m.a = rnd(-0.5, 0.5); m.r = 8 + m.i * 0.8; m.h = 3.2 + (m.i % 3) * 0.9; m.far = rnd(15, 18); } if (flat(this.cat.pos, this.spot) < 30) this.game.audio.hiss({ f0: 500, f1: 1100, t: 0.5, g: 0.10, q: 0.8 }); if (paid) this.earn(3, 'All of them at once', this.list[3].pos); }
  /** For the dog, see kevinBuddy.js: who sits here, and what happens when he comes running */
  groundBirds() { return this.state === 'rest' ? this.list.map((m) => ({ pos: m.pos, shoo: () => this.state === 'rest' && this.#flush(true) })) : []; }
  update(dt) {
    const p = this.cat, S = this.spot, C = this.game.camera.position, d = Math.hypot(p.pos.x - S.x, p.pos.z - S.z); if (d > 190) { const s = SPOTS.reduce((a, b) => (Math.hypot(p.pos.x - b.x, p.pos.z - b.z) < Math.hypot(p.pos.x - a.x, p.pos.z - a.z) ? b : a)); if (s !== S) this.#settle(s); }
    const seen = d < 200; for (const m of this.list) m.b.group.visible = seen; if (!seen) return; this.t += dt; const still = p.speed < 0.3 && !p.lunging, near = Math.min(...this.list.map((m) => (m.up ? 99 : m.pos.distanceTo(p.pos)))); this.quiet = still ? this.quiet + dt : 0;
    const scared = !p.host && !still && near < (p.lunging ? 3.4 : p.stalking ? 1.0 : p.speed > 3.5 ? 3.2 : 1.9);
    if (scared && this.state !== 'air') this.#flush(this.state === 'rest'); else if (this.state === 'air' && this.t > 11 && (d > 9 || (this.quiet > 3 && d > 2.6 + S.w))) { this.state = 'land'; this.t = 0; } else if (this.state === 'land' && this.list.every((m) => !m.up)) this.state = 'rest';
    for (const m of this.list) {
      const { b, pos, s } = m; if (this.state === 'air' && !m.up && this.t > m.wait) { m.up = true; m.v.set(S.sea[0] * 2, 2.6, S.sea[1] * 2); }
      if (m.up) {
        // Round and round over the water, each on its own circle. On the way home they come in low and slow
        const back = this.state === 'land' && this.t > m.i * 0.45, to = back ? pos.distanceTo(m.home) : 9; if (back) tmp.copy(m.home).setY(m.home.y + clamp(to * 0.22 - 0.1, 0, 2.6)); else { m.a += dt * 7 / m.r; const [sx, sz] = S.sea, c = Math.cos(m.a) * -m.r + m.far, k = Math.sin(m.a) * m.r; tmp.set(S.x + sx * c - sz * k, SEA + m.h + Math.sin(this.t * 0.6 + m.i) * 0.5 + 1, S.z + sz * c + sx * k); }
        const speed = back ? clamp(to * 1.7, 0.7, 7.5) : 8.2; tmp.sub(pos); const l = tmp.length() || 1; tmp.multiplyScalar(Math.min(speed, l * 3) / l); m.v.lerp(tmp, 1 - Math.exp(-(back && to < 4 ? 6 : 2.4) * dt)); pos.addScaledVector(m.v, dt); if (!back) pos.y = Math.max(pos.y, SEA + this.level.tide.y + 1);
        const slow = back ? smooth(0.3, 1.6, to) : 1, h = Math.hypot(m.v.x, m.v.z), was = m.yaw; m.yaw = dampAngle(m.yaw, slow > 0.6 ? Math.atan2(m.v.x, m.v.z) : WIND, 5, dt); m.bank = damp(m.bank, clamp(-wrapAngle(m.yaw - was) / Math.max(dt, 1e-3) * 0.4, -0.8, 0.8) * slow, 5, dt); b.group.rotation.set(-Math.atan2(m.v.y, Math.max(h, 1.5)) * 0.6 * slow, m.yaw, m.bank); b.group.position.copy(pos);
        b.update(dt, { fly: back && to < 0.35 ? 0.2 : 1, flap: m.small ? 1 : clamp(0.45 + m.v.y * 0.35 + (1 - slow) * 0.6 + 0.35 * Math.sin(this.t * 0.7 + m.i * 1.7)), look: Math.sin(this.t * 0.8 + m.i) * 0.3 }); if (Math.random() < dt * 0.35) this.#call(m, 0.8);
        if (back && to < 0.10) { m.up = false; pos.copy(m.home); m.bank = 0; m.t = rnd(1, 3); m.s = {}; }
      } else {
        const dc = pos.distanceTo(p.pos), a = wrapAngle(Math.atan2(p.pos.x - pos.x, p.pos.z - pos.z) - m.yaw), watch = dc < 7 && !(still && this.quiet > 8);
        if ((m.t -= dt) < 0) { const r = Math.random(); m.t = rnd(2, 8); if (m.small) { m.s = r < 0.6 ? { run: rnd(0.25, 0.5) } : r < 0.9 ? { nod: 0.9 } : {}; m.t = m.s.run ? rnd(0.5, 1.3) : rnd(0.8, 2); m.goal = rnd(-Math.PI, Math.PI); } else { m.s = r < 0.22 ? { tuck: 1, one: 1 } : r < 0.42 ? { one: 1, look: rnd(-0.7, 0.7) } : { look: rnd(-1.2, 1.2), nod: Math.random() < 0.12 ? 0.6 : 0 }; if (m.s.tuck) m.t += 14; } if (Math.random() < 0.10) this.#call(m, 0.6); }
        if (m.small && s.run) { const x = pos.x + Math.sin(m.yaw) * s.run * dt, z = pos.z + Math.cos(m.yaw) * s.run * dt; if (Math.abs(x - S.x) > S.w || Math.abs(z - S.z) > S.d + 0.05) m.goal = Math.atan2(S.x - x, S.z - z); m.yaw = dampAngle(m.yaw, m.goal, 8, dt); if (Math.abs(x - S.x) < S.w + 0.1 && Math.abs(z - S.z) < S.d + 0.12) { pos.x = x; pos.z = z; pos.y = damp(pos.y, this.#floor(x, z), 14, dt); m.home.copy(pos); } } else if (!m.small) m.yaw = dampAngle(m.yaw, WIND + (m.i % 3 - 1) * 0.25, 1.5, dt);
        b.group.position.copy(pos); b.group.rotation.set(0, m.yaw, 0); b.update(dt, watch && !m.small ? { look: clamp(a, -1.9, 1.9) } : { ...s, v: s.run || 0 });
      }
      b.detail(C.distanceTo(pos));
    }
  }
}
