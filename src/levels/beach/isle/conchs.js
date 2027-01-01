import * as THREE from 'three';
import { clamp, rng, smooth, TAU } from '../../../core/util.js';
import { conchGeo } from '../../../entities/shore.js';
import { photo } from '../../../photo/state.js';
import { scatterTiled } from '../../../world/plants.js';
import { SEA, profile } from '../layout.js';
import { coastAt, seaward } from '../island.js';
import { Spot, V, flat, piece, plain, rnd, roll } from './base.js';

// Wherever conch is cleaned there is a heap of empty shells, and they stay there for good. This one lies on the beach south of the power station. In about one conch in ten thousand there is a pearl. One of the loose shells rattles.

const tmp = new V(), up = new V(), low = new V(), q1 = new THREE.Quaternion(), Y = new V(0, 1, 0), X = -1990, LOOSE = 6, RAD = 0.085;
/** The outermost corners of the scanned shell, in millimeters, to lay it down on something. */
const three = (l, k) => Array.from({ length: l.length / 3 }, (_, i) => new V(l[i * 3] * k, l[i * 3 + 1] * k, l[i * 3 + 2] * k)), SCAN = three([25, 112, 115, 23, 2, -125, 103, -84, 43, -79, -38, 3, 0, 123, -45, 21, -30, 125, -50, 68, 34, 22, -108, -19, 88, -21, -29, -8, -63, 46, 108, -15, 75, 22, 127, 50, -41, 8, 62, 73, 22, -77, -1, 55, -108, 39, 56, 114, 56, -81, 59, 8, 134, 5, 1, 98, -84, 59, -6, -98, 38, 24, -109, 26, 126, 89, 18, 46, -114, 5, 116, -63, 8, 12, -116, -74, -36, -11, -74, -50, -2, 44, 12, -111, 1, 131, 9, 16, 129, 55], 0.001);
const cornersOf = (g) => { const p = g.attributes.position, l = []; for (let i = 0; i < p.count; i += 9) l.push(new V().fromBufferAttribute(p, i)); return l; };
/** The lowest corner of a shell that is turned by q. */
function lowest(C, q) { let y = 1e9; for (const c of C) { up.copy(c).applyQuaternion(q); if (up.y < y) { y = up.y; low.copy(up); } } return low; }
/** It tips over a little toward the side where its weight is, until it lies on three corners. */
function tip(C, q, k) { const v = lowest(C, q), l = Math.hypot(v.x, v.z); if (l > 1e-4) q.premultiply(q1.setFromAxisAngle(up.set(-v.z / l, 0, v.x / l), Math.min(0.5, (l / v.length()) * k))); }
function lie(C, R) { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 6, R() * 6, R() * 6)); for (let i = 0; i < 70; i++) tip(C, q, 0.5 * 0.94 ** i); return q; }

export class Conchs extends Spot {
  constructor(level) {
    // Above the reach of the waves, where the beach is still open sand
    let off = -10; for (let o = -4; o > -16; o -= 0.5) { const [x, z] = coastAt(X, 0, o); if (profile(o) > 1.9) { off = o; break; } } const [x, z] = coastAt(X, 0, off); super(level, 'conchs', x, z); const R = rng(15), H = level.heightAt, ph = level.physics, list = [];
    // One after the other they come to lie on what is there already
    const plain_ = conchGeo(5, { old: true, fine: 0.6 }), C = photo.on ? SCAN : cornersOf(plain_), tops = new Map(), cell = 0.04, key = (a, b) => Math.round(a / cell) + ',' + Math.round(b / cell), top = (a, b) => tops.get(key(a, b)) ?? H(a, b);
    for (let i = 0; i < 92; i++) { const base = i < 40, r = base ? 1 : i < 68 ? 0.74 : 0.5, s = R.range(0.82, 1.1), q = lie(C, R).premultiply(q1.setFromAxisAngle(Y, R() * TAU)); if (!base) q.premultiply(q1.setFromAxisAngle(up.set(R() - 0.5, 0, R() - 0.5).normalize(), R.range(0, 0.6))); const P = C.map((c) => c.clone().applyQuaternion(q).multiplyScalar(s)); let best = null;
      for (let j = 0; j < (base ? 1 : 9); j++) { const a = base ? i * 2.4 : R() * TAU, d = r * Math.sqrt(base ? (i + 0.5) / 40 : R()), px = x + Math.cos(a) * d * 1.2, pz = z + Math.sin(a) * d; let y = -1e9; for (const c of P) y = Math.max(y, (base ? H(px + c.x, pz + c.z) : top(px + c.x, pz + c.z)) - c.y); y -= base ? 0.014 : 0.06; if (!best || y < best.y) best = { px, pz, y }; }
      const { px, pz, y } = best; for (const c of P) for (const t of [0.4, 0.7, 1]) { const u = px + c.x * t, w = pz + c.z * t, h = y + Math.max(0.02, c.y) * (1.2 - 0.3 * t); if (c.y > -0.03) tops.set(key(u, w), Math.max(top(u, w), h)); } const e = new THREE.Euler().setFromQuaternion(q); list.push({ x: px, y, z: pz, s, rx: e.x, ry: e.y, rz: e.z }); }
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: THREE.DoubleSide }), old = []; for (const j of [0, 1]) { const g = scatterTiled(j ? conchGeo(9, { old: true, fine: 0.6 }) : plain_, mat, list.filter((_, i) => i % 2 === j), 12, { cast: true, receive: true }); level.scene.add(g); level.fade(g, 0, 110); old.push(g); } if (photo.on) photo.things.strew(level, 'conch', list, 24, old, { near: 12, to: 110, pale: 0.72 });
    for (const [r, h] of [[1.0, 0.13], [0.72, 0.26], [0.42, 0.38]]) { const c = ph.addCylinder({ x, z, r: r * 1.05, top: this.at.y + h, bottom: this.at.y - 0.3, tag: 'nocam' }); c.foot = 'hard'; }
    // The loose ones
    this.shells = Array.from({ length: LOOSE }, (_, i) => { const a = 0.5 + (i / LOOSE) * TAU + R.range(-0.25, 0.25), d = R.range(1.75, 2.9), g = new THREE.Group(), m = piece(conchGeo(20 + i, { size: 0.23, old: i % 3 > 0 }), mat, g); const K = photo.on ? SCAN.map((c) => c.clone().sub(up.set(0.01435, 0.0129, -0.00015)).multiplyScalar(0.23 / 0.2505)) : cornersOf(m.geometry); if (photo.on) photo.things.wear(level, 'conch', m, 0.23, { pale: [0.15, 0.45, 0.6][i % 3] }); level.scene.add(g); return { m: g, r: RAD, drag: 4.2, pos: new V(), v: new V(), home: [x + Math.cos(a) * d, z + Math.sin(a) * d], K, q0: lie(K, R).premultiply(q1.setFromAxisAngle(Y, R() * TAU)) }; }); this.#lay();
    const nacre = plain(0xffa9a4, 0.16, { envMap: level.env, envMapIntensity: 0.9, emissive: 0x4a1512, emissiveIntensity: 0.35 }); this.pearl = { m: piece(new THREE.SphereGeometry(0.013, 24, 16).scale(1, 0.86, 1.14), nacre, level.scene), r: 0.012, drag: 0.35, pos: new V(), v: new V(), on: false }; this.pearl.m.visible = false; this.marks = [{ pos: this.at.clone().setY(this.at.y + 0.6), label: 'A heap of conch shells' }];
  }
  get have() { return this.game.pockets.has('pearl'); }
  /** Back to where they lay, and the pearl is in another one. */
  #lay() { for (const s of this.shells) { const [x, z] = s.home; s.pos.set(x, this.level.heightAt(x, z) + RAD, z); s.v.set(0, 0, 0); s.low = true; s.m.quaternion.copy(s.q0); s.n = 0; s.calm = 0; } this.it = Math.floor(Math.random() * LOOSE); this.heard = false; }
  markers() { return this.pearl?.on ? [{ pos: this.pearl.pos, label: 'The pearl' }] : this.marks; }
  target(p) {
    const P = this.pearl; if (P.on) { const d = p.pos.distanceTo(P.pos); return d < 2.6 ? { pos: P.pos, label: 'Catch it', range: 2.6, weight: -2, pounce: true } : null; } if (this.rest > 0 || !p.grounded) return null;
    let best = null, bd = 1.15; for (const s of this.shells) { const d = flat(p.pos, s.pos); if (d < bd && Math.abs(p.pos.y - s.pos.y) < 0.6) { bd = d; best = s; } } return best ? { pos: best.pos, label: 'Bat the shell', range: 1.4, act: () => this.#bat(p, best) } : null;
  }
  #bat(p, s) {
    const A = this.game.audio, G = this.game, a = Math.atan2(s.pos.x - p.pos.x, s.pos.z - p.pos.z), it = this.shells[this.it] === s && !this.have; p.yaw = a; p.swat(); this.rest = 0.45; s.v.set(Math.sin(a) * rnd(2.6, 3.4), rnd(1.2, 1.7), Math.cos(a) * rnd(2.6, 3.4)); s.low = false; A.tone({ f: 340, f1: 250, t: 0.07, g: 0.14, type: 'triangle' }); A.hiss({ f0: 1300, f1: 700, t: 0.05, g: 0.09 });
    if (!s.n) { this.first = (this.first || 0) + 1; if (this.first <= 4 && !this.full) this.earn(1, ['Hollow', 'Nobody home', 'Empty as well', 'It rolls a little'][this.first - 1], s.pos); } s.n++;
    if (it) { for (let i = 0; i < 5; i++) A.tone({ f: 2700 + Math.random() * 500, f1: 2300, t: 0.035, g: 0.075 - i * 0.011, type: 'triangle', delay: 0.10 + i * 0.075 + Math.random() * 0.02 }); if (!this.heard) { this.heard = true; this.level.later(0.7, () => G.hud.hint('This one rattles', 3)); } if (s.n >= 3) this.level.later(0.45, () => this.#out(s)); }
  }
  /** It comes out, and the beach is steep. */
  #out(s) { const P = this.pearl, [sx, sz] = seaward(s.pos.x, s.pos.z); if (P.on || this.have) return; P.on = true; P.m.visible = true; P.pos.copy(s.pos).setY(s.pos.y + 0.05); P.v.set(sx * 1.1 + rnd(-0.3, 0.3), 1.6, sz * 1.1 + rnd(-0.3, 0.3)); P.low = false; P.t = 0; P.wet = 0; this.game.audio.tone({ f: 2400, f1: 3300, t: 0.12, g: 0.09, wet: 1 }); this.game.particles.sparkle(P.pos, 14, [2.6, 1.3, 1.3], 0.5); this.game.hud.hint('Something pink, and it is rolling down to the sea!', 4); }
  #caught(p) {
    const P = this.pearl, G = this.game; P.on = false; P.m.visible = false; G.particles.sparkle(P.pos, 24, [2.6, 1.4, 1.4], 0.6); p.happy = 4; this.earn(8, 'One in ten thousand', P.pos); this.level.later(0.5, () => G.found({ icon: 'pearl', title: 'A pink pearl', text: 'Out of an old conch shell. Only about one in ten thousand has one.', then: () => G.keep('pearl') }));
  }
  update(dt) {
    this.rest -= dt; const d = this.far, p = this.cat, P = this.pearl, L = this.level, G = this.game, T = L.time; for (const s of this.shells) s.m.visible = d < 90; if (d > 90) { if (P.on) { P.on = false; P.m.visible = false; } if (this.shells.some((s) => s.n)) this.#lay(); return; } this.greet(8, 'Empty conch shells, more than anybody could count'); if (!this.have && !P.on && d < 9) G.audio.hark(smooth(5, 9, d)); /* one of them rattles */
    for (const s of this.shells) { const w = L.tide.surf(s.pos.x, s.pos.z, L.heightAt(s.pos.x, s.pos.z) - SEA) + SEA; if (w > s.pos.y + 0.05) { const [sx, sz] = seaward(s.pos.x, s.pos.z); s.v.x -= sx * 5 * dt; s.v.z -= sz * 5 * dt; } const hit = roll(s, dt, L, { cat: p, push: 0.9 }); if (hit > 0.9) { G.audio.tone({ f: 300 + Math.random() * 80, f1: 220, t: 0.06, g: 0.05 * Math.min(2, hit), type: 'triangle' }); } if (Math.hypot(s.pos.x - this.at.x, s.pos.z - this.at.z) > 16) { const [x, z] = s.home; if (flat(s.pos, p.pos) > 6) { s.pos.set(x, L.heightAt(x, z) + RAD, z); s.v.set(0, 0, 0); } } if (s.low && s.v.lengthSq() < 0.5) { if (s.calm < 1.6) tip(s.K, s.m.quaternion, Math.min(0.4, dt * 9) * Math.exp(-2.2 * s.calm)); s.calm += dt; } else s.calm = 0; s.m.position.copy(s.pos); s.m.position.y -= RAD + lowest(s.K, s.m.quaternion).y + 0.006; }
    if (!P.on || G.state !== 'play') return; P.t += dt; const [sx, sz] = seaward(P.pos.x, P.pos.z), ground = L.heightAt(P.pos.x, P.pos.z), w = L.tide.surf(P.pos.x, P.pos.z, ground - SEA) + SEA;
    if (P.wet > 0) { P.wet -= dt; if (P.wet <= 0) { // The next wave brings it up the beach again
      const [bx, bz] = coastAt(P.pos.x, P.pos.z, L.tide.edge - 1.2); P.pos.set(bx, Math.max(L.heightAt(bx, bz), w) + 0.03, bz); P.v.set(-sx * 1.4, 0.6, -sz * 1.4); P.low = false; P.t = 0; P.m.visible = true; G.particles.sparkle(P.pos, 12, [2.6, 1.3, 1.3], 0.5); G.audio.tone({ f: 2400, f1: 3300, t: 0.12, g: 0.08, wet: 1 }); } P.m.position.copy(P.pos); return; }
    // Down the slope, faster and faster, but not as fast as a cat
    const s = P.v.x * sx + P.v.z * sz, want = 1.9 + 0.35 * Math.sin(T * 2.3); if (P.low) { const k = clamp(want - s, -4, 4) * 1.7 * dt, c = -(P.v.x * sz - P.v.z * sx); P.v.x += sx * k + sz * 0.5 * Math.sin(T * 1.7) * dt; P.v.z += sz * k - sx * 0.5 * Math.sin(T * 1.7) * dt; } roll(P, dt, L); P.m.position.copy(P.pos); if ((P.glint = (P.glint || 0) - dt) < 0) { P.glint = 0.13; G.particles.sparkle(P.pos, 1, [2.6, 1.5, 1.5], 0.25); }
    const near = flat(p.pos, P.pos); if (P.t > 0.35 && Math.abs(p.pos.y - P.pos.y) < 0.55 && (near < 0.32 || ((p.lunging || p.swatT > 0) && p.front(tmp, 0.25).distanceTo(P.pos) < 0.5))) { this.#caught(p); return; }
    if (w > P.pos.y + 0.03 || ground - SEA < L.tide.y - 0.1 || P.t > 25) { P.wet = rnd(4.5, 6); P.m.visible = false; P.v.set(0, 0, 0); G.particles.splash?.(P.pos, 5); if (!this.sea) { this.sea = true; G.hud.hint('The sea has it, so wait for the next big wave', 5); } }
  }
}
