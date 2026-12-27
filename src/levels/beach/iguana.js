import * as THREE from 'three';
import { clamp, dampAngle, lerp, smooth, wrapAngle } from '../../core/util.js';
import { CAT_SCALE } from '../../entities/catModel.js';
import { Iguana, nod } from '../../entities/iguana.js';
import { Toy } from '../toy.js';
import { KIND } from './grown.js';
import { boulder, solidify } from './nature.js';
import { site } from './sites.js';
import { holeGeo } from './wild.js';

// The rock iguana on Little Bluff. It lies in the sun on a big stone, with its burrow under it, and prickly pears grow around. It goes down its hole when the cat comes too close or runs.
// They like the red fruit, and cannot get at those higher up. The cat can: she bats one down, carries it to the stone and keeps away while it eats. The next time she may stay a little nearer, and after the third fruit it comes with her.
// Its body and how it rides on her back: entities/iguana.js.

const V = THREE.Vector3, tmp = new V(), rnd = (a, b) => a + (b - a) * Math.random(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** The stones: x and z from the middle, size, shape, how flat, how deep in the ground. It lies on the first one. */
const ROCKS = [[0, 0, 0.98, 104, 0.44, 0.07], [-1.18, 0.62, 0.50, 111, 0.72, 0.10], [0.92, -1.02, 0.36, 113, 0.66, 0.08], [-0.62, 1.18, 0.21, 117, 0.75, 0.05]];
/** By how much of her fruit it has had: how near she may come slowly, and how near when she runs. */
const SHY = [[2.7, 6.5], [1.35, 4], [0.45, 1.8], [0, 0]], CELL = 0.04, HALF = 2.2, NEAR = 2.6;

/** The fruit: as long as a thumb, dark red, with a dent at the end where the flower was. It stands on y = 0 and grows upward. */
function fruitGeo() {
  const row = [[0.0001, 0], [0.0075, 0.002], [0.0125, 0.012], [0.0165, 0.026], [0.0172, 0.038], [0.0150, 0.049], [0.0128, 0.054], [0.0105, 0.055], [0.0070, 0.0505], [0.0001, 0.049]], g = new THREE.LatheGeometry(row.map(([x, y]) => new THREE.Vector2(x, y)), 18), A = g.attributes.position, c = []; for (let i = 0; i < A.count; i++) { const y = A.getY(i) / 0.055, r = Math.hypot(A.getX(i), A.getZ(i)), cup = y > 0.86 && r < 0.0095, a = Math.atan2(A.getX(i), A.getZ(i)), side = 0.85 + 0.3 * Math.sin(a + 1); c.push(...(cup ? [0.20, 0.075, 0.03] : [lerp(0.20, 0.36, smooth(0.05, 0.6, y)) * side, lerp(0.075, 0.012, smooth(0, 0.35, y)), lerp(0.03, 0.045, y)])); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g;
}

export class RockIguana extends Toy {
  constructor(level) {
    super(level, 'iguana'); const G = this.game, s = site('iguana'); this.c = new V(s.x, level.heightAt(s.x, s.z), s.z); this.s = s; this.#rocks(); this.won = !!G.pockets?.has('iguana'); this.n = this.won ? 3 : G.noted?.('ig2') ? 2 : G.noted?.('ig1') ? 1 : 0;
    this.ig = G.iguana ||= new Iguana(G); this.state = 'sun'; this.t = 0; this.still = 0; this.rest = 0; this.told = 0; this.fruit = []; this.how = {}; this.#place(this.home, this.lie);
  }
  /** Stones, how high they are at every place, and the burrow under the big one. */
  #rocks() {
    const { level, c } = this, H = level.terrain.heightAt, P = [], I = [], p = new V(), N = (this.N = Math.round((HALF * 2) / CELL) + 1), top = (this.top = new Float32Array(N * N).fill(-1e9)), fine = { low: 7, medium: 11 }[this.game.settings.quality] || 18;
    ROCKS.forEach(([dx, dz, r, seed, low, deep], i) => { const g = boulder(seed, { fine: i ? Math.ceil(fine * 0.7) : fine, cuts: 9, flat: low }), x = c.x + dx, z = c.z + dz, m = new THREE.Mesh(g, level.stone), A = g.attributes.position, base = P.length / 3; m.position.set(x, H(x, z) + r * low * 0.30 - deep, z); m.rotation.y = i * 1.9 + 0.7; m.scale.set(r * 1.12, r, r * 0.95); m.castShadow = m.receiveShadow = true; m.updateMatrixWorld(); level.scene.add(m); level.fade(m, 0, 260); for (let k = 0; k < A.count; k++) { p.fromBufferAttribute(A, k).applyMatrix4(m.matrixWorld); P.push(p.x, p.y, p.z); } for (const k of g.index.array) I.push(base + k); });
    solidify(level.physics, H, P, I, 0.16); const x0 = c.x - HALF, z0 = c.z - HALF; for (let t = 0; t < I.length; t += 3) { const [a, b, d] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], D = (P[b + 2] - P[d + 2]) * (P[a] - P[d]) + (P[d] - P[b]) * (P[a + 2] - P[d + 2]); if (Math.abs(D) < 1e-9) continue; const lo = (k, o) => Math.max(0, Math.ceil((Math.min(P[a + k], P[b + k], P[d + k]) - o) / CELL)), hi = (k, o) => Math.min(N - 1, Math.floor((Math.max(P[a + k], P[b + k], P[d + k]) - o) / CELL)); for (let j = lo(2, z0); j <= hi(2, z0); j++) for (let i = lo(0, x0); i <= hi(0, x0); i++) { const x = x0 + i * CELL, z = z0 + j * CELL, u = ((P[b + 2] - P[d + 2]) * (x - P[d]) + (P[d] - P[b]) * (z - P[d + 2])) / D, v = ((P[d + 2] - P[a + 2]) * (x - P[d]) + (P[a] - P[d]) * (z - P[d + 2])) / D, w = 1 - u - v; if (u < -1e-4 || v < -1e-4 || w < -1e-4) continue; const k = j * N + i; top[k] = Math.max(top[k], u * P[a + 1] + v * P[b + 1] + w * P[d + 1]); } }
    this.floor = (x, z) => { const h = H(x, z), a = (x - x0) / CELL, b = (z - z0) / CELL, i = Math.floor(a), j = Math.floor(b); if (i < 0 || j < 0 || i >= N - 1 || j >= N - 1) return h; const u = a - i, v = b - j, q = (k) => Math.max(top[k], h), k = j * N + i; return lerp(lerp(q(k), q(k + 1), u), lerp(q(k + N), q(k + N + 1), u), v); };
    // The flattest place high up on the big stone, and which way it lies there: broadside to the path
    let best = -1e9; for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++) { const x = c.x + i * 0.06, z = c.z + j * 0.06, h = this.floor(x, z), e = 0.11, bump = Math.abs(this.floor(x + e, z) - h) + Math.abs(this.floor(x - e, z) - h) + Math.abs(this.floor(x, z + e) - h) + Math.abs(this.floor(x, z - e) - h), s = h - c.y - bump * 1.6 - Math.hypot(i, j) * 0.004; if (s > best) { best = s; this.home = new V(x, h, z); } } this.lie = 0.5;
    // The burrow: where the big stone ends, on the side away from the path
    const a = 0.85, sn = Math.sin(a), cs = Math.cos(a); let r = 0.25; while (r < 1.6 && this.floor(c.x + sn * r, c.z + cs * r) - H(c.x + sn * r, c.z + cs * r) > 0.05) r += 0.02; const at = (q) => new V(c.x + sn * q, H(c.x + sn * q, c.z + cs * q), c.z + cs * q); this.mouth = at(r + 0.10); this.deep = at(r - 0.34); this.deep.y = this.mouth.y - 0.13; this.out = a; this.front = at(r + 0.42);
    const hole = new THREE.Mesh(holeGeo(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: true })), e = 0.1, h = at(r - 0.05); hole.position.copy(h); hole.position.y += 0.012; hole.quaternion.setFromUnitVectors(new V(0, 1, 0), tmp.set(H(h.x - e, h.z) - H(h.x + e, h.z), 2 * e, H(h.x, h.z - e) - H(h.x, h.z + e)).normalize()); hole.rotateY(a); hole.scale.set(1.5, 1, 1.05); level.scene.add(hole); level.fade(hole, 0, 60);
  }
  /** Fruit on the pads, out at the edges where she can reach it. The cactus is drawn by flora.js: this looks at its shape. */
  #grow() {
    const { level, s } = this, H = level.heightAt.bind(level), sets = level.flora?.sets || [], mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }), geo = fruitGeo(), p = new V(); this.ripe = true;
    for (const [dx, dz, j, size, ry] of s.pears) {
      const g = sets.find((k) => k.kind === KIND.pear + j && !k.from)?.geo, A = g?.attributes.position, x = s.x + dx, z = s.z + dz, y = H(x, z) - 0.07 * size, to = Math.atan2(-dx, -dz), here = []; if (!A) continue; const sn = Math.sin(ry), cs = Math.cos(ry);
      for (const turn of [0, 1.5, -1.5]) { let best = null, bs = 0; for (let i = 0; i < A.count; i++) { p.fromBufferAttribute(A, i).multiplyScalar(size); if (p.y < 0.30 || p.y > 0.52) continue; const X = p.x * cs + p.z * sn, Z = p.z * cs - p.x * sn, r = Math.hypot(X, Z), near = Math.cos(Math.atan2(X, Z) - to - turn), k = r * (0.4 + near) + p.y * 0.25; if (k > bs && r > 0.08 && !here.some((o) => Math.hypot(o[0] - X, o[1] - p.y, o[2] - Z) < 0.12)) { bs = k; best = [X, p.y, Z]; } } if (best) here.push(best); }
      for (const [X, Y, Z] of here) { const m = new THREE.Mesh(geo, mat), r = Math.hypot(X, Z), up = new V((X / r) * 0.75, 0.75, (Z / r) * 0.75).normalize(); m.castShadow = m.receiveShadow = true; m.quaternion.setFromUnitVectors(new V(0, 1, 0), up); m.position.set(x + X, y + Y, z + Z).addScaledVector(up, -0.006); level.scene.add(m); this.fruit.push({ m, pos: m.position, state: 'pad', at: m.position.clone(), turn: m.quaternion.clone(), v: new V(), away: Math.atan2(X, Z), t: 0 }); }
    }
  }
  /** Bats it off the cactus: it falls and rolls a little way. */
  #bat(f, p) { p.yaw = Math.atan2(f.pos.x - p.pos.x, f.pos.z - p.pos.z); p.swat(); f.state = 'hit'; f.t = 0.12; this.batted = (this.batted || 0) + 1; if (this.batted < 4 && this.n < 3) this.earn(1, 'A ripe one', f.pos); }
  #take(f, p) { if (p.model.held) return; p.yaw = Math.atan2(f.pos.x - p.pos.x, f.pos.z - p.pos.z); f.state = 'mouth'; this.has = f; this.level.scene.remove(f.m); p.model.carry(f.m); f.m.scale.setScalar(1 / CAT_SCALE); f.m.rotation.set(0, 0, Math.PI / 2); f.m.position.x += 0.02; this.game.audio.hiss({ f0: 1500, f1: 700, t: 0.12, g: 0.05 }); if (!this.said1) { this.said1 = true; this.game.hud.hint(this.n < 3 ? 'It smells sweet. Not to you' : 'Still not for cats', 3.5); } }
  #drop(f, p) { p.model.carry(null); this.has = null; f.m.scale.setScalar(1); this.level.scene.add(f.m); p.model.noseWorld(f.pos); f.m.quaternion.setFromAxisAngle(tmp.set(1, 0, 0), Math.PI / 2); f.state = 'fall'; f.v.set(Math.sin(p.yaw) * 0.25, 0, Math.cos(p.yaw) * 0.25); f.mine = true; }
  #back(f) { if (f.state === 'mouth') { this.cat.model.carry(null); this.level.scene.add(f.m); this.has = null; } f.m.scale.setScalar(1); f.pos.copy(f.at); f.m.quaternion.copy(f.turn); f.state = 'pad'; f.mine = false; }
  #fruits(dt, d) {
    for (const f of this.fruit) {
      if (f.state === 'hit' && (f.t -= dt) <= 0) { f.state = 'fall'; f.v.set(Math.sin(f.away) * rnd(0.5, 0.8), rnd(0.3, 0.6), Math.cos(f.away) * rnd(0.5, 0.8)); this.game.audio.rustle(0.05); }
      if (f.state === 'fall') { f.v.y -= 9.8 * dt; f.pos.addScaledVector(f.v, dt); const [x, , z] = f.pos.toArray(), F = this.floor, g = F(x, z) + 0.016, sx = (F(x + 0.06, z) - F(x - 0.06, z)) / 0.12, sz = (F(x, z + 0.06) - F(x, z - 0.06)) / 0.12, steep = Math.hypot(sx, sz) > 0.32; f.m.rotateX(dt * Math.hypot(f.v.x, f.v.z) * 14); if (f.pos.y < g) { f.pos.y = g; if (f.v.y < -0.9) this.game.audio.tone({ f: 210, f1: 120, t: 0.06, g: 0.05 }); f.v.y = f.v.y < -0.8 ? f.v.y * -0.25 : 0; const k = Math.exp(-5 * dt); f.v.x *= k; f.v.z *= k; if (steep) { const q = 6 / Math.max(1, Math.hypot(sx, sz)); f.v.x -= sx * q * dt; f.v.z -= sz * q * dt; } else if (Math.hypot(f.v.x, f.v.z) < 0.06 && !f.v.y) { /* it stays on level ground, and rolls off a stone */ f.state = 'ground'; tmp.set(0, 1, 0).applyQuaternion(f.m.quaternion); f.lay = Math.atan2(tmp.x, tmp.z); f.m.quaternion.setFromUnitVectors(tmp.set(0, 1, 0), new V(Math.sin(f.lay), 0.05, Math.cos(f.lay)).normalize()); } } }
      if (f.state === 'mouth' && d > 45) this.#back(f); if ((f.state === 'gone' || f.state === 'ground') && d > 60) this.#back(f);
    }
  }
  target(p) {
    if (p.host || flat(p.pos, this.c) > 9) return null; if (this.has) return flat(p.pos, this.c) < NEAR + 0.6 ? { pos: tmp.copy(p.pos).setY(p.pos.y + 0.2).clone(), label: 'Put the fruit down', range: 1, act: () => this.#drop(this.has, p) } : null; if (p.model.held) return null;
    let best = null, bs = 1.25; for (const f of this.fruit) { if (f.state !== 'pad' && f.state !== 'ground' || f === this.eats) continue; const d = flat(f.pos, p.pos); if (d < bs && f.pos.y - p.pos.y < 0.95) { bs = d; best = f; } } if (!best) return null; const pad = best.state === 'pad'; return { pos: best.pos, label: pad ? 'Bat at the fruit' : 'Pick up the fruit', range: 1.3, act: () => (pad ? this.#bat(best, p) : this.#take(best, p)) };
  }
  markers() { const d = flat(this.cat.pos, this.c), I = this.ig; return this.activity && !I.on && d < 500 ? [{ pos: tmp.copy(I.group.visible ? I.pos : this.mouth).setY(this.c.y + 0.9).clone(), label: 'A rock iguana' }] : []; }

  #place(at, yaw) { const I = this.ig; I.pos.copy(at); I.yaw = yaw; I.v = 0; }
  #go(state) { this.state = state; this.t = 0; }
  /** Does she frighten it? */
  #scared(p, d) { const [slow, fast] = SHY[this.n]; return p.host ? d < slow : d < (p.speed > 2.4 ? fast : p.pose === 'stalk' ? slow * 0.75 : slow); }
  /** Moves it toward q over stones and all. True when it is there. */
  #walk(q, v, dt) { const I = this.ig, P = I.pos, d = Math.hypot(q.x - P.x, q.z - P.z); if (d < 0.03) { I.v *= Math.exp(-9 * dt); return true; } const to = Math.atan2(q.x - P.x, q.z - P.z), off = Math.abs(wrapAngle(to - I.yaw)), k = clamp(1.3 - off * 0.8, 0.12, 1); I.yaw = dampAngle(I.yaw, to, 12, dt); I.v += (v * k - I.v) * (1 - Math.exp(-12 * dt)); const s = Math.min(I.v * dt, d); P.x += ((q.x - P.x) / d) * s; P.z += ((q.z - P.z) / d) * s; return false; }

  update(dt) {
    const p = this.cat, I = this.ig, G = this.game, c = this.c, far = flat(p.pos, c); if (far > 75) { if (this.has) this.#back(this.has); if (!I.on && I.mode === 'free') I.group.visible = false; return; } if (!this.ripe && this.level.flora?.sets.length) this.#grow(); this.#fruits(dt, far);
    if (this.state === 'join') { if (I.mode === 'ride' && G.state === 'play') { this.#go('sun'); this.#won(); } return; } if (I.on || I.mode !== 'free' || G.state === 'title' || G.state === 'choose') { this.away = true; return; } if (this.away) { this.away = false; this.#go('sun'); this.#place(this.home, this.lie); }
    const h = this.how, d = flat(p.pos, I.pos), play = G.state === 'play', calm = this.n > 2, n = this.n; this.t += dt; h.v = h.flat = h.gape = h.curl = h.cling = h.bend = 0; h.doze = false; h.nod = 0; h.look = 0; h.tilt = 0.1; if (I.nodT >= 0 && (I.nodT += dt) > 2.2) I.nodT = -1; this.rest -= dt;
    const see = d < 9, to = Math.atan2(p.pos.x - I.pos.x, p.pos.z - I.pos.z), side = wrapAngle(to - I.yaw); if (see) h.look = clamp(side / 1.05, -1.1, 1.1); const scared = !calm && this.#scared(p, d), hide = () => { this.#go('flee'); this.eats = null; };
    if (play && far < 13 && !this.seen && !this.won) { this.seen = true; this.earn(2, 'A rock iguana', I.pos); G.hud.hint('There is a rock iguana on the big stone. It has seen you too', 5); }
    switch (this.state) {
      case 'sun': { h.flat = far > 9 || calm ? 1 : smooth(6, 9, d); h.tilt = d < 7 && !calm ? 0.5 : 0.05; h.curl = 0.5; h.doze = h.flat > 0.9 && this.t % 23 > 9 && I.nodT < 0; I.yaw = dampAngle(I.yaw, this.lie, 2, dt); I.v *= Math.exp(-8 * dt); this.#walk(this.home, 0.4, dt); if (scared) { hide(); if (!this.told1) { this.told1 = true; G.hud.hint('It has gone down its hole. You came too close, or too fast', 5); } break; }
        if (play && far < 12 && !p.host && (this.bowT = (this.bowT ?? 4) - dt) < 0) { this.bowT = rnd(9, 20); I.bow(); } if (play && G.input.hit('meow') && far < 14) this.bowT = 0.6;
        const f = calm ? null : this.fruit.find((q) => q.state === 'ground' && flat(q.pos, c) < NEAR + 0.6); if (f && this.t > 1.2) { const q = flat(p.pos, f.pos), ok = q > SHY[n][0] + 0.15 && p.speed < 2.4; this.still = ok ? this.still + dt : 0; if (this.still > 1.3) { this.eats = f; this.#go('come'); } else if (!ok && q < 4 && play && p.speed < 0.3 && (this.warn = (this.warn ?? 3) - dt) < 0) { this.warn = 25; G.hud.hint('It will not come down while you stand so near', 4.5); } } break; }
      case 'come': { const f = this.eats; if (scared) { hide(); break; } if (this.t <= dt * 1.5) this.stop = this.#beside(f); const slow = 0.5 + 0.35 * n, at = this.#walk(this.stop, this.t % 2.6 < 1.7 ? slow : 0.02, dt); h.tilt = 0.25; if (at || this.t > 9) this.#go('eat'); break; }
      case 'eat': { const f = this.eats, bite = this.t * 1.15, k = bite % 1, i = Math.floor(bite); if (scared) { hide(); break; } I.v = 0; I.yaw = dampAngle(I.yaw, Math.atan2(f.pos.x - I.pos.x, f.pos.z - I.pos.z), 6, dt); h.look = 0; h.tilt = -1.05; const down = smooth(0, 0.35, k) * smooth(0.95, 0.55, k); h.nod = down * 0.45; h.gape = k < 0.4 ? smooth(0, 0.25, k) : 0.35 * Math.max(0, Math.sin(k * 26)) * smooth(1, 0.6, k); if (i !== this.bite) { this.bite = i; if (i > 0 && far < 14) { G.audio.hiss({ f0: 1300, f1: 600, t: 0.05, g: 0.05 }); G.audio.hiss({ f0: 900, f1: 500, t: 0.05, g: 0.035, delay: 0.14 }); } f.m.scale.setScalar(Math.max(0.05, 1 - i * 0.19)); } if (i >= 5) { f.m.scale.setScalar(1); f.state = 'gone'; this.level.scene.remove(f.m); f.gone = true; this.eats = null; this.bite = -1; this.still = 0; this.#fed(I); } break; }
      case 'home': { h.tilt = 0.15; if (scared) { hide(); break; } if (this.#walk(this.home, 0.7 + n * 0.1, dt)) this.#go('sun'); break; }
      case 'wait': { // It has made up its mind, and waits for her
        I.v = 0; I.yaw = dampAngle(I.yaw, to, 3, dt); h.look = clamp(side / 1.05, -1, 1); h.tilt = 0.55; if (this.t > 1.2 && !this.bowed) { this.bowed = true; I.bow(); } if (this.t > 3.6 && d < 2.2 && p.grounded && !p.host && p.speed < 1.5 && !p.model.held && play) { this.#go('join'); I.follow(); return; } if (this.t > 9 && d > 3.5) { this.#go('patient'); } break; }
      case 'patient': { if (this.#walk(this.home, 0.7, dt)) { I.yaw = dampAngle(I.yaw, to, 3, dt); h.tilt = 0.4; if (d < 2.2) { this.bowed = false; this.#go('wait'); } } break; }
      case 'flee': { const q = this.t > 4 || flat(I.pos, this.front) < 0.12 || this.past ? this.mouth : this.front; if (q === this.mouth) this.past = true; h.tilt = 0; if (this.#walk(q, 5.5, dt) && q === this.mouth) { this.past = false; this.#go('in'); } break; }
      case 'in': { I.yaw = dampAngle(I.yaw, this.out + Math.PI, 14, dt); const u = clamp(this.t / 0.35); I.pos.lerpVectors(this.mouth, this.deep, u); h.v = 1.5 * (1 - u); if (u >= 1) { this.#go('under'); I.group.visible = false; } this.#show(dt, h, u); return; }
      case 'under': { I.group.visible = false; I.pos.copy(this.deep); if (this.t > 5 && far > SHY[n][0] + 0.9 && p.speed < 3) { I.yaw = this.out; this.#go('peek'); } return; }
      case 'peek': { const u = smooth(0, 0.6, this.t) * 0.9; I.yaw = this.out; I.pos.lerpVectors(this.deep, this.mouth, u); h.look = clamp(wrapAngle(to - this.out) / 1.05, -1, 1); h.tilt = 0.45; h.gape = !n && far < 4 ? 0.8 : 0; if (far < SHY[n][0] + 0.4 || p.speed > 2.4 && far < SHY[n][1]) { this.t = Math.min(this.t, 0.6); if ((this.rest = Math.max(this.rest, 0)) === 0) { this.#go('under'); this.rest = 1; return; } } if (this.t > 2.6) this.#go('climb'); this.#show(dt, h, 1 - u); return; }
      case 'climb': { if (this.t < 0.6) { I.pos.lerpVectors(this.deep, this.mouth, 0.9 + 0.1 * (this.t / 0.6)); h.v = 0.5; this.#show(dt, h, 0.1 * (1 - this.t / 0.6)); return; } if (scared) { hide(); break; } if (!this.past && this.#walk(this.front, 0.8, dt)) this.past = true; if (this.past && this.#walk(this.home, 0.9, dt)) { this.past = false; this.#go('sun'); } h.tilt = 0.2; break; }
    }
    h.v = Math.max(h.v, I.v); I.pos.y += (this.floor(I.pos.x, I.pos.z) - I.pos.y) * (1 - Math.exp(-24 * dt)); if (I.nodT >= 0) h.nod = I.nodT > 0 ? nod(I.nodT) : 0; I.stand(dt, h, this.floor);
  }
  /** Where it stands to eat: on the same ground as the fruit, and not up on a stone next to it. */
  #beside(f) { const I = this.ig, a0 = Math.atan2(I.pos.x - f.pos.x, I.pos.z - f.pos.z); let best = null, bs = 1e9; for (let i = 0; i < 12; i++) { const a = a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.52, x = f.pos.x + Math.sin(a) * 0.108, z = f.pos.z + Math.cos(a) * 0.108, h = [0, 0.09].reduce((m, q) => Math.max(m, Math.abs(this.floor(x + Math.sin(a) * q, z + Math.cos(a) * q) - f.pos.y + 0.016)), 0), s = Math.max(0, h - 0.03) * 20 + Math.abs(a - a0) * 0.1; if (s < bs) { bs = s; best = new V(x, 0, z); } } return best; }
  /** Half in its hole, u says how far. */
  #show(dt, h, u) { const I = this.ig, y = I.pos.y; I.stand(dt, h, (x, z) => y); I.group.rotateX(u * 0.35); }
  /** It has eaten one up. */
  #fed(I) {
    const G = this.game, n = ++this.n; this.earn([0, 3, 4, 6][n], ['', 'It ate all of it', 'It licks its lips', 'It has decided about you'][n], I.pos); G.audio.gain(n + 1); if (n < 3) { G.note('ig' + n); this.#go('home'); this.level.later(1.2, () => G.state === 'play' && G.hud.hint(n === 1 ? 'It has eaten all of it. There is more on the cactus' : 'It hardly minds you now', 4.5)); } else { this.bowed = false; this.#go('wait'); }
  }
  #won() {
    const G = this.game, k = this.activity; this.won = true; G.audio.fanfare(); if (k) k.told = true;
    G.found({ icon: 'iguana', title: 'A rock iguana is coming with you!', text: 'These iguanas live on the Turks and Caicos Islands and nowhere else. This one has decided that a cat is a warm stone that walks. It rides on your back, and when you rest in the sun it climbs down and lies next to you. Press M and it nods.', then: () => { G.keep('iguana'); this.level.later(2.5, () => G.hud.hint('On the pause screen you can choose who comes along', 4.5)); } });
  }
}
