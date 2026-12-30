import { lerp, smooth, wrapAngle } from '../../core/util.js';
import { Guest, rnd } from '../corn/away.js';
import { Runner } from '../corn/run.js';
import { PLACES, SCOOPS, WARM, lakeAt, powderAt, warmAt } from './layout.js';

// The donkeycorn on the mountain. Over open snow it is as fast as it likes, on the ice it does not slip, and in loose snow it has to wade. The Tooth, the old wood and the ring of ice are for somebody on her own feet.
// The storm is the same for both of them: it goes at a walk, with the wind in its face, and up there on its back she gets as cold as anywhere else. If nobody is with it, or she has crept in somewhere, it lies down until the storm is over.

const W = PLACES.wood, H = PLACES.hut, KEEP = [[PLACES.tooth, 11], [PLACES.portal, 5.5], [PLACES.den, 8], ...SCOOPS.map((s) => [s, 5.6 * s.s])];

class Snow extends Runner {
  constructor(level) { super(level); this.easy = 15; this.full = 34; this.steep = 1; this.hs = Math.sin(H.yaw); this.hc = Math.cos(H.yaw); }
  /** The rock in the south stands right at the edge. All of its top counts, see warm.js */
  within(x, z, pad = 0) { return super.within(x, z, pad) || warmAt(x, z) < WARM.r - 0.6 - pad * 0.1; }
  shuns(x, z) { const dx = x - H.x, dz = z - H.z; return Math.max(0, Math.min(6.6 - Math.abs(dx * this.hc - dz * this.hs), 5.6 - Math.abs(dx * this.hs + dz * this.hc)), (0.94 - Math.hypot((x - W.x) / W.rx, (z - W.z) / W.rz)) * W.rz, ...KEEP.map(([q, r]) => r - Math.hypot(x - q.x, z - q.z))); }
  limit(P) { const storm = smooth(0.35, 0.75, this.level.weather.amount), deep = powderAt(P.x, P.z), near = Math.hypot(P.x - H.x, P.z - H.z); return Math.min(lerp(60, 2.8, storm), lerp(60, 5, smooth(0.15, 0.7, deep)), 11 + 50 * smooth(12, 26, near)); }
  leaps() { return this.level.weather.amount < 0.6; }
}

export default class Corn extends Guest {
  constructor(level) { super(level, new Snow(level), { lum: 0.9, over: 2.1, strong: 1.45 }); }
  grazes = false;
  get storm() { return this.level.weather.amount > 0.55; }
  get beds() { return this.storm; }
  get hidden() { return this.level.warmth.safe > 0; }
  get dim() { return 1 - 0.8 * this.level.weather.amount; }
  /** If she has come down from the rock in the south without it, it does not stay up there, where she could not get to it: it turns to the slope and leaps down after her. */
  wants(a, dt) {
    const T = this.level.warm; if (!T.on(a.pos) || T.on(this.cat.pos) || this.storm || this.game.state !== 'play') { this.lone = 0; this.down = null; return null; }
    this.lone = (this.lone || 0) + dt; if (this.lone < 4) return null; const R = this.runner, q = (this.down ||= R.spot(66, 70)); if (!q) return null;
    const x = q.x - a.pos.x, z = q.z - a.pos.z, yaw = Math.atan2(x, z); if (Math.abs(wrapAngle(yaw - a.yaw)) > 0.12) return [yaw, 1.4]; a.v = a.v0 = Math.hypot(x, z) / 1.72; R.go(a, dt, a.v, yaw, { jump: true }); this.lone = 0; return null;
  }
  /** Too cold to hold on. What comes then is the same as on foot, see Warmth in weather.js */
  get fell() { const a = this.a; return this.level.warmth.v <= 0 && !a.up && a.v < 3; }
  puff(at, n) { const P = this.game.particles; for (let i = 0; i < n; i++) P.emit({ x: at.x + rnd(-0.25, 0.25), y: at.y + 0.05, z: at.z + rnd(-0.25, 0.25), vx: rnd(-0.9, 0.9), vy: rnd(0.4, 1.5), vz: rnd(-0.9, 0.9), g: -1.6, drag: 1.8, life: rnd(0.5, 1), size: rnd(0.08, 0.18), grow: 0.4, r: 0.95, gr: 0.98, b: 1.04, a: 0.4 }); }
  /** A plume of snow behind it, and on the ice a spray of splinters with every color in them. */
  flies(a, dt, s, c) {
    if (lakeAt(a.pos.x, a.pos.z) > 0.55) { this.spray(a, dt, s, c); return; } const P = this.game.particles; for (let n = dt * a.v * 1.3 + Math.random(); n >= 1; n--) P.emit({ x: a.pos.x + rnd(-0.3, 0.3) - s * 0.4, y: a.h + 0.06, z: a.pos.z + rnd(-0.3, 0.3) - c * 0.4, vx: s * a.v * 0.25 + rnd(-1.2, 1.2), vy: rnd(1, 3), vz: c * a.v * 0.25 + rnd(-1.2, 1.2), g: -4, drag: 1.6, life: rnd(0.6, 1.2), size: rnd(0.08, 0.2), grow: 0.55, r: 0.95, gr: 0.98, b: 1.04, a: 0.34 });
  }
  step(a, x, z, g, back) {
    const A = this.game.audio; if (lakeAt(x, z) > 0.55) { A.tone({ f: 392 * [1, 1.125, 1.25, 1.5][Math.floor(Math.random() * 4)], f1: 380, t: 0.16, g: 0.018 * g, wet: 0.7 }); A.hiss({ f0: 3200, t: 0.03, g: 0.03 * g, q: 2 }); return; }
    A.tone({ f: 96 + Math.random() * 18, f1: 48, t: 0.07, g: 0.05 * g }); A.hiss({ f0: 1500 + Math.random() * 500, f1: 2600, t: 0.06, g: 0.05 * g, q: 1.5 }); this.level.trail.dent(x, z, 0.055, 0.065, a.yaw, 0.95); if (a.v > 5 && !back) this.puff(this.#at.set(x, a.pos.y, z), a.v > 25 ? 1 : 2);
  }
  #at = this.from.clone();
}
