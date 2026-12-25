import * as THREE from 'three';
import { clamp, damp, wrapAngle } from '../../core/util.js';
import { Toy } from '../toy.js';
import { puff } from './toys.js';
import { BOUND, lakeAt } from './layout.js';

const V = THREE.Vector3, PULL = 11.5, rnd = (a, b) => a + (b - a) * Math.random();

/**
 * Anything that goes down the mountain by its own weight: a cat on its belly, or a sledge. A subclass may set
 *  at      what is moving (the cat itself, unless it says otherwise)      wide, tall   how big that is
 *  drag    what the snow holds back      steer   how well it turns
 * and may override passed(x0, z0) after every small step, flew(secs) after a jump, and struck(speed) when it hits something hard.
 */
export class Glide extends Toy {
  constructor(level, id, o) { super(level, id); this.chase = true; this.n = new V(); this.v = new V(); this.on = true; this.vy = this.up = this.d = this.fast = this.head = this.tilt = this.roll = 0; Object.assign(this, { wide: 0.24, tall: 0.34, drag: 0.62, steer: 2.1 }, o); }
  get at() { return this.cat.pos; }
  passed() {} flew() {} struck() {}
  /** Set off along `yaw` at a given speed. */
  start(yaw, speed) { this.d = this.fast = this.slow = this.up = this.vy = 0; this.on = true; this.head = yaw; this.v.set(Math.sin(yaw) * speed, 0, Math.cos(yaw) * speed); }

  /** Move on by dt. mv is where the player wants to go, if there is a player. Returns how sharply it is turning. */
  slide(dt, mv = null) {
    const L = this.level, G = this.game, T = L.terrain, ph = L.physics, v = this.v, P = this.at, speed0 = Math.hypot(v.x, v.z), n = Math.max(1, Math.ceil((speed0 * dt) / 0.2)), h = dt / n; let speed = speed0, turn = 0;
    for (let i = 0; i < n; i++) {
      const powder = T.coverAt(P.x, P.z, 1), ice = lakeAt(P.x, P.z) > 0.55;
      if (this.on) {
        T.normalAt(P.x, P.z, this.n); v.x += this.n.x * this.n.y * PULL * h; v.z += this.n.z * this.n.y * PULL * h; speed = Math.hypot(v.x, v.z) || 1e-4;
        const drag = (ice ? 0.12 : this.drag) + speed * speed * 0.0095 + (powder > 0.3 ? powder * 5 : powder < -0.35 ? 7 : 0) + (this.brake || 0) * 6, s1 = Math.max(0, speed - drag * h); v.multiplyScalar(s1 / speed); speed = s1;
      } else { this.vy -= 15 * h; this.up += h; }
      if (mv?.mag > 0.05 && speed > 0.3) { const a = Math.atan2(v.x, v.z), d = wrapAngle(Math.atan2(mv.x, mv.z) - a); this.brake = Math.abs(d) > 2.3 ? mv.mag : 0; const k = this.brake ? 0 : clamp(d, -1, 1) * (this.on ? (ice ? 0.9 : this.steer) : 0.5) * mv.mag * h; const c = Math.cos(k), s = Math.sin(k), x = v.x * c + v.z * s; v.z = v.z * c - v.x * s; v.x = x; turn += k; } else this.brake = 0;
      const x0 = P.x, z0 = P.z; P.x += v.x * h; P.z += v.z * h; const mx = P.x, mz = P.z;
      if (ph.resolve(P, this.wide, this.tall, 0.14)) { const nx = P.x - mx, nz = P.z - mz, l = Math.hypot(nx, nz) || 1, into = (v.x * nx + v.z * nz) / l; if (into < 0) { v.x -= ((nx / l) * into) * 1.45; v.z -= ((nz / l) * into) * 1.45; if (into < -2.5) this.#bump(-into); } if (l > 0.6) { P.x = x0; P.z = z0; } }
      const R = Math.hypot(P.x, P.z), B = BOUND - 2; if (R > B) { const nx = P.x / R, nz = P.z / R, o = v.x * nx + v.z * nz; P.x = nx * B; P.z = nz * B; if (o > 0) { v.x -= nx * o; v.z -= nz * o; if (mv) G.hud.hint(L.text.far, 3); } }
      const g = ph.ground(P.x, P.z, P.y + 0.4); this.d += Math.hypot(P.x - x0, P.z - z0);
      if (this.on) {
        // Over a crest the ground drops away faster than whatever is sliding
        const k = 0.17, ahead = ph.ground(P.x + v.x * k, P.z + v.z * k, P.y + 1.6).y, back = T.heightAt(P.x - v.x * 0.12, P.z - v.z * 0.12), rise = clamp((g.y - back) / 0.12, -9, 6); if (speed > 6 && g.y + rise * k - 0.5 * 15 * k * k - ahead > 0.1) { this.on = false; this.vy = Math.max(rise, rise * 0.6 + 1.1); this.up = 0; } P.y = g.y;
      }
      if (!this.on) { P.y += this.vy * h; if (this.vy < 0 && P.y <= g.y) { const hard = -this.vy, far = this.up; P.y = g.y; this.on = true; this.vy = 0; if (hard > 2.5) { puff(G.particles, P, 10 + Math.round(hard * 2), 0.6, 0.3); G.audio.whump(Math.min(0.9, hard * 0.09)); if (mv) this.cat.model.squash = clamp(hard / 16); } if (mv) this.flew(far); } }
      if (mv) this.passed(x0, z0);
    }
    speed = this.speed = Math.hypot(v.x, v.z); this.fast = Math.max(this.fast, speed); if (speed > 0.4) this.head = Math.atan2(v.x, v.z); this.#lean(dt, speed, turn); this.#snow(dt, speed, Math.abs(turn / dt)); this.slow = speed < 1.4 && this.on ? this.slow + dt : 0; return turn;
  }
  /** Lie along the slope, and lean into a bend. */
  #lean(dt, speed, turn) {
    const P = this.at, ph = this.level.physics, d = 0.42, s = Math.sin(this.head) * d, c = Math.cos(this.head) * d, a = this.on ? -Math.atan2(ph.ground(P.x + s, P.z + c, P.y + 0.8).y - ph.ground(P.x - s, P.z - c, P.y + 0.8).y, 2 * d) : -Math.atan2(this.vy, Math.max(4, speed)) * 0.8;
    this.tilt = damp(this.tilt, clamp(a, -0.9, 0.9), 11, dt); this.roll = damp(this.roll, clamp((-turn / dt) * 0.24, -0.5, 0.5), 8, dt);
  }
  /** Something solid. Trees let go of their snow. */
  #bump(k) {
    const G = this.game, L = this.level, P = this.at; if (this.off && L.time - this.off < 0.35) return; this.off = L.time; G.audio.thud(); puff(G.particles, P, 14, 0.6, 0.3); if (this.cat.host !== this) return; G.rig.shake = clamp(k / 14, 0.2, 0.7); const t = L.toys.find((t) => t.id === 'trees').target(this.cat); if (t) t.act(); else G.hud.pop(0, 'Bump', P); this.struck(k);
  }
  /** What is left behind in the snow. */
  groove(P, h, speed, dt) { this.level.trail.dent(P.x - Math.sin(h) * 0.1, P.z - Math.cos(h) * 0.1, 0.15, 0.24 + speed * dt * 0.6, h, 0.85); }
  /** Spray from the shoulders, a furrow behind, and a hiss that rises with the speed. */
  #snow(dt, speed, bend) {
    if (!this.on || speed < 0.8) return; const E = this.game.particles, P = this.at, h = this.head, k = clamp(speed / 14); this.groove(P, h, speed, dt); if (P.distanceTo(this.cat.pos) > 40) return;
    for (let i = dt * (18 + 120 * k + 60 * bend * k); i > 0; i--) if (Math.random() < i) { const side = Math.random() < 0.5 ? -1 : 1, a = h + side * rnd(0.5, 1.25), r = speed * rnd(0.16, 0.42), big = Math.random() < 0.28; E.emit({ x: P.x + Math.cos(h) * side * 0.12 + Math.sin(h) * 0.16, y: P.y + 0.05, z: P.z - Math.sin(h) * side * 0.12 + Math.cos(h) * 0.16, vx: Math.sin(a) * r + this.v.x * 0.3, vy: rnd(0.6, 1.6) + speed * 0.09, vz: Math.cos(a) * r + this.v.z * 0.3, g: big ? -2.5 : -7, drag: big ? 1.8 : 0.6, life: big ? 0.9 : 0.6, size: big ? 0.16 : 0.035, grow: big ? 0.5 : 0, r: 1.02, gr: 1.06, b: 1.14, a: big ? 0.2 : 0.9 }); }
    if ((this.hiss = (this.hiss || 0) - dt) < 0) { this.hiss = 0.12; this.game.audio.hiss({ f0: 1100 + speed * 150, f1: 900 + speed * 130, t: 0.22, g: 0.012 + 0.05 * k, q: 0.8 }); }
  }
  /** "38 metres on your belly, at 41 km/h", if it was quick. */
  tally(how, quick = 13) { return `${Math.round(this.d)} metres ${how}${this.fast > quick ? `, at ${Math.round(this.fast * 3.6)} km/h` : ''}`; }
}
