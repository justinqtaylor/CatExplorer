import * as THREE from 'three';
import { clamp, damp, dampAngle, rng, smooth, TAU } from '../../core/util.js';
import { Kit } from '../../world/kit.js';
import { book, glaze, potGeos } from '../crockery.js';
import { Knock } from '../knock.js';
import { Toy } from '../toy.js';
import { HUT as H, cheese, coffeePot, mug } from './hut.js';
import { lakeAt } from './layout.js';

const V = THREE.Vector3, Q = THREE.Quaternion, UP = new V(0, 1, 0), AX = new V(1, 0, 0), AZ = new V(0, 0, 1), tmp = new V(), tmp2 = new V(), q0 = new Q(), rnd = (a, b) => a + (b - a) * Math.random(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** The man tidies up while the cat is out: after this many seconds, and this many metres from the door. */
const TIDY = 20, FAR = 11;
/** Counts how long the cat has been out. True once, when it is time to tidy up. */
const tidy = (toy, dt) => { if (toy.level.urs.home) { toy.outT = 0; return false; } const was = toy.outT || 0; if (was || flat(toy.cat.pos, toy.level.hut.doorAt) > FAR) toy.outT = was + dt; return was <= TIDY && toy.outT > TIDY; };

/**
 * The cuckoo clock. The bird comes out by itself now and then, or when somebody bats the weights, and it can be caught in the air.
 *  calls   how many more times it will come out now     k  how far out it is, 0 to 1     loose  seconds it still bounces about after being caught
 *  sprung  caught three times on one visit: it hangs out of the clock on its spring until the man has mended it
 * The bird moves in the clock's own coordinates.
 */
export class Cuckoo extends Toy {
  constructor(level) {
    super(level, 'cuckoo'); Object.assign(this, level.hut.cuckoo); this.k = this.open = this.t = this.phase = this.calls = this.caught = this.loose = this.swing = this.sv = this.cool = 0; this.wait = 12; this.sprung = false;
    this.group.updateWorldMatrix(true, true); this.mouth = this.bird.position.clone(); this.sill = this.mouth.clone().add(new V(0, -0.02, 0.03)); this.b = this.mouth.clone(); this.bv = new V(); this.pos = this.group.localToWorld(this.mouth.clone().setZ(0.24)); this.at = this.pos.clone(); this.low = this.group.localToWorld(new V(0, -0.55, 0.07));
  }
  markers() { return [{ pos: this.pos, label: this.sprung ? 'The poor cuckoo' : 'Cuckoo clock' }]; }
  target(p) {
    // While the bird is out it comes before everything else, whichever way the cat is facing: it is over her head
    const d = flat(p.pos, this.pos), up = this.at.y - p.pos.y; if (d > 1.7 || up < -0.3) return null; if (this.k > 0.4 && !this.loose) return { pos: this.at, label: 'Catch the cuckoo', range: 1.7, weight: -6, pounce: true };
    if (this.sprung) return d < 1.3 ? { pos: this.at, label: 'Bat the cuckoo', range: 1.3, weight: -1.6, act: () => this.#at(p, this.at) } : null;
    return d < 1.15 && this.low.y > p.pos.y ? { pos: this.low, label: 'Bat the clock weights', range: 1.15, weight: -0.6, act: () => this.#at(p, this.low) } : null;
  }
  #at(p, pos) { p.yaw = Math.atan2(pos.x - p.pos.x, pos.z - p.pos.z); if (p.grounded && pos.y - p.pos.y > 0.75) p.lunge(pos); else p.swat(); }
  #call(n = 1) { const A = this.game.audio, k = 1 + this.caught * 0.09, g = 0.13 * smooth(9, 2, this.cat.pos.distanceTo(this.pos)); if (g < 0.005) return; for (const [f, d, t] of [[698, 0, 0.2], [554, 0.27, 0.34]].slice(0, n + 1)) for (const [m, a] of [[1, 1], [2, 0.16]]) A.tone({ f: f * k * m, f1: f * k * m * 0.985, t, g: g * a, a: 0.02, delay: d, wet: 1, type: 'triangle' }); A.hiss({ f0: 1400 * k, t: 0.16, g: g * 0.12, q: 3 }); }
  #boing(g = 1) { for (let i = 0; i < 7; i++) this.game.audio.tone({ f: 190 + (i % 2) * 90, f1: 260 - (i % 2) * 80, t: 0.09, g: (0.09 * g) / (1 + i * 0.35), type: 'triangle', delay: i * 0.06, wet: 1 }); }
  /** Somebody has hit the weights. The bird would like to know who. */
  knock() { this.sv += rnd(3, 4.5); this.game.audio.tone({ f: 240, f1: 190, t: 0.16, g: 0.1, type: 'triangle' }); this.game.audio.tick(1); this.cool = 1; if (!this.calls && !this.sprung && this.wait > 0.6) this.wait = 0.6; }
  grab() {
    const p = this.cat, G = this.game, n = ++this.caught; this.loose = 1.5; this.b.copy(this.bird.position); this.bv.set(rnd(-0.8, 0.8), -2.2, 3.2); p.happy = 1; this.#boing(); G.audio.squeak(); G.particles.sparkle(this.at, 14, [1.2, 1.7, 2.6], 0.6); this.sprung = n >= 3; this.calls = this.sprung ? 0 : Math.min(this.calls, 1); this.phase = 0; this.wait = rnd(9, 14);
    this.earn(n < 3 ? 4 : 5, ['Got him!', 'Got him again', 'Cuck... oo'][n - 1], this.at); if (this.sprung) this.level.later(1.6, () => this.level.urs.remark('sprung'));
  }
  update(dt) {
    const p = this.cat, G = this.game, near = flat(p.pos, this.pos); if (tidy(this, dt)) { this.sprung = false; this.caught = this.loose = this.k = 0; this.wait = 8; } if (near > 16) return;
    this.t += dt; this.cool -= dt; this.sv += (-this.swing * 38 - this.sv * 1.2) * dt; this.swing += this.sv * dt; this.weights.forEach((w, i) => { w.rotation.z = this.swing * (i ? 0.13 : 0.19); w.rotation.x = -Math.abs(this.swing) * 0.05; }); this.pendulum.rotation.z = Math.sin(this.t * Math.PI) * (this.sprung ? 0.03 : 0.16);
    const paw = !p.host && (p.lunging || p.swatT > 0) ? p.front(tmp, 0.25) : null; if (paw && this.cool <= 0) { tmp2.copy(paw).setY(clamp(paw.y, this.low.y - 0.2, this.low.y + 0.35)); if (flat(paw, this.low) < 0.42 && Math.abs(paw.y - tmp2.y) < 0.3) this.knock(); }

    // Coming out
    if (!this.calls && !this.sprung && !this.loose && this.level.urs.home) { const U = this.level.urs; if (!U.play && !U.queue.length && U.talk <= 0 && (this.wait -= dt) <= 0) { this.calls = this.caught ? 3 : 4; this.phase = -0.5; this.wait = rnd(26, 42); G.audio.creak(); if (!this.told && !p.host) { this.told = true; G.hud.hint('There is a bird in that clock', 4); } } }
    let want = 0; if (this.calls && !this.loose) { const T = this.caught ? 1.25 : 1.5, was = this.phase; this.phase += dt; want = this.phase > 0 && this.phase < T - 0.4 ? 1 : 0; if (was < 0.12 && this.phase >= 0.12) this.#call(); if (this.phase >= T) { this.phase = 0; if (!--this.calls) this.shut = 0.3; } }
    this.k = this.loose || this.sprung ? 0 : damp(this.k, want, want ? 15 : 11, dt); this.open = damp(this.open, this.sprung || this.loose ? 0.8 : this.calls ? 1 : 0, this.calls || this.loose ? 14 : 9, dt); this.doors.forEach((d, i) => { d.rotation.y = (i ? 1 : -1) * 1.95 * this.open; }); if (this.shut > 0 && (this.shut -= dt) <= 0) G.audio.tone({ f: 320, f1: 210, t: 0.06, g: 0.06, type: 'square' });
    if (paw && this.k > 0.45 && paw.distanceTo(this.at) < 0.62) this.grab();

    // Where the bird is
    const B = this.bird, b = this.b; if (this.sprung || this.loose > 0) {
      const S = this.sprung, rest = S ? 0.27 : 0.05, K = S ? 70 : 150; tmp2.copy(b).sub(this.sill); const l = tmp2.length() || 1e-3, f = (-K * (l - rest)) / l, n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n; for (let i = 0; i < n; i++) { this.bv.addScaledVector(tmp2.copy(b).sub(this.sill), f * h); this.bv.y -= 7.5 * h; this.bv.multiplyScalar(Math.exp(-(S ? 1.1 : 3) * h)); b.addScaledVector(this.bv, h); if (b.z < 0.185 && b.y < this.sill.y - 0.03) { b.z = 0.185; this.bv.z *= -0.35; } }
      if (this.loose > 0 && (this.loose = Math.max(0, this.loose - dt)) < 0.35 && !S) b.lerp(this.mouth, 1 - Math.exp(-13 * dt)); if (!this.loose && !S) this.shut = 0.15; B.position.copy(b); tmp2.copy(b).sub(this.sill); B.quaternion.setFromUnitVectors(AZ, tmp2.normalize());
      // Batting it while it hangs there
      this.group.localToWorld(this.at.copy(b)); if (S && paw && !this.loose && !(this.hit > 0) && paw.distanceTo(this.at) < 0.6) { this.hit = 0.5; this.bv.add(tmp.set(rnd(-2, 2), 1.2, 1.6)); this.#boing(0.7); this.#call(0); G.hud.pop(0, 'Cuck...', this.at); } this.hit -= dt;
    } else { B.position.copy(this.mouth); B.position.z += this.k * 0.155 - (1 - this.k) * 0.05; B.quaternion.setFromAxisAngle(AX, this.k * Math.sin(clamp((this.phase - 0.12) / 0.62) * TAU * 2) * 0.28); this.group.localToWorld(this.at.copy(B.position)); }
    B.visible = this.k > 0.04 || this.sprung || this.loose > 0; this.coil.visible = B.visible; const from = this.sprung || this.loose > 0 ? this.sill : this.mouth; tmp2.copy(B.position).sub(from); this.coil.position.copy(from); this.coil.scale.z = Math.max(0.01, tmp2.length()); this.coil.quaternion.setFromUnitVectors(AZ, tmp2.normalize());
  }
}

const R = 0.16, THICK = 0.11, FLAT = Math.PI / 2;
/**
 * The top cheese on the rack. Pushed off, it lands on its edge and rolls: round the room, out of the door, down the mountain.
 *  pos   the point it touches the ground with     yaw  which way it rolls     lean  0 on its edge, a quarter turn when it lies flat     turn  how far it has rolled
 */
export class Cheese extends Toy {
  constructor(level) {
    super(level, 'cheese'); const k = level.hut, b = new Kit(null); this.g = new THREE.Group(); cheese(b, k.woods, 0, -THICK / 2, 0, R, THICK, 2); b.finish(this.g); level.scene.add(this.g); this.k = k; this.home = k.world((H.rack.x + H.ix) / 2, H.rack.y + 0.12, H.rack.z0 + 0.25); this.pos = new V(); this.v = new V(); this.mid = new V(); this.#fresh();
  }
  #fresh() { this.state = 'rack'; this.pos.copy(this.home); this.v.set(0, 0, 0); this.lean = FLAT; this.lv = 0; this.yaw = this.k.yaw - Math.PI / 2; this.turn = this.run = this.said = 0; this.passed = this.left = false; this.g.visible = true; this.#draw(); }
  #draw() { const a = Math.abs(this.lean); this.mid.copy(this.pos).setY(this.pos.y + R * Math.cos(a) + (THICK / 2) * Math.sin(a)); this.g.position.copy(this.mid); this.g.quaternion.setFromAxisAngle(UP, this.yaw).multiply(q0.setFromAxisAngle(AZ, this.lean)).multiply(q0.setFromAxisAngle(AX, this.turn)).multiply(q0.setFromAxisAngle(AZ, -FLAT)); }
  markers() { return this.state === 'gone' ? [] : [{ pos: this.mid, label: this.state === 'rack' ? 'A round cheese' : 'The cheese' }]; }
  target(p) {
    if (this.state === 'gone') return null; const d = flat(p.pos, this.mid), up = this.mid.y - p.pos.y, face = () => { p.yaw = Math.atan2(this.mid.x - p.pos.x, this.mid.z - p.pos.z); };
    if (this.state === 'rack') return d > 1.2 || up < -0.6 || up > 1.9 ? null : up > 0.6 ? { pos: this.mid, label: 'Go for the cheese', range: 1.2, weight: 0.2, pounce: true } : { pos: this.mid, label: 'Push the cheese', range: 1.2, act: () => { face(); p.swat(); this.push(); } };
    return d < R + 0.85 && Math.abs(up) < 0.7 ? { pos: this.mid, label: 'Bat the cheese', range: R + 0.85, act: () => { face(); p.swat(); this.v.x += Math.sin(p.yaw) * 3.8; this.v.z += Math.cos(p.yaw) * 3.8; this.game.audio.thud(); } } : null;
  }
  /** Off the rack, into the room. */
  push() { if (this.state !== 'rack') return; this.state = 'slide'; const a = this.k.yaw - Math.PI / 2 + rnd(0.1, 0.45); this.yaw = a; this.v.set(Math.sin(a) * 1.3, 0, Math.cos(a) * 1.3); this.game.audio.hiss({ f0: 700, f1: 400, t: 0.3, g: 0.08, q: 1 }); this.earn(3, 'It wanted to come down', this.mid); this.level.later(2.2, () => this.level.urs.remark('cheese')); }
  update(dt) {
    const p = this.cat, L = this.level, ph = L.physics, A = this.game.audio, far = flat(p.pos, this.pos); tidy(this, dt); if (this.state !== 'rack' && this.outT > TIDY && (this.state === 'gone' || far > 45 || (far > 12 && flat(this.pos, this.k.o) < 7))) this.#fresh(); // never while she is still running after it
    if (this.state === 'gone') return;
    if (this.state === 'rack') { if (!p.host && far < 1 && (((p.lunging || p.swatT > 0) && p.front(tmp, 0.25).distanceTo(this.mid) < 0.46) || (Math.abs(p.pos.y - this.pos.y) < 0.3 && far < R + 0.2 && p.speed > 0.5))) this.push(); return; }

    // The cat shoulders it along
    const v = this.v, P = this.pos, dx = P.x - p.pos.x, dz = P.z - p.pos.z, d = Math.hypot(dx, dz) || 1, gap = R + 0.2; if (!p.host && d < gap && Math.abs(P.y - p.pos.y) < 0.4 && this.state === 'roll') { const into = Math.max(0, (p.vel.x * dx + p.vel.z * dz) / d), now = (v.x * dx + v.z * dz) / d, push = into * 1.2 + 0.25; if (now < push) { v.x += (dx / d) * (push - now); v.z += (dz / d) * (push - now); } P.x += (dx / d) * (gap - d) * 0.6; P.z += (dz / d) * (gap - d) * 0.6; }

    // Falling and landing
    v.y -= 13 * dt; P.y += v.y * dt; const g = ph.ground(P.x, P.z, P.y - v.y * dt + 0.14), down = P.y <= g.y + 0.004; if (down) { if (v.y < -1.6) { A.thud(); if (!g.col) this.game.particles.dust(P, 5, L.dust); v.y *= -0.34; } else v.y = 0; P.y = g.y; } if (this.state === 'slide' && P.y < this.home.y - 0.35) this.state = 'roll'; const snow = down && !g.col, ice = snow && lakeAt(P.x, P.z) > 0.5;
    if (snow) { L.terrain.normalAt(P.x, P.z, tmp2); v.x += tmp2.x * tmp2.y * 9.5 * dt; v.z += tmp2.z * tmp2.y * 9.5 * dt; }
    let s = Math.hypot(v.x, v.z); const lies = Math.abs(this.lean) > 1.2; if (down && this.state === 'roll') { const f = Math.exp(-(ice ? 0.1 : 0.22 + 0.25 / (0.4 + s)) * dt) * (lies && s > 0 ? Math.max(0, 1 - (3.5 * dt) / s) : 1); v.x *= f; v.z *= f; } if (s > 12) { v.x *= 12 / s; v.z *= 12 / s; }
    const ox = P.x, oz = P.z; P.x += v.x * dt; P.z += v.z * dt; const ax = P.x, az = P.z; if (this.state === 'roll' && ph.resolve(P, R * 0.8, R * 1.7, 0.1)) { const nx = P.x - ax, nz = P.z - az, l = Math.hypot(nx, nz); if (l > 1e-6) { const into = (v.x * nx + v.z * nz) / l; if (into < 0) { v.x -= (nx / l) * into * 1.6; v.z -= (nz / l) * into * 1.6; if (into < -0.9) { A.thud(); this.lv += rnd(-1.5, 1.5); } } } }
    const mx = P.x - ox, mz = P.z - oz, moved = Math.hypot(mx, mz); s = Math.hypot(v.x, v.z);

    // On its edge while it rolls. When it gets slow it begins to wobble, and then it lies down
    if (this.state === 'roll') { if (s > 0.6 || !down) { this.lv = 0; this.lean = damp(this.lean, clamp(Math.sin(this.turn * 0.9) * 0.16 * smooth(3, 0.6, s), -0.3, 0.3), 9, dt); this.yaw = s > 0.2 ? dampAngle(this.yaw, Math.atan2(v.x, v.z), 11, dt) : this.yaw; } else if (!lies || Math.abs(this.lean) < FLAT) { this.lv += (this.lean >= 0 ? 1 : -1) * (Math.abs(this.lean) + 0.06) * 11 * dt; this.lean += this.lv * dt; if (Math.abs(this.lean) >= FLAT) { this.lean = Math.sign(this.lean) * FLAT; if (Math.abs(this.lv) > 1) { A.thud(); if (far < 12) A.tone({ f: 150, f1: 110, t: 0.09, g: 0.1, type: 'triangle', delay: 0.12 }); } this.lv = 0; } } }
    if (down && !lies) this.turn += moved / R; if (snow && !ice && moved > 1e-4) L.trail.dent(P.x, P.z, lies ? 0.15 : 0.05, Math.max(0.05, moved), Math.atan2(mx, mz), 0.7);
    if (down && moved > 0 && (this.rum = (this.rum || 0) + moved) > 0.22) { this.rum = 0; if (far < 14) A.hiss({ f0: snow ? 1500 : 300, f1: snow ? 900 : 180, t: 0.09, g: (snow ? 0.03 : 0.1) * smooth(14, 2, far), q: 0.8, type: snow ? 'bandpass' : 'lowpass' }); }

    // What comes of it
    if (this.state === 'roll') { this.run += moved; const n = Math.floor(this.run / 6), at = flat(P, this.k.o), q = L.local(this.k, P); if (n > this.said && far < 9) { this.said = n; this.earn(1, ['Rolling nicely', 'A full-fat chase', 'Faster than it looks', 'Round and round'][n % 4], this.mid); }
      if (Math.abs(q.x) < 0.62 && q.z > 1.1 && q.z < H.F && v.x * Math.sin(this.k.yaw) + v.z * Math.cos(this.k.yaw) > 0.7 && L.door.known) L.door.push(); // even the door gives way to it
      if (!this.passed && q.z > H.F + 0.3 && Math.abs(q.x) < 1.2) { this.passed = true; if (far < 12) this.earn(2, 'Out for some fresh air', this.mid); } if (!this.left && at > 17) { this.left = true; L.deeds.add('cheese'); if (far < 30) this.earn(5, 'Off to the valley', this.mid); }
      if (Math.hypot(P.x, P.z) > L.bound + 14) { this.state = 'gone'; this.g.visible = false; return; } }
    this.#draw();
  }
}

/** What stands on the table and on the shelf over the bunk. Enamel rings, books thud, and the painted china breaks. The quilt breaks nothing: things bounce off it. */
export class Crockery extends Knock {
  constructor(level) {
    super(level, 'crockery', level.hut, H); const M = level.M, W = level.hut.woods, T = H.table, all = [[1, 0], [-1, 0], [0, 1], [0, -1]], y = T.y + 0.008, g = (fn, h) => { const o = new THREE.Group(), b = new Kit(null); fn(b); b.finish(o); b.group.position.y = -h / 2; return o; };
    const table = { y, x0: T.x - T.w / 2, x1: T.x + T.w / 2, z0: T.z - T.d / 2, z1: T.z + T.d / 2, out: all, full: [[2.3, 1.57, 0.15], [2.44, 1.24, 0.14], [2.44, 1.68, 0.08]] }, shelf = { y: H.shelfY, x0: 1.2, x1: H.ix - 0.03, z0: -H.iz, z1: -H.iz + 0.33, out: [[0, 1]], full: [[1.38, -H.iz + 0.16, 0.1]] };
    const mat = new THREE.MeshStandardMaterial({ map: glaze('dots'), roughness: 0.2, envMap: level.env, envMapIntensity: 0.5 }), china = (S, x, z, kind, yaw, o) => { const G = potGeos(kind), q = new THREE.Group(); q.add(new THREE.Mesh(G.whole, mat)); return this.put(S, x, z, { g: q, h: G.h, r: G.r, yaw, kind, shards: G.shards, mat, size: clamp(G.h * 3.6), ...o }); };
    for (const [x, z, a] of [[1.98, 1.13, 0.7], [1.7, 1.66, 2.4]]) this.put(table, x, z, { g: g((b) => mug(b, W, M, 0, 0, 0), 0.085), h: 0.085, r: 0.045, yaw: a, metal: true, name: 'mug' }); china(table, 1.68, 1.28, 'jug', 2.6, { name: 'milk jug' }); china(table, 2.0, 1.63, 'bowl', 0);
    this.put(shelf, 1.64, -H.iz + 0.17, { g: g((b) => coffeePot(b, W, M), 0.2), h: 0.2, r: 0.08, yaw: 0.4, metal: true, name: 'coffee pot' }); [['#5a3520', 0.036, 0.2, 0.15, 1.83], ['#46583f', 0.042, 0.22, 0.15, 1.872], ['#2f5d8f', 0.032, 0.19, 0.145, 1.913], ['#6d2b22', 0.04, 0.21, 0.15, 1.952]].forEach(([c, w, h, d, x]) => { const o = new THREE.Group(); o.add(book(c, w, h, d)); this.put(shelf, x, -H.iz + 0.15, { g: o, h, r: 0.04, soft: true, flatX: true, name: 'book' }); });
    const vase = china(shelf, 2.14, -H.iz + 0.17, 'vase', 0, { name: 'vase' }); vase.g.add(this.#edelweiss()); this.list.forEach((o) => { o.home = { x: o.x, z: o.z }; }); this.shade();
  }
  /** Dried, and picked a long time ago. */
  #edelweiss() { const b = new Kit(null), W = this.level.hut.woods, A = rng(9); for (let i = 0; i < 6; i++) { const a = A() * TAU, r = 0.02 + A() * 0.045, x = Math.cos(a) * r, z = Math.sin(a) * r, y = 0.16 + A() * 0.06; b.beam(W.loden, [x * 0.2, 0.08, z * 0.2], [x, y, z], 0.0025); for (let j = 0; j < 7; j++) { const t = (j / 7) * TAU + a; b.add(W.trim, new THREE.SphereGeometry(0.008, 6, 4).scale(1.35, 0.3, 0.6), x + Math.cos(t) * 0.011, y, z + Math.sin(t) * 0.011, 0, -t, 0.15); } b.add(W.cheese, new THREE.SphereGeometry(0.005, 6, 4), x, y + 0.002, z); } const g = new THREE.Group(); b.finish(g); return g; }
  /** The bed. */
  springy(x, z, y) { return x > H.bunk.x0 && z < H.bunk.z1 && y < H.bunk.y + 0.12 && y > H.bunk.y - 0.2; }
  fallen(o) { if (o.shards) this.level.later(1.2, () => this.level.urs.remark('broke')); }
  /** He sweeps up, and puts back what is still in one piece. */
  update(dt) { if (tidy(this, dt)) { this.sweep(); for (const o of this.list) if (o.state !== 'up' && !o.shards) this.back(o, o.home); } super.update(dt); }
}
