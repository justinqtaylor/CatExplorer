import * as THREE from 'three';
import { smooth, wrapAngle } from '../../core/util.js';
import { place } from './furnish.js';

// What lies about without anybody who holds it, and isn't one of the loose things to play with (loose.js): while the engines rest, all of it leaves the place where it lies, hangs right above it, and comes down exactly there again.

const V = THREE.Vector3, Q = THREE.Quaternion, a = new V(), b = new V(), q = new Q(), E = new THREE.Euler();
/** Numbers that are the same every time */
const dice = (k) => { const x = Math.sin(k * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

/** Many small bits that are one shape: chopped onion, slices of carrot. Each of them goes its own way. `high`: how far up, in meters. Whoever comes close pushes them aside */
class Bits {
  constructor(level, name, many, high, deck = 'commons') {
    this.level = level; const o = (this.m = level.picture.piece(name, deck)), g = (o.geometry = o.geometry.clone()), P = g.attributes.position, N = g.attributes.normal, n = P.count, size = (this.size = new V(...level.picture.world.loose[name].size)); this.lo = new V(...level.picture.world.loose[name].lo); o.matrixAutoUpdate = true; this.each = n / many; this.high = high;
    this.at0 = new Float32Array(n * 3); this.up0 = new Float32Array(n * 3); for (let i = 0; i < n; i++) { this.at0.set([P.getX(i) * size.x, P.getY(i) * size.y, P.getZ(i) * size.z], i * 3); this.up0.set([N.getX(i), N.getY(i), N.getZ(i)], i * 3); }
    for (const k of ['position', 'normal']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.boundingSphere = new THREE.Sphere(this.lo.clone().addScaledVector(size, 0.5), size.length() / 2 + high + 0.35);
    this.bits = Array.from({ length: many }, (_, k) => { const mid = new V(), s = k * this.each; for (let i = 0; i < this.each; i++) mid.add(a.fromArray(this.at0, (s + i) * 3)); const r = (j) => dice(k * 7 + j); return { mid: mid.divideScalar(this.each), off: new V(), v: new V(), turn: 0, spin: (0.15 + r(0) * 0.5) * (r(1) < 0.5 ? -1 : 1), axis: new V(r(2) - 0.5, r(3) - 0.5, r(4) - 0.5).normalize(), to: new V((r(5) - 0.5) * 0.34, high * (0.25 + 0.75 * r(6)), (r(7) - 0.5) * 0.30), late: r(8) * 2.5, slow: 0.10 + r(9) * 0.16, ph: r(10) * 6 }; }); this.#write(0); this.t = 0; this.still = true;
  }
  /** k: how much of the way they are up, 1 as long as nothing has any weight */
  #write(k) {
    const g = this.m.geometry, P = g.attributes.position.array, N = g.attributes.normal.array, { size, at0, up0, each } = this; this.bits.forEach((B, j) => {
      q.setFromAxisAngle(B.axis, B.turn * k); for (let i = j * each * 3, e = i + each * 3; i < e; i += 3) { a.fromArray(at0, i).sub(B.mid).applyQuaternion(q).add(B.mid); P[i] = (a.x + B.off.x * k) / size.x; P[i + 1] = (a.y + B.off.y * k * (2 - k)) / size.y; P[i + 2] = (a.z + B.off.z * k) / size.z; a.fromArray(up0, i).applyQuaternion(q); N[i] = a.x; N[i + 1] = a.y; N[i + 2] = a.z; }
    }); g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
  }
  update(dt) {
    const L = this.level, D = L.drift; if (!D.floating) { if (!this.still) { this.still = true; for (const B of this.bits) { B.off.set(0, 0, 0); B.v.set(0, 0, 0); B.turn = 0; } this.#write(0); this.t = 0; } return; } this.still = false;
    if (D.phase === 'back') { if (!this.home) { this.home = true; for (const B of this.bits) B.turn = wrapAngle(B.turn); } this.#write(1 - D.weight); return; } this.home = false;
    this.t += dt; const m = this.m, cat = L.cat; m.updateMatrixWorld(); b.copy(cat.pos).setY(cat.pos.y + 0.3); m.worldToLocal(b).sub(this.lo); const near = b.distanceTo(this.bits[0].mid) < 1.3; for (const B of this.bits) {
      const u = smooth(0, 3, this.t - B.late), s = this.t * 0.35 + B.ph; if (!u) continue; a.copy(B.to).multiplyScalar(u); a.x += Math.sin(s) * 0.03; a.y += Math.sin(s * 0.8 + 1) * 0.02; a.z += Math.cos(s * 0.9) * 0.03; a.sub(B.off); B.v.addScaledVector(a, dt * B.slow * u); if (near) { a.copy(B.mid).add(B.off).sub(b); const d = a.length(); if (d < 0.34) B.v.addScaledVector(a.divideScalar(d || 1), (0.34 - d) * 6 * dt); } B.v.multiplyScalar(Math.exp(-0.55 * dt)); B.off.addScaledVector(B.v, dt); if (B.off.y < 0.004 * u) { B.off.y = 0.004 * u; B.v.y = Math.abs(B.v.y) * 0.3; } B.off.clampLength(0, 0.5); B.turn += B.spin * u * dt;
    } this.#write(1);
  }
}

/** Things that stand somewhere: a bowl, two bags. `how` says how far up they are; whoever uses them may move them all the while */
class Lifts {
  constructor(level) { this.level = level; this.all = []; }
  add(get, how) { this.all.push({ get, how, home: new V(), was: new V(), q0: new Q(), q1: new Q(), k: this.all.length * 1.7 }); }
  update() {
    const D = this.level.drift, n = 1 - D.weight, t = this.level.time; for (const o of this.all) {
      const m = o.get(); if (!m || !m.visible) { o.m = null; continue; } const mine = o.m === m && m.position.distanceToSquared(o.was) < 1e-10; if (n < 0.001) { if (mine) { m.position.copy(o.home); m.quaternion.copy(o.q0); } o.m = null; continue; }
      if (!mine) { o.home.copy(m.position); o.q0.copy(m.quaternion); } o.m = m; const h = o.how(n, t * 0.5 + o.k); m.position.copy(o.home); m.position.y += h[0]; if (h[1]) { m.position.x += Math.sin(t * 0.21 + o.k) * 0.02 * n; m.quaternion.setFromEuler(E.set(Math.sin(t * 0.37 + o.k) * h[1] * n, Math.sin(t * 0.13 + o.k) * h[1] * 2 * n, Math.sin(t * 0.29 + o.k + 1) * h[1] * n)).multiply(o.q0); } o.was.copy(m.position);
    }
  }
}

export class Adrift {
  constructor(level) {
    this.level = level; const { crew, love } = level, bits = (this.bits = []), up = (this.lifts = new Lifts(level)), at = (o, p, yaw) => { o.m.position.copy(p); o.m.rotation.y = yaw; level.scene.add(o.m); return o; };
    // The slices of carrot on the bar with the four stools. The bits of onion lie on the board that the cook brings, so they come with it
    const p = place([-2, 9.7, -1.2], 'commons', 1.035); bits.push(at(new Bits(level, 'slices', 7, 0.34), p, p.yaw)); this.onion = () => { const w = crew.renzo?.wood; if (w) { bits.push(at(new Bits(level, 'crumbs', 46, 0.40), w.position, w.rotation.y)); this.onion = null; } };
    // The bowl of the one who eats at the long table goes up with him. The other one is Matti's, and nobody eats out of it
    up.add(() => crew.table1?.bowl, () => [crew.table1.f.rise]); up.add(() => level.farewell?.soup, (n, t) => [n * (0.09 + 0.02 * Math.sin(t)), 0.14]);
    up.add(() => (love?.four?.run || (love?.four?.set && love.four.set !== 'after') ? null : love?.four?.bowl?.m), (n, t) => (love.four.set ? [love.four.him.f.rise] : [n * (0.07 + 0.02 * Math.sin(t)), 0.16]));
    // The cook's knife, when he isn't holding it
    up.add(() => crew.renzo?.blade, (n, t) => [n * (0.10 + 0.02 * Math.sin(t)), 0.10]);
    // The two bags on the floor on which Noor sits
    for (const k of [0, 1]) up.add(() => love?.three?.sacks?.[k], (n, t) => [n * (k ? 0.045 : 0.022)]);
  }
  update(dt) { this.onion?.(); for (const o of this.bits) o.update(dt); this.lifts.update(); }
}
