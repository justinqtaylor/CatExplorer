import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, damp, dampAngle, lerp, noise2, rng, smooth, TAU } from '../../core/util.js';
import { detail, patch, shared, GLSL_BUMP } from '../../world/materials.js';
import { Anemone, makeGaribaldi, starfish } from '../../entities/shore.js';
import { skin } from '../../entities/animals.js';
import { Toy } from '../toy.js';
import { PLACES, RUN, SEA, clear, outAt, profile, shoreZ } from './layout.js';
import { sandMaterial } from './ground.js';
import { paint } from './nature.js';

// Things to play with that hold still, more or less: the edge of the waves, humps in the sand, sandcastles, rock pools, the hammock. And the buoy, which only rings.

const V = THREE.Vector3, tmp = new V(), tmp2 = new V(), rnd = (a, b) => a + (b - a) * Math.random();
export const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** Sand flying about. */
export const spray = (P, pos, n, power = 1, dir = null, wet = 0) => P.burst(n, pos, () => { const a = dir === null ? rnd(0, TAU) : dir + rnd(-0.5, 0.5), v = rnd(0.5, 2.4) * power, k = rnd(0.8, 1.15) * (1 - wet * 0.45); return { vx: Math.sin(a) * v, vy: rnd(0.8, 2.8) * power, vz: Math.cos(a) * v, g: -9, drag: 0.8, life: rnd(0.4, 0.8), size: rnd(0.025, 0.07), r: 0.66 * k, gr: 0.51 * k, b: 0.33 * k, a: 0.95 }; });

/** Down after the water as it draws back, and away again before the next wave: the oldest game on any beach. */
export class Waves extends Toy {
  constructor(level) { super(level, 'waves'); this.dare = null; this.n = 0; }
  markers() { const T = this.level.tide, x = clamp(this.cat.pos.x, -50, 45); return [{ pos: new V(x, SEA + T.y + 0.3, shoreZ(x) - T.edge), label: 'The edge of the waves' }]; }
  update() {
    const L = this.level, p = this.cat, T = L.tide, D = this.dare; if (p.host || this.game.state !== 'play') { this.dare = null; return; } const b = T.beat(p.pos.x), wade = L.soak.wade ?? -1; if (D && wade > 0.03) { this.dare = null; return; }
    // On sand that the next wave is going to cover, with dry paws. The lowest spot she has dared to stand on counts
    const h = p.pos.y - SEA; if (wade < 0.01 && p.grounded && !p.surface && !L.sheltered(p.pos.x, p.pos.z) && b.g > 0.45 && b.g < 0.98) { const deep = T.reach(p.pos.x, 1) - 0.03 - h; if (deep > 0 && (!D || D.k !== b.k + 1 || deep > D.deep)) this.dare = { k: b.k + 1, deep, at: p.pos.clone() }; }
    if (D && T.beat(D.at.x).k >= D.k && T.beat(D.at.x).g > 0.3) { this.dare = null; if (T.beat(D.at.x).k === D.k && flat(D.at, p.pos) < 18) { this.earn(D.deep > 0.10 ? 3 : 2, ['Dry paws!', 'Too slow, sea', 'Not one drop'][this.n++ % 3], p.pos); p.happy = 1.5; } }
  }
}

const HALF = Math.PI / 2, ball = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h), at = (g, x, y, z) => g.translate(x, y, z);
/** What lies in the sand. */
const FINDS = [
  { name: 'A shell, a good one', r: 0.055, make: () => { const g = new THREE.SphereGeometry(0.085, 26, 10, 0, TAU, 0, HALF), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)); p.setXYZ(i, p.getX(i) * (1 + 0.06 * Math.cos(a * 26)), p.getY(i) * 0.5, p.getZ(i) * (1 + 0.06 * Math.cos(a * 26))); } g.computeVertexNormals(); return [paint(g, 0xf0a890, (i, q) => 0.7 + 0.45 * Math.abs(Math.sin(Math.hypot(q.getX(i), q.getZ(i)) * 105)))]; } },
  { name: 'A rubber duck', r: 0.075, roll: 1, make: () => [paint(at(ball(0.07).scale(0.95, 0.72, 1.2), 0, 0, 0), 0xffc414), paint(at(ball(0.045), 0, 0.072, 0.045), 0xffc414), paint(at(new THREE.ConeGeometry(0.022, 0.045, 10).rotateZ(Math.PI).rotateX(-0.4), 0, 0.022, -0.085), 0xffc414), paint(at(ball(0.02, 12, 8).scale(1.2, 0.45, 1.3), 0, 0.066, 0.094), 0xf2641c), ...[1, -1].flatMap((s) => [paint(at(ball(0.0075, 8, 6), s * 0.026, 0.086, 0.078), 0x101010), paint(at(ball(0.032, 12, 8).scale(0.35, 0.6, 1), s * 0.064, 0.008, -0.01), 0xf2b010)])] },
  { name: 'A flip-flop. Just the one', r: 0.03, make: () => { const s = new THREE.Shape(); s.moveTo(-0.045, -0.13); s.bezierCurveTo(-0.055, -0.02, -0.07, 0.03, -0.058, 0.09); s.bezierCurveTo(-0.045, 0.15, 0.03, 0.155, 0.052, 0.09); s.bezierCurveTo(0.062, 0.03, 0.045, -0.04, 0.045, -0.13); s.bezierCurveTo(0.03, -0.16, -0.03, -0.16, -0.045, -0.13); const g = new THREE.ExtrudeGeometry(s, { depth: 0.018, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 10 }).rotateX(HALF), strap = (x) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new V(-0.004, 0.0, 0.085), new V(x * 0.6, 0.040, 0.045), new V(x, 0.0, -0.03)]), 14, 0.0065, 6); return [paint(at(g, 0, 0, 0), 0xf26a8d), paint(strap(-0.058), 0x2f9d9b), paint(strap(0.054), 0x2f9d9b)]; } },
  { name: 'A tennis ball. No dog to be seen', r: 0.062, roll: 1, make: () => { const pts = Array.from({ length: 49 }, (_, i) => { const a = (i / 48) * TAU, b = 0.44, x = Math.cos(a) + b * Math.cos(3 * a) * 0.5, y = Math.sin(a) - b * Math.sin(3 * a) * 0.5, z = 0.9 * Math.sin(2 * a); return new V(x, y, z).normalize().multiplyScalar(0.0615); }); return [paint(ball(0.062, 26, 18), 0xc6e02c, (i) => 0.82 + 0.3 * noise2(i * 0.7, i * 1.3)), paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 90, 0.0022, 5, true), 0xf4f4ec)]; } },
  { name: 'A ball of green glass', r: 0.085, roll: 1, glass: 1, make: () => [paint(ball(0.085, 30, 22), 0x2fae83), paint(new THREE.TorusGeometry(0.0865, 0.0045, 6, 40), 0xb7a27c), paint(new THREE.TorusGeometry(0.0865, 0.0045, 6, 40).rotateY(HALF), 0xb7a27c), paint(new THREE.TorusGeometry(0.0865, 0.0045, 6, 40).rotateX(HALF), 0xb7a27c)] },
  { name: 'A clam. It squirts!', r: 0.05, squirt: 1, make: () => [1, -1].map((s) => { const g = new THREE.SphereGeometry(0.07, 24, 10, 0, TAU, 0, HALF).scale(1.15, 0.55 * s, 0.9); if (s < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; g.computeVertexNormals(); } return paint(at(g, 0, s * 0.004, 0), 0xcdbfa8, (i, q) => 0.65 + 0.5 * Math.abs(Math.sin(Math.hypot(q.getX(i), q.getZ(i) + 0.03) * 85))); }) },
];

/** Small humps in the sand with something sticking out of them. Dig, and it is yours, for as long as a cat owns anything. */
export class Dig extends Toy {
  constructor(level) {
    super(level, 'dig'); this.list = []; this.loose = []; this.bag = []; this.sand = sandMaterial(true); this.mat = skin({ roughness: 0.5 }); this.glass = skin({ roughness: 0.08, envMapIntensity: 1.6 }); this.parts = FINDS.map((f) => mergeGeometries(f.make())); this.t = 0; this.next = 25; this.tired = 0;
    for (const [x, z] of [[-3.2, 12.5], [18.5, 11.2], [-24, 7.6]]) this.put(x, z); level.tide.when('low', () => { for (let i = 0; i < 4; i++) this.#flats(); this.put(PLACES.bar.x + rnd(3, 6), PLACES.bar.z + rnd(-2, 2), true); this.put(PLACES.bar.x - rnd(3, 6), PLACES.bar.z + rnd(-2, 2), true); });
  }
  /** The next thing out of the bag: each one comes once before anything comes twice. */
  #draw() { if (!this.bag.length) { this.bag = FINDS.map((_, i) => i); for (let i = this.bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]]; } } return this.bag.pop(); }
  put(x, z, low = false) {
    const H = this.level.terrain.heightAt, k = this.#draw(), y = H(x, z), R = 0.36, pos = [], ix = [], seed = x * 3.1 + z; for (let j = 0; j <= 8; j++) for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, d = (j / 8) * R * (0.85 + 0.3 * noise2(Math.cos(a) + seed, Math.sin(a))), X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; pos.push(X, H(X, Z) - 0.012 + 0.125 * (1 - (j / 8) ** 2) ** 1.5 * (0.85 + 0.3 * noise2(X * 9, Z * 9)), Z); if (j < 8) { const p = j * 24 + i, q = j * 24 + ((i + 1) % 24); ix.push(p, q, p + 24, q, q + 24, p + 24); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.Mesh(g, this.sand); m.castShadow = m.receiveShadow = true; const it = new THREE.Mesh(this.parts[k], FINDS[k].glass ? this.glass : this.mat); it.castShadow = true; it.position.set(x, y + 0.095, z); it.rotation.set(-0.7, rnd(0, TAU), 0.5, 'YXZ'); this.level.scene.add(m, it); this.list.push({ x, z, y, low, k, m, it, pos: new V(x, y + 0.1, z), t: 0 });
  }
  #random(lo, hi, ok) { for (let i = 0; i < 60; i++) { const x = rnd(-34, 45), z = rnd(-46, 16), h = profile(outAt(x, z)); if (h < lo || h > hi || !clear(x, z, 0.8) || this.list.some((q) => flat(q, { x, z }) < 5) || !ok({ x, z })) continue; return this.put(x, z, h < 1.1); } }
  #flats() { this.#random(-0.85, 0.2, (q) => flat(q, this.cat.pos) > 5); }
  #drop(q) { this.level.scene.remove(q.m); q.m.geometry.dispose(); this.list.splice(this.list.indexOf(q), 1); }
  markers() { return this.list.map((q) => ({ pos: q.pos, label: 'Something in the sand' })); }
  target(p) { let best = null, bd = 1.25; for (const q of this.list) { const d = p.pos.distanceTo(q.pos); if (d < bd) { bd = d; best = q; } } return best && p.grounded ? { pos: best.pos, label: 'Dig it up', range: 1.25, act: () => this.start(best, p) } : null; }
  start(q, p) { this.q = q; this.t = 0; this.paws = 0; this.from = p.pos.clone(); const a = Math.atan2(q.x - p.pos.x, q.z - p.pos.z); this.yaw = a; this.to = new V(q.x - Math.sin(a) * 0.36, 0, q.z - Math.cos(a) * 0.36); this.to.y = this.level.terrain.heightAt(this.to.x, this.to.z); p.attach(this); }
  control(dt, p, input) {
    const q = this.q, t = (this.t += dt), u = smooth(0, 0.25, t); p.pos.lerpVectors(this.from, this.to, u); p.yaw = dampAngle(p.yaw, this.yaw, 12, dt); p.pose = 'stalk'; p.hostSpeed = 0; p.grounded = true;
    if (t > 0.25 && (this.paws -= dt) < 0) { this.paws = 0.17; p.model.startSwat(); this.game.audio.hiss({ f0: 1500 + Math.random() * 900, f1: 700, t: 0.12, g: 0.10, q: 0.7 }); spray(this.game.particles, tmp.set(p.pos.x + Math.sin(p.yaw) * 0.1, p.pos.y + 0.06, p.pos.z + Math.cos(p.yaw) * 0.1), 9, 0.9, p.yaw + Math.PI, q.low ? 1 : 0); this.level.prints.dent(q.x + rnd(-0.05, 0.05), q.z + rnd(-0.05, 0.05), 0.17, 0.17, 0, clamp(t / 1.6)); }
    const k = smooth(0.3, 1.6, t); q.m.position.y = -0.10 * k; q.it.rotation.z = 0.5 + Math.sin(t * 40) * 0.12; if (t < 1.65) return !(t > 0.4 && input.hit('jump')); this.#found(q, p); return false;
  }
  #found(q, p) {
    const F = FINDS[q.k], P = this.game.particles, a = this.yaw + rnd(0.7, 1.2) * (Math.random() < 0.5 ? 1 : -1); this.#drop(q); this.loose.push({ m: q.it, F, pos: new V(q.x, q.y + 0.12, q.z), v: new V(Math.sin(a) * 1.1, 2.6, Math.cos(a) * 1.1), t: 90, yaw: q.it.rotation.y }); spray(P, tmp.set(q.x, q.y + 0.05, q.z), 14, 1, null, q.low ? 1 : 0); P.sparkle(tmp.setY(q.y + 0.3), 14); this.earn(5, F.name, tmp); p.happy = 2; this.game.audio.trill();
    if (F.squirt) this.level.later(0.55, () => { p.model.noseWorld(tmp2); P.burst(26, tmp.set(q.x, q.y + 0.1, q.z), () => ({ vx: (tmp2.x - tmp.x) * rnd(1.4, 2.2) + rnd(-0.3, 0.3), vy: rnd(2.2, 3.2), vz: (tmp2.z - tmp.z) * rnd(1.4, 2.2) + rnd(-0.3, 0.3), g: -9, life: 0.6, size: rnd(0.02, 0.05), r: 0.85, gr: 0.93, b: 0.97, a: 0.85 })); this.game.audio.hiss({ f0: 2600, f1: 1200, t: 0.35, g: 0.14, q: 0.9 }); p.wet = Math.max(p.wet, 0.8); });
    if (this.loose.length > 7) this.level.scene.remove(this.loose.shift().m);
  }
  update(dt) {
    const L = this.level, p = this.cat, T = L.tide; if ((this.next -= dt) < 0) { this.next = 20; if (this.list.filter((q) => !q.low).length < 3) this.#random(1.2, 2.45, (q) => flat(q, p.pos) > 9); }
    // The sea takes back what nobody has dug up
    for (const q of [...this.list]) if (q.low && T.y + RUN * 0.4 > q.y - SEA && !(p.host === this && this.q === q)) { L.scene.remove(q.it); this.#drop(q); }
    for (const o of this.loose) {
      const w = L.tide.surf(o.pos.x, o.pos.z, L.heightAt(o.pos.x, o.pos.z) - SEA) + SEA; if (o.pos.y < w - 0.03) { o.t = Math.min(o.t, 4); o.pos.y = damp(o.pos.y, w, 6, dt); } o.t -= dt; if (o.t < 1) o.m.scale.setScalar(Math.max(0.01, o.t)); if (o.t < 0) { L.scene.remove(o.m); continue; }
      // A paw or a passing cat sends it on its way
      const d = flat(o.pos, p.pos); if (!p.host && p.pos.y < o.pos.y + 0.3 && ((p.swatT > 0 && !o.hit && p.front(tmp).distanceTo(o.pos) < 0.6) || (d < 0.24 && p.speed > 0.6 && o.v.lengthSq() < 0.5))) { const f = p.swatT > 0 ? 3.4 : p.speed * 0.8; o.v.set(Math.sin(p.yaw + rnd(-0.3, 0.3)) * f, p.swatT > 0 ? 2.2 : 0.8, Math.cos(p.yaw + rnd(-0.3, 0.3)) * f); o.hit = p.swatT > 0; } if (p.swatT <= 0) o.hit = false;
      if (o.v.lengthSq() < 1e-4 && !o.air) continue; o.v.y -= 11 * dt; o.pos.addScaledVector(o.v, dt); L.physics.resolve(o.pos, o.F.r, 0.1, 0.06); const g = L.physics.ground(o.pos.x, o.pos.z, o.pos.y + 0.2).y + o.F.r * (o.F.roll ? 1 : 0.35); o.air = true; if (o.pos.y <= g) { o.pos.y = g; const s = o.F.roll ? 1.3 : 6; o.v.x = damp(o.v.x, 0, s, dt); o.v.z = damp(o.v.z, 0, s, dt); if (o.v.y < -0.8) { o.v.y *= -0.35; } else { o.v.y = 0; if (Math.hypot(o.v.x, o.v.z) < 0.05) { o.v.set(0, 0, 0); o.air = false; } } }
      const sp = Math.hypot(o.v.x, o.v.z); o.m.position.copy(o.pos); if (o.F.roll === 1 && sp > 0.02 && o.F.name !== 'A rubber duck') { tmp.set(o.v.z / sp, 0, -o.v.x / sp); o.m.rotateOnWorldAxis(tmp, (sp * dt) / o.F.r); } else o.m.rotation.set(damp(o.m.rotation.x, 0, 7, dt), o.m.rotation.y + sp * dt, damp(o.m.rotation.z, 0, 7, dt), 'YXZ');
    }
    if (this.loose.some((o) => o.t < 0)) this.loose = this.loose.filter((o) => o.t >= 0);
  }
}

/** Three sandcastles. Somebody took a lot of trouble over them. */
export class Castles extends Toy {
  constructor(level) {
    super(level, 'castle'); const H = level.terrain.heightAt, sand = detail(new THREE.MeshStandardMaterial({ color: 0x9c8566, roughness: 1 }), { scale: 7, amount: 0.5, relief: 1.6 }), shell = new THREE.MeshStandardMaterial({ color: 0xf6dcc4, roughness: 0.5 }), paper = new THREE.MeshStandardMaterial({ color: 0xe0674b, side: THREE.DoubleSide, roughness: 0.9 }), stick = level.M.hay, mesh = (g, m, o) => { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; o.add(q); return q; };
    // A tower as it comes out of a bucket: wider at the bottom, with a crown on top
    const tower = (r, h, n) => { const parts = [new THREE.CylinderGeometry(r * 0.84, r, h, 26, 5).translate(0, h / 2, 0)]; for (let i = 0; i < n; i++) { const a = (i / n) * TAU; parts.push(new THREE.BoxGeometry(r * 0.44, r * 0.42, r * 0.30).translate(0, h + r * 0.19, r * 0.68).rotateY(a)); } const g = mergeGeometries(parts.map((q) => q.toNonIndexed())), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + (noise2(x * 40 + 9, z * 40 + y * 33 + 9) - 0.5) * 0.10; p.setXYZ(i, x * k, y, z * k); } g.computeVertexNormals(); return g; }, small = tower(0.105, 0.21, 6), keep = tower(0.155, 0.36, 8), roof = new THREE.ConeGeometry(0.115, 0.17, 24).translate(0, 0.085, 0), dot = new THREE.SphereGeometry(0.016, 10, 6).scale(1, 1, 0.5);
    this.list = PLACES.castles.map(([x, z, yaw], n) => {
      const g = new THREE.Group(), y = H(x, z); g.position.set(x, y, z); g.rotation.y = yaw; level.scene.add(g); const c = Math.cos(yaw), s = Math.sin(yaw), low = (lx, lz) => H(x + lx * c + lz * s, z - lx * s + lz * c) - y - 0.02, S = 0.33, towers = [[-S, -S], [S, -S], [S, S], [-S, S], [0, 0]].map(([lx, lz], i) => { const o = new THREE.Group(); o.position.set(lx, low(lx, lz), lz); g.add(o); mesh(i === 4 ? keep : small, sand, o); if (i === 4 || (i + n) % 2) { const q = mesh(roof, sand, o); q.position.y = i === 4 ? 0.40 : 0.235; q.scale.setScalar(i === 4 ? 1.15 : 0.8); } for (let k = 0; k < (i === 4 ? 6 : 4); k++) { const a = k * (i === 4 ? 1.05 : 1.57) + 0.4, r = i === 4 ? 0.143 : 0.097, q = mesh(dot, shell, o); q.position.set(Math.sin(a) * r, i === 4 ? 0.24 : 0.13, Math.cos(a) * r); q.rotation.y = a; } if (i === 4) { const st = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.26, 5), stick, o); st.position.y = 0.66; const f = mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0.09, 0, 0.14, 0.045, 0.012], 3)), paper, o); f.geometry.computeVertexNormals(); f.position.y = 0.70; } return { o, x: x + lx * c + lz * s, z: z - lx * s + lz * c, r: i === 4 ? 0.155 : 0.105, h: i === 4 ? 0.36 : 0.21, k: 0, down: false }; });
      const walls = mergeGeometries([[0, -S, 0], [S, 0, 1], [0, S, 0], [-S, 0, 1]].flatMap(([lx, lz, t], i) => { const l = S * 2 - 0.16, base = low(lx, lz), parts = [new THREE.BoxGeometry(t ? 0.085 : l, 0.14, t ? l : 0.085, t ? 2 : 10, 3, t ? 10 : 2).translate(lx, base + 0.06, lz)]; for (let k = 0; k < 4; k++) { const e = lerp(-l / 2 + 0.06, l / 2 - 0.06, k / 3); parts.push(new THREE.BoxGeometry(t ? 0.085 : 0.055, 0.035, t ? 0.055 : 0.085).translate(lx + (t ? 0 : e), base + 0.145, lz + (t ? e : 0))); } return parts; })); mesh(walls, sand, g); return { x, z, y, towers, pos: new V(x, y + 0.3, z), left: 5 };
    });
    // The builder's tools
    for (const [x, z, a] of [[-2.35, 7.9, 0.3], [-37.0, 3.5, 2]]) { const o = new THREE.Group(), y = H(x, z); o.position.set(x, y + 0.075, z); o.rotation.set(0, a, HALF * 0.93); mesh(new THREE.CylinderGeometry(0.105, 0.078, 0.19, 24, 1, true), Object.assign(level.M.coral.clone(), { side: THREE.DoubleSide }), o); mesh(new THREE.CircleGeometry(0.078, 24).rotateX(HALF).translate(0, -0.094, 0), level.M.coral, o); mesh(new THREE.TorusGeometry(0.105, 0.005, 6, 24, Math.PI).rotateX(-0.9).translate(0, 0.095, 0), level.M.cream, o); level.scene.add(o); const sp = new THREE.Group(); sp.position.set(x + 0.42, H(x + 0.42, z + 0.2) + 0.13, z + 0.2); sp.rotation.set(0.25, a, 0.2); mesh(new THREE.BoxGeometry(0.10, 0.13, 0.010).translate(0, -0.08, 0), level.M.teal, sp); mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.20, 8).translate(0, 0.08, 0), level.M.teal, sp); mesh(new THREE.BoxGeometry(0.075, 0.018, 0.018).translate(0, 0.185, 0), level.M.teal, sp); level.scene.add(sp); }
    this.n = 0;
  }
  markers() { return this.list.filter((c) => c.left).map((c) => ({ pos: c.pos, label: 'Sandcastle' })); }
  target(p) { let best = null, bd = 1.5; for (const c of this.list) for (const t of c.towers) if (!t.down) { const d = Math.hypot(p.pos.x - t.x, p.pos.z - t.z); if (d < bd) { bd = d; best = { c, t }; } } return best && Math.abs(p.pos.y - best.c.y) < 0.8 ? { pos: tmp2.set(best.t.x, best.c.y + 0.12, best.t.z).clone(), label: 'Knock it over', range: 1.5, weight: 0.2, act: () => { p.yaw = Math.atan2(best.t.x - p.pos.x, best.t.z - p.pos.z); if (bd > 0.75) p.lunge(new V(best.t.x, best.c.y, best.t.z)); else { p.swat(); this.level.later(0.1, () => this.hit(best.c, best.t, p.yaw)); } } } : null; }
  hit(c, t, a) {
    if (t.down) return; t.down = true; c.left--; t.a = a - c.yaw; t.dir = a; const P = this.game.particles, A = this.game.audio; spray(P, tmp.set(t.x, c.y + t.h * 0.6, t.z), t.h > 0.3 ? 40 : 24, 0.8, a); A.hiss({ f0: 900, f1: 260, t: 0.3, g: 0.26, q: 0.5, type: 'lowpass' }); A.hiss({ f0: 2400, f1: 900, t: 0.22, g: 0.06, q: 0.6, delay: 0.05 });
    this.earn(1, c.left === 0 ? 'Perfectly flat' : ['Oops', 'Flop', 'That one too', 'Also in the way'][this.n++ % 4], tmp.set(t.x, c.y + 0.4, t.z)); if (!c.left) { this.cat.happy = 3; A.trill(); }
  }
  update(dt) {
    const p = this.cat; for (const c of this.list) { if (Math.hypot(p.pos.x - c.x, p.pos.z - c.z) < 1.4 && Math.abs(p.pos.y - c.y) < 0.7 && !p.host) { p.front(tmp, 0.26); for (const t of c.towers) if (!t.down) { const near = Math.hypot(p.pos.x - t.x, p.pos.z - t.z) < 0.17 + t.r * 0.6 && p.pos.y < c.y + t.h && (p.speed > 0.4 || p.lastLanding); if (near || (p.lunging && Math.hypot(tmp.x - t.x, tmp.z - t.z) < 0.24)) this.hit(c, t, p.yaw); } }
      // A tower leans, slumps, and is a heap
      for (const t of c.towers) if (t.down && t.k < 1) { t.k = Math.min(1, t.k + dt * 2.6); const k = smooth(0, 1, t.k), o = t.o; o.scale.set(1 + k * 0.75, 1 - k * 0.80, 1 + k * 0.75); o.rotation.set(Math.sin(t.k * Math.PI) * 0.35, 0, Math.sin(t.k * Math.PI) * 0.25); if (t.k > 0.5) o.children.forEach((q, i) => { if (i) q.visible = q.geometry.type !== 'ConeGeometry' && t.h < 0.3; }); } }
  }
}

/** Water that stayed behind. Clear, still, and full of things that would rather not be touched. */
export class Pools extends Toy {
  constructor(level) {
    super(level, 'pools'); this.cool = 0; this.n = 0; this.gone = 1; const S = level.scene, R = rng(31), H = level.terrain.heightAt;
    this.mat = patch(new THREE.MeshStandardMaterial({ color: 0x15605a, transparent: true, opacity: 0.30, roughness: 0.04, envMapIntensity: 1.5, depthWrite: false }), { key: 'pool', uniforms: { uNoise: shared.uNoise, uTime: shared.uTime }, vertHead: 'varying vec3 vW;', vert: { begin_vertex: 'vW = position;' }, fragHead: `varying vec3 vW; uniform sampler2D uNoise; uniform float uTime; ${GLSL_BUMP}`, frag: { normal_fragment_maps: 'normal = bumpN(-vViewPosition, normal, (texture2D(uNoise, vW.xz*.9 + uTime*.012).g + texture2D(uNoise, vW.zx*1.7 - uTime*.017).r)*.006);' } });
    this.list = level.pools.map((q, i) => {
      const edge = (a) => { let d = 0.1; while (d < q.r && Math.max(q.floor(q.x + Math.cos(a) * d, q.z + Math.sin(a) * d), H(q.x + Math.cos(a) * d, q.z + Math.sin(a) * d)) < q.y - 0.10) d += 0.04; return d; }, spot = (a, k) => { const d = edge(a) * k, x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d; return new V(x, Math.max(q.floor(x, z), H(x, z)), z); }, g = new THREE.CircleGeometry(1, 48).rotateX(-HALF), P = g.attributes.position; for (let k = 0; k < P.count; k++) { const a = Math.atan2(P.getZ(k), P.getX(k)), d = k ? edge(a) + 0.13 : 0; P.setXYZ(k, q.x + Math.cos(a) * d, q.y, q.z + Math.sin(a) * d); } const w = new THREE.Mesh(g, this.mat); w.renderOrder = 2; S.add(w); const o = { q, w, edge, fish: [], soft: [], pos: new V(q.x, q.y, q.z) };
      if (i % 2 === 0) for (let k = 0; k < 2; k++) { const f = makeGaribaldi(); Object.assign(f, { a: R() * TAU, dir: k ? 1 : -1, v: 0.5, t: 0, pos: new V() }); f.group.scale.setScalar(0.85 + R() * 0.3); S.add(f.group); o.fish.push(f); }
      for (let k = 0; k < (i % 2 ? 3 : 1); k++) { const an = new Anemone((i + k) % 2); an.pos = spot(k * 2.2 + i, 0.86); an.group.position.copy(an.pos); an.group.scale.setScalar(1.25 + R() * 0.5); an.shut = 0; S.add(an.group); o.soft.push(an); }
      for (let k = 0; k < 2; k++) { const st = new THREE.Mesh(starfish((i + k) % 2), (this.starM ||= skin({ roughness: 0.7 }))), at2 = spot(i * 1.3 + 1.2 + k * 3, 1.02); st.position.copy(at2); st.rotation.set(R() * 0.3, R() * TAU, R() * 0.3); st.scale.setScalar(0.8 + R() * 0.5); st.receiveShadow = true; S.add(st); } return o;
    });
  }
  /** True while the sea has let go of the pools. */
  get out() { return this.level.tide.y < -0.62; }
  markers() { return this.out ? this.list.map((o) => ({ pos: o.pos, label: 'Rock pool' })) : []; }
  target(p) {
    if (!this.out) return null; let best = null, bd = 9; for (const o of this.list) { if (flat(p.pos, o.pos) > o.q.r + 1.4 || p.pos.y < o.q.y - 0.12) continue; for (const f of o.fish) if (f.t <= 0) { const d = flat(p.pos, f.pos); if (d < Math.min(1.35, bd)) { bd = d; best = { pos: f.pos, label: 'Dip a paw in', act: () => this.dip(o, f) }; } } for (const s of o.soft) if (!s.shut) { const d = flat(p.pos, s.pos); if (d < Math.min(1.2, bd)) { bd = d; best = { pos: s.pos, label: 'Touch the flower', act: () => this.touch(o, s) }; } } } return best && { ...best, range: 1.5, weight: -0.1 };
  }
  #reach(o, at2) { const p = this.cat; p.yaw = Math.atan2(at2.x - p.pos.x, at2.z - p.pos.z); p.swat(); tmp.set(at2.x, o.q.y + 0.02, at2.z); this.game.particles.splash(tmp, 12); this.game.audio.hiss({ f0: 1300, f1: 3400, t: 0.16, g: 0.16, q: 0.6 }); this.game.audio.drip(1.6); }
  dip(o, f) { if (this.cool > 0) return; this.cool = 0.6; this.#reach(o, f.pos); f.t = 5; f.v = 3.4; f.dir *= -1; for (const k of o.fish) k.v = Math.max(k.v, 2.4); this.earn(3, ['So close', 'It felt like fish', 'Slippery'][this.n++ % 3], tmp); }
  touch(o, s) { if (this.cool > 0) return; this.cool = 0.6; this.#reach(o, s.pos); s.want = 0; s.shut = 8; this.earn(3, ['It shut!', 'Not a flower', 'Soft. Then not'][this.n++ % 3], tmp); }
  update(dt) {
    const p = this.cat, L = this.level, T = L.tide; this.cool -= dt; for (const o of this.list) {
      const q = o.q, d = flat(p.pos, o.pos), sea = SEA + T.y; o.w.visible = sea < q.y + 0.02; if (d > 45) { for (const f of o.fish) f.group.visible = false; continue; }
      for (const f of o.fish) { f.group.visible = true; f.t -= dt; f.v = damp(f.v, d < 1.6 && p.speed > 2 ? 1.4 : 0.42, 1.2, dt); f.a += f.dir * f.v * dt * 1.7; const r = o.edge(f.a) * 0.58, x = q.x + Math.cos(f.a) * r, z = q.z + Math.sin(f.a) * r; f.r = damp(f.r ?? r, r, 3, dt); f.pos.set(q.x + Math.cos(f.a) * f.r, q.y, q.z + Math.sin(f.a) * f.r); f.group.position.set(f.pos.x, q.y - 0.105 + Math.sin(L.time * 1.3 + f.dir) * 0.02, f.pos.z); f.group.rotation.set(0, Math.atan2(-Math.sin(f.a) * f.dir, Math.cos(f.a) * f.dir), 0); f.bones.tail.rotation.y = Math.sin(L.time * (6 + f.v * 9) + f.dir) * 0.5; }
      if (d < 16) for (const s of o.soft) { if (s.shut && (s.shut -= dt) <= 0) { s.shut = 0; s.want = 1; } s.update(dt); }
      // In up to the belly? No. Straight out again, on the side she came from
      if (this.out && !p.host && p.grounded && d < q.r && p.pos.y < q.y - 0.13 && Math.max(q.floor(p.pos.x, p.pos.z), 0) < q.y - 0.12) { const a = this.last && d > 0.05 ? Math.atan2(this.last.x - p.pos.x, this.last.z - p.pos.z) : p.yaw + Math.PI; p.vel.set(Math.sin(a) * 4.2, 6.2, Math.cos(a) * 4.2); p.grounded = false; p.flung = true; p.peak = p.pos.y; p.wet = 0.8; this.game.audio.splash(); this.game.particles.splash(tmp.copy(p.pos).setY(q.y), 24); this.level.later(0.2, () => this.game.audio.meow(0.8)); if (!this.told) { this.told = true; this.game.hud.hint('That was deeper than it looked', 3); } } else if (d < q.r + 2 && d > 0.3 && p.grounded && p.pos.y > q.y - 0.02) (this.last ||= new V()).copy(p.pos);
    }
  }
}

/** A hammock between two palms. Getting in is the hard part. */
export class Hammock extends Toy {
  constructor(level) {
    super(level, 'hammock'); const [ax, az] = PLACES.hammock.a, [bx, bz] = PLACES.hammock.b, H = level.terrain.heightAt, g = (this.g = new THREE.Group()), A = new V(ax, H(ax, az) + 1.38, az), B = new V(bx, H(bx, bz) + 1.38, bz), len = A.distanceTo(B); this.mid = A.clone().lerp(B, 0.5); this.axis = Math.atan2(B.x - A.x, B.z - A.z); this.sag = 0.80; g.position.copy(this.mid); g.rotation.order = 'YXZ'; g.rotation.y = this.axis - HALF; g.rotation.z = Math.asin((B.y - A.y) / len) * 1; level.scene.add(g);
    // The cloth: gathered at both ends, wide and deep in the middle. Local x runs from tree to tree
    const N = 40, W = 10, L = 1.45, pos = [], uv = [], ix = [], y = (x) => -this.sag * (1 - (x / L) ** 2) ** 0.9 - 0.10, half = (x) => 0.05 + 0.43 * smooth(1, 0.45, Math.abs(x) / L); for (let i = 0; i <= N; i++) for (let j = 0; j <= W; j++) { const x = lerp(-L, L, i / N), s = (j / W) * 2 - 1, k = half(x); pos.push(x, y(x) + s * s * k * 0.52 + (noise2(x * 3, s * 2) - 0.5) * 0.015, s * k); uv.push(i / N * 1.75, j / W); if (i < N && j < W) { const a = i * (W + 1) + j, b = a + W + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } }
    const c = new THREE.BufferGeometry(); c.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); c.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); c.setIndex(ix); c.computeVertexNormals(); const cloth = new THREE.Mesh(c, level.M.stripe), cords = []; for (const s of [-1, 1]) { const end = new V(s * len / 2, 0, 0), knot = new V(s * (L + 0.42), -0.045, 0); cords.push(new THREE.TubeGeometry(new THREE.LineCurve3(end, knot), 4, 0.014, 6)); for (let k = 0; k < 7; k++) cords.push(new THREE.TubeGeometry(new THREE.LineCurve3(knot, new V(s * L * 0.985, y(L * 0.985) + 0.01, ((k - 3) / 3) * 0.052)), 2, 0.005, 5)); cords.push(new THREE.TorusGeometry(0.21, 0.018, 7, 22).rotateX(HALF).translate(s * len / 2, 0, 0)); } const rope = new THREE.Mesh(mergeGeometries(cords), level.M.hay); for (const m of [cloth, rope]) { m.castShadow = m.receiveShadow = true; g.add(m); }
    for (let k = 0; k < 2; k++) { const f = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.11, 60, 1), new THREE.MeshStandardMaterial({ color: 0xf4e6cb, side: THREE.DoubleSide, roughness: 1 })), q = f.geometry.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), h = half(x), down = q.getY(i) < 0; q.setXYZ(i, x, y(x) + h * 0.52 - (down ? 0.09 + 0.02 * (Math.round((x + 0.85) / 1.7 * 60) % 2) : 0), (k ? -1 : 1) * (h + 0.004)); } f.geometry.computeVertexNormals(); g.add(f); }
    this.th = 0; this.om = 0; this.seat = this.mid.clone().setY(this.mid.y - this.sag); this.t = 0; this.drift = 0;
  }
  markers() { return [{ pos: this.seat, label: 'Hammock' }]; }
  target(p) { return flat(p.pos, this.mid) < 1.8 ? { pos: this.seat, label: 'Hop in', range: 2.2, weight: 0.1, act: () => { this.t = 0; this.n = 0; this.from = p.pos.clone(); this.side = Math.sign((p.pos.x - this.mid.x) * Math.cos(this.axis) - (p.pos.z - this.mid.z) * Math.sin(this.axis)) || 1; this.way = Math.cos(p.yaw - this.axis) >= 0 ? this.axis : this.axis + Math.PI; p.attach(this); this.game.audio.jump(); this.game.hud.hint('A and D to swing. Space to get out', 3.5); } } : null; }
  /** Where the cat lies: hangs below the line between the trees, out to the side by the swing. */
  #seat(out) { const s = Math.sin(this.th), c = Math.cos(this.th), r = this.sag + 0.06; return out.set(this.mid.x + Math.cos(this.axis) * s * r, this.mid.y - c * r, this.mid.z - Math.sin(this.axis) * s * r); }
  control(dt, p, input, mv) {
    const t = (this.t += dt), u = smooth(0, 0.5, t); this.#seat(tmp); p.pos.lerpVectors(this.from, tmp, u); p.pos.y += Math.sin(u * Math.PI) * 0.55; p.yaw = dampAngle(p.yaw, this.way, 7, dt); p.pose = t < 0.5 ? 'rise' : t < 6 ? 'loaf' : 'sleep'; p.happy = 1; p.hostSpeed = 0; p.grounded = true; if (t > 0.48 && !this.in) { this.in = true; this.om -= this.side * 1.5; this.game.audio.creak(); } p.model.purr = damp(p.model.purr || 0, t > 1.5 ? 1 : 0, 2, dt); p.model.group.rotation.z = (this.way === this.axis ? 1 : -1) * this.th * u * 0.8;
    // Pushing at the right moment makes it go higher
    if (t > 0.6 && mv.mag > 0.1) this.om += clamp(mv.x * Math.cos(this.axis) - mv.z * Math.sin(this.axis), -1, 1) * 1.5 * dt * (Math.abs(this.th) < 0.8 ? 1 : 0); const n = Math.floor((t - 0.6) / 2.2); if (n > this.n) { this.n = n; this.earn(2, Math.abs(this.om) + Math.abs(this.th) * 2 > 1.5 ? ['Whee', 'Higher'][n % 2] : ['Swinging', 'This is the life', 'Zzz'][n % 3], p.pos); }
    if (t > 0.9 && (input.hit('jump') || input.hit('act'))) { const a = this.axis + HALF; p.vel.set(Math.sin(a) * 2.6 * -this.face(), 4.4, Math.cos(a) * 2.6 * -this.face()); p.yaw = a + (this.face() > 0 ? Math.PI : 0); return false; } return true;
  }
  /** Out on the side that looks to the sea. */
  face() { return Math.cos(this.axis + HALF) < 0 ? -1 : 1; }
  released(p) { p.model.purr = 0; p.model.group.rotation.z = 0; this.in = false; }
  update(dt) { const h = Math.min(dt, 0.033); this.drift += dt; this.om += (-Math.sin(this.th) * 6.2 - this.om * (this.cat.host === this ? 0.22 : 0.55) + Math.sin(this.drift * 0.7) * 0.05 + (this.cat.host === this ? Math.sign(this.om || 1) * 0.10 : 0)) * h; this.th = clamp(this.th + this.om * h, -1.05, 1.05); this.g.rotation.x = this.th; if (this.cat.host === this && this.last * this.om < 0 && Math.abs(this.th) > 0.12) this.game.audio.hiss({ f0: 420, f1: 300, t: 0.3, g: 0.035, q: 3 }); this.last = this.om; }
}

/** A buoy that the tide puts down on the sandbar and picks up again. When its bell starts, the sea is on its way. */
export class Buoy {
  constructor(level) {
    this.level = level; this.game = level.game; const M = level.M, g = (this.g = new THREE.Group()), add = (geo, m, x, y, z, rx = 0, rz = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.rotation.set(rx, 0, rz); q.castShadow = q.receiveShadow = true; g.add(q); return q; }; this.x = PLACES.bar.x; this.z = PLACES.bar.z; const paintM = M.coral.clone(); paintM.color.set(0xd0402c); add(new THREE.CylinderGeometry(0.62, 0.55, 0.42, 30), paintM, 0, 0, 0); add(new THREE.CylinderGeometry(0.64, 0.64, 0.06, 30), M.cream, 0, 0.2, 0); add(new THREE.CylinderGeometry(0.55, 0.12, 0.36, 30), paintM, 0, -0.38, 0); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4, l = 1.25, q = add(new THREE.CylinderGeometry(0.024, 0.028, l, 7), paintM, Math.cos(a) * 0.30, 0.80, Math.sin(a) * 0.30); q.quaternion.setFromUnitVectors(new V(0, 1, 0), new V(-Math.cos(a) * 0.27, l, -Math.sin(a) * 0.27).normalize()); } for (const [y, r] of [[0.62, 0.335], [1.0, 0.25]]) add(new THREE.TorusGeometry(r, 0.016, 6, 26).rotateX(HALF), M.cream, 0, y, 0); add(new THREE.CylinderGeometry(0.16, 0.18, 0.10, 18), M.cream, 0, 1.45, 0); add(new THREE.SphereGeometry(0.085, 16, 10), M.lamp, 0, 1.55, 0);
    const pts = [[0, 0.24], [0.05, 0.235], [0.075, 0.2], [0.085, 0.1], [0.11, 0.03], [0.145, 0]].map((q) => new THREE.Vector2(...q)); this.bell = new THREE.Group(); this.bell.position.y = 1.22; const b = new THREE.Mesh(new THREE.LatheGeometry(pts, 26).translate(0, -0.24, 0), Object.assign(M.chrome.clone(), { side: THREE.DoubleSide })); b.material.color.set(0xc99a4a); b.material.roughness = 0.35; b.castShadow = true; this.bell.add(b); g.add(this.bell); g.position.set(this.x, SEA, this.z); level.scene.add(g); this.tilt = 1; this.t = 0; this.next = 2; this.col = level.physics.addCylinder({ x: this.x, z: this.z, r: 0.66, top: SEA + 0.35, bottom: SEA - 3 }); this.ground = level.terrain.heightAt(this.x, this.z);
  }
  ring(g) { const A = this.game.audio, d = flat(this.g.position, this.cat ? this.cat.pos : this.game.player.pos), k = g * smooth(120, 6, d); if (k > 0.01) [[1, 1, 2.6], [2.02, 0.55, 1.8], [2.74, 0.35, 1.2], [4.1, 0.2, 0.7]].forEach(([m, a, t]) => A.tone({ f: 392 * m, f1: 391 * m, t, g: 0.05 * a * k, wet: 1, a: 0.003, bus: A.air })); this.swing = 1; }
  update(dt) {
    this.t += dt; const L = this.level, T = L.tide, h = this.ground - SEA, w = T.surf(this.x, this.z, h), deep = w - h, up = smooth(0.18, 0.62, deep); this.tilt = damp(this.tilt, 1 - up, 1.5, dt); const t = this.t, sway = up * (0.09 + 0.10 * smooth(0.1, 0.5, deep) * 0.5); this.y = damp(this.y ?? 0, Math.max(h + lerp(0.50, 0.30, this.tilt), w + 0.12), 4, dt); this.g.position.y = SEA + this.y; this.g.rotation.set(this.tilt * 1.12 + Math.sin(t * 0.9) * sway, 0.6, this.tilt * 0.2 + Math.sin(t * 1.17 + 1) * sway); this.swing = damp(this.swing || 0, 0, 0.8, dt); this.bell.rotation.x = -this.g.rotation.x * 0.8 + Math.sin(t * 5) * 0.35 * this.swing; this.col.on = this.tilt > 0.6; this.col.t0 = this.ground + 0.62;
    if (up > 0.25 && (this.next -= dt) < 0) { this.next = rnd(2.2, 4.2); this.ring(rnd(0.5, 1)); }
  }
}
