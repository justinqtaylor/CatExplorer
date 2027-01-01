import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, rng, smooth, wrapAngle, TAU } from '../../core/util.js';
import { makeFlamingo } from '../../entities/flamingo.js';
import { Toy } from '../toy.js';
import { HIGH, LOW, SEA } from './layout.js';
import { coastAt, seaward } from './island.js';
import { boulder, solidify } from './nature.js';
import { flat } from './toys.js';

// Flamingos in the sea, far south of the villages, in a bay that the land almost closes. They stand where the water is right for their legs and walk along with the tide.
// Whoever runs or splashes sees them fly. Whoever creeps out over the rocks and sits still has them feeding all around her after a while.

const V = THREE.Vector3, tmp = new V(), rnd = (a, b) => a + (b - a) * Math.random();

// ---- Where, how many, how deep: change it here ----
/** The place on the coast in front of which they feed, and how far along the coast to both sides they ever go. */
const HOME = [-2014, 690], REACH = 150;
/** The round they fly: the middle of the bay, how far north and east they go from there, and how high. */
const ROUND = { x: -1884, z: 704, rx: 80, rz: 58, y: 9.5 };
const FLOCK = [['red', 1.04], ['coral', 1], ['red', 0.98], ['young', 0.93], ['coral', 1.05], ['pink', 0.97], ['red', 1.01], ['young', 0.90], ['coral', 0.96], ['pink', 1.02]];
/** Water they can stand in, in meters: never less, what they like, never more. */
const WADE = { min: 0.05, lo: 0.13, hi: 0.40, max: 0.55 };
/** Low rocks that lead out into the water, for a cat who wants to keep dry: meters out from the coast, meters to the side, size, height of the top over the middle water. The first three are for high water, the six big ones further out for low water, and the small ones just lie there. */
const ROCKS = [[0.4, -1.5, 0.66, 1.24], [2.7, -0.3, 0.84, 1.15], [5.0, 0.8, 0.80, 1.15], [6.6, -1.9, 0.46, 0.70], [8.4, 3.4, 0.40, 0.42], [14, 7.5, 0.42, 0.02], [19, -8, 0.52, -0.14], [21, -6.9, 0.34, -0.30], [31, 5.2, 0.46, -0.58], [37, -5.5, 0.40, -0.72],
  [44.3, -1.3, 0.70, -0.74], [46.7, 0.0, 0.84, -0.65], [48.9, -1.3, 0.74, -0.65], [51.2, 0.0, 0.94, -0.65], [53.6, 1.3, 0.80, -0.65], [53.3, -2.3, 0.62, -0.65], [57.2, -0.7, 0.42, -0.98], [49.6, 3.1, 0.40, -0.90]];

/** The coast to both sides of home, a point every 3 m: where it is, and which way it goes into the bay. */
function shoreline() {
  const walk = (d) => { let [x, z] = coastAt(...HOME); const out = []; for (let k = 0; k < REACH / 3; k++) { const [a, b] = seaward(x, z); [x, z] = coastAt(x - b * 3 * d, z + a * 3 * d); out.push([x, z]); } return out; };
  const P = [...walk(-1).reverse(), coastAt(...HOME), ...walk(1)], D = P.map(([x, z]) => { const [a, b] = coastAt(x, z, 26), l = Math.hypot(a - x, b - z) || 1; return [(a - x) / l, (b - z) / l]; });
  const S = D.map((_, i) => { let a = 0, b = 0; for (let k = -5; k <= 5; k++) { const d = D[clamp(i + k, 0, D.length - 1)]; a += d[0]; b += d[1]; } const l = Math.hypot(a, b) || 1; return [a / l, b / l]; }); return { P, S, mid: (P.length - 1) / 2 };
}
/** How fast they fly s meters after the start of a way of S meters, and how long the whole way takes. */
const pace = (s, S) => Math.min(12, Math.sqrt(4.4 * s) + 1.1, Math.sqrt(4.2 * Math.max(0, S - s)) + 0.35), lasts = (S) => { let t = 0; for (let s = 0; s < S - 0.02 && t < 200; t += 0.05) s += pace(s, S) * 0.05; return t; };
/** Cuts a boulder off flat, like the layers of this stone break: a cat can sit on it. The top is at 0. */
function table(g) { const A = g.attributes.position, T = 0.36; for (let i = 0; i < A.count; i++) { const y = A.getY(i); A.setY(i, y > T ? (y - T) * 0.10 : y - T); } g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere(); return g; }
/** How high the water will stand in `s` seconds. They know the tide. */
const ahead = (T, s) => { let p = T.phase, t = T.t - (T.held ? 0 : s); while (t < 0) { p = T.order[(T.order.indexOf(p) + 1) % 4]; t += T.secs[p]; } const u = 1 - clamp(t / T.secs[p]), k = u * u * (3 - 2 * u); return { low: LOW, high: HIGH, in: lerp(LOW, HIGH, k), out: lerp(HIGH, LOW, k) }[p]; };

export class Flamingos extends Toy {
  constructor(level) {
    super(level, 'flamingos'); this.line = shoreline(); this.c = 0; this.fear = 0; this.mode = 'calm'; this.sat = 0; this.sneak = 0; this.told = 0; this.paid = {}; this.talk = 4; this.event = 14; this.frame = 0; this.ring = 0; this.asleep = true; this.guest = false; this.me = { x: 0, z: 0, r: 0.8 };
    this.list = FLOCK.map(([kind, size], i) => { const b = makeFlamingo(kind, size); Object.assign(b, { i, pos: new V(), yaw: rnd(0, TAU), v: 0, act: 'feed', t: rnd(2, 12), off: (i - (FLOCK.length - 1) / 2) * 2.1 + rnd(-0.8, 0.8), deep: rnd(WADE.lo, WADE.hi), goal: new V(), wait: 0, depth: 0.3, owed: 0, far: 999 }); b.group.rotation.order = 'YXZ'; b.group.visible = false; level.scene.add(b.group); return b; });
    this.#rocks(); this.round = [...this.rocks, this.me]; this.#place();
  }
  /** The place c meters along the coast from home, u meters out. */
  at(c, u, out = tmp) { const { P, S, mid } = this.line, k = clamp(c / 3 + mid, 0, P.length - 1.001), i = Math.floor(k), t = k - i; return out.set(lerp(P[i][0], P[i + 1][0], t) + lerp(S[i][0], S[i + 1][0], t) * u, 0, lerp(P[i][1], P[i + 1][1], t) + lerp(S[i][1], S[i + 1][1], t) * u); }
  bed(x, z) { return this.level.heightAt(x, z) - SEA; }
  /** The first place on the way out where the water will be `deep` meters deep when it stands at y. Until then they go only as far as the water of this moment lets them: the sea moves about as fast as they walk. */
  shoal(c, deep, y, out, now = y) { let u = 0, a = -1, b = -1, k = -1; for (; u < 86; u += 0.8) { const q = this.at(c, u, out), h = this.bed(q.x, q.z); if (a < 0 && now - h >= 0.09) a = u; if (b < 0 && now - h >= 0.50) b = u; if (k < 0 && y - h >= deep) k = u; if (k >= 0 && b >= 0) break; } this.u = clamp(k < 0 ? 85 : k, Math.max(a, 0), b < 0 ? 85 : b); return this.at(c, this.u, out); }
  /** The same for one bird, `off` meters beside the middle of the flock. The bay is round, so ways that start side by side on the beach come together further out: there they need more room. */
  slot(c, off, deep, y, out, now) { this.shoal(c, deep, y, out, now); const p = this.at(c - 6, this.u, out), x = p.x, z = p.z, q = this.at(c + 6, this.u, out), k = clamp(Math.hypot(q.x - x, q.z - z) / 12, 0.42, 1.4); return this.shoal(c + off / k, deep, y, out, now); }
  #rocks() {
    const { level } = this, R = rng(77), fine = { low: 3, medium: 5 }[level.game.settings.quality] || 8, kinds = [0, 1, 2].map((k) => ({ geo: boulder(91 + k, { fine, cuts: 9, flat: 0.78 }), at: [] })), P = [], I = [], q = new THREE.Quaternion(), p = new V(), H = level.terrain.heightAt; this.rocks = []; for (const k of kinds) table(k.geo);
    ROCKS.forEach(([u, side, s, top], n) => { const k = kinds[n % 3], A = k.geo.attributes.position, at = this.at(side, u, new V()), m = new THREE.Matrix4(); const sy = s * R.range(0.95, 1.1); m.compose(p.set(at.x, SEA + top - 0.015, at.z), q.setFromAxisAngle(tmp.set(0, 1, 0), R() * TAU), new V(s * R.range(1, 1.25), sy, s * R.range(0.95, 1.15))); k.at.push(m); this.rocks.push({ x: at.x, z: at.z, r: s * 1.05 }); const base = P.length / 3; for (let i = 0; i < A.count; i++) { p.fromBufferAttribute(A, i).applyMatrix4(m); P.push(p.x, p.y, p.z); } for (const i of k.geo.index.array) I.push(base + i); });
    for (const k of kinds) { const m = new THREE.InstancedMesh(k.geo, level.stone, k.at.length); k.at.forEach((o, i) => m.setMatrixAt(i, o)); m.castShadow = m.receiveShadow = true; level.scene.add(m); level.fade(m, 0, 190); } solidify(level.physics, H, P, I, 0.24);
  }
  markers() { const d = this.#near(this.cat.pos); return d.far < 500 && this.mode !== 'air' ? [{ pos: d.b.pos.clone().setY(d.b.pos.y + 1.1), label: 'Flamingos' }] : []; }
  #near(p) { let far = 1e9, b = this.list[0]; for (const k of this.list) { const d = flat(k.pos, p); if (d < far) { far = d; b = k; } } return { far, b }; }
  /** Everybody straight to a good place: nobody is looking. */
  #place() { this.c = 0; this.mode = 'calm'; this.fear = 0; const y = ahead(this.level.tide, 0); for (const b of this.list) { this.slot(this.c, b.off, b.deep, y, b.goal); b.pos.copy(b.goal); b.pos.y = SEA + this.bed(b.pos.x, b.pos.z); b.fly = null; b.act = 'feed'; b.t = rnd(2, 12); b.group.position.copy(b.pos); } }

  // ---- Sounds ----
  /** Like a goose, but lower and through the nose. */
  honk(b, g = 1, low = false) {
    const A = this.game.audio, d = b.group.position.distanceTo(this.cat.pos), v = 0.13 * g * smooth(b.fly ? 150 : 65, 5, d); if (v < 0.004) return; const k = (low ? 0.62 : 1) * (b.kind === 'young' ? 1.18 : 1) * rnd(0.92, 1.08);
    for (let i = 0; i < (low ? 1 : 2); i++) A.voice({ pitch: [300 * k, 345 * k, 285 * k], form1: [560, 820, 600], form2: [1350, 1500, 1200], t: low ? 0.16 : 0.19 + i * 0.05, g: v * (low ? 0.4 : 1 - i * 0.25), vib: 28, delay: i * 0.23, bus: A.air });
  }

  /** Can the player see it? A word about birds that nobody sees only confuses */
  #shown(b) { const q = tmp.copy(b.group.position), C = this.game.camera; if (q.distanceTo(C.position) > 60) return false; q.project(C); return q.z < 1 && Math.abs(q.x) < 0.95 && Math.abs(q.y) < 0.95; }

  // ---- What the cat does to them ----
  #listen(dt) {
    const p = this.cat, L = this.level, { far, b } = this.#near(p.pos), G = this.game, soaked = p.host === L.soak, ride = p.host && !p.host.free && !soaked; this.far = far; this.nearest = b; if (G.state !== 'play') return;
    // Hopping from rock to rock is still creeping, although her feet leave the ground for a moment
    this.hush = p.stalking ? 0.8 : p.lunging && !p.sneak ? 0 : Math.max(0, (this.hush || 0) - dt); const still = p.speed < 0.3 && p.grounded, quiet = still || p.stalking || (this.hush > 0 && p.speed < 5), wet = !p.host && (L.soak.wade || 0) > 0.03 && p.speed > 0.6; let r = 0;
    if (soaked) r = 2.4 * smooth(34, 12, far); else if (ride) r = p.speed > 4 ? 0.8 * smooth(24, 8, far) : 0; else if (p.lunging && !p.sneak && far < 7) r = 4; else if (!quiet) r = p.speed > 5.2 ? 1.3 * smooth(38, 10, far) : (0.5 * smooth(17, 5, far) + 1.5 * smooth(4.5, 1.8, far)) * (wet ? 1.7 : 1); else if (!still) r = 0.32 * smooth(1.3, 0.6, far) + (wet ? 0.10 * smooth(9, 3, far) : 0);
    if (this.guest) r *= 0.55; this.fear = clamp(this.fear + (r > 0.02 ? r : -0.15) * dt, 0, 1.2); const was = this.mode; if (was === 'air') { this.sat = 0; return; }
    if (this.fear >= 1) { this.#rise(); return; } this.mode = this.fear > 0.62 ? 'leave' : this.fear > (was === 'calm' ? 0.28 : 0.12) ? (was === 'leave' && this.fear > 0.5 ? 'leave' : 'wary') : 'calm';
    if (was === 'calm' && this.mode !== 'calm') { this.guest = false; [...this.list].sort((a, k) => flat(a.pos, p.pos) - flat(k.pos, p.pos)).forEach((k, i) => { k.wait = i * 0.24 + rnd(0, 0.15); k.act = 'look'; k.t = 99; }); this.honk(b, 0.7); if (this.told < 2 && this.#shown(b)) { this.told++; G.hud.hint('They have seen you, so wait until the heads go down again', 4); } }
    else if (was !== 'calm' && this.mode === 'calm') for (const k of this.list) { k.act = 'stand'; k.t = rnd(0.3, 4); }
    if (this.mode === 'leave' && was !== 'leave') { const e = this.#along(p.pos); this.c = clamp(this.c + (this.c >= e ? 1 : -1) * 13, -REACH + 22, REACH - 22); this.honk(b); for (const k of this.list) { k.deep = rnd(0.24, WADE.hi); this.#aim(k); } }
    // Close by, and nobody has looked up
    this.sneak = far < 11 && this.fear < 0.2 && p.grounded && !p.host && this.mode === 'calm' ? this.sneak + dt : 0; if (this.sneak > 1.3 && !this.paid.near) { this.paid.near = true; this.earn(4, 'They have not noticed', tmp.copy(p.pos).setY(p.pos.y + 0.7)); L.later(2.2, () => { if (this.mode === 'calm') G.hud.hint('Sit still close to them, and see what they do. The flat rocks stay dry', 6); }); }
    // Sitting still, but not among them yet
    this.short = still && !p.host && this.mode === 'calm' && far >= 5.5 && far < 11 ? (this.short || 0) + dt : 0; if (this.short > 5 && !this.closer && !this.count) { this.closer = true; G.hud.hint('Go a little closer. The flat rocks stay dry', 4); }
    // Sitting still among them
    const calm = still && !p.host && this.mode === 'calm' && this.fear < 0.2 && far < (this.guest ? 7 : 5.5); this.sat = calm ? this.sat + dt : Math.max(0, this.sat - dt * 3); if (this.sat > 1.6 && !this.guest) { this.guest = true; this.bow = null; for (const k of this.list) { k.act = 'feed'; k.t = rnd(4, 9); this.#aim(k); } } else if (this.guest && this.sat <= 0) { this.guest = false; if (this.bow?.act === 'bow') { this.bow.act = 'stand'; this.bow.t = 2; } this.bow = null; for (const k of this.list) this.#aim(k); }
    const round = this.guest ? this.list.filter((k) => flat(k.pos, p.pos) < 7.5).length : 0; if (this.guest && this.bow && this.bow.act !== 'bow' && (this.nosy -= dt) < 0) this.bow = null; if (this.guest && !this.bow && this.sat > 4 && round > 2) { this.bow = b; b.act = 'bow'; b.t = 14; b.bent = 0; b.stop = false; }
    if (this.guest && this.sat > 9 && round > 2 && !this.met && (this.bow?.bent || 0) > 1.6) { const first = !this.count; this.met = true; this.count = (this.count || 0) + 1; this.earn(first ? 12 : 4, first ? 'Among the flamingos' : 'Among the flamingos again', tmp.copy(p.pos).setY(p.pos.y + 0.8)); p.happy = 4; G.award('flamingos'); }
    if (this.met && far > 60) this.met = false;
  }
  /** Which part of the coast is nearest to this place, in meters from home. */
  #along(p) { const { P, mid } = this.line; let d = 1e9, c = 0; P.forEach(([x, z], i) => { const e = (x - p.x) ** 2 + (z - p.z) ** 2; if (e < d) { d = e; c = (i - mid) * 3; } }); return c; }
  /** Where this one wants to be: at its place in the flock, or somewhere round the cat. */
  #aim(b) {
    const T = this.level.tide, y = ahead(T, 11), p = this.cat.pos; if (this.guest && this.mode === 'calm') {
      let best = 1e9; for (let k = 0; k < 14; k++) { const a = rnd(0, TAU), r = rnd(1.7, 5.6), x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r, d = T.y - this.bed(x, z); if (d < WADE.min + 0.02 || d > WADE.hi + 0.06 || this.rocks.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + 0.35)) continue; let s = r * 0.7 + Math.hypot(x - b.pos.x, z - b.pos.z) * 0.35; for (const o of this.list) if (o !== b) s += 6 * smooth(1.7, 0.7, Math.hypot(o.goal.x - x, o.goal.z - z)); if (s < best) { best = s; b.goal.set(x, 0, z); } } if (best < 1e9) return;
    }
    this.slot(this.c, b.off, b.deep, y, b.goal, T.y);
  }

  // ---- Up and away ----
  /** One after the other they run over the water, fly a round over the bay in a line, and come down again further along the coast. */
  #rise() {
    const p = this.cat.pos, L = this.level, e = this.#along(p), T = L.tide, { x: X, z: Z, rx, rz, y: up } = ROUND; this.mode = 'air'; this.guest = false; this.bow = null; this.sat = 0; this.rose = 0;
    // Down again 60 to 100 m along the coast, on the side where the cat is not
    const go = rnd(66, 96), ok = [this.c + go, this.c - go].filter((c) => Math.abs(c) < REACH - 24), to = (ok.length ? ok : [this.c > 0 ? this.c - go : this.c + go]).sort((a, b) => Math.abs(b - e) - Math.abs(a - e))[0]; this.c = to;
    const order = [...this.list], one = this.nearest.pos, off = new V(one.x - p.x, 0, one.z - p.z).normalize(), angle = (q) => Math.atan2((q.z - Z) / rz, (q.x - X) / rx), a0 = angle(one), a1 = angle(this.at(to, 30, new V())), way = -Math.sin(a0) * rx * off.x + Math.cos(a0) * rz * off.z >= 0 ? 1 : -1, along = new V(-Math.sin(a0) * way, 0, Math.cos(a0) * way);
    let turn = ((a1 - a0) * way) % TAU; if (turn < 0) turn += TAU; if (turn < 2.6) turn += TAU; const n = Math.max(4, Math.round(turn / 0.62));
    // Whoever stands in front goes first, and the others wait until there is room: that makes the line
    const on = (b) => b.pos.x * along.x + b.pos.z * along.z; order.sort((a, b) => on(b) - on(a)); let due = 0, front = on(order[0]);
    const plan = order.map((b, i) => {
      const side = (i % 2 ? 1 : -1) * rnd(0.2, 0.9), out = new V(X - b.pos.x, 0, Z - b.pos.z).normalize().multiplyScalar(0.8).add(off).addScaledVector(along, 0.9).normalize(), pts = [b.pos.clone().setY(0), b.pos.clone().setY(0).addScaledVector(out, 9)]; for (let k = 1; k < n; k++) { const a = a0 + (way * turn * k) / n, m = 1 - 0.28 * smooth(2, 0, Math.min(k, n - k)); pts.push(new V(X + Math.cos(a) * (rx + side) * m, 0, Z + Math.sin(a) * (rz + side) * m)); }
      due = i ? due + Math.max(0.12, rnd(0.36, 0.48) - (front - on(b)) / 11.5) : 0; front = on(b); b.off = (i - (order.length - 1) / 2) * 2.3 + rnd(-0.2, 0.2); b.deep = rnd(WADE.lo + 0.05, WADE.hi - 0.04); return { b, pts, wait: due, q: new V(), secs: 45 };
    });
    // It lands where the water will be right by then, and a little further out when the sea is on its way out
    const lay = (k) => { const y = ahead(T, k.secs), last = k.pts[k.pts.length - 1]; this.slot(to, k.b.off, k.b.deep + clamp((y - ahead(T, k.secs + 8)) * 0.6, -0.08, 0.18), y, k.q); const d = tmp.set(k.q.x - last.x, 0, k.q.z - last.z).normalize(); k.d = [d.x, d.z]; k.c = new THREE.CatmullRomCurve3([...k.pts, k.q.clone().addScaledVector(d, -11), k.q.clone()], false, 'centripetal'); k.c.arcLengthDivisions = 160; k.S = k.c.getLength(); k.secs = k.wait + lasts(k.S); };
    plan.forEach(lay); // The first one down takes the furthest place, so nobody has to cross over
    const [dx, dz] = plan.reduce((s, k) => [s[0] + k.d[0], s[1] + k.d[1]], [0, 0]), free = plan.map((k) => ({ off: k.b.off, on: k.q.x * dx + k.q.z * dz })).sort((a, b) => b.on - a.on); [...plan].sort((a, b) => a.secs - b.secs).forEach((k, i) => { k.b.off = free[i].off; }); plan.forEach(lay); plan.forEach(lay);
    plan.forEach(({ b, c, S, wait, q }, i) => { b.fly = { c, S, s: 0, wait, y: up + rnd(-0.4, 0.4) + (i % 2) * 0.45 + i * 0.1, bank: 0, push: 0 }; b.goal.copy(q); b.act = 'fly'; b.v = 0; }); this.game.audio.rustle(0.14 * smooth(40, 6, this.far));
  }
  #fly(b, dt, far) {
    const f = b.fly, L = this.level, w = SEA + L.tide.y; if (f.wait > 0) { f.wait -= dt; b.pose(dt, { shape: 'alert', quick: 7, v: 0, open: f.wait < 0.35 ? 1 : 0, raise: 0.5 }); b.group.rotation.set(0, b.yaw, 0); return; }
    if (!f.s) this.honk(b, 0.9); const left = f.S - f.s, v = pace(f.s, f.S); f.s = Math.min(f.S, f.s + v * dt); const u = f.s / f.S; f.x ??= b.pos.x; f.z ??= b.pos.z; f.c.getPointAt(u, tmp); b.pos.x = tmp.x; b.pos.z = tmp.z; const dx = tmp.x - f.x, dz = tmp.z - f.z; f.x = tmp.x; f.z = tmp.z; const RUN = 7.5, off = left - v * dt, high = f.y * smooth(RUN - 2.5, 62, f.s) * smooth(3.2, 58, off), ground = SEA + this.bed(b.pos.x, b.pos.z), top = Math.max(ground, w - 0.16);
    b.pos.y = lerp(ground, top, smooth(0.2, 3, f.s) * smooth(0.2, 3.4, off)) + high + (high > 0.2 ? Math.sin(L.time * 1.1 + b.i) * 0.25 * smooth(0, 4, high) : 0); const aim = dx * dx + dz * dz > 1e-7 ? Math.atan2(dx, dz) : b.yaw, sx = Math.cos(b.yaw), sz = -Math.sin(b.yaw);
    // Two that come too near each other make room sideways, but not on the way down: there everybody has a place of its own
    let side = 0; for (const o of this.list) if (o !== b && Math.abs(o.pos.y - b.pos.y) < 1.1) { const ex = b.pos.x + sx * f.push - o.pos.x, ez = b.pos.z + sz * f.push - o.pos.z, e = Math.hypot(ex, ez); if (e < 1.9) side += (Math.sign(ex * sx + ez * sz) || (b.i % 2 ? 1 : -1)) * (1.9 - e) * 1.6; } f.push = damp(f.push, side ? clamp(f.push + side, -1, 1) : 0, side ? 2.2 : 0.8, dt); const room = f.push * smooth(14, 50, left) * smooth(0, 5, f.s); b.pos.x += sx * room; b.pos.z += sz * room; b.yaw = dampAngle(b.yaw, aim, 7, dt); f.bank = damp(f.bank, clamp(-wrapAngle(b.yaw - (f.was ?? b.yaw)) / Math.max(dt, 1e-3) * 0.9 * smooth(1, 6, high), -0.5, 0.5), 2.4, dt); f.was = b.yaw;
    const run = f.s < RUN || off < 4.2, down = off < 26, air = !run && !down; b.group.rotation.set(air ? -0.10 * smooth(0, 1, f.y - high) : 0, b.yaw, f.bank); b.v = v;
    b.pose(dt, { shape: air ? 'fly' : 'run', quick: down ? 2.2 : 3.4, v: run ? v * 0.75 : 0, run: 1, open: off > 0.5 ? 1 : 0, beat: run && down ? 0.55 : down ? 0.75 : f.s < 60 ? 1 : 0.62 + 0.2 * Math.sin(L.time * 0.6 + b.i), rate: down ? 3.4 : f.s < 40 ? 3.6 : 3.0, raise: run || down ? 0.42 : 0.08, fly: air && f.s > RUN + 2 ? 1 : 0, tilt: down ? -0.34 * smooth(1, 9, off) : f.s < 22 ? -0.10 : 0 });
    if (run && b.hit && far < 90) { this.#wet(b, 7); if (far < 45) this.game.audio.hiss({ f0: 1500, f1: 2900, t: 0.09, g: 0.05 * smooth(45, 6, far), q: 0.7 }); } if (Math.random() < dt * 0.22) this.honk(b, 0.8);
    if (f.s >= f.S - 0.02) { b.fly = null; b.act = 'look'; b.t = rnd(1.5, 5); b.v = 0; b.goal.copy(b.pos); }
  }
  /** Drops where a foot goes into the water. */
  #wet(b, n) { tmp.copy(b.pos).setY(SEA + this.level.tide.y + 0.03); this.game.particles.splash(tmp, n); }

  // ---- An ordinary afternoon ----
  /** Now and then something happens: a few of them walk along with stiff necks and turn their heads from side to side, or one shows its wings. */
  #events(dt) { if (this.mode !== 'calm' || (this.event -= dt) > 0) return; this.event = rnd(16, 32); const free = this.list.filter((b) => (b.act === 'feed' || b.act === 'stand') && b !== this.bow && b.kind !== 'young'); if (free.length < 4) return; if (Math.random() < 0.55) { const o = free[Math.floor(rnd(0, free.length))]; for (const b of free.sort((a, k) => flat(a.pos, o.pos) - flat(k.pos, o.pos)).slice(0, 3 + Math.floor(rnd(0, 2)))) { b.act = 'flag'; b.t = rnd(5, 7.5); } this.honk(o, 0.6); } else { const b = free[Math.floor(rnd(0, free.length))]; b.act = 'salute'; b.t = 3.2; } }
  #next(b) {
    const T = this.level.tide, slack = (T.phase === 'low' || T.phase === 'high') && T.t > 22, k = Math.random(); if (this.mode !== 'calm') { b.act = 'look'; b.t = 3; return; }
    b.act = k < 0.62 ? 'feed' : k < 0.80 ? 'stand' : slack && !this.guest && b.depth < 0.28 && k < 0.94 ? 'rest' : 'preen'; b.t = { feed: rnd(8, 18), stand: rnd(2, 5), rest: Math.min(T.t - 6, rnd(16, 40)), preen: rnd(3, 6) }[b.act]; if (b.act === 'feed') { if (Math.random() < 0.6) b.deep = rnd(WADE.lo, WADE.hi); if (Math.random() < 0.25) b.off = clamp(b.off + rnd(-3, 3), -11, 11); this.#aim(b); }
  }
  #stand(b, dt, far) {
    const L = this.level, T = L.tide, p = this.cat, G = this.mode, tide = T.phase === 'in' || T.phase === 'out' || (T.t < 11 && !T.held); b.t -= dt; if (b.wait > 0) b.wait -= dt; const quiet = b.wait > 0 || G === 'calm'; if (b.t < 0 && b.act !== 'bow') this.#next(b); if ((b.again = (b.again || rnd(0, 1.4)) - dt) < 0) { b.again = tide ? rnd(0.6, 1.1) : rnd(3, 5); if (tide || b.act === 'look') this.#aim(b); }
    const bed = this.bed(b.pos.x, b.pos.z), depth = T.y - bed, to = Math.atan2(p.pos.x - b.pos.x, p.pos.z - b.pos.z), d = flat(b.pos, p.pos), bad = depth > WADE.max - 0.06 || depth < WADE.min + 0.02; let gx = b.goal.x - b.pos.x, gz = b.goal.z - b.pos.z, gap = Math.hypot(gx, gz);
    // The sea does not wait until somebody has finished preening
    if ((bad || (tide && gap > 2)) && (b.act === 'rest' || b.act === 'preen' || b.act === 'salute' || b.act === 'flag')) { b.act = 'feed'; b.t = rnd(5, 9); }
    let v = 0, shape = 'stand', quick = 3, look = 0, sweep = 0, rest = 0, open = 0, raise = 0, snap = 4, cock = 0, high = 0, aim = b.yaw;
    if (b.act === 'bow') { // This one wants to know what is sitting there
      const r = Math.max(0.01, d), x = p.pos.x - (Math.sin(to) * 1.34 * r) / r, z = p.pos.z - (Math.cos(to) * 1.34 * r) / r, ok = T.y - this.bed(lerp(b.pos.x, x, 0.3), lerp(b.pos.z, z, 0.3)) > WADE.min; if (d > 1.42 && ok && b.t > 6 && !b.stop) { gx = x - b.pos.x; gz = z - b.pos.z; gap = Math.hypot(gx, gz); shape = 'walk'; } else { gap = 0; if (!b.bent) { b.t = Math.min(b.t, 7); this.honk(b, 1, true); } b.bent = (b.bent || 0) + dt; shape = 'peer'; quick = 1.8; high = smooth(0.25, 0.65, p.pos.y - b.pos.y); aim = to + 0.22; b.yaw = dampAngle(b.yaw, aim, 2.5, dt); look = -0.22; cock = 0.35 * Math.sin(L.time * 0.9) * smooth(0.6, 1.5, b.bent); } if (b.t < 0) { b.act = 'stand'; b.t = 2; this.nosy = rnd(18, 35); this.#aim(b); }
    } else if (!quiet) { shape = 'alert'; quick = 6; if (G === 'leave' && gap > 0.7) v = 0.85; else { gap = 0; look = clamp(wrapAngle(to - b.yaw), -1.4, 1.4); } }
    else if (b.act === 'feed') { shape = 'feed'; sweep = 1; quick = 2.4; } else if (b.act === 'rest') { shape = 'rest'; rest = 1; quick = 1.6; gap = 0; } else if (b.act === 'flag') { shape = 'alert'; quick = 4; snap = 11; look = Math.sign(Math.sin(L.time * 5.2 + b.i * 0.35)) * 1.15; v = 0.35; gap = Math.max(gap, 0.5); } else if (b.act === 'salute') { shape = 'alert'; quick = 4; open = b.t > 0.7 && b.t < 2.7 ? 1 : 0; raise = 0.22; gap = 0; } else if (b.act === 'preen') { shape = 'stand'; look = Math.sin(L.time * 0.7 + b.i) * 1.3; gap = 0; }
    // Legs: a march when the water moves, a slow step while they feed
    if (gap > 5 || (bad && gap > 0.4)) { v = clamp(0.5 + (gap - 1) * (tide ? 0.17 : 0.10) + (bad ? 0.5 : 0), 0.5, 2.3); if (shape !== 'alert') shape = 'walk'; sweep = 0; } else if (gap > 1.3 && b.act !== 'flag') { v = Math.max(v, shape === 'feed' ? 0.26 : 0.40); if (shape === 'stand') shape = 'walk'; } else if (shape === 'feed' && gap <= 1.3) { b.turn = (b.turn || 0) - dt; if (b.turn < 0) { b.turn = rnd(2, 5); b.aim = b.yaw + rnd(-1.1, 1.1); } v = 0.10; aim = gap > 1 ? Math.atan2(gx, gz) : b.aim ?? b.yaw; } if (v > 0 && (gap > 1.3 || shape !== 'feed') && gap > 0.3) aim = Math.atan2(gx, gz); if (gap < 0.3 && shape !== 'feed') v = 0;
    b.v = damp(b.v, v, 2.6, dt); const was = b.yaw; if (v > 0) b.yaw = dampAngle(b.yaw, aim, 1.8 + b.v * 1.6, dt); let x = b.pos.x + Math.sin(b.yaw) * b.v * dt, z = b.pos.z + Math.cos(b.yaw) * b.v * dt;
    // Not into each other, not over a rock, not on top of the cat
    for (const o of this.list) if (o !== b && !o.fly) { const ex = x - o.pos.x, ez = z - o.pos.z, e = Math.hypot(ex, ez) || 1; if (e < 1.05) { x += (ex / e) * (1.05 - e) * dt * 1.6; z += (ez / e) * (1.05 - e) * dt * 1.6; } } this.me.x = p.pos.x; this.me.z = p.pos.z; this.me.r = b.act === 'bow' ? 1.02 : 0.8; for (const q of this.round) { const ex = x - q.x, ez = z - q.z, e = Math.hypot(ex, ez) || 1; if (e < q.r + 0.3) { const s = Math.sign(ex * gz - ez * gx) || 1, w = Math.max(b.v, 0.3) * dt * s; x = q.x + (ex / e) * (q.r + 0.3) - (ez / e) * w; z = q.z + (ez / e) * (q.r + 0.3) + (ex / e) * w; if (b.act === 'bow') b.stop = true; } }
    const next = T.y - this.bed(x, z), fits = next > WADE.min && next < WADE.max, there = (x - b.pos.x) * gx + (z - b.pos.z) * gz > 0; if (bad && gap < 0.6) b.again = Math.min(b.again, 0.1); if (fits || (there && (bad || gap > 3) && next < 0.62 && (next > -0.03 || depth < 0.02)) || Math.abs(next - 0.3) < Math.abs(depth - 0.3)) { b.pos.x = x; b.pos.z = z; } else { b.v = 0; if (shape === 'feed') b.aim = Math.atan2(gx, gz); if (b.act === 'bow') b.stop = true; }
    b.pos.y = damp(b.pos.y, SEA + this.bed(b.pos.x, b.pos.z), 12, dt); if (far < 60) { const s = T.surf(b.pos.x, b.pos.z, bed) - bed; b.depth = damp(b.depth, clamp(s, 0.03, 0.6), 4, dt); } else b.depth = clamp(depth, 0.03, 0.5);
    b.group.rotation.set(0, b.yaw, 0); b.pose(dt, { shape, quick, water: b.depth, v: b.v, turn: wrapAngle(b.yaw - was) / Math.max(dt, 1e-3), sweep, rest, look, snap, cock, high, open, raise });
    if (b.hit && far < 28 && b.v > 0.2) { if (b.v > 0.6) this.#wet(b, 2); if (this.ring <= 0) { this.ring = 0.45; L.water.ripple(b.pos.x, b.pos.z, 0.35 + b.v * 0.3); } }
  }

  update(dt) {
    const L = this.level, cam = this.game.camera.position, d0 = Math.min(Math.hypot(cam.x - this.list[0].pos.x, cam.z - this.list[0].pos.z), Math.hypot(cam.x - ROUND.x, cam.z - ROUND.z)); this.frame++; this.ring -= dt;
    // Out of sight they are not worked out at all
    if (d0 > 420) { if (!this.asleep) { this.asleep = true; for (const b of this.list) b.group.visible = false; } this.far = 1e9; return; } if (this.asleep) { this.asleep = false; this.met = false; this.#place(); }
    this.#listen(dt); this.#events(dt); if (this.mode === 'calm' && this.far > 24 && Math.abs(this.c) > 1) this.c -= Math.sign(this.c) * Math.min(Math.abs(this.c), dt * 0.32); // slowly back home
    for (const b of this.list) { const far = (b.far = Math.hypot(b.pos.x - cam.x, b.pos.y - cam.y, b.pos.z - cam.z)); b.detail(far); b.owed += dt; if (far > 110 && (this.frame + b.i) % (far > 268 ? 6 : 3)) continue; const t = Math.min(b.owed, 0.12); b.owed = 0; b.fly ? this.#fly(b, t, far) : this.#stand(b, t, far); b.group.position.copy(b.pos); }
    if (this.mode === 'air') { this.rose += dt; if (this.rose > 7 && !this.paid.rise && this.far < 260) { this.paid.rise = true; this.earn(4, 'All of them at once', this.cat.pos); } if (this.list.every((b) => !b.fly)) { this.mode = 'calm'; this.fear = 0; for (const b of this.list) { b.act = 'look'; b.t = rnd(1, 5); } } }
    // They talk all the time while they feed, low and only for each other
    if ((this.talk -= dt) < 0) { this.talk = rnd(1.4, 4.5); if (this.far < 40 && this.mode !== 'air') this.honk(this.list[Math.floor(rnd(0, this.list.length))], 1, true); }
  }
}
