import * as THREE from 'three';
import { clamp, damp, noise2, rng, smooth } from '../../../core/util.js';
import { skin } from '../../../entities/animals.js';
import { conchGeo } from '../../../entities/shore.js';
import { photo } from '../../../photo/state.js';
import { site } from '../sites.js';
import { BEACH } from '../tales.js';
import { TownKit } from '../town/parts.js';
import { Spot, V, WIND, piece, rnd, ropeGeo } from '../isle/base.js';

// Four of the things she digs up on the beach mean something to Mr. Lightbourne. Beside his chair stands a pole of driftwood with four strings on it, and there is nothing on them. He says a word about each thing, and ties it on.
// With all four the wind knocks them together, and he can hear from his chair how much of it there is. What he says is in tales.js. They stay hers: core/pockets.js says from then on where they are.

export const FINDS_ACTIVITY = { id: 'finds', name: 'Four strings', hint: 'Beside the old man’s chair by the road. He hangs up what you dig out of the sand on the beaches', cap: 14 };
/** From the pole outward: which find, how long its string is, how far down the middle of the thing is below the knot, how far it reaches to the side, how it hangs, and what it sounds like. */
const HANG = [['dollar', 0.30, 0.056, 0.056, [0, 0.5, 0], 2900], ['bean', 0.44, 0.052, 0.055, [Math.PI / 2, 0.4, 0], 760], ['neck', 0.34, 0.052, 0.044, [0, 0.3, 0.06], 2150], ['conch', 0.45, 0.086, 0.09, [-Math.PI / 2, 0, 0.9], 1120]];
const NAMES = { dollar: 'A sand dollar', bean: 'A sea bean', neck: 'The neck of an old bottle', conch: 'A queen conch shell' }, TOP = 1.27, GAP = 0.142, tmp = new V(), HAS = (k) => 'bf_' + k;

/** A length of driftwood along some points, never quite round. */
function limb(P, r0, r1, seed) {
  const path = new THREE.CatmullRomCurve3(P.map((p) => new V(...p))), n = 26, side = 14, g = new THREE.TubeGeometry(path, n, 1, side), A = g.attributes.position, o = new V();
  for (let i = 0; i <= n; i++) { path.getPointAt(i / n, o); const u = i / n, r = (r0 + (r1 - r0) * u) * (i === n ? 0.72 : 1) * (1 + 0.10 * (noise2(u * 7 + seed, 3) - 0.5)); for (let j = 0; j <= side; j++) { const q = i * (side + 1) + j, a = (j / side) * Math.PI * 2, w = r * (1 + 0.09 * (noise2(Math.cos(a) * 1.7 + seed, Math.sin(a) * 1.7 + u * 2.2) - 0.5) + 0.035 * Math.sin(a * 5 + u * 3)); A.setXYZ(q, o.x + (A.getX(q) - o.x) * w, o.y + (A.getY(q) - o.y) * w, o.z + (A.getZ(q) - o.z) * w); } }
  g.computeVertexNormals(); return [g, new THREE.SphereGeometry(r1 * 0.74, 14, 8).scale(1, 0.55, 1).translate(...P.at(-1))];
}

/** Paints a shape point by point. f gives the color as it is, 0 to 1. */
const tint = (g, f) => { const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.set(f(p.getX(i), p.getY(i), p.getZ(i)), i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); return g; };
/** The same four that come out of the sand (see toys.js), a good deal finer, because here she looks at them for longer than a second. */
const SHAPES = {
  // Five petals of small holes on top, and a round edge
  dollar: () => { const R = 0.056, P = [[0, 0.0062], [0.2, 0.0060], [0.4, 0.0056], [0.6, 0.0050], [0.8, 0.0040], [0.93, 0.0028], [0.985, 0.0014], [1, 0], [0.98, -0.0012], [0.9, -0.0022], [0.5, -0.0026], [0, -0.0028]], fine = P.flatMap((q, i) => (i < P.length - 1 ? Array.from({ length: i < 5 ? 6 : 2 }, (_, j) => new THREE.Vector2((q[0] + (P[i + 1][0] - q[0]) * j / (i < 5 ? 6 : 2)) * R, q[1] + (P[i + 1][1] - q[1]) * j / (i < 5 ? 6 : 2))) : [new THREE.Vector2(0, q[1])])).reverse();
    return tint(new THREE.LatheGeometry(fine, 150).rotateX(Math.PI / 2), (x, y, z) => { const r = Math.hypot(x, y) / R, a = ((Math.atan2(x, y) / (Math.PI * 2) * 5 + 5.5) % 1 - 0.5) * Math.PI * 2 / 5, w = r * Math.sin(a), l = r * Math.cos(a), leaf = z > 0.002 && l > 0.07 && l < 0.64 ? 0.105 * Math.sin(Math.PI * smooth(0.03, 0.70, l)) ** 0.7 : 0, edge = leaf ? smooth(0.030, 0.008, Math.abs(Math.abs(w) - leaf)) * (0.65 + 0.35 * Math.sin(l * 95)) : 0, k = (0.93 + 0.10 * noise2(x * 260 + 3, y * 260)) * (1 - 0.42 * edge) * (r < 0.045 && z > 0 ? 0.8 : 1); return [0.74 * k, 0.67 * k, 0.54 * k]; }); },
  bean: () => { const g = new THREE.SphereGeometry(0.058, 44, 30), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), n = 1 - 0.27 * Math.exp(-((Math.abs(a) - Math.PI) ** 2) * 9); p.setXYZ(i, p.getX(i) * n * 1.08, p.getY(i) * 0.48, p.getZ(i) * n); } g.computeVertexNormals(); return tint(g, (x, y, z) => { const k = 0.8 + 0.4 * noise2(x * 90 + 5, z * 90 + y * 40); return [0.085 * k, 0.022 * k, 0.011 * k]; }); },
  // Lip upward, and broken off at the shoulder. The stopper is still in it
  neck: () => { const curve = new THREE.CatmullRomCurve3([[0.0400, -0.060], [0.0375, -0.046], [0.0315, -0.030], [0.0255, -0.012], [0.0218, 0.006], [0.0200, 0.026], [0.0205, 0.034], [0.0275, 0.037], [0.0285, 0.044], [0.0275, 0.051], [0.0215, 0.054], [0.0165, 0.052]].map(([r, y]) => new V(r, y, 0)), false, 'centripetal'), g = new THREE.LatheGeometry(curve.getPoints(54).map((q) => new THREE.Vector2(q.x, q.y)), 48), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getX(i), p.getZ(i)), low = smooth(-0.026, -0.060, y); if (low > 0) p.setY(i, y + low * (0.012 + 0.011 * Math.sin(a + 0.6) + 0.007 * Math.abs(((a * 1.6 + 20) % 1) - 0.5) + 0.006 * noise2(a * 5, 3))); } g.computeVertexNormals(); return tint(g, (x, y, z) => { const k = 0.82 + 0.3 * noise2(Math.atan2(x, z) * 3, y * 60); return [0.20 * k, 0.50 * k, 0.42 * k]; }); },
  stopper: () => tint(new THREE.LatheGeometry([[0, 0.030], [0.0145, 0.030], [0.0152, 0.054], [0.0160, 0.060], [0.0145, 0.064], [0, 0.065]].map((q) => new THREE.Vector2(...q)), 28), (x, y, z) => { const k = 0.75 + 0.5 * noise2(x * 300 + 7, z * 300 + y * 200); return [0.30 * k, 0.19 * k, 0.10 * k]; }),
  conch: () => conchGeo(6, { size: 0.23 }),
};

export class Finds extends Spot {
  constructor(level) {
    const S = site('elder'), x = S.x + 1.62, z = S.z - 0.62; super(level, 'finds', x, z); const { c } = level.town.mats, k = (this.kit = new TownKit(level.physics, { x, y: this.at.y, z, yaw: -0.14 })), Q = rng(31), twine = c.rope;
    // A pole that the sea has brought, gray and smooth, and a branch to hang things on
    const arm = (u) => [0.02 + u, TOP - 0.02 + 0.075 * u - 0.05 * u * u, 0.012 * Math.sin(u * 6)]; for (const g of [...limb([[0, -0.4, 0], [0.012, 0.3, 0.01], [-0.016, 0.8, -0.006], [0.006, TOP - 0.05, 0], [-0.02, TOP + 0.16, 0.012]], 0.046, 0.030, 4), ...limb([0, 0.2, 0.42, 0.69].map(arm), 0.029, 0.017, 9)]) k.add(c.grey, g, 0, 0, 0); k.cylinder(0, 0, 0.06, TOP, -0.2, 'nocam'); k.finish(level.scene); level.fade(k.group, 0, 90);
    this.mats = { dollar: skin({ roughness: 0.82, side: THREE.DoubleSide }), bean: skin({ roughness: 0.34 }), neck: skin({ roughness: 0.42, side: THREE.DoubleSide, transparent: true, opacity: 0.80 }), conch: skin({ roughness: 0.42, side: THREE.DoubleSide }) };
    this.list = HANG.map(([id, long, drop, r, turn, f], i) => {
      const u = 0.13 + i * GAP, at = arm(u), g = new THREE.Group(), cord = new TownKit(null), bare = new TownKit(null), l = long * 0.8, line = (kit, P, w, side) => kit.add(twine, ropeGeo(P, w, { side, step: w * 2.5 }), 0, 0, 0); g.position.set(...at); k.group.add(g); for (const q of [cord, bare]) q.add(twine, new THREE.TorusGeometry(0.027 - 0.007 * u, 0.0032, 6, 16).rotateY(Math.PI / 2), 0, 0, 0);
      line(cord, [[0, -0.018, 0], [0.002, -long / 2, 0.001], [0, -long, 0]], 0.0033, 7); line(bare, [[0, -0.018, 0], [0.003, -l / 2, 0.002], [0.001, -l, 0.004]], 0.0033, 7); bare.add(twine, new THREE.SphereGeometry(0.0062, 10, 8), 0.001, -l, 0.004); for (const [a, b] of [[0.008, 0.003], [-0.006, 0.006], [0.002, -0.008]]) line(bare, [[0.001, -l, 0.004], [a * 0.7, -l - 0.014, b * 0.7], [a, -l - 0.03, b]], 0.0013, 5);
      const hung = cord.finish().group, empty = bare.finish().group, m = piece(SHAPES[id](), this.mats[id], hung, 0, -long - drop); m.rotation.set(...turn); if (id === 'neck') m.add(new THREE.Mesh(SHAPES.stopper(), this.mats.dollar)); if (id === 'conch' && photo.on) photo.things.wear(level, 'conch', m, 0.23, { pale: 0.15 }); this.#tie(hung, twine, id, long); g.add(hung, empty);
      return { id, i, g, hung, empty, m, long: long + drop, r, f, x: 0, z: 0, vx: 0, vz: 0, spin: Q.range(-1, 1), turn: 0, hush: 0 };
    });
    this.mid = k.world(0.36, TOP - 0.55, 0); this.#show(); this.#quest();
  }
  /** What holds each of them: a loop round the spire of the shell and round the neck, a cross round the bean, a hole in the dollar. */
  #tie(group, twine, id, long) {
    const k = new TownKit(null), y = -long, loop = (r, dy, rx = Math.PI / 2) => k.add(twine, new THREE.TorusGeometry(r, 0.0031, 6, 22), 0, y + dy, 0, rx, 0, 0);
    if (id === 'dollar') loop(0.007, -0.005, 0); if (id === 'neck') { for (const i of [0, 1, 2]) loop(0.0232, -0.023 - i * 0.0058); this.#side(k, twine, y, 0.0315, 0.030); } if (id === 'conch') { for (const i of [0, 1, 2]) loop(0.024 + i * 0.005, -0.030 - i * 0.0055, Math.PI / 2 + 0.10); this.#side(k, twine, y, 0.027, 0.034); }
    if (id === 'bean') { k.add(twine, new THREE.TorusGeometry(0.0555, 0.0026, 6, 40), 0, y - 0.053, 0, 0, 0.4, 0); k.add(twine, new THREE.TorusGeometry(0.043, 0.0026, 6, 40).scale(0.7, 1.25, 1), 0, y - 0.053, 0, 0, 0.4 + Math.PI / 2, 0); } group.add(k.finish().group);
  }
  /** From the loop up over the end on both sides, to where the string begins. */
  #side(k, twine, y, r, low) { for (const s of [-1, 1]) k.add(twine, ropeGeo([[0, 0.012, 0], [s * r * 0.62, 0, 0], [s * r, -low * 0.4, 0], [s * r * 0.80, -low, 0]], 0.0028, { side: 6, step: 0.007 }), 0, y, 0, 0, 0.5, 0); }
  has(k) { return this.game.noted(HAS(k)); }
  get hung() { return HANG.filter(([k]) => this.has(k)); }
  /** Dug up, and he has not seen it yet. */
  get fresh() { return HANG.map(([k]) => k).filter((k) => this.game.pockets.has(k) && !this.has(k)); }
  /** All four are on, and he has not said thank you. */
  get whole() { return this.hung.length === HANG.length && !this.game.noted('bf_end'); }
  #show() { for (const q of this.list) { q.hung.visible = this.has(q.id); q.empty.visible = !q.hung.visible; } }
  #quest() {
    const L = this.level, G = this.game, met = () => G.noted('bf_met'), who = () => (met() ? 'Mr. Lightbourne' : 'the old man by the road'), home = () => this.fresh.length > 0 || this.whole;
    L.log.add({ watch: true, id: 'b_finds', act: 'finds', title: 'Things from the beach', get from() { return met() ? 'Mr. Lightbourne' : 'Out of the sand'; }, get about() { return met() ? 'His father had four strings beside the door, with a conch, a sea bean, the neck of a bottle and a sand dollar on them. He would like to have them again. All four can be dug up on the beaches.' : 'This came out of the sand. The old man by the road has lived here all his life, and he can say what it is.'; },
      begun: () => met() || this.fresh.length > 0, done: () => G.noted('bf_end'), count: () => [this.hung.length, HANG.length], list: () => HANG.map(([k]) => ({ text: NAMES[k], done: this.has(k) })), next: () => (home() ? `Show ${who()} what you have found. He sits next to the Brown House` : 'Dig in the small humps in the sand. There are some on every beach'),
      marks: () => { const e = L.elder?.pos, p = G.player.pos; if (home()) return e ? [{ x: e.x, z: e.z, near: 5, label: L.elder.name }] : []; const l = (L.toys.find((t) => t.id === 'dig')?.list || []).map((q) => [q, Math.hypot(q.x - p.x, q.z - p.z)]).sort((a, b) => a[1] - b[1])[0]; return l ? [{ x: l[0].x, z: l[0].z, near: 4, label: 'A hump in the sand' }] : []; } });
  }

  // ---- What he says about them, see elder.js ----
  talk() {
    const l = this.fresh, met = this.game.noted('bf_met'); if (!l.length && !this.whole) return []; const all = l.length + this.hung.length === HANG.length, out = l.length ? [met ? BEACH.more[(this.n = (this.n ?? -1) + 1) % BEACH.more.length] : BEACH.first] : [];
    l.forEach((k, i) => { out.push(...BEACH[k]); if (!met && !i) out.push(BEACH.tie); }); out.push(...(all ? BEACH.done : met ? [] : BEACH.four)); return out;
  }
  /** One of his lines has begun. */
  heard(text) {
    const G = this.game, k = HANG.find(([n]) => BEACH[n][0] === text)?.[0]; if (k && !this.has(k)) { if (!G.noted('bf_met')) G.note('bf_met'); G.note(HAS(k)); this.level.later(1.1, () => { this.#show(); const q = this.list.find((n) => n.id === k); q.vx = rnd(0.5, 0.9); q.vz = rnd(-0.6, 0.6); this.#knock(q, 0.9); q.m.getWorldPosition(tmp); G.particles.sparkle(tmp, 8, [2.0, 1.9, 1.6], 0.25); this.earn(2, NAMES[k], tmp.clone().setY(tmp.y + 0.2)); }); }
    if (text === BEACH.done.at(-1) && !G.noted('bf_end')) { G.note('bf_end'); this.level.later(0.8, () => { this.#push(1.3); this.earn(4, 'All four strings', this.mid.clone().setY(this.mid.y + 0.5)); G.particles.sparkle(this.mid, 20, [2.2, 2.0, 1.5], 0.6); }); }
  }

  // ---- The strings ----
  markers() { return this.full ? [] : [{ pos: this.mid.clone().setY(this.mid.y + 0.6), label: 'Four strings' }]; }
  target(p) { return this.rest > 0 || p.host || !p.grounded || !this.hung.length || p.pos.distanceTo(this.mid) > 1.35 ? null : { pos: this.mid, label: 'Bat the strings', range: 1.35, weight: 0.3, act: () => { this.rest = 0.45; p.swat(); this.#push(1.7, p); if (this.game.noted('bf_end') && !this.full) this.earn(2, 'They knock', this.mid.clone().setY(this.mid.y + 0.4)); } }; }
  /** Sets them all swinging, away from her if it was her. */
  #push(v, p) { const a = (p ? p.yaw : Math.atan2(WIND.x, WIND.z)) + 0.14; for (const q of this.list) { const w = v * rnd(0.7, 1.25); q.vx += Math.sin(a) * w + rnd(-0.5, 0.5); q.vz += Math.cos(a) * w; q.spin += rnd(-3, 3); } }
  #knock(q, k, o) { const near = clamp(1.15 - this.cat.pos.distanceTo(this.mid) / 16), g = near * near * clamp(k) * 0.085; if (g < 0.003 || q.hush > 0) return; q.hush = 0.09; const A = this.game.audio; A.from(this.mid, () => { for (const f of [q.f, o?.f || q.f * 1.5]) A.tone({ f: f * rnd(0.97, 1.03), f1: f * 0.95, t: f > 2000 ? 0.16 : 0.07, g, type: 'triangle', wet: 1, a: 0.002 }); A.hiss({ f0: 2600, f1: 1500, t: 0.02, g: g * 0.8, q: 1.5 }); }); }
  update(dt) {
    this.rest -= dt; if (this.far > 60) return; const T = this.level.time, L = this.list, n = Math.min(8, Math.max(1, Math.ceil(dt / 0.012))), h = Math.min(dt, 0.09) / n;
    // Wind in gusts, and each thing gets it a little later than the one before
    for (let s = 0; s < n; s++) {
      for (const q of L) { const W = (0.28 + 1.8 * smooth(0.54, 0.82, noise2(T * 0.33 - q.i * 0.05, 7.3)) + 0.5 * (noise2(T * 1.9 + q.i * 3.1, 2) - 0.5)) * (q.hung.visible ? 1 : 0.7), c = 9.8 / q.long; q.vx += (-c * q.x - 1.1 * q.vx + WIND.x * W * 0.7 + (noise2(T * 2.7, q.i * 5 + 1) - 0.5) * W * 1.35) * h; q.vz += (-c * q.z - 1.1 * q.vz + WIND.z * W * 0.7) * h; q.x += q.vx * h; q.z += q.vz * h; const d = Math.hypot(q.x, q.z), m = q.long * 0.72; if (d > m) { q.x *= m / d; q.z *= m / d; q.vx *= 0.6; q.vz *= 0.6; } }
      for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i]; if (!a.hung.visible || !b.hung.visible) continue; const dx = GAP + b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1, r = (a.r + b.r) * 0.92; if (d > r) continue; const nx = dx / d, nz = dz / d, e = (r - d) / 2, v = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz; a.x -= nx * e; a.z -= nz * e; b.x += nx * e; b.z += nz * e; if (v < 0) { const j = -v * 0.72; a.vx -= nx * j; a.vz -= nz * j; b.vx += nx * j; b.vz += nz * j; if (v < -0.07) this.#knock(b, 0.25 - v * 0.7, a); } }
    }
    for (const q of L) { q.hush -= dt; q.spin = damp(q.spin, 0, 0.8, dt); q.turn += q.spin * dt; q.g.rotation.set(-Math.asin(clamp(q.z / q.long, -0.9, 0.9)), Math.sin(T * 0.4 + q.i * 2) * 0.25 + q.turn, Math.asin(clamp(q.x / q.long, -0.9, 0.9)), 'ZXY'); }
  }
}
