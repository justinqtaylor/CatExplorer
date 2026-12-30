import * as THREE from 'three';
import { clamp, damp, dampAngle, noise2, rng, smooth, TAU } from '../../core/util.js';
import { makeHen } from '../../entities/animals.js';
import { makeChick } from '../../entities/babies.js';
import { Toy } from '../toy.js';
import { Hermits } from './hermits.js';
import { Spelled } from '../spells.js';
import { STAIR } from './town/hideaway.js';

// In front of Pirates Hideaway: a hen with five chicks lives in the hollow of the hedge by the foot of the green stair, and in the shade under its landing the hermit crabs gather.
// All places are in the frame of the house, see town/hideaway.js. The hollow itself is cut out in nature.js.

const V = THREE.Vector3, tmp = new V(), aims = new V(), rnd = (a, b) => a + (b - a) * Math.random(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), toward = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);

export const YARD_ACTIVITIES = [{ id: 'yard', name: 'The yard of Pirates Hideaway', hint: 'By the foot of the green stair. Look low down, and take your time', cap: 14, again: true }];

/** Where the hen walks: out of the hollow, and along the front of the house. She only ever goes from one place to the next. */
const WAY = [[0.48, 4.5], [0.74, 3.8], [-0.2, 3.76], [-0.9, 3.4], [-2.3, 3.5], [-4.0, 3.05], [-5.4, 3.5]];
/** Now and then they all go up the first steps of the green stair. The way there leads round to its foot and then up to the third step, where she stands across it. ABOUT: where the chicks stand meanwhile, step and z. */
const { foot: FOOT, g: DEEP, z1: SIDE, z2: EDGE, low: LOW } = STAIR, RISE = STAIR.y / LOW, step = (n) => FOOT + DEEP * (n - 0.5) - 0.02, UP = [[0.02, 3.68], [0.08, 2.9], [step(1), 2.9], [step(2), 2.88], [step(3), 2.72]], ABOUT = [[2, 2.6], [3, 3.1], [2, 3.0], [1, 2.75], [4, 2.98]];
/** In the hollow: where the chicks lie, and the place that is left for a cat. */
const NEST = [[0.27, 4.36], [0.4, 4.27], [0.58, 4.28], [0.68, 4.42], [0.34, 4.56]], BED = [1.0, 4.44], MOUTH = [0.8, 4.18];
/** Around a cat that lies still: to the side, to the front, how high. One of them always climbs up. */
const WARM = [[0.21, 0.1, 0], [-0.21, 0.06, 0], [0.12, 0.33, 0], [-0.1, 0.34, 0], [0.01, -0.07, 0.235]];

class Brood extends Toy {
  exit = 'Climb out';
  constructor(level, k, birds) {
    super(level, 'yard'); this.k = k; this.birds = birds; const at = ([x, z]) => { const w = k.world(x, 0, z); w.y = level.heightAt(w.x, w.z); return w; }; this.way = WAY.map(at); this.nest = NEST.map(at); this.up = UP.map(at); this.about = ABOUT.map(([n, z]) => at([step(n), z])); this.base = k.world(0, 0, 0).y; this.sin = Math.sin(k.yaw); this.cos = Math.cos(k.yaw); this.bed = at(BED); this.mouth = at(MOUTH); this.mouth.y += 0.25; this.out = k.yaw + Math.PI; this.t = 0; this.last = -99; this.told = 0;
    this.view = { yaw: this.out - 0.25, pitch: 0.2, look: this.mouth.clone(), dist: 1.75 }; const hen = (this.hen = Object.assign(makeHen(3), { pos: this.way[0].clone(), yaw: this.out + 0.2, v: 0, sit: 1, i: 0, goal: 0, mode: 'in', t: rnd(20, 40), out: 0, ph: 0, peck: 0 })); level.scene.add(hen.group);
    this.chicks = this.nest.map((q, i) => { const c = Object.assign(makeChick([5, 5, 6, 0, 5][i]), { pos: q.clone(), yaw: this.out + rnd(-0.8, 0.8), v: 0, ph: i * 2.3, lift: 0 }); level.scene.add(c.group); return c; }); level.scene.add(this.#litter());
  }
  /** The ground in there: scratched bare, with dry leaves on it and a few feathers. */
  #litter() {
    const R = rng(58), P = [], N = [], C = [], I = [], H = this.level.heightAt, soil = new THREE.PlaneGeometry(1.5, 0.95, 22, 14).rotateX(-Math.PI / 2), A = soil.attributes.position, S = new Float32Array(A.count * 4); for (let i = 0; i < A.count; i++) { const x = A.getX(i), z = A.getZ(i), w = this.k.world(0.8 + x, 0, 4.42 + z), n = noise2(x * 9 + 20, z * 9 + 20), k = 0.75 + n * 0.5; A.setXYZ(i, w.x, H(w.x, w.z) + 0.004, w.z); S.set([0.17 * k, 0.125 * k, 0.08 * k, 0.94 * smooth(1.02, 0.55 + n * 0.2, Math.hypot(x / 0.75, z / 0.47))], i * 4); } soil.setAttribute('color', new THREE.BufferAttribute(S, 4)); soil.computeVertexNormals(); const bare = new THREE.Mesh(soil, new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, roughness: 1, envMapIntensity: 0.6, side: THREE.DoubleSide })); bare.receiveShadow = true; for (let i = 0; i < 620; i++) { const x = 0.8 + (R() - 0.5) * 1.15, z = 4.14 + R() * 0.56, w = this.k.world(x, 0, z), y = H(w.x, w.z) + 0.006 + R() * 0.02, a = R() * TAU, l = R.range(0.012, 0.027), b = l * (i % 9 ? 0.42 : 0.2), s = Math.sin(a), c = Math.cos(a), up = R.range(-0.008, 0.012), n = P.length / 3, col = i % 9 ? [[0.30, 0.19, 0.09], [0.22, 0.13, 0.06], [0.36, 0.26, 0.13], [0.17, 0.15, 0.07]][i % 4] : [0.42, 0.33, 0.24];
      for (const [u, v, e] of [[-l, 0, 0], [-l * 0.35, b, up], [l * 0.4, b * 0.8, up], [l, 0, up * 0.3], [l * 0.4, -b * 0.8, up], [-l * 0.35, -b, up]]) { P.push(w.x + u * c + v * s, y + e, w.z - u * s + v * c); N.push(0, 1, 0); C.push(...col); } for (let q = 1; q < 5; q++) I.push(n, n + q, n + q + 1); }
    const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', P], ['normal', N], ['color', C]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); g.setIndex(I); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.95, envMapIntensity: 0.6 })); m.receiveShadow = true; const both = (this.leaves = new THREE.Group()); both.add(bare, m); return both;
  }
  markers() { return [{ pos: this.mouth, label: 'Something in the bush' }]; }
  target(p) {
    if (p.host || !p.grounded || Math.abs(p.pos.y - this.bed.y) > 0.6 || flat(p.pos, this.mouth) > 1.15) return null; const s = Math.sin(this.out), c = Math.cos(this.out); if ((p.pos.x - this.mouth.x) * s + (p.pos.z - this.mouth.z) * c < -0.45) return null;
    return { pos: this.mouth, label: 'Crawl in', range: 1.7, act: () => { this.t = 0; this.from = p.pos.clone(); this.fresh = this.level.time - this.last > 40; this.told = 0; this.with = 0; p.attach(this); this.game.audio.rustle(0.25); } };
  }
  /** In on her belly, round, and down. Whoever lives there comes home to her if it has to. */
  control(dt, p, input, mv) {
    const t = (this.t += dt), u = smooth(0, 1.1, t), h = this.hen; p.pos.lerpVectors(this.from, this.bed, u); p.pos.y = this.level.heightAt(p.pos.x, p.pos.z); p.hostSpeed = u < 1 ? 1.1 : 0; p.grounded = true; p.yaw = dampAngle(p.yaw, t < 0.8 ? toward(this.from, this.bed) : this.out - 0.3, t < 0.8 ? 7 : 3.4, dt); p.pose = t < 1.7 ? 'stalk' : 'loaf'; p.happy = 1; const here = h.mode === 'in'; p.model.purr = damp(p.model.purr || 0, t > 2.2 ? 1 : 0, 2, dt); if (h.mode === 'out' && t > 2.5) { h.mode = 'home'; h.goal = 0; }
    if (here && t > 2) { this.with += dt; if (this.fresh && this.told === 0 && this.with > 1.6) { this.told = 1; this.game.audio.peep(1); this.earn(3, 'They make room for you', this.mouth); } if (this.fresh && this.told === 1 && this.with > 9 && this.by >= 4) { this.told = 2; this.last = this.level.time; this.game.particles.hearts(tmp.copy(this.mouth).setY(this.mouth.y + 0.25), 4); this.earn(4, 'All of them, up against you', this.mouth); } }
    if (t > 1.2 && (mv.mag > 0.4 || input.hit('jump') || input.hit('act'))) { p.yaw = this.out; p.vel.set(Math.sin(this.out) * 2.4, 1.6, Math.cos(this.out) * 2.4); this.game.audio.rustle(0.2); return false; } return true;
  }
  released(p) { p.model.purr = 0; }
  /** Back to the bush, or, with a cat in the way, to the far end of the yard. */
  #flee(p) { const h = this.hen, m = this.way[1], cut = flat(p.pos, m) < flat(h.pos, m) + 0.2; h.mode = 'run'; h.goal = cut ? WAY.length - 1 : 0; if (cut && h.i === h.goal) h.goal = Math.max(1, h.i - 1); this.game.audio.cluck(); this.game.audio.peep(0.9); if (!cut && (this.fled = (this.fled || 0) + 1) < 3) this.earn(1, 'Into the bush', this.mouth); }
  /** Which step of the stair is under a place in the yard: 1 for the lowest, 0 for the ground, -1 for the ground right in front of the stair. */
  #step(q) { const o = this.way[0], dx = q.x - o.x, dz = q.z - o.z, x = WAY[0][0] + dx * this.cos - dz * this.sin, z = WAY[0][1] + dx * this.sin + dz * this.cos; return z < SIDE || z > EDGE || x > STAIR.x0 ? 0 : x < FOOT - 0.03 ? (x > FOOT - 0.75 ? -1 : 0) : Math.min(LOW, Math.floor((x - FOOT) / DEEP) + 1); }
  /** How high the ground is there, steps included. `b`: who walks, it lifts its feet a little before the next step. */
  #floor(q, b) { const n = Math.max(this.#step(q), this.#step(tmp.set(q.x + Math.sin(b.yaw) * 0.07 * Math.min(1, b.v * 3), 0, q.z + Math.cos(b.yaw) * 0.07 * Math.min(1, b.v * 3)))), y = this.level.heightAt(q.x, q.z); return n > 0 ? Math.max(y, this.base + RISE * n) : y; }
  #hen(dt, p) {
    const h = this.hen, W = this.way, d = flat(p.pos, h.pos), same = Math.abs(p.pos.y - h.pos.y) < 1.2; h.t -= dt; h.out -= dt; let want = 0, to = null;
    if (!p.host && same && (h.mode === 'out' || h.mode === 'home') && d < (p.speed > 4 ? 3.6 : p.speed > 1.2 && !p.stalking ? 2 : 0.7)) this.#flee(p);
    if (h.mode === 'in') { if (p.host === this) h.t = Math.max(h.t, 6); else if (h.t < 0 && d > 2.6) { h.mode = 'out'; h.goal = 1 + ((Math.random() * (W.length - 1)) | 0); h.out = rnd(45, 80); h.t = 0; } }
    else if (h.mode === 'up' || h.mode === 'down') { // the stair: up, a while up there, and down again. A cat that comes running sends them down, and so does one that lies in their bed
      const U = this.up, last = U.length - 1, down = h.mode === 'down'; if (!down && ((!p.host && p.speed > 4 && d < 2.2) || (p.host === this && this.t > 2.5))) { h.mode = 'down'; h.hurry = p.host !== this; h.peck = 0; if (h.hurry) this.game.audio.cluck(); }
      to = U[h.k]; if (flat(h.pos, to) < 0.05 + (h.hurry ? 0.06 : 0)) { if (down) { if (h.k) h.k--; else { h.i = h.goal = 2; h.off = true; h.mode = h.hurry ? 'run' : 'out'; h.hurry = false; h.t = 0; } } else if (h.k < last) h.k++; else { to = null; h.peck = h.t > 0 && Math.sin(h.t * 0.9) > 0.35 ? 1 : 0; if (h.t < 0) { h.mode = 'down'; h.peck = 0; h.k--; } } } if (to) { if (!down) h.t = Math.max(h.t, 16); want = (h.hurry ? 1.7 : h.k > 1 ? 0.34 : 0.5) * (Math.cos(toward(h.pos, to) - h.yaw) > 0.8 ? 1 : 0.12); }
    } else {
      const q = W[h.i], on = flat(h.pos, q) < 0.14; if (h.i !== h.goal && (on || h.off)) { h.i += Math.sign(h.goal - h.i); h.off = false; } to = W[h.i]; const l = flat(h.pos, to); want = h.mode === 'run' ? 3 : h.mode === 'home' ? 1.05 : 0.5; if (l < 0.12) { to = null; want = 0; }
      if (!to && h.i === h.goal) { if (h.goal === 0) { h.mode = 'in'; h.t = rnd(18, 32); h.peck = 0; } else if (h.mode === 'run') { h.mode = 'out'; h.t = 3; } else if (!h.peck) { h.peck = 1; h.t = rnd(4, 9); } else if (h.t < 0) { h.peck = 0; if (h.out > 0 && (h.i === 2 || h.i === 3) && Math.random() < 0.5) { h.mode = 'up'; h.k = 0; h.t = rnd(18, 30); } else if (h.out < 0) { h.mode = 'home'; h.goal = 0; } else { let g; do g = 1 + ((Math.random() * (W.length - 1)) | 0); while (g === h.i); h.goal = g; } } } else h.peck = 0;
    }
    const face = h.mode === 'in' ? this.out + 0.2 : to ? toward(h.pos, to) : h.mode === 'up' ? this.out + Math.PI : h.yaw; h.yaw = dampAngle(h.yaw, face, want > 2 || h.hurry ? 9 : 4.5, dt); h.v = damp(h.v, want, 8, dt); h.pos.x += Math.sin(h.yaw) * h.v * dt; h.pos.z += Math.cos(h.yaw) * h.v * dt; if (h.mode === 'in') { h.pos.x = damp(h.pos.x, W[0].x, 4, dt); h.pos.z = damp(h.pos.z, W[0].z, 4, dt); }
    else for (const b of this.birds) { const q = flat(b.pos, h.pos); if (q < 0.42 && q > 0.001) { h.pos.x += ((h.pos.x - b.pos.x) / q) * (0.42 - q) * 0.2; h.pos.z += ((h.pos.z - b.pos.z) / q) * (0.42 - q) * 0.2; } }
    const fl = this.#floor(h.pos, h), dy = fl - h.pos.y; h.pos.y = Math.abs(dy) > 1 ? fl : damp(h.pos.y, fl, 15, dt); h.flap = damp(h.flap || 0, Math.abs(dy) > 0.05 ? 1 : 0, 9, dt); h.wings.forEach((w, i) => { w.rotation.z = (i ? -1 : 1) * h.flap * (0.35 + 0.3 * Math.sin(h.ph * 9)); }); h.sit = damp(h.sit, h.mode === 'in' ? 1 : 0, 3, dt); h.group.position.copy(h.pos); h.group.rotation.y = h.yaw; h.ph += dt * (3 + h.v * 9); const b = h.bones, w = Math.min(1, h.v * 1.6), T = this.level.time, jab = h.peck && !to ? Math.max(0, Math.sin(h.ph * 1.7)) * 1.5 : 0;
    b.l.rotation.x = Math.sin(h.ph * 2) * 0.6 * w; b.r.rotation.x = -b.l.rotation.x; b.body.position.y = 0.2 - h.sit * 0.112 + Math.sin(T * 1.6) * 0.002 * h.sit; b.body.rotation.x = jab * 0.35; b.neck.rotation.x = jab * 0.75 + Math.sin(h.ph * 4) * 0.12 * w - 0.12 * h.sit; b.neck.rotation.y = h.sit * (Math.sin(T * 0.5) > 0.3 ? 0.55 : -0.25) * smooth(0.5, 1, h.sit);
  }
  #young(dt, p) {
    const h = this.hen, guest = p.host === this && this.t > 1.8, home = h.mode === 'in', s = Math.sin(h.yaw), c = Math.cos(h.yaw), ps = Math.sin(p.yaw), pc = Math.cos(p.yaw), H = this.level.heightAt; this.by = 0; const climbs = (h.mode === 'up' || h.mode === 'down') && h.k > 1;
    this.chicks.forEach((k, i) => {
      let up = 0; if (home && guest) { const [a, f, l] = WARM[i]; tmp.set(p.pos.x + a * pc + f * ps, 0, p.pos.z - a * ps + f * pc); if (l && flat(k.pos, tmp) < 0.26) up = l; } else if (home) tmp.copy(this.nest[i]); else if (climbs && h.mode === 'up') tmp.copy(this.about[i]); else { const a = (i - 2) * 0.15, f = -0.3 - (i % 2) * 0.17; tmp.set(h.pos.x + a * c + f * s, 0, h.pos.z - a * s + f * c); }
      const on = this.#step(k.pos), aim = aims.copy(tmp), goes = this.#step(aim); tmp.copy(aim); if (!on && goes > 0) { if (flat(k.pos, this.up[0]) < 0.12) k.via = 1; tmp.copy(this.up[k.via ? 1 : 0]); } else if (on > 0 && goes <= 0) tmp.copy(this.up[1]); else k.via = 0;
      const l = flat(k.pos, tmp), there = l < 0.07; if (there && guest) this.by++; k.v = damp(k.v, there ? 0 : Math.min(3.6, 0.22 + l * (h.mode === 'run' ? 5 : 2.4)), 10, dt); if (k.v > 0.05 && !there) { k.yaw = dampAngle(k.yaw, toward(k.pos, tmp), 9, dt); k.pos.x += Math.sin(k.yaw) * Math.min(k.v * dt, l); k.pos.z += Math.cos(k.yaw) * Math.min(k.v * dt, l); } else if (there && home) k.yaw = dampAngle(k.yaw, (guest ? p.yaw : this.out) + Math.sin(i * 5.3) * 0.7, 3, dt);
      k.lift = damp(k.lift, up, 7, dt); const fy = this.#floor(k.pos, k); k.y = Math.abs(fy - (k.y ?? fy)) > 1 ? fy : damp(k.y ?? fy, fy, 13, dt); k.pos.y = k.y + k.lift; const hop = Math.abs(fy - k.y) > 0.04; k.ph += dt; k.group.position.copy(k.pos); if (there && home) k.group.position.y -= 0.012; k.group.rotation.y = k.yaw; const rest = there && home, call = Math.sin(this.level.time * 0.7 + i * 1.9); k.pose(dt, { v: k.v, peck: !home && k.v < 0.12 && Math.sin(k.ph * 0.9 + i) > 0.2 ? Math.max(0, Math.sin(k.ph * 9)) : 0, flap: smooth(1.5, 2.6, k.v) + (hop || (up && k.lift < up * 0.8) ? 0.8 : 0), look: rest && call > 0.5 ? 0.6 : rest && call < -0.6 ? -0.5 : 0, tilt: rest ? call * 0.18 : 0 });
    });
  }
  update(dt) {
    const p = this.cat, d = flat(p.pos, this.mouth), seen = d < 70; this.hen.group.visible = this.leaves.visible = seen; for (const k of this.chicks) k.group.visible = d < 45; if (!seen) return; this.#hen(dt, p); this.#young(dt, p);
    if (d < 11 && this.game.state === 'play' && (this.call = (this.call ?? 2) - dt) < 0) { this.call = this.hen.mode === 'in' ? rnd(3, 7) : rnd(1.5, 4); this.game.audio.peep(clamp(1.1 - d / 11) * 0.9); if (Math.random() < 0.18) this.game.audio.cluck(); }
  }
}

/** Everything that lives in front of the house. `birds`: the two that go up to the screen door, see hidetoys.js. */
export function yardToys(level, hide, birds) {
  if (!hide) return []; const w = hide.k.world(2.12, 0, 1.95), yard = new Hermits(level, { id: 'yard', at: { x: w.x, z: w.z }, many: 12, wide: [0.17, 0.4], game: false, size: (i) => 1.05 + 0.1 * ((i * 5) % 12) }); // big ones and small ones, see shells.js
  return [new Brood(level, hide.k, birds), yard, new Spelled(level, 'orb', () => yard.at, 14, () => import('./shells.js').then((m) => ({ default: m.default.bind(null, yard) })), () => true /* the empty shell always lies there */)];
}
