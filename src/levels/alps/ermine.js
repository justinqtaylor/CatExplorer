import * as THREE from 'three';
import { clamp, damp, dampAngle, rng, smooth, TAU } from '../../core/util.js';
import { Ermine } from '../../entities/ermine.js';
import { Toy } from '../toy.js';
import { puff } from './toys.js';
import { BOULDERS, PLACES } from './layout.js';

const V = THREE.Vector3, tmp = new V(), rnd = (a, b) => a + (b - a) * Math.random(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), HOLES = 8, TALL = 0.39;

/** Small round holes in the snow about a boulder, and somebody white who looks out of all of them, one after the other. Pounce where it looks out. After a few near misses it comes out and dances. */
export class Peep extends Toy {
  constructor(level, snow) {
    super(level, 'ermine'); const C = PLACES.ermine, R = rng(71), T = level.terrain, ph = level.physics; this.rocks = BOULDERS.filter((b) => flat(b, C) < 8); this.holes = [];
    for (let i = 0; i < 900 && this.holes.length < HOLES; i++) { const a = R() * TAU, r = 1.5 + 3.4 * Math.sqrt(R()), x = C.x + Math.cos(a) * r, z = C.z + Math.sin(a) * r, y = T.heightAt(x, z), q = tmp.set(x, y, z); if (this.holes.some((h) => flat(h, q) < 1.55) || ph.resolve(q, 0.55, 0.4, 0.05) || Math.abs(T.heightAt(x + 0.3, z) - T.heightAt(x - 0.3, z)) > 0.22 || Math.abs(T.heightAt(x, z + 0.3) - T.heightAt(x, z - 0.3)) > 0.22) continue; this.holes.push(new V(x, y, z)); }
    this.#dig(snow); this.e = new Ermine({ env: level.env }); this.e.group.scale.setScalar(1.4); level.scene.add(this.e.group); this.e.group.visible = false; this.pos = new V(); this.mode = 'in'; this.t = 1; this.out = 0; this.near = 0; this.nods = 0; this.at = 0; this.head = new V();
  }
  /** A dark round opening with a soft lip of snow, laid on the ground as it is. */
  #dig(snow) {
    const T = this.level.terrain, P = [], I = [], D = [], DC = [], DI = [], seg = 26, rings = [[0.115, 0.012], [0.122, 0.045], [0.145, 0.066], [0.18, 0.055], [0.23, 0.025], [0.31, -0.02]];
    this.holes.forEach((h, k) => { const o = P.length / 3, d = D.length / 3, wob = (a) => 1 + 0.1 * Math.sin(a * 2 + k) + 0.06 * Math.sin(a * 3 + k * 2.3), put = (a, r, up, to) => { const x = h.x + Math.cos(a) * r * wob(a), z = h.z + Math.sin(a) * r * wob(a); to.push(x, T.heightAt(x, z) + up, z); };
      rings.forEach(([r, up], i) => { for (let j = 0; j < seg; j++) { put((j / seg) * TAU, r, up, P); if (i) { const a = o + (i - 1) * seg + j, b = o + (i - 1) * seg + ((j + 1) % seg); I.push(a, b, a + seg, b, b + seg, a + seg); } } });
      D.push(h.x, h.y + 0.013, h.z); DC.push(0.012, 0.02, 0.045); for (let j = 0; j < seg; j++) { put((j / seg) * TAU, 0.12, 0.016, D); const s = 0.5 + 0.5 * Math.sin((j / seg) * TAU + 0.6); DC.push(0.05 + 0.1 * s, 0.1 + 0.15 * s, 0.2 + 0.22 * s); DI.push(d, d + 1 + ((j + 1) % seg), d + 1 + j); } });
    const geo = (p, i) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(i); g.computeVertexNormals(); return g; }, rim = new THREE.Mesh(geo(P, I), snow), dark = geo(D, DI); dark.setAttribute('color', new THREE.Float32BufferAttribute(DC, 3)); rim.receiveShadow = rim.castShadow = true; this.level.scene.add(rim, new THREE.Mesh(dark, new THREE.MeshBasicMaterial({ vertexColors: true, fog: true })));
  }
  get need() { return this.danced ? 3 : 4; }
  markers() { return [{ pos: tmp.copy(this.mode === 'in' ? this.holes[0] : this.pos).setY(this.pos.y + 0.3).clone(), label: 'Somebody small' }]; }
  target(p) { return this.mode === 'up' && this.rise > 0.4 && p.pos.distanceTo(this.pos) < 2.9 ? { pos: this.head, label: 'Pounce!', range: 2.9, pounce: true, weight: -0.4 } : null; }

  /** The next hole: near, but not under the cat's nose, and not behind the rock. */
  #next(p) {
    const seen = (h) => this.rocks.every((r) => { const dx = h.x - p.pos.x, dz = h.z - p.pos.z, l = dx * dx + dz * dz || 1, t = clamp(((r.x - p.pos.x) * dx + (r.z - p.pos.z) * dz) / l); return Math.hypot(p.pos.x + dx * t - r.x, p.pos.z + dz * t - r.z) > r.s * 0.55; }), cam = this.game.rig.yaw;
    const list = this.holes.map((h, i) => ({ h, i, d: flat(h, p.pos) })).filter((o) => o.i !== this.at && o.d > 1.15), cost = (o) => { const x = o.h.x - p.pos.x, z = o.h.z - p.pos.z, to = Math.sin(cam) * x + Math.cos(cam) * z, off = Math.abs(Math.cos(cam) * x - Math.sin(cam) * z); return Math.abs(o.d - 2.2) + (seen(o.h) ? 0 : 5) + (to > 0.5 ? 1.6 : off < 0.45 ? 0.9 : 0) + Math.random() * 1.6; }; list.sort((a, b) => (a.c ??= cost(a)) - (b.c ??= cost(b))); this.at = list[0].i; this.pos.copy(list[0].h);
  }
  #chirp(n = 2) { const A = this.game.audio; for (let i = 0; i < n; i++) A.tone({ f: 2100 + i * 260 + Math.random() * 120, f1: 2900 + i * 200, t: 0.055, g: 0.035, delay: i * 0.085, wet: 1, a: 0.004 }); }
  update(dt) {
    const p = this.cat, C = PLACES.ermine, d = flat(p.pos, C), g = this.e.group; if (d > 40 || this.level.cave.k > 0.5) { g.visible = false; this.mode = 'in'; return; } this.t -= dt; const w = this.level.weather.phase, shy = d > 13 || p.host || w === 'storm' || this.game.state !== 'play'; let act = {};
    if (this.mode === 'in') { g.visible = false; if (this.t < 0 && !shy && !(this.rest > 0)) { this.#next(p); this.mode = 'up'; this.rise = 0; this.t = Math.max(1.7, 3.1 - this.nods * 0.3) * (d > 7 ? 1.6 : 1); g.visible = true; g.rotation.set(0, Math.atan2(p.pos.x - this.pos.x, p.pos.z - this.pos.z), 0); this.e.p = [0.062, -1.2, -1.42, -1.5, -1.0, 0, 0.75, 0.75, 1.25, -0.2, -0.95]; if (d < 9) this.#chirp(); puff(this.game.particles, this.pos, 4, 0.25, 0.08); if (!this.told && d < 8) { this.told = true; this.game.hud.hint('Somebody is looking out of the snow. Pounce!', 4); } } this.rest = (this.rest || 0) - dt; return; }
    if (this.mode === 'up') {
      const close = flat(p.pos, this.pos), down = this.t < 0.16 || shy; this.rise = damp(this.rise, down ? 0 : 1, down ? 26 : 15, dt); const bob = Math.sin(this.level.time * 3.1) * 0.012; g.position.set(this.pos.x, this.pos.y - TALL + this.rise * (TALL - 0.05) + bob, this.pos.z); act = { pose: 'up', look: tmp.copy(p.pos).setY(p.pos.y + 0.3).clone() }; g.rotation.y = dampAngle(g.rotation.y, Math.atan2(p.pos.x - this.pos.x, p.pos.z - this.pos.z), 6, dt); this.head.set(this.pos.x, this.pos.y + 0.26, this.pos.z);
      // Got it, nearly. It does not wait to be walked on, either
      const f = p.front(tmp, 0.2); if (this.rise > 0.35 && (p.lunging || p.swatT > 0) && flat(f, this.pos) < 0.5) { this.#nearly(p); return; } if (close < 0.42 && !p.lunging) this.t = Math.min(this.t, 0.15); if (this.t < 0) { this.mode = 'in'; this.t = rnd(0.45, 0.9); return; }
    } else act = this.#dance(dt, p, g);
    this.e.update(dt, act);
  }
  #nearly(p) {
    const n = ++this.nods, G = this.game; this.mode = 'in'; this.t = 0.75; this.e.group.visible = false; puff(G.particles, this.pos, 26, 0.55, 0.16); G.audio.whump(0.35); G.audio.squeak(); this.level.trail.dent(this.pos.x, this.pos.z, 0.2, 0.2, 0, 0.5); this.earn(1, ['Nearly', 'So nearly', 'That was the tip of its tail', 'Too quick'][(n - 1) % 4], this.pos); if (n < this.need) return;
    this.nods = 0; this.rest = 99; this.level.later(1.3, () => { if (this.cat.host || flat(this.cat.pos, PLACES.ermine) > 13) { this.rest = 0; return; } this.#next(this.cat); this.mode = 'dance'; this.s = 0; this.c = this.pos.clone(); this.from = this.pos.clone(); this.a = Math.atan2(this.pos.x - this.cat.pos.x, this.pos.z - this.cat.pos.z); this.e.group.visible = true; this.e.group.rotation.set(0, this.a + Math.PI, 0); this.yaw = this.a + Math.PI; this.beat = 0; this.v = 0; this.game.audio.squeak(); });
  }
  /** What stoats really do: leaps, twists and somersaults, for no reason that anybody has ever found. */
  #dance(dt, p, g) {
    const s = (this.s += dt), T = this.level.terrain, LONG = 8.6, out = smooth(0, 0.7, s), P = this.pos, look = tmp.copy(p.pos).setY(p.pos.y + 0.3).clone(); let lift = 0, roll = 0, bend = 0, pose = 'stand', yaw = this.yaw, speed = 0;
    const x0 = P.x, z0 = P.z; if (s < LONG) {
      // Round a point just out of the cat's reach, there and back again, and to one side, so that the cat is not in the way of the view
      const cam = this.game.rig.yaw + Math.PI, dx = this.c.x - p.pos.x, dz = this.c.z - p.pos.z; this.side ||= dx * Math.cos(cam) - dz * Math.sin(cam) > 0 ? 1 : -1; const w = cam + this.side * 0.72, far = 1.75; this.c.x = damp(this.c.x, p.pos.x + Math.sin(w) * far, 1.6, dt); this.c.z = damp(this.c.z, p.pos.z + Math.cos(w) * far, 1.6, dt); const a = this.a + 3.4 * Math.sin(s * 0.95) + s * 0.8, r = 0.62 + 0.2 * Math.sin(s * 2.3), X = this.c.x + Math.sin(a) * r, Z = this.c.z + Math.cos(a) * r; P.x = THREE.MathUtils.lerp(this.from.x, X, out); P.z = THREE.MathUtils.lerp(this.from.z, Z, out);
      const B = s * 2.7, b = B % 1, n = Math.floor(B), kind = n % 6; lift = Math.sin(b * Math.PI) * (kind === 3 ? 0.42 : kind === 5 ? 0.3 : 0.17); if (n !== this.beat) { this.beat = n; puff(this.game.particles, P, 5, 0.3, 0.1); if (n % 2) this.#chirp(1 + (n % 3)); }
      const run = Math.atan2(P.x - x0, P.z - z0); yaw = dampAngle(this.yaw, kind === 1 ? this.yaw + 3 : kind === 4 ? this.yaw - 3 : run, kind === 1 || kind === 4 ? 4 : 10, dt); roll = kind === 3 ? smooth(0, 1, b) * TAU : 0; bend = Math.sin(B * Math.PI) * 0.75; speed = 2.4;
    } else if (s < LONG + 2) { // and a bow
      if (!this.bowed) { this.bowed = true; const first = !this.danced; this.danced = true; this.#chirp(4); this.game.audio.gain(5); this.game.particles.sparkle(tmp.copy(P).setY(P.y + 0.3), 20); this.earn(first ? 5 : 3, first ? 'It danced for you' : 'Another dance', P); } pose = s < LONG + 0.8 ? 'up' : 'bow'; yaw = dampAngle(this.yaw, Math.atan2(p.pos.x - P.x, p.pos.z - P.z), 9, dt);
    } else { // Home, by the nearest door
      if (!this.home) this.home = this.holes.reduce((a, h) => (flat(h, P) < flat(a, P) ? h : a)); const dx = this.home.x - P.x, dz = this.home.z - P.z, l = Math.hypot(dx, dz), v = Math.min(l, 3.6 * dt); if (l < 0.1) { this.mode = 'in'; g.visible = false; this.bowed = false; this.home = null; this.side = 0; this.rest = 25; this.t = 1; puff(this.game.particles, P, 12, 0.4, 0.12); return {}; } P.x += (dx / l) * v; P.z += (dz / l) * v; yaw = dampAngle(this.yaw, Math.atan2(dx, dz), 12, dt); speed = 3.6;
    }
    this.level.physics.resolve(P, 0.12, 0.3, 0.1); this.yaw = yaw; P.y = T.heightAt(P.x, P.z); const k = 0.12, sn = Math.sin(yaw) * k, cs = Math.cos(yaw) * k; g.position.set(P.x, P.y + lift - 0.012, P.z); g.rotation.set(pose === 'stand' ? -Math.atan2(T.heightAt(P.x + sn, P.z + cs) - T.heightAt(P.x - sn, P.z - cs), 2 * k) : 0, yaw, 0); if (lift < 0.02 && pose === 'stand' && Math.random() < 0.4) this.level.trail.dent(P.x, P.z, 0.035, 0.05, yaw, 0.7); return { pose, roll, bend, speed, look: s > LONG ? look : null };
  }
}
