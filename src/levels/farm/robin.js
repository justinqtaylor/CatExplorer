import * as THREE from 'three';
import { boxGeo } from '../../world/kit.js';
import { fluff } from '../../core/bycat.js';
import { clamp, damp, dampAngle, rng, smooth, TAU } from '../../core/util.js';
import { makeRobin } from '../../entities/robin.js';
import { Toy } from '../toy.js';
import { shared } from '../../world/materials.js';

// A robin lives in front of the cottage, in an old kettle that lies on a shelf beside the window. Robins do that, and they line the nest with whatever hair they can find.
// When Tabby sleeps on the red cushion some of her fur stays on the bench. The robin comes for it. The next time the farm is loaded there are young ones in the kettle.
const V = THREE.Vector3, tmp = new V(), rnd = (a, b) => a + Math.random() * (b - a), SHELF = 1.3, K = [-2.42, SHELF + 0.155, 2.86], tone = (o) => ({ a: 0.008, wet: 0.7, ...o });

/** Strands, bent along a part of a circle (curl: how far round): n of them, put(i, R) gives { at, dir, len, color } */
function strands(n, seed, wide, put, curl = 1.4) {
  const P = [], C = [], I = [], R = rng(seed), c = new THREE.Color(), a = new V(), d = new V(), s = new V(), b = new V(); for (let i = 0; i < n; i++) {
    const q = put(i, R); a.copy(q.at); d.copy(q.dir).normalize(); s.set(R() - 0.5, R() - 0.5, R() - 0.5).cross(d).normalize(); b.crossVectors(s, d); const o = R.range(0.35, 1) * curl * R.pick([-1, 1]), M = curl > 2 ? 9 : 4; c.set(q.color); const k = R.range(0.75, 1.15), v = P.length / 3; for (let j = 0; j <= M; j++) { const t = j / M, f = Math.sin(o * t) / o, h = (1 - Math.cos(o * t)) / o, w = wide * (1 - t * 0.7) * 0.5; for (const e of [-1, 1]) { P.push(...[0, 1, 2].map((m) => a.getComponent(m) + (d.getComponent(m) * f + b.getComponent(m) * h) * q.len + s.getComponent(m) * w * e)); C.push(c.r * k, c.g * k, c.b * k); } if (j) I.push(v + j * 2 - 2, v + j * 2 - 1, v + j * 2, v + j * 2 - 1, v + j * 2 + 1, v + j * 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const GRAY = [0x8d8a86, 0xa7a39d, 0x6f6d6b, 0xc2beb6], MOSS = [0x5f6b2c, 0x7a7c3a, 0x8a7443, 0xa98f58, 0x4d5a26], ball = (r) => (i, R) => { const a = R() * TAU, q = Math.sqrt(R()) * r, h = (1 - (q / r) ** 2) * r * 0.62; return { at: new V(Math.cos(a) * q * 1.35, (R() * 1.2 - 0.25) * h, Math.sin(a) * q * 0.85), dir: new V(-Math.sin(a) + (R() - 0.5) * 1.1, (R() - 0.35) * 0.5, Math.cos(a) + (R() - 0.5) * 1.1), len: r * (R() < 0.06 ? R.range(3.5, 5) : R.range(1.4, 3)), color: R.pick(GRAY) }; };

export class Robin extends Toy {
  constructor(level) {
    super(level, 'robin'); const c = level.cottage, S = level.scene, ground = (x, z) => { const q = c.world(x, 0, z); q.y = level.heightAt(q.x, q.z); return q; }; this.yard = c.yaw; this.done = this.game.noted('robin'); this.young = this.done;
    const hair = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.95, envMapIntensity: 0.6 }), mesh = (geo, mat, up = S) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; m.userData.noWall = true; up.add(m); return m; };
    // The shelf, and the kettle on its side with the open end to the front
    const g = (this.kettle = new THREE.Group()); g.position.copy(c.world(K[0], K[1], K[2])); g.rotation.y = c.yaw; S.add(g); const board = mesh(boxGeo(0.46, 0.025, 0.36, 1, true), level.M.wood, g); board.position.set(0, -0.167, 0.03); for (const x of [-0.15, 0.15]) { const b = mesh(boxGeo(0.03, 0.03, 0.27, 1, true), level.M.wood, g); b.position.set(x, -0.272, -0.055); b.rotation.x = -0.76; }
    const tin = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.5, envMapIntensity: 0.7 }), paint = (geo, dark) => { const p = geo.attributes.position, C = [], a = new THREE.Color(0x4f7480), r = new THREE.Color(0x6b4028), k = new THREE.Color(0x0e0c0a), o = new THREE.Color(); for (let i = 0; i < p.count; i++) { const n = Math.sin(p.getX(i) * 61 + p.getY(i) * 37) * Math.sin(p.getZ(i) * 53 + p.getY(i) * 71 + 2); o.copy(a).lerp(r, smooth(0.35, 0.6, n)); if (dark?.(i, p)) o.copy(k); C.push(o.r, o.g, o.b); } geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return geo; };
    const body = (this.pot = new THREE.Group()); body.rotation.set(Math.PI / 2 - 0.16, 0, 0); g.add(body); const prof = [[0, -0.1], [0.118, -0.1], [0.138, -0.086], [0.143, -0.05], [0.136, 0.0], [0.118, 0.045], [0.1, 0.064], [0.103, 0.072], [0.094, 0.074], [0.092, 0.062], [0.11, 0.042], [0.128, 0.0], [0.134, -0.05], [0.128, -0.08], [0, -0.09]], N = prof.length; mesh(paint(new THREE.LatheGeometry(prof.map((p) => new THREE.Vector2(...p)), 40), (i) => i % N > 8), tin, body);
    const spout = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.12, -0.05, 0], [0.18, -0.03, 0], [0.205, 0.03, 0], [0.245, 0.075, 0]].map((p) => new V(...p))), 18, 0.021, 12); mesh(paint(spout), tin, body).rotation.y = 0.5; const bail = mesh(new THREE.TorusGeometry(0.112, 0.005, 8, 30, Math.PI), level.M.black || level.M.metal, body); bail.position.y = 0.055; bail.rotation.set(0.9, 0, 0);
    // The nest in it: moss and straw, and later a lining of soft gray fur
    const ring = (out, in_, low) => (i, R) => { const a = R() * TAU, r = R.range(in_, out), x = Math.cos(a) * r, y = Math.sin(a) * r, up = smooth(0.03, -0.03, y); return { at: new V(x, y - low, 0.02 + R() * 0.045 * up), dir: new V(-Math.sin(a) * R.pick([-1, 1]) + (R() - 0.5) * 0.7, Math.cos(a) * 0.5 * (up > 0.5 ? 1 : 0.1), (R() - 0.35) * up), len: R.range(0.03, 0.075), color: 0 }; };
    const nest = (this.nest = new THREE.Group()); nest.rotation.x = -0.16; g.add(nest); const r1 = ring(0.09, 0.055, 0.006), r2 = ring(0.066, 0.03, 0.022), low = (q) => { if (q.at.y > 0.03) q.at.y *= -0.9; return q; }; mesh(strands(420, 5, 0.0032, (i, R) => ({ ...low(r1(i, R)), color: R.pick(MOSS) })), hair, nest); this.lining = mesh(strands(300, 9, 0.0019, (i, R) => { const q = low(r2(i, R)); q.at.z += 0.022; return { ...q, len: q.len * 0.9, color: R.pick(GRAY) }; }), hair, nest); this.lining.visible = this.done;
    this.tuft = mesh(strands(620, 21, 0.0010, ball(0.020), 5.5), hair); { const k = new THREE.SphereGeometry(0.019, 18, 12); k.scale(1.35, 0.55, 0.9); const m = new THREE.MeshStandardMaterial({ color: 0x8f8c88, roughness: 1, envMapIntensity: 0.6 }); mesh(k, m, this.tuft); } this.tuft.visible = false; this.spot = c.world(-1.91, 0.515, 3.2);
    level.physics.addBox({ x: g.position.x, z: g.position.z, hx: 0.2, hz: 0.17, top: g.position.y + 0.15, bottom: g.position.y - 0.18, yaw: c.yaw, tag: 'nocam' });

    this.b = makeRobin(); S.add(this.b.group); this.pos = this.b.group.position; this.how = {}; this.yaw = 0;
    this.door = c.world(K[0], SHELF + 0.03, K[2] + 0.155); this.home = c.world(K[0], K[1] - 0.062, K[2] + 0.045); this.bench = [c.world(-2.03, 0.492, 2.96), c.world(-2.03, 0.492, 3.14)];
    this.perches = [c.world(2.75, 0.912, 7.1), c.world(5.45, 0.912, 7.1), c.world(1.95, 0.912, 7.06), c.world(5.2, 0.955, 3.63), c.world(-3.05, 1.022, 2.95), (() => { const q = ground(7.2, 1.5); q.y += 2.3; return q; })()]; this.lawn = [[0.4, 6.4], [-2.4, 6.0], [3.4, 5.7], [-4.2, 5.2]].map((p) => ground(...p)); this.ground = (q) => level.heightAt(q.x, q.z);
    this.pos.copy(this.perches[0]); this.sing = 2; this.life = this.#day(); if (this.young) this.#brood(hair);
  }
  /** Four young ones, all gape */
  #brood(hair) {
    const skin = new THREE.MeshStandardMaterial({ color: 0xa8705a, roughness: 0.75 }), lid = new THREE.MeshStandardMaterial({ color: 0x3a2f3a, roughness: 0.6 }), rim = new THREE.MeshStandardMaterial({ color: 0xf2c53c, roughness: 0.5, side: THREE.DoubleSide }), deep = new THREE.MeshStandardMaterial({ color: 0xe8742c, roughness: 0.45, emissive: 0x40160a, side: THREE.DoubleSide }), mesh = (g, m, up) => { const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.userData.noWall = true; up.add(o); return o; };
    this.chicks = [[-0.036, -0.03], [0.034, -0.032], [-0.006, -0.012], [0.008, -0.046]].map(([x, y], i) => {
      const g = new THREE.Group(); g.position.set(x, y, 0.035 + i * 0.004); this.nest.add(g); const head = mesh(new THREE.SphereGeometry(0.0155, 16, 12), skin, g); head.scale.set(1, 0.84, 1.1); for (const e of [-1, 1]) { const o = mesh(new THREE.SphereGeometry(0.0052, 12, 8), lid, g); o.position.set(e * 0.0108, 0.0032, 0.0035); o.scale.set(0.55, 0.9, 1); } mesh(strands(90, 40 + i, 0.0013, (k, R) => { const a = R() * TAU, q = Math.sqrt(R()), d = new V(Math.cos(a) * q * 0.75, 0.75, Math.sin(a) * q * 0.9 - 0.25).normalize(); return { at: d.clone().multiplyScalar(0.0122), dir: d.add(tmp.set(R() - 0.5, 0.1, R() - 0.8)), len: R.range(0.007, 0.018), color: R.pick([0x4a443e, 0x5d554c, 0x3b3631]) }; }), hair, g);
      const jaws = [1, -1].map((s) => { const j = new THREE.Group(); j.position.z = 0.008; g.add(j); const shape = (w, l) => { const q = new THREE.CircleGeometry(1, 18, 0, Math.PI); q.scale(w, l, 1); q.rotateX(Math.PI / 2); return q; }; const a = mesh(shape(0.0125, 0.024), rim, j), b = mesh(shape(0.0098, 0.019), deep, j); b.position.y = -s * 0.0012; a.position.y = 0; j.userData.s = s; return j; }); return { g, jaws, y, open: 0, t: rnd(0, 3) };
    });
  }
  get bedded() { const n = (this.nap ||= this.level.toys.find((t) => t.id === 'nap')), p = this.cat; return p.host === n && n.asleep > 0.5; }
  /** Tabby is asleep on the cushion, and her fur is still to be had */
  get called() { return !this.done && this.game.who === 'tabby' && this.bedded && this.nap.t > 3.2; }
  near(q = this.pos) { const p = this.cat, d = p.pos.distanceTo(q); return this.bedded ? 9 : d; }
  ear(r = 22) { return clamp(1 - this.cat.pos.distanceTo(this.pos) / r) ** 1.6; }

  // ---- What it does. Every part gives back the frame when it is through with it ----
  *#fly(to, yaw) {
    const a = this.pos.clone(), d = a.distanceTo(to); if (d < 0.02) return; const T = Math.max(0.28, d / 5.2), way = Math.atan2(to.x - a.x, to.z - a.z), g = this.ear(12); if (g > 0.02) for (let i = 0; i < 3; i++) this.game.audio.from(this.pos, () => this.game.audio.hiss({ f0: 1900, f1: 900, t: 0.05, g: 0.018 * g, delay: i * 0.055 }));
    for (let t = 0; t < T; t += yield) { const u = Math.min(1, t / T), e = u * u * (3 - 2 * u) * 0.5 + u * 0.5; this.pos.lerpVectors(a, to, e); this.pos.y += Math.sin(u * Math.PI) * (0.10 + d * 0.05); this.turn = way; this.how = { fly: u < 0.86 ? 1 : 0.2, flap: 1, spread: u > 0.7 ? 1 : 0, climb: u > 0.75 ? 0.7 : 0 }; } this.pos.copy(to); this.turn = yaw ?? way; this.how = {};
  }
  /** Both feet at once, as robins do */
  *#hop(to) { const a = this.pos.clone(), d = a.distanceTo(to), n = Math.max(1, Math.round(d / 0.11)); this.turn = Math.atan2(to.x - a.x, to.z - a.z); for (let i = 0; i < n; i++) { for (let t = 0; t < 0.13; t += yield) { const u = Math.min(1, t / 0.13); this.pos.lerpVectors(a, to, (i + u) / n); this.pos.y += Math.sin(u * Math.PI) * 0.022; } const w = rnd(0.03, 0.16); for (let t = 0; t < w; t += yield); } this.pos.copy(to); }
  *#rest(secs, how = {}, stop) { let look = 0, n = 0; for (let t = 0; t < secs; t += yield) { if (stop?.()) return; if ((n -= 1 / 60) < 0) { n = rnd(0.5, 1.5); look = rnd(-1, 1); } this.how = { look, ...how }; } }
  *#peck(n = 1) { for (let i = 0; i < n; i++) { for (let t = 0; t < 0.34; t += yield) this.how = { nod: t < 0.2 ? 1.5 : 0 }; } this.how = {}; }
  *#song() {
    const g = this.ear(26) * 0.020, A = this.game.audio; let at = 0; if (g > 0.0006) A.from(this.pos, () => { for (let i = 0, n = 5 + (Math.random() * 4 | 0); i < n; i++) { const f = rnd(2900, 5600), k = Math.random(); if (k < 0.4) { const m = 4 + (Math.random() * 4 | 0), w = f * rnd(0.72, 0.9); for (let j = 0; j < m; j++) A.tone(tone({ f: j % 2 ? f : w, f1: (j % 2 ? f : w) * 1.03, t: 0.07, g: g * 0.8, delay: at + j * 0.062 })); at += m * 0.062 + 0.05; } else { const t = rnd(0.12, 0.3); A.tone(tone({ f, f1: f * rnd(0.72, 1.18), t, g, delay: at, a: 0.02 })); at += t * 0.85 + 0.03; } } }); else at = 1.6;
    yield* this.#rest(at, { nod: -0.35 });
  }
  *#day() {
    for (;;) {
      if (this.called) { yield* this.#fetch(); continue; }
      const k = Math.random(), P = this.perches.filter((q) => this.near(q) > 3.2 && q.distanceTo(this.pos) > 0.5), stop = () => this.called, face = this.yard + rnd(-0.9, 0.9);
      if (k < 0.34 && this.near(this.door) > 2.2 && (this.young || this.done)) { yield* this.#feed(stop); continue; }
      if (k < 0.62) { const q = this.lawn[Math.random() * this.lawn.length | 0].clone(); if (this.near(q) > 3.6) { q.x += rnd(-0.5, 0.5); q.z += rnd(-0.5, 0.5); q.y = this.ground(q); yield* this.#fly(q); for (let i = 0; i < 5 && !this.called; i++) { const a = this.yaw + rnd(-1.3, 1.3), o = this.pos.clone().add(tmp.set(Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3)); o.y = this.ground(o); yield* this.#hop(o); yield* this.#peck(1 + (Math.random() * 2 | 0)); yield* this.#rest(rnd(0.5, 1.6), {}, stop); } continue; } }
      if (P.length) yield* this.#fly(P[Math.random() * P.length | 0], face); yield* this.#rest(rnd(0.8, 2), {}, stop); if (!this.called) yield* this.#song(); yield* this.#rest(rnd(2, 5), {}, stop); yield 0;
    }
  }
  /** To the kettle: bows into it, and sits down in it, or off again for the next beakful */
  *#feed(stop) { yield* this.#fly(this.door, this.yard + Math.PI); this.call = 1; yield* this.#rest(0.5, { look: 0 }); for (let i = 0; i < (this.young ? 4 : 2); i++) { yield* this.#peck(); yield* this.#rest(0.25, { look: 0 }); } if (!this.young) { yield* this.#sit(); yield* this.#rest(rnd(7, 14), {}, stop); yield* this.#hop(this.door); this.in = 0; } else yield* this.#rest(0.6, {}); this.call = 0; }
  *#sit() { this.in = 1; yield* this.#hop(this.home); this.turn = this.yard; }
  /** It comes along the bench, looks at her twice, takes the fur and brings it home */
  *#fetch() {
    const [a, b] = this.bench, nap = this.nap, c = this.level.cottage, awake = () => !this.bedded, back = this.yard + 1.2; if (!this.tuft.visible) { fluff(this.game, this.cat.pos, 4); this.tuft.position.copy(this.spot); this.tuft.visible = true; }
    nap.view = { yaw: this.yard - 0.30, pitch: 0.12, dist: 1.5, look: c.world(-1.74, 0.72, 3.0) }; yield* this.#rest(0.9, {}, awake); if (!awake()) { yield* this.#fly(a, back); yield* this.#rest(1.5, {}, awake); } if (!awake()) { yield* this.#hop(b); this.turn = back; yield* this.#rest(1.1, { look: 0.2 }, awake); } if (!awake()) yield* this.#peck();
    if (awake()) { nap.view = undefined; return; }
    this.bill = true; this.tuft.scale.setScalar(0.68); this.turn = back; yield* this.#rest(1.1, { look: -0.3 }); nap.view = { yaw: this.yard - 0.16, pitch: 0.02, dist: 1.5, look: c.world(-2.16, 1.27, 2.95) }; yield* this.#fly(this.door, this.yard + Math.PI); yield* this.#rest(0.4, { look: 0 }); for (let i = 0; i < 3; i++) { yield* this.#peck(); if (!i) { this.bill = false; this.tuft.visible = false; this.lining.visible = true; } yield* this.#rest(0.2, { look: 0 }); }
    this.done = true; this.game.note('robin'); yield* this.#sit(); this.game.treat(4, 'A softer nest', this.door.clone().setY(this.door.y + 0.35)); this.game.particles.hearts?.(this.door.clone().setY(this.door.y + 0.25), 3); yield* this.#rest(1.2); yield* this.#song(); nap.view = undefined; yield* this.#rest(6); yield* this.#hop(this.door); this.in = 0;
  }
  /** Too close: off to the far side of the yard, and scolding from there */
  *#away() { const q = [...this.perches].sort((a, b) => this.near(b) - this.near(a))[Math.random() * 2 | 0]; this.in = this.call = 0; yield* this.#fly(q); this.turn = Math.atan2(this.cat.pos.x - q.x, this.cat.pos.z - q.z); for (let i = 0; i < 3; i++) { const g = this.ear(20) * 0.022; if (g > 0.001) this.game.audio.from(q, () => { for (let k = 0; k < 2; k++) this.game.audio.tone(tone({ f: 4100, f1: 3000, t: 0.028, g, delay: k * 0.09, a: 0.002 })); }); yield* this.#rest(0.55, { look: 0, nod: i % 2 ? 0.5 : 0 }); } }
  update(dt) {
    const far = this.cat.pos.distanceTo(this.pos); this.b.group.visible = far < 60; if (far > 75) return; const packs = this.game.buddies?.pack || [], fear = this.in ? 0.75 : 1.9;
    if (!this.fled && !this.bill && (this.near() < fear || packs.some((f) => f.pos && f.pos.distanceTo(this.pos) < fear * 0.55))) { this.fled = true; if (this.nap) this.nap.view = undefined; this.life = this.#flight(); }
    this.life.next(dt); this.yaw = dampAngle(this.yaw, this.turn ?? this.yaw, 14, dt); this.b.group.rotation.y = this.yaw; this.b.update(dt, this.how); this.b.detail(shared.low ? 99 : far);
    if (this.bill) { const h = this.b.b.head; h.updateWorldMatrix(true, false); this.tuft.position.set(...this.b.bill).applyMatrix4(h.matrixWorld); this.tuft.position.y -= 0.012; }
    if (this.chicks && far < 30) this.#gape(dt);
  }
  *#flight() { yield* this.#away(); this.fled = false; yield* this.#day(); }
  #gape(dt) {
    const d = this.cat.pos.distanceTo(this.door), want = this.call || (d < 2.6 ? 0.8 : 0); this.chicks.forEach((c, i) => { c.t += dt; const up = want ? 0.55 + 0.45 * Math.sin(c.t * 7 + i * 2) : 0; c.open = damp(c.open, up, want ? 12 : 3, dt); c.g.position.y = c.y + c.open * 0.020 - 0.008; c.g.rotation.set(-0.28 * c.open, 0, Math.sin(c.t * 5 + i) * 0.12 * c.open); for (const j of c.jaws) j.rotation.x = -j.userData.s * (0.05 + c.open * 0.66); });
    if (want && (this.cheep = (this.cheep || 0) - dt) < 0) { this.cheep = rnd(0.12, 0.3); const g = 0.010 * clamp(1 - d / 9); if (g > 0.0008) this.game.audio.from(this.door, () => this.game.audio.tone(tone({ f: rnd(5200, 6400), f1: 4700, t: 0.07, g, wet: 0.4 }))); }
    if (d < 2.6 && !this.game.noted('robin2')) { this.game.note('robin2'); this.game.treat(3, 'Four of them', this.door.clone().setY(this.door.y + 0.35)); }
  }
}
