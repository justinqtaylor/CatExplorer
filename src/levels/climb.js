import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth } from '../core/util.js';
import { LONG } from '../entities/anole.js';
import { Toy } from './toy.js';

// What only the lizard can do: he runs up walls. While she stands in front of one, a click sends him up, and as long as he is up there the keys move him and not her. She sits at the bottom and watches.
// He walks on what is really drawn of the houses (core/walls.js), round corners, over the eaves, across a roof and along the underside of a beam. No path has to be laid for him anywhere.
// Flies sit up there. He gets near them slowly and then jumps, and whoever comes running only sees them fly off. Once he has had enough of them they stay away for a while.
//
// Each level says what is special there:
//   where(p)    may he climb here? In the Alps only indoors, because lizards do not move in the cold
//   area(at)    how far he may go, if that is not everywhere
//   finds       things on a wall that no cat gets to: { id, at: [x, y, z], make(), got(p, mesh) }. He picks one up when he walks over it, and got() is called when he is back with her
//               A cat who gets there after all can take it herself
//   guest       somebody else who lives up there, such as the lizards on Salt Cay (beach/rivals.js): { start(c), each(c, dt), bars(c, p), over(c) }. bars() says whether he lets him go to a place

const V = THREE.Vector3, UP = new V(0, 1, 0), d3 = new V(), d4 = new V(), a = new V(), b = new V(), d1 = new V(), d2 = new V(), o = new V(), b2 = new V(), tmp = new V(), X = new V(), Z = new V(), m4 = new THREE.Matrix4(), qa = new THREE.Quaternion(), rnd = (x, y) => x + Math.random() * (y - x);
/** How fast he goes, in meters per second: creeping, walking, running. How far from her, how many flies, and how many seconds until there are new ones */
const SLOW = 0.4, WALK = 1.15, RUN = 2.6, FAR = 17, FLIES = 4, AGAIN = 900, LEAP = 0.55;
/** The camera tries these one after the other: so far to the side, so far up */
const SIDES = [[0, 0], [0.55, 0], [-0.55, 0], [1, 0.1], [-1, 0.1], [0, 0.45], [0.55, 0.45], [-0.55, 0.45], [0, -0.55], [0.8, -0.5], [-0.8, -0.5], [1.57, -0.5], [-1.57, -0.5]];

/** One ray, and four more beside it that say which way the surface looks. `dir` has the length 1. Not `sure`: it meets the surface at such a low angle that the others say nothing */
export function feel(W, from, dir, max) {
  const t = W.ray(from.x, from.y, from.z, dir.x, dir.y, dir.z, max); if (t >= max) return null; const e = 0.02; let sure = true; a.crossVectors(dir, Math.abs(dir.y) < 0.8 ? UP : X.set(1, 0, 0)).normalize(); b.crossVectors(dir, a).normalize();
  const at = (v, s) => { const k = W.ray(from.x + v.x * s, from.y + v.y * s, from.z + v.z * s, dir.x, dir.y, dir.z, t + 0.06) - t; return Math.abs(k) < 0.055 ? k : null; }, slope = (v) => { const p = at(v, e), m = at(v, -e); return p === null ? (m === null ? ((sure = false), 0) : -m / e) : m === null ? p / e : Math.abs(p + m) < 0.012 ? (p - m) / (2 * e) : Math.abs(p) < Math.abs(m) ? p / e : -m / e; };
  d1.copy(a).addScaledVector(dir, slope(a)); d2.copy(b).addScaledVector(dir, slope(b)); const n = new V().crossVectors(d1, d2).normalize(); if (n.dot(dir) > 0) n.negate(); return { p: new V().copy(from).addScaledVector(dir, t), n, sure };
}

/** Is there room for somebody on this surface, and not just a gap between two boards? In a gap most ways end at once, except along it, and there it is too narrow to either side */
function roomy(W, { p, n }) {
  a.crossVectors(n, Math.abs(n.y) < 0.9 ? UP : X.set(1, 0, 0)).normalize(); b.crossVectors(n, a); const far = (u, v, w, max) => { d1.copy(n).multiplyScalar(w).addScaledVector(a, u).addScaledVector(b, v).normalize(); return W.ray(p.x + n.x * 0.02, p.y + n.y * 0.02, p.z + n.z * 0.02, d1.x, d1.y, d1.z, max); };
  const open = AROUND.filter(([u, v]) => far(u, v, 1, 0.3) >= 0.3); if (open.length < 3 || (open.length === 3 && open[0] === AROUND[0] && open[1][0] === -open[2][0] && open[1][1] === -open[2][1])) return false; /* straight up and the two ways along: he looks out of a gap */ for (const [u, v] of ACROSS) if (far(u, v, 0, 0.07) + far(-u, -v, 0, 0.07) < 0.07) return false; return true;
}
const ACROSS = [[1, 0], [0, 1], [0.7, 0.7], [0.7, -0.7]], AROUND = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];

/** Up over the eaves in one leap. Thatch hangs down in front of the wall, and whoever walks on behind it ends up in the dark, so he leaps when its edge is just above him, or when a roof is */
function over(W, s, dir) {
  const n = s.n, out = (h, m) => W.ray(s.p.x + n.x * 0.03 + dir.x * h, s.p.y + n.y * 0.03 + dir.y * h, s.p.z + n.z * 0.03 + dir.z * h, n.x, n.y, n.z, m), free = out(0, 0.8); if (out(0.15, 0.8) >= 0.8 && W.ray(s.p.x + n.x * 0.04, s.p.y + n.y * 0.04, s.p.z + n.z * 0.04, dir.x, dir.y, dir.z, 0.25) >= 0.25) return null; d3.copy(dir).negate(); const low = (f) => f.n.y > 0.45 && W.ray(f.p.x, f.p.y + 0.02, f.p.z, 0, 1, 0, 0.8) < 0.8;
  for (const k of [0.15, 0.3, 0.45, 0.6, 0.75]) { if (k > free - 0.05) return null; for (const up of [0.75, 1.1]) {
    o.copy(s.p).addScaledVector(n, k); if (W.ray(o.x, o.y, o.z, dir.x, dir.y, dir.z, up) < up) break; for (const b of [0.2, 0.35, 0.5]) { o.copy(s.p).addScaledVector(n, k).addScaledVector(dir, up); if (b > k + 0.1 || W.ray(o.x, o.y, o.z, -n.x, -n.y, -n.z, b + 0.02) < b + 0.02) break; o.addScaledVector(n, -b); const f = feel(W, o, d3, up - 0.03); if (f && f.n.dot(dir) > 0.3 && !low(f) && roomy(W, f)) return Object.assign(f, { turn: true, leap: k }); }
  } } return null;
}

/** One step of length l along a surface. Gives the next place, or nothing if there is no way on. `turn`: it is another surface than before.
 *  Each place is only good if he can also get there: nothing may be in between, or he would come out on the other side of a thin roof */
export function crawl(W, s, dir, l, leap = false) {
  if (leap && Math.abs(s.n.y) < 0.5 && dir.y > 0.7) { const f = over(W, s, dir); if (f) return f; }
  const n = s.n, open = (h, len) => W.ray(s.p.x + n.x * h, s.p.y + n.y * h, s.p.z + n.z * h, dir.x, dir.y, dir.z, len) >= len, drop = (d, len) => { o.copy(s.p).addScaledVector(n, 0.03).addScaledVector(dir, d); return W.ray(o.x, o.y, o.z, -n.x, -n.y, -n.z, len) >= len; };
  o.copy(s.p).addScaledVector(n, 0.03); let f = feel(W, o, dir, l + 0.045); if (f && f.n.dot(dir) < -0.45 && roomy(W, f)) return Object.assign(f, { turn: true }); // a wall in front of him
  if (!open(0.07, l + 0.045) && !W.back) { o.copy(s.p).addScaledVector(n, 0.07); f = feel(W, o, dir, l + 0.045); if (f && f.sure && f.n.dot(dir) < -0.45 && roomy(W, f)) return Object.assign(f, { turn: true }); } // or something with a gap below it, such as the cap on a ridge
  const dark = (q) => leap && q.n.y < -0.3 && n.y > -0.3 && W.ray(s.p.x + n.x * 0.05, s.p.y + n.y * 0.05, s.p.z + n.z * 0.05, 0, 1, 0, 3) >= 3; // from the top of a roof round its edge to the dark side. A beam has a ceiling above it
  const flat = (q) => Math.abs((q.p.x - s.p.x) * n.x + (q.p.y - s.p.y) * n.y + (q.p.z - s.p.z) * n.z) < 0.03; // as deep as where he is, and not at the bottom of a gap
  const down = d3.copy(n).negate(), back = d4.copy(dir).negate();
  for (const h of [0.07, 0.025]) { // the lower one is for the moment right after a corner
    if (!open(h, l + 0.005)) continue; o.copy(s.p).addScaledVector(dir, l).addScaledVector(n, h); f = feel(W, o, down, h + 0.1); if (f && f.n.dot(n) > 0.3 && !dark(f) && ((f.n.dot(n) > 0.95 && flat(f)) || roomy(W, f))) return Object.assign(f, { turn: f.n.dot(n) < 0.8 });
    for (const k of [0.05, 0.1]) { if (!open(h, l + k)) break; o.copy(s.p).addScaledVector(dir, l + k).addScaledVector(n, h); f = feel(W, o, down, h + 0.05); if (f && f.n.dot(n) > 0.9 && (flat(f) || roomy(W, f))) return Object.assign(f, { turn: false }); } // over a gap
  }
  if (open(0.03, l + 0.05)) for (const k of [0.03, 0.08, 0.15]) { if (!drop(l + 0.05, 0.03 + k)) break; o.copy(s.p).addScaledVector(dir, l + 0.05).addScaledVector(n, -k); f = feel(W, o, back, 0.16); if (f && f.n.dot(dir) > 0.3 && roomy(W, f) && !dark(f) && !(leap && f.n.y > 0.45 && Math.abs(n.y) < 0.5 && W.ray(f.p.x, f.p.y + 0.02, f.p.z, 0, 1, 0, 0.8) < 0.8)) return Object.assign(f, { turn: true }); } // round an edge, but not onto a wall right under its roof
  o.copy(s.p).addScaledVector(n, 0.03); f = feel(W, o, dir, 0.15); return f && f.sure && f.n.dot(dir) < -0.45 && roomy(W, f) ? Object.assign(f, { turn: true }) : null; // across a gap to what comes next
}

/** While he shows his fan, `t` seconds into it: he pushes himself up in front and turns his side to whoever looks at the wall. From behind nobody would see it */
export function rear(g, n, t) { if (t < 0) return; const k = smooth(0.1, 0.5, t) * smooth(LONG, LONG - 0.4, t); g.position.addScaledVector(n, 0.03 * k); g.quaternion.multiply(qb.setFromEuler(tip.set(-0.14 * k, 0, 0.9 * k))); }
const qb = new THREE.Quaternion(), tip = new THREE.Euler();

/** A fly: a body, a head and two wings, drawn a good deal bigger than life */
function flies(n) {
  const dark = new THREE.MeshStandardMaterial({ color: 0x1b1d22, roughness: 0.35, metalness: 0.3 }), red = new THREE.MeshStandardMaterial({ color: 0x5a1a14, roughness: 0.4 }), glass = new THREE.MeshStandardMaterial({ color: 0xdfe8ee, transparent: true, opacity: 0.45, roughness: 0.2, side: THREE.DoubleSide, depthWrite: false });
  const body = new THREE.SphereGeometry(0.0085, 10, 8).scale(0.85, 0.75, 1.5).translate(0, 0.0095, -0.004), head = new THREE.SphereGeometry(0.0062, 10, 8).scale(1.25, 0.9, 0.8).translate(0, 0.0095, 0.0115), wing = new THREE.CircleGeometry(0.0095, 10).scale(0.55, 1, 1).rotateX(-Math.PI / 2).translate(0, 0, -0.0095);
  return Array.from({ length: n }, () => { const g = new THREE.Group(), w = [1, -1].map((s) => { const m = new THREE.Mesh(wing, glass); m.position.set(0.003 * s, 0.0155, 0.002); m.rotation.y = -0.45 * s; m.userData.s = s; return m; }); g.add(new THREE.Mesh(body, dark), new THREE.Mesh(head, red), ...w); g.scale.setScalar(1.7); g.userData.noWall = true; g.visible = false; g.w = w; return g; });
}

export class Climb extends Toy {
  constructor(level, { where = () => true, area, finds = [], guest } = {}) {
    super(level, 'climb'); Object.assign(this, { where, area, guest, finds: [] }); this.s = { p: new V(), n: new V() }; this.f = new V(); this.q = new THREE.Quaternion(); this.eye = new V(); this.at = null; this.look = 0; this.fed = -1e9; this.eaten = 0; this.stands = true; this.offers = true; this.exit = 'Call him back'; this.view = { look: new V(), yaw: 0, pitch: 0.1, dist: 1.25, fov: 50 }; this.trail = []; this.mode = null; this.key = { x: 0, y: 0 };
    this.flies = flies(FLIES).map((m) => { level.scene.add(m); return { m, on: false, p: new V(), n: new V(), t: 0 }; }); for (const k of finds) if (!k.gone?.()) { const m = k.make(); m.userData.noWall = true; m.position.fromArray(k.at); level.scene.add(m); this.finds.push({ ...k, m, pos: new V(...k.at) }); }
  }
  get walls() { return this.game.rig.walls; }
  get liz() { const A = this.game.anole; return A?.on && A.group.visible ? A : null; }
  #free() { const A = this.liz, L = this.level; return A && (A.mode === 'ride' || A.mode === 'bask') && !L.visits?.now && !this.game.buddies.pairs?.now && !this.mode; }

  /** She stands still in front of a wall that goes up higher than she can reach */
  #wall(p) {
    const W = this.walls, d = new V(Math.sin(p.yaw), 0, Math.cos(p.yaw)), from = new V(p.pos.x, p.pos.y + 0.34, p.pos.z), f = W && feel(W, from, d, 1.15); if (!f || Math.abs(f.n.y) > 0.5 || f.n.dot(d) > -0.55) return null;
    for (const h of [0.8, 1.3]) if (W.ray(from.x, p.pos.y + h, from.z, d.x, 0, d.z, 1.6) >= 1.6) return null; return f;
  }
  target(p) {
    for (const k of this.finds) if (!p.host && !this.mode && !k.taken && (!k.when || k.when(this)) && p.pos.distanceTo(k.pos) < 0.75) return { pos: k.pos, label: k.label || 'Take it', range: 0.75, act: () => { p.swat(); k.taken = true; this.mouth = k; this.#give(p); } };
    if (p.host || !p.grounded || p.speed > 0.2 || !this.#free() || !this.where(p)) { this.at = null; return null; } if (this.look <= 0) { this.look = 0.25; this.at = this.#wall(p); } const f = this.at; return f && { pos: f.p, label: 'Let the lizard climb', range: 1.2, weight: 0.7, act: () => this.#begin(p, f) };
  }

  #begin(p, f) {
    const G = this.game, A = this.liz; if (!A) return; this.mode = 'up'; this.t = 0; this.from = { p: A.group.position.clone(), q: A.group.quaternion.clone() }; this.s.p.copy(f.p); this.s.n.copy(f.n); this.f.copy(UP).addScaledVector(f.n, -f.n.y).normalize(); this.home = { p: f.p.clone(), n: f.n.clone() }; this.trail = [this.home]; this.v = 0; this.keep = null; this.mouth = null; this.hop = null; this.top = false; this.feet = p.pos.clone(); this.pick = null; this.sight = 0; this.yaw0 = this.game.rig.yaw; this.#aimed(); this.q.copy(this.#frame());
    this.panes = this.level.physics.colliders.filter((c) => c.on && c.type === 'box' && c.tag === 'nocam' && Math.min(c.hx, c.hz) < 0.06 && Math.hypot(c.x - f.p.x, c.z - f.p.z) < FAR + c.reach); A.lend((dt, h) => this.#pose(dt, h)); p.attach(this); G.audio.jump?.(); if (this.level.time - this.fed > AGAIN) { this.eaten = 0; for (const k of this.flies) this.#settle(k, this.home); } this.guest?.start(this); if (!this.told) { this.told = true; G.hud.hint('W A S D to climb. Creep up to a fly and click to catch it', 6); }
  }
  /** A place for a fly, somewhere on the walls around `near` */
  #settle(k, near, now = true) {
    const W = this.walls, n = near.n; a.crossVectors(n, Math.abs(n.y) < 0.9 ? UP : X.set(1, 0, 0)).normalize(); const u = a.clone(), v = new V().crossVectors(n, u).normalize(), low = this.feet.y + 0.6;
    for (let i = 0; i < 14; i++) { const q = new V().copy(near.p).addScaledVector(u, rnd(-2.4, 2.4)).addScaledVector(v, rnd(-2.4, 2.4)).addScaledVector(n, 0.45); if (Math.abs(n.y) < 0.7 && q.y < low) q.y = low + rnd(0, 1.6); const f = feel(W, q, d3.copy(n).negate(), 1); if (!f || f.n.dot(n) < 0.6 || f.p.distanceTo(this.s.p) < 0.9 || this.flies.some((o) => o !== k && o.on && o.p.distanceTo(f.p) < 0.5)) continue; k.was = k.p.clone(); k.p.copy(f.p); k.n.copy(f.n); k.turn = rnd(0, 6.28); k.on = true; k.air = now ? 0 : 1; k.nerve = 0; k.t = rnd(0, 2); k.m.visible = true; return true; }
    k.on = false; k.m.visible = false; return false;
  }

  /** The way he looks, and up is away from the wall */
  #frame() { const s = this.s; Z.copy(this.f).addScaledVector(s.n, -this.f.dot(s.n)).normalize(); X.crossVectors(s.n, Z); return qa.setFromRotationMatrix(m4.makeBasis(X, s.n, Z)); }
  /** Where the camera goes: in front of the wall he is on, or behind him on a roof, or low under a ceiling. If something is in between there, or the cat, it goes to one side or higher up */
  #aimed(dt = 0) {
    const { n, p } = this.s, w = this.view, R = this.game.rig; w.look.copy(p).addScaledVector(n, 0.1); if (n.y > 0.55) { this.flat = (this.flat || 0) + this.v * dt; if (this.v > 0.05 && this.flat > 0.5) this.yaw0 = Math.atan2(-this.f.x, -this.f.z); this.pitch0 = 0.62; } else if (n.y < -0.5) this.pitch0 = -0.3; else { this.flat = 0; this.yaw0 = Math.atan2(n.x, n.z); this.pitch0 = clamp(0.12 + n.y * 0.6, -0.3, 0.6); }
    if ((this.sight = (this.sight || 0) - dt) <= 0) {
      this.sight = 0.2; let best = null, bs = -9; const c = this.feet; for (const [y, k] of SIDES) {
        const a1 = this.yaw0 + y, b1 = clamp(this.pitch0 + k, -0.6, 1.2), q = d3.set(Math.sin(a1) * Math.cos(b1), Math.sin(b1), Math.cos(a1) * Math.cos(b1)), free = this.walls.ray(w.look.x, w.look.y, w.look.z, q.x, q.y, q.z, w.dist); tmp.set(c.x, c.y + 0.35, c.z).sub(w.look); const l = clamp(tmp.dot(q), 0, w.dist), cat = tmp.addScaledVector(q, -l).length() < 0.42 ? 1 : 0;
        const s = free - 0.3 * Math.abs(y) - 0.25 * Math.abs(k) - cat * 1.3 + (this.pick && this.pick[0] === y && this.pick[1] === k ? 0.2 : 0); if (s > bs) { bs = s; best = [y, k]; }
      } this.pick = best;
    }
    w.yaw = this.yaw0 + this.pick[0]; w.pitch = clamp(this.pitch0 + this.pick[1], -0.6, 1.2); if (dt && R.idle > 0.8) R.yaw = dampAngle(R.yaw, w.yaw, 2.4, dt); // quicker than the camera goes by itself, he is round a corner in no time
  }
  /** From the keys to a direction on the surface, as it is seen on the screen. If that would send him back or nowhere just after a corner, he goes on the way he went until other keys are pressed. Nobody runs round and round a beam that way: after the third corner he waits */
  #way(m) {
    const k = this.keep, n = this.s.n, e = this.game.camera.matrixWorld.elements, flat = (i, out) => { out.set(e[i], e[i + 1], e[i + 2]); return out.addScaledVector(n, -out.dot(n)); }; if (k && Math.hypot(m.x - k.x, m.y - k.y) > 0.35) this.keep = null;
    flat(4, tmp); if (tmp.length() < 0.3) flat(8, tmp).negate(); tmp.normalize(); flat(0, Z); if (Z.length() < 0.3) Z.crossVectors(tmp, n); Z.normalize().multiplyScalar(m.x).addScaledVector(tmp, m.y); Z.addScaledVector(n, -Z.dot(n)).normalize();
    if (!this.keep) return Z; if (Z.dot(this.f) > 0.6) { this.keep.turns = 0; return Z; } return this.keep.turns > 2 ? null : Z.copy(this.f).addScaledVector(n, -this.f.dot(n)).normalize();
  }

  control(dt, p, input) {
    const A = this.liz, m = input.move, mag = Math.min(1, Math.hypot(m.x, m.y)), S = this.s; this.t += dt; if (!A || A.mode !== 'lent') return false; p.pose = 'sit'; p.hostSpeed = 0; this.eye.copy(A.group.position); p.gaze = this.eye; p.yaw = dampAngle(p.yaw, Math.atan2(this.home.p.x - p.pos.x, this.home.p.z - p.pos.z), 5, dt); if (input.hit('jump')) return false;
    if (this.mode === 'up') { this.#aimed(dt); if (this.t > 0.34) this.mode = 'on'; return true; } if (this.hop) { this.#hop(dt); this.#aimed(dt); return true; }
    if (input.hit('act')) { this.#snap(); if (this.hop) return true; } this.guest?.each(this, dt); const held = this.hold > 0; this.hold = Math.max(0, (this.hold || 0) - dt);
    const want = mag > 0.05 && !held ? (input.is('stalk') ? SLOW : input.is('sprint') ? RUN : WALK) * mag : 0; this.v = damp(this.v, want, want ? 9 : 16, dt); if (this.v > 0.02 && mag > 0.05) {
      const way = this.#way(m); if (!way) { this.v = 0; this.#aimed(dt); return true; } const dir = way.clone(); let l = Math.min(this.v * dt, 0.12); const turn = this.f.angleTo(dir); this.f.lerp(dir, 1 - Math.exp(-14 * dt)); if (this.f.lengthSq() < 0.05) this.f.copy(dir).add(tmp.crossVectors(S.n, dir).multiplyScalar(0.3)); this.f.normalize(); l *= turn > 1.2 ? 0.35 : 1; for (let n = Math.ceil(l / 0.03), i = 0; i < n; i++) if (!this.#step(dir, l / n, m, p) && !this.#slide(dir, l / n, m, p)) { this.v *= 0.2; break; }
      if (this.mode === 'down') return false;
    } this.#aimed(dt); this.#picks(); return true;
  }
  /** Window glass is not in the walls, because the camera looks through it. The thin boxes that keep her from walking through are all that says where it is */
  #pane(q) { for (const c of this.panes) { const x = q.x - c.x, z = q.z - c.z; if (Math.abs(x * c.cos - z * c.sin) < c.hx + 0.02 && Math.abs(x * c.sin + z * c.cos) < c.hz + 0.02 && q.y > c.b0 - 0.02 && q.y < c.t0 + 0.02) return true; } return false; }
  /** Something small is in the way, such as a nail or a picture frame: he goes along it */
  #slide(dir, l, m, p) { if (this.hop || this.mode !== 'on' || this.stop) return false; for (const q of [0.5, -0.5, 1.1, -1.1]) if (this.#step(b2.copy(dir).applyAxisAngle(this.s.n, q * (this.side || 1)), l * 0.7, m, p)) { if (q < 0) this.side = -(this.side || 1); return true; } return false; }
  #step(dir, l, m, p) {
    const S = this.s, k = crawl(this.walls, S, dir, l, true); this.stop = false; if (!k) return false; if (k.p.distanceTo(this.feet) > FAR && k.p.distanceTo(this.feet) > S.p.distanceTo(this.feet)) { this.game.hud.hint('He won\u2019t go any further without you', 3); this.stop = true; return false; }
    if (this.#pane(k.p) || this.guest?.bars(this, k.p) || (this.area && !this.area(k.p))) { this.stop = true; return false; } if (this.t > 1 && k.p.y < p.pos.y + 0.16 && (k.n.y > 0.8 || dir.y < -0.5)) { this.mode = 'down'; return false; } /* back on the floor */
    if (k.leap) { this.hop = { t: 0, time: 0.26, k: null, from: S.p.clone(), to: k.p, n: k.n, out: S.n.clone().multiplyScalar(k.leap + 0.1) }; this.f.copy(UP).addScaledVector(S.n, -1).addScaledVector(k.n, -UP.dot(k.n) + S.n.dot(k.n)).normalize(); this.keep = { x: m.x, y: m.y, turns: 0 }; this.game.audio.hiss({ f0: 1900, f1: 1300, t: 0.1, g: 0.02, q: 0.8 }); return false; }
    if (k.turn || k.n.dot(S.n) < 0.995) { const q = qa.setFromUnitVectors(S.n, k.n); this.f.applyQuaternion(q); dir.applyQuaternion(q); dir.addScaledVector(k.n, -dir.dot(k.n)).normalize(); if (k.turn) { this.keep = { x: m.x, y: m.y, turns: (this.keep?.turns || 0) + 1 }; this.f.copy(dir); } }
    S.p.copy(k.p); S.n.copy(k.n); const T = this.trail, far = T[T.length - 1]; if (far.p.distanceTo(S.p) > 0.12) { const i = T.findIndex((q) => q.p.distanceTo(S.p) < 0.1); if (i >= 0) T.length = i + 1; else T.push({ p: S.p.clone(), n: S.n.clone() }); } return true;
  }
  /** He jumps at the fly in front of him, if there is one. Otherwise just a little way forward */
  #snap() {
    let best = null, bd = LEAP; for (const k of this.flies) { if (!k.on || k.air > 0) continue; tmp.subVectors(k.p, this.s.p); const d = tmp.length(); if (d < bd && (d < 0.15 || tmp.dot(this.f) / d > 0.2)) { bd = d; best = k; } } if (!best) { this.gape = 0.25; this.game.audio.tone({ f: 900, f1: 500, t: 0.03, g: 0.02, type: 'triangle' }); return; }
    this.hop = { t: 0, k: best, from: this.s.p.clone(), to: best.p.clone(), n: best.n.clone() }; this.f.subVectors(best.p, this.s.p).normalize(); this.gape = 0.3; this.game.audio.hiss({ f0: 2300, f1: 1400, t: 0.08, g: 0.03, q: 0.8 });
  }
  #hop(dt) {
    const H = this.hop, k = H.k; H.t += dt; const u = clamp(H.t / (H.time || 0.13)); if (k && u > 0.5 && !H.done) { H.done = true; if (k.on && !(k.air > 0)) { k.on = false; k.m.visible = false; this.#ate(k); } } this.s.p.lerpVectors(H.from, H.to, u); if (H.out) this.s.p.addScaledVector(H.out, Math.sin(Math.PI * u)); this.s.n.lerp(H.n, u).normalize(); this.up = Math.sin(Math.PI * u) * 0.05; if (u >= 1) { this.up = 0; this.hop = null; this.v = 0; this.hold = 0.18; this.s.p.copy(H.to); this.s.n.copy(H.n); this.trail.push({ p: H.to.clone(), n: H.n.clone() }); }
  }
  #ate(k) {
    const G = this.game, n = ++this.eaten, L = ['Got one', 'And another', 'That one was fat', 'The last one']; G.audio.tone({ f: 420, f1: 190, t: 0.07, g: 0.06, type: 'triangle', delay: 0.05 }); G.audio.tone({ f: 300, f1: 150, t: 0.06, g: 0.05, type: 'triangle', delay: 0.16 }); this.chew = 0.5; const left = this.flies.some((q) => q.on); if (!left) this.fed = this.level.time;
    if (!G.noted('cl_f' + n)) { G.note('cl_f' + n); G.treat(1, L[n - 1] || 'Got one', k.p); } if (!left) { G.particles.hearts(tmp.copy(k.p).addScaledVector(k.n, 0.1), 3); this.game.anole.bow(); }
  }
  /** He walks over something that lies there, and takes it into his mouth */
  #picks() { if (this.mouth) return; for (const k of this.finds) if (!k.taken && (!k.when || k.when(this)) && k.pos.distanceTo(this.s.p) < 0.13) { k.taken = true; this.mouth = k; this.k = 0; this.game.audio.tone({ f: 2400, f1: 2600, t: 0.12, g: 0.05, wet: 1 }); this.game.particles.sparkle(k.pos, 10, [2, 1.9, 1.5], 0.4); return; } }

  /** As he looks, in every picture. anole.js calls this while he is lent */
  #pose(dt, h) {
    const A = this.game.anole, g = A.group, S = this.s; this.q.slerp(this.#frame(), 1 - Math.exp(-15 * dt)); if (this.mode === 'up') { const u = smooth(0, 0.34, this.t); g.position.lerpVectors(this.from.p, S.p, u); g.position.y += Math.sin(Math.PI * u) * 0.1; g.quaternion.slerpQuaternions(this.from.q, this.q, u); }
    else if (this.mode === 'back') { if (!this.#back(dt)) return; } else { tmp.copy(S.p).addScaledVector(S.n, this.up || 0); if (g.position.distanceTo(tmp) > 0.3) g.position.copy(tmp); else g.position.lerp(tmp, 1 - Math.exp(-28 * dt)); g.quaternion.copy(this.q); rear(g, S.n, A.nodT); }
    A.pos.copy(g.position); this.gape = Math.max(0, (this.gape || 0) - dt); this.chew = Math.max(0, (this.chew || 0) - dt); h.v = this.v; h.cling = 1; h.gape = this.gape > 0 ? 0.9 : this.mouth ? 0.35 : this.chew > 0 ? 0.35 * Math.abs(Math.sin(this.chew * 20)) : 0; if (this.v > 0.1) { h.look *= 0.2; h.tilt = 0; } A.body.pose(dt, h); if (this.mouth) this.#carry(dt);
  }
  #carry(dt) { const k = this.mouth, B = this.game.anole.body.b.head; this.k = Math.min(1, this.k + dt / 0.15); B.updateWorldMatrix(true, false); tmp.set(0, k.low ?? -0.012, 0.05); B.localToWorld(tmp); k.m.position.lerpVectors(k.pos, tmp, this.k); B.getWorldQuaternion(k.m.quaternion); if (k.how) k.m.quaternion.multiply(k.how); }

  /** She gets up, or calls him. He runs back the way he came, and she need not wait for him */
  released(p) {
    p.gaze = null; this.guest?.over(this); this.hop = null; this.up = 0; for (const k of this.flies) if (k.on) { k.on = false; k.m.visible = false; } const A = this.game.anole; if (!A?.on || A.mode !== 'lent') { this.#give(p); this.mode = null; return; } this.mode = 'back'; this.t = 0; this.trail.push({ p: this.s.p.clone(), n: this.s.n.clone() }); let l = 0; for (let i = 1; i < this.trail.length; i++) l += this.trail[i].p.distanceTo(this.trail[i - 1].p); this.fast = Math.max(3, l / 1.3);
  }
  /** One step of the way back. At its end he jumps onto her, or runs after her */
  #back(dt) {
    const T = this.trail, S = this.s, A = this.game.anole, p = this.cat; let l = this.fast * dt; this.v = Math.min(this.fast, 3); while (T.length && l > 0) { const q = T[T.length - 1], d = q.p.distanceTo(S.p); if (d > 1e-4) this.f.subVectors(q.p, S.p).normalize(); if (d <= l) { S.p.copy(q.p); S.n.copy(q.n); T.pop(); l -= d; } else { S.p.addScaledVector(this.f, l); S.n.lerp(q.n, 0.4).normalize(); l = 0; } }
    const g = A.group; g.position.copy(S.p); g.quaternion.copy(this.q); if (T.length && this.t < 3) return true; const q = A.back(p); this.leap = (this.leap || 0) + dt; if (S.p.distanceTo(q.p) < 1.5 && !p.host) { this.from ||= {}; if (this.leap <= dt * 1.01) this.from = { p: g.position.clone(), q: g.quaternion.clone() }; const u = smooth(0, 0.3, this.leap); g.position.lerpVectors(this.from.p, q.p, u); g.position.y += Math.sin(Math.PI * u) * 0.12; g.quaternion.slerpQuaternions(this.from.q, q.q, u); if (u < 1) return true; this.leap = 0; this.mode = null; this.#give(p); A.ride(); return false; }
    this.leap = 0; this.mode = null; A.pos.copy(S.p); A.pos.y = this.level.physics.ground(S.p.x, S.p.z, S.p.y + 0.3).y; A.n.copy(UP); this.#give(p); A.down(); return false;
  }
  #give(p) { const k = this.mouth; if (!k) return; this.mouth = null; k.m.removeFromParent(); this.finds.splice(this.finds.indexOf(k), 1); k.got(p, k.m); }

  update(dt) {
    this.look -= dt; if (this.mode === 'back' && this.game.anole?.mode !== 'lent') { this.mode = null; this.leap = 0; this.#give(this.cat); } if (!this.mode) return; const T = this.level.time, S = this.s;
    for (const k of this.flies) {
      if (!k.on) continue; k.t += dt; const g = k.m, d = k.p.distanceTo(S.p); if (k.air > 0) { k.air = Math.max(0, k.air - dt / 0.9); const u = smooth(1, 0, k.air), w = Math.sin(Math.PI * u) * 0.35; g.position.lerpVectors(k.was, k.p, u).addScaledVector(k.n, w); g.position.x += Math.sin(T * 23 + k.turn) * 0.05 * w * 3; g.position.y += Math.sin(T * 31) * 0.04 * w * 3; for (const m of k.m.w) m.rotation.z = m.userData.s * Math.sin(T * 300) * 0.8; if (!k.air) k.m.w.forEach((m) => (m.rotation.z = 0)); continue; }
      /* she walks a few steps now and then, and cleans her wings */ g.position.copy(k.p); const walk = k.t % 5 > 4.5 ? 1 : 0; if (walk) k.turn += dt * 2.5; a.crossVectors(k.n, Math.abs(k.n.y) < 0.9 ? UP : X.set(1, 0, 0)).normalize(); b.crossVectors(k.n, a); Z.copy(a).multiplyScalar(Math.cos(k.turn)).addScaledVector(b, Math.sin(k.turn)); X.crossVectors(k.n, Z); g.quaternion.setFromRotationMatrix(m4.makeBasis(X, k.n, Z));
      // How nervous he makes it: running counts for much, creeping for nothing
      if (d < 0.75 && !this.hop) k.nerve += dt * (this.v > 1.6 ? 5 : this.v > 0.6 ? (d < 0.35 ? 2.2 : 0.5) : d < 0.12 ? 1 : 0); else k.nerve = Math.max(0, k.nerve - dt); if (k.nerve > 1) { this.game.audio.tone({ f: 210, f1: 260, t: 0.5, g: 0.025, type: 'sawtooth' }); if (!this.#settle(k, S, false)) this.#settle(k, this.home, false); }
    }
    for (const k of this.finds) if (!k.taken && (!k.when || k.when(this)) && (k.glint = (k.glint ?? 1) - dt) < 0) { k.glint = rnd(1, 1.8); if (k.pos.distanceTo(S.p) < 9) this.game.particles.emit({ x: k.pos.x, y: k.pos.y + 0.02, z: k.pos.z, life: 0.5, size: 0.1, r: 2, gr: 2, b: 1.8, a: 1, shape: 2, spin: 1.5 }); }
  }
}
