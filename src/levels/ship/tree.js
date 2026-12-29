import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth } from '../../core/util.js';
import { Toy } from '../toy.js';
import { place } from './furnish.js';
import PLAN from './garden.json';

// The old apple tree. Two of its limbs are low enough for a cat who stands on the moss, and above them, where two others part, hangs the basket that Hana picks apples into, with a blanket in it. It is the highest place in the room where one can sleep.
// She can get up there with the usual keys: onto the bed, onto a limb, along it, and up. Or she lets the click find the next step for her.

const V = THREE.Vector3, PI = Math.PI, v = new V(), w = new V(), BED = PLAN.things.find((o) => o.id === 'apple'), [W, H, D] = BED.size, AT = place(BED.on, 'garden'), YAW = AT.yaw;
const world = (x, y, z, out = new V()) => { const s = Math.sin(YAW), k = Math.cos(YAW); return out.set(AT.x + k * x + s * z, AT.y + y, AT.z - s * x + k * z); };
const local = (p, out) => { const s = Math.sin(YAW), k = Math.cos(YAW), x = p.x - AT.x, z = p.z - AT.z; return out.set(k * x - s * z, p.y - AT.y, s * x + k * z); };

// ---- What she can stand on, told from the middle of the bed. garden.py grows the tree along the same lines
const run = (pts, r0, r1) => { const out = []; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], n = Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.12); for (let k = 0; k < n; k++) { const u = (k + 0.5) / n, q = (i + u) / (pts.length - 1), r = r0 + (r1 - r0) * q, y = a[1] + (b[1] - a[1]) * u + r; out.push([a[0] + (b[0] - a[0]) * u, a[2] + (b[2] - a[2]) * u, 0.13, 0.13, y - 0.09, y, 'nocam']); } } return out; };
const from = (o, l) => [o, ...l.map((q) => q.map((c, i) => c + o[i]))], TOP = [0, 1.57, 0], FORK = [-0.42, 2.99, 0.28], NEST = [0.08, 3.285, 0.29];
const LOW = [from(TOP, [[0.35, 0.22, -0.2], [0.85, 0.3, -0.42], [1.4, 0.36, -0.55], [1.75, 0.5, -0.6]]), from(TOP, [[0.32, 0.2, 0.24], [0.78, 0.4, 0.42], [1.22, 0.6, 0.5]])];
export const APPLE = [...run(LOW[0], 0.115, 0.05), ...run(LOW[1], 0.102, 0.055), ...run(from(FORK, [[-0.35, 0.2, -0.15], [-0.8, 0.3, -0.35]]), 0.08, 0.05), ...run(from(FORK, [[0.26, 0.19, 0.24], [0.6, 0.26, 0.42], [1, 0.42, 0.47]]), 0.086, 0.05), ...run(from(FORK, [[0.26, 0.17, -0.2], [0.6, 0.24, -0.38], [0.98, 0.4, -0.48]]), 0.08, 0.046), [FORK[0], FORK[2], 0.18, 0.18, FORK[1] - 0.05, FORK[1] + 0.09, 'nocam'], [NEST[0], NEST[2], 0.29, 0.29, NEST[1] - 0.05, NEST[1], 'nocam'], [-0.08, 0, 0.17, 0.17, 0, 1.6, 'nocam'], [-0.2, 0.12, 0.12, 0.12, 1.6, 2.9, 'nocam']];
/** The parts of the low limbs where there is room for four paws */
const HOLDS = LOW.flatMap((l, i) => run(l, [0.115, 0.102][i], [0.05, 0.055][i])).filter((o) => o[0] > 0.35 && o[0] < 1.45).map((o) => [o[0], o[5], o[1]]);
/** Where a leap onto the low limbs ends, and from where the next one goes */
const LIMB = [[0.85, 1.97, -0.42], [0.86, 2.08, 0.43]], SAY = { up: 'I saw you up there in my apple basket. I was going to pick some today, but they can wait until you\u2019re done.', late: 'You slept up in the tree, didn\u2019t you? Good. At least one of us did.' };
export const CARD = () => ({ id: 'tree', name: 'The basket in the apple tree', hint: 'Climb up to the basket in the apple tree. The tree\u2019s at the far end of the garden, past the birch. Jump onto its bed first, then onto a low limb, and go up from there', cap: 6, got: 0 });

export class Tree extends Toy {
  constructor(level) { super(level, 'tree'); this.done = this.game.noted('tree_done'); this.exit = 'Get up'; this.nest = world(...NEST); this.limbs = LIMB.map((q) => world(...q)); this.rest = 0; this.view = { yaw: YAW - 1.40, pitch: 0.30, dist: 1.9, fov: 60, dip: 0.18, look: world(NEST[0] + 0.02, NEST[1] + 0.30, NEST[2] - 0.22) }; }
  // The view goes past her out into the room. garden.py keeps the crown open there (`outlook`)
  /** 0 beside the tree or on its bed, 1 on a low limb, 2 at the basket */
  #step(q) { return q.y > 2.7 ? 2 : q.y > 1.5 && Math.hypot(q.x, q.z) < 2.3 ? 1 : q.y < 1 && Math.abs(q.x) < W / 2 + 0.75 && Math.abs(q.z) < D / 2 + 0.75 ? 0 : -1; }
  target(p) {
    if (p.host || this.rest > 0 || !this.level.garden.group || this.level.drift.phase !== 'way') return null; const q = local(p.pos, v), n = this.#step(q); if (n < 0) return null;
    if (n === 2) return Math.hypot(q.x - NEST[0], q.z - NEST[2]) < 1.1 ? { pos: this.nest, label: 'Curl up in the basket', range: 1.6, act: () => this.#go(p, [this.nest], true) } : null;
    if (n === 1) return { pos: this.nest, label: 'Jump up to the basket', range: 2.4, act: () => { const k = this.#near(p), l = this.limbs[k]; this.#go(p, p.pos.distanceTo(l) > 0.5 ? [l, this.nest] : [this.nest], true); } };
    const k = q.z > 0 ? 1 : 0, l = this.limbs[k]; return { pos: this.at ||= world(0, 1.2, 0), label: 'Jump up into the apple tree', range: 2.6, weight: 0.6, act: () => { const way = [l]; if (q.y < H - 0.1) way.unshift(world(clamp(q.x, 0.2, W / 2 - 0.25), H - 0.02, clamp(q.z, -D / 2 + 0.2, D / 2 - 0.2) * 0.8)); this.#go(p, way, false); } };
  }
  #near(p) { return p.pos.distanceTo(this.limbs[0]) < p.pos.distanceTo(this.limbs[1]) ? 0 : 1; }
  #go(p, way, stay) { this.way = way.map((q) => q.clone()); this.stay = stay; this.i = 0; this.t = 0; this.wait = 0.05; this.lies = -1; this.from = p.pos.clone(); this.lift = this.shows = null; p.attach(this); }
  /** Only while she lies in the basket is the view a chosen one */
  get view() { return this.lies >= 0 ? this.shot : null; } set view(s) { this.shot = s; }
  control(dt, p, input, mv) {
    if (this.lies >= 0) return this.#sleep(dt, p, input, mv); const to = this.way[this.i], A = this.game.audio; if (this.wait > 0) { this.wait -= dt; p.pose = 'stand'; p.yaw = dampAngle(p.yaw, Math.atan2(to.x - p.pos.x, to.z - p.pos.z), 14, dt); if (this.wait <= 0) { this.from.copy(p.pos); this.t = 0; A.jump(); } return true; }
    const F = this.from, far = Math.hypot(to.x - F.x, to.z - F.z), up = to.y - F.y, T = 0.30 + 0.10 * far + 0.12 * Math.max(0, up), u = Math.min(1, (this.t += dt) / T), h = 0.16 + 0.10 * far; p.pos.lerpVectors(F, to, u); p.pos.y = F.y + up * (1 - (1 - u) ** 1.7) + h * 4 * u * (1 - u) * (1 - u * 0.4); p.yaw = dampAngle(p.yaw, Math.atan2(to.x - F.x, to.z - F.z), 12, dt); p.pose = u < 0.72 ? 'rise' : 'fall'; if (u < 1) return true;
    p.pos.copy(to); A.land(0.35); if (this.i > 0 || up > 0.8) A.rustle(0.10); if (++this.i < this.way.length) { this.wait = 0.22; return true; } if (this.stay) { this.lies = 0; this.off = this.shot.dist = Math.max(1.9, this.game.rig.dist); return true; } p.vel.set(0, 0, 0); return false;
  }
  #sleep(dt, p, input, mv) {
    const was = this.lies, t = (this.lies += dt), G = this.game, L = this.level; this.shot.dist = this.off + (1.9 - this.off) * smooth(0, 1.6, t); /* it comes closer, but without a jump */ p.pos.copy(this.nest); p.pose = t < 0.5 ? 'stand' : t < 2.2 ? 'loaf' : 'sleep'; p.yaw = dampAngle(p.yaw, YAW + PI / 2 + 0.35, 4, dt); p.model.purr = damp(p.model.purr || 0, t > 1.6 ? 1 : 0, 2, dt); if (was < 0.5 && t >= 0.5) G.audio.rustle(0.05);
    if (t > 3 && was <= 3) { if (!this.done) { this.done = true; G.note('tree_done'); this.earn(6, 'A place high up', p.pos); this.tell = true; G.particles.sparkle(v.copy(p.pos).setY(p.pos.y + 0.4), 5, [1.4, 1.8, 1.0], 0.3); } }
    if (mv.mag < 0.2) this.open = true; return !(t > 0.9 && (input.hit('jump') || input.hit('act') || (this.open && mv.mag > 0.4)));
  }
  released(p) { p.model.purr = 0; this.open = false; if (this.lies >= 0) { this.rest = 1.2; p.vel.set(0, 0, 0); } this.lies = -1; }
  /** Whoever leaps up at a limb or at the basket wants to stand on it. So a leap from below that comes near one ends on it and not beside it */
  #help(dt, p) {
    const q = local(p.pos, v); if (p.grounded || p.host || this.level.drift.weight < 0.99) { const at = q.y > 1.4 ? NEST : TOP; this.base = q.y; this.under = Math.hypot(q.x - at[0], q.z - at[2]) < 0.6; return; } if (Math.abs(q.x) > 3 || Math.abs(q.z) > 3) return; let best = null, near = 1.3;
    // Right under the basket, or under the limbs beside the trunk, she would only bump her head. From there she takes the way she takes after a click, by the end of a limb
    const up = this.base > 1.4, at = up ? NEST : TOP, d = Math.hypot(q.x - at[0], q.z - at[2]); if ((this.under || (up && d < 0.6 && p.vel.y <= 0 && q.y < NEST[1] - 0.15)) && q.y > this.base + 0.4 && this.rest <= 0 && this.base > 0.3 && this.base < NEST[1] - 0.6) { const o = world(at[0], 0, at[2], w), out = ((p.pos.x - o.x) * p.vel.x + (p.pos.z - o.z) * p.vel.z) / Math.max(d, 0.05), l = this.limbs[this.#near(p)]; if (out < 0.8) { this.#go(p, up ? [l, this.nest] : [l], false); return; } }
    if (this.base > 1.4) { if (NEST[1] > this.base + 0.6) best = (near = Math.hypot(q.x - NEST[0], q.z - NEST[2])) < 1.3 ? NEST : null; } else { near = 0.8; for (const o of HOLDS) { const d = Math.hypot(q.x - o[0], q.z - o[2]); if (d < near && o[1] > this.base + 0.7) { near = d; best = o; } } }
    if (!best) return; const G = 22, u = p.vel.y ** 2 + 2 * G * (q.y - best[1]); if (u <= 0 || (p.vel.y < 0 && q.y < best[1])) return; const T = Math.max(0.1, (p.vel.y + Math.sqrt(u)) / G), k = Math.min(1, 3.4 * T / Math.max(near, 0.01)) / T, to = world(best[0], 0, best[2], w); p.vel.x = damp(p.vel.x, (to.x - p.pos.x) * k, 16, dt); p.vel.z = damp(p.vel.z, (to.z - p.pos.z) * k, 16, dt);
  }
  update(dt) { this.rest -= dt; if (this.level.garden.group) this.#help(dt, this.level.cat); const C = this.level.crew, H = C.hana; if (this.tell && H && H.near < 6 && C.free && !this.level.cat.host && this.game.noted('met_hana')) { this.tell = false; C.remark('hana', C.grave ? SAY.late : SAY.up); } /* she says it when the cat comes by again */ }
  markers() { return this.done || !this.level.garden.group ? [] : [this.level.lead(world(0, 2.2, 0), 'The apple tree, with a basket up in it')]; }
}
