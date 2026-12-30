import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, damp, dampAngle, lerp, noise2, rng, smooth, TAU, wrapAngle } from '../../core/util.js';
import { makeFish } from '../../entities/animals.js';
import { BILL, makePuffin } from '../../entities/puffin.js';
import { scatter } from '../../world/plants.js';
import { Toy } from '../toy.js';
import { PLACES } from './layout.js';

// A small colony of puffins at the edge of the cliff. They live in burrows in the turf. Whoever runs sends them all underground; whoever lies still has them all around her after a while.
// One of them fishes. It comes in from the sea with its bill full, lands badly, and loses a fish.

const V = THREE.Vector3, tmp = new V(), tm2 = new V(), PI = Math.PI, rnd = (a, b) => a + (b - a) * Math.random(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), HOME = PLACES.puffins, FISHER = 6;
/** Colors a shape, by how high up each point is */
const PAINT = (q, f) => { const p = q.attributes.position, a = new Float32Array(p.count * 3), c = new THREE.Color(); for (let i = 0; i < p.count; i++) { c.set(f(p.getY(i), i)); a.set([c.r, c.g, c.b], i * 3); } q.setAttribute('color', new THREE.BufferAttribute(a, 3)); return q; };
/** The way out of burrow i, as x and z */
const out = (b) => [Math.sin(b[2]), Math.cos(b[2])];

/** Everything that stands still: hoods of turf over the holes, dark tunnels, trodden earth in front, and thrift */
function buildBurrows(level) {
  const H = level.heightAt, P = [], C = [], I = [], R = rng(77), turf = [0.120, 0.205, 0.040], turf2 = [0.210, 0.270, 0.070], earth = [0.300, 0.190, 0.105], dry = [0.470, 0.330, 0.200], dark = [0.070, 0.042, 0.024], mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], clamp(t))), put = (x, y, z, c) => { P.push(x, y, z); C.push(...c); return P.length / 3 - 1; };
  /* `up`: which way its surface looks in the middle, 1 or -1. Shadows go wrong when it is turned around */ const sheet = (rows, cols, up, f) => { const s = P.length / 3; for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) put(...f(i / rows, j / cols)); const q = s + (rows >> 1) * (cols + 1) + (cols >> 1), X = (k, c) => P[k * 3 + c], r = q + cols + 1, turned = ((X(q + 1, 2) - X(q, 2)) * (X(r, 0) - X(q, 0)) - (X(q + 1, 0) - X(q, 0)) * (X(r, 2) - X(q, 2))) * up < 0; for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = s + i * (cols + 1) + j, b = a + cols + 1; I.push(...(turned ? [a, b, a + 1, a + 1, b, b + 1] : [a, a + 1, b, a + 1, b + 1, b])); } };
  const curve = (K, t) => { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], u = smooth(0, 1, (t - a[0]) / (b[0] - a[0])); return a.map((v, k) => lerp(v, b[k], u)); };
  /* The hood: how far back, half its width, its height */ const HOOD = [[0, 0.00, 0.165, 0.200], [0.10, -0.05, 0.235, 0.252], [0.32, -0.24, 0.340, 0.245], [0.66, -0.60, 0.380, 0.130], [1, -1.05, 0.30, -0.03]];
  for (const b of HOME.burrows) {
    const [sx, sz] = out(b), at = (d, s) => [b[0] + sx * d + sz * s, b[1] + sz * d - sx * s], g0 = H(b[0], b[1]);
    sheet(16, 18, 1, (v, u) => { const [, d, w, h] = curve(HOOD, v), a = u * PI, n = (noise2(b[0] * 9 + u * 5 + 3, b[1] * 9 + v * 6) - 0.5) * 0.05 * smooth(0, 0.2, v), [x, z] = at(d + n, Math.cos(a) * (w + n) * (1 + 0.15 * smooth(0.12, 0.4, v))), s = Math.sin(a), y = H(x, z) + s * (h + n) - 0.035 * (1 - s); return [x, y, z, mix(mix(earth, dry, noise2(x * 30, z * 30)), mix(turf, turf2, noise2(x * 14 + 5, z * 14)), smooth(0.02, 0.16, v + (noise2(x * 22, z * 22 + 7) - 0.5) * 0.12))]; });
    // The tunnel: it goes down into the dark
    const deep = [0.004, 0.003, 0.002]; sheet(9, 16, -1, (v, u) => { const a = u * PI, w = lerp(0.165, 0.10, v) * (v > 0.95 ? 0.02 : 1), h = lerp(0.200, 0.12, v), [x, z] = at(lerp(0.0, -0.55, v), Math.cos(a) * w); return [x, H(x, z) + Math.sin(a) * h - 0.035 * (1 - Math.sin(a)), z, mix(mix(earth, dark, 0.35 + 0.5 * noise2(x * 40, z * 40 + u * 9)), deep, smooth(0, 0.6, v))]; });
    sheet(6, 6, 1, (v, u) => { const d = lerp(0.05, -0.55, v), [x, z] = at(d, (u - 0.5) * 0.36); return [x, H(x, z) + 0.012, z, mix(earth, deep, smooth(0.05, 0.6, v))]; });
    // Earth they have dug out
    sheet(8, 20, 1, (v, u) => { const a = (u - 0.5) * 2.7, n0 = noise2(u * 6 + b[0], b[1]), r = v * (0.26 + 0.26 * n0), [x, z] = at(-0.05 + Math.cos(a) * r, Math.sin(a) * r * 0.85), n = noise2(x * 16, z * 16), n2 = noise2(x * 55, z * 55), y = H(x, z) + (0.010 + 0.022 * n + 0.010 * n2) * smooth(1, 0.5, v) - 0.02 * smooth(0.75, 1, v); return [x, y, z, mix(mix(earth, dry, n * 0.7 + n2 * 0.5), turf, 0.25 * smooth(0.7, 1, v))]; });
    level.physics.addCylinder({ x: b[0] - sx * 0.42, z: b[1] - sz * 0.42, r: 0.27, top: g0 + 0.22, bottom: g0 - 0.6, tag: 'nocam' });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; level.scene.add(m);
  // Thrift: round pink heads over a cushion of thin leaves
  const paint = PAINT, parts = thrift(R);
  const blades = []; for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.012 + 0.03 * R(), h = 0.07 + 0.07 * R(), q = new THREE.PlaneGeometry(0.010, h, 1, 3), qp = q.attributes.position, bow = 0.25 + 0.5 * R(); for (let k = 0; k < qp.count; k++) { const u = qp.getY(k) / h + 0.5; qp.setXYZ(k, qp.getX(k) * (1 - u * 0.85), u * h * (1 - bow * 0.3 * u), u * u * h * bow); } q.rotateY(a); q.translate(Math.sin(a) * r, 0, Math.cos(a) * r); q.computeVertexNormals(); const nn = q.attributes.normal; for (let k = 0; k < nn.count; k++) nn.setXYZ(k, nn.getX(k) * 0.3, 0.95, nn.getZ(k) * 0.3); blades.push(paint(q, (y) => (y < 0.02 ? 0x3e6420 : y < 0.06 ? 0x5d8a2e : 0x86a94a))); }
  const tuft = mergeGeometries(blades), T = []; for (const b of HOME.burrows) { const [sx, sz] = out(b); for (let i = 0; i < 190; i++) { const v = 0.06 + 0.86 * R(), [, d, w, h] = curve(HOOD, v), a = (0.5 + 0.5 * Math.sign(R() - 0.5) * R() ** 0.6) * PI, c = Math.cos(a) * w * (1 + 0.15 * smooth(0.12, 0.4, v)), x = b[0] + sx * d + sz * c, z = b[1] + sz * d - sx * c; T.push({ x, y: H(x, z) + Math.sin(a) * h - 0.035 * (1 - Math.sin(a)) - 0.006, z, s: R.range(0.6, 1.25), ry: R() * TAU, rx: 0, rz: 0 }); } } level.scene.add(scatter(tuft, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), T, { cast: false }));
  const cushion = mergeGeometries(parts), items = []; for (let i = 0; i < 260; i++) { const a = R() * TAU, r = 1.5 + Math.sqrt(R()) * 11, x = HOME.x + Math.cos(a) * r, z = HOME.z + Math.sin(a) * r * 1.25, near = Math.min(...HOME.burrows.map((b) => Math.hypot(x - b[0], z - b[1]))); if (near < 0.75 || H(x, z) < 12 || noise2(x * 0.45 + 30, z * 0.45) < 0.42 || Math.abs(H(x + 0.6, z) - H(x - 0.6, z)) > 0.9) continue; items.push({ x, y: H(x, z) - 0.005, z, s: R.range(0.8, 1.5), ry: R() * TAU, rx: 0, rz: 0 }); } level.scene.add(scatter(cushion, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }), items, { cast: false }));
}

/** A cushion of thrift: thin leaves, and round pink heads over them. `R`: where its chance comes from */
export function thrift(R) {
  const paint = PAINT, parts = [], pinks = [0xe08fb4, 0xd878a4, 0xeaa6c4];
  for (let i = 0; i < 26; i++) { const a = R() * TAU, r = Math.sqrt(R()) * 0.075, q = new THREE.ConeGeometry(0.0035, 0.07, 3, 1, true); q.translate(0, 0.03, 0); q.rotateZ(-0.7 * (r / 0.075)); q.rotateY(a); q.translate(Math.cos(a) * r, 0, -Math.sin(a) * r); parts.push(paint(q, (y) => (y > 0.02 ? 0x6f8f45 : 0x3d5a28))); }
  for (let i = 0; i < 7; i++) { const a = i * 2.4, r = 0.018 + 0.011 * i * R(), h = 0.10 + 0.05 * R(), lean = r * 3, x = Math.cos(a), z = -Math.sin(a), st = new THREE.CylinderGeometry(0.0018, 0.0022, h, 4, 1, true); st.translate(0, h / 2, 0); st.rotateZ(-lean); st.rotateY(a); st.translate(x * r, 0, z * r); parts.push(paint(st, () => 0x6d7a48)); const hd = new THREE.SphereGeometry(0.0125, 9, 6), hp = hd.attributes.position; for (let k = 0; k < hp.count; k++) { const s = 1 + 0.22 * noise2(hp.getX(k) * 420 + i * 9, hp.getZ(k) * 420 + hp.getY(k) * 300); hp.setXYZ(k, hp.getX(k) * s, hp.getY(k) * s * 0.72, hp.getZ(k) * s); } const reach = r + Math.sin(lean) * h; hd.translate(x * reach, Math.cos(lean) * h, z * reach); parts.push(paint(hd, () => pinks[i % 3])); }
  return parts;
}

export class Puffins extends Toy {
  constructor(level) {
    super(level, 'puffins'); buildBurrows(level); this.calm = 0; this.t = 0; this.done = new Set(); this.sea = 14; this.center = new V(HOME.x, level.heightAt(HOME.x, HOME.z), HOME.z);
    this.list = Array.from({ length: 7 }, (_, i) => {
      const h = [0, 0, 1, 2, 3, 4, 5][i], b = makePuffin(), H = HOME.burrows[h], [sx, sz] = out(H), m = { b, i, h, pos: new V(), home: new V(H[0], 0, H[1]), dir: H[2], sx, sz, spot: new V(), yaw: H[2] + rnd(-1, 1), v: 0, vel: new V(), bank: 0, state: 'out', t: rnd(1, 6), hid: 0, s: {}, a: rnd(0, TAU) }; m.home.y = level.heightAt(H[0], H[1]); b.group.rotation.order = 'YXZ'; b.group.scale.multiplyScalar(rnd(0.95, 1.05)); level.scene.add(b.group); this.#stand(m); m.pos.copy(m.spot); return m;
    });
    // Sand eels, crosswise in the bill of the one that fishes, and the one it loses
    const small = (s) => { const f = makeFish(); f.group.scale.set(s * 0.6, s * 0.7, s); f.group.traverse((o) => { if (o.isMesh) o.castShadow = false; }); return f.group; }, F = this.list[FISHER]; this.catch = new THREE.Group(); for (let i = 0; i < 5; i++) { const f = small(0.23 - i * 0.012); f.position.set((i % 2 ? -1 : 1) * 0.006, -0.004 - (i % 2) * 0.003, -0.017 + i * 0.0085); f.rotation.set(0.22 * (i % 2 ? 1 : -1), (i % 2 ? 1 : -1) * PI / 2, 0, 'YXZ'); this.catch.add(f); } this.catch.position.copy(BILL); F.b.b.head.add(this.catch); this.catch.visible = false;
    this.fish = { group: small(0.34), pos: new V(), on: false, t: 0, v: new V() }; this.fish.group.visible = false; level.scene.add(this.fish.group);
  }
  markers() { const near = this.fish.on ? [{ pos: this.fish.pos, label: 'A little fish' }] : []; return [{ pos: tmp.copy(this.center).setY(this.center.y + 0.6).clone(), label: 'Puffins' }, ...near]; }
  /** For the dog, see kevinBuddy.js */
  groundBirds() { return this.list.filter((m) => m.state === 'out').map((m) => ({ pos: m.pos, shoo: () => this.#alarm(m) })); }
  #y(x, z) { return this.level.heightAt(x, z); }
  /** Another place to stand, in front of its own burrow */
  #stand(m) { const r = rnd(0.7, 1.9), a = m.dir + rnd(-1.1, 1.1); m.spot.set(m.home.x + Math.sin(a) * r, 0, m.home.z + Math.cos(a) * r); m.spot.y = this.#y(m.spot.x, m.spot.z); }
  /** They growl like a small door that wants oil, mostly from under the ground */
  #growl(m, g = 1) { const k = g * smooth(17, 2, m.pos.distanceTo(this.cat.pos)); if (k > 0.03) this.game.audio.voice({ pitch: [150, 124, 142, 98], form1: [430, 640, 520, 380], form2: [1200, 1500, 1350, 1000], t: rnd(0.8, 1.2), g: 0.075 * k, vib: 14 }); }
  #once(k, points, label, pos) { if (this.done.has(k)) return; this.done.add(k); this.earn(points, label, pos); }
  #alarm(m) { if (m.i === FISHER || m.i === 5) { this.#off(m); return; } m.state = 'run'; m.t = rnd(0, 0.25); }
  #off(m) { m.state = 'fly'; m.hid = 0; m.in = false; m.t = m.i === FISHER ? rnd(10, 15) : rnd(8, 12); m.vel.set(-2.5, 1.8, rnd(-1, 1)); m.full = false; if (m.pos.distanceTo(this.cat.pos) < 12) this.game.audio.hiss({ f0: 420, f1: 900, t: 0.35, g: 0.06, q: 0.8 }); }
  target(p) {
    const f = this.fish; if (f.on && f.v.lengthSq() < 0.01 && p.pos.distanceTo(f.pos) < 1.0) return { pos: f.pos, label: 'Eat the little fish', range: 1.0, weight: -0.5, act: () => { p.yaw = Math.atan2(f.pos.x - p.pos.x, f.pos.z - p.pos.z); p.swat(); f.on = false; f.group.visible = false; this.game.audio.hiss({ f0: 900, f1: 500, t: 0.12, g: 0.07 }); this.game.particles.sparkle(tmp.copy(f.pos).setY(f.pos.y + 0.15), 8); if (this.done.has('fish')) this.game.hud.pop(0, 'One more little fish', f.pos); else this.#once('fish', 4, 'A little fish that somebody lost', f.pos); } };
    const m = this.list.find((q) => q.state === 'in' && Math.hypot(p.pos.x - q.home.x - q.sx * 0.25, p.pos.z - q.home.z - q.sz * 0.25) < 0.75); if (!m || this.poke) return null; return { pos: tm2.copy(m.home).setY(m.home.y + 0.12).clone(), label: 'Reach into the burrow', range: 0.9, act: () => { p.yaw = Math.atan2(m.home.x - p.pos.x, m.home.z - p.pos.z); p.swat(); this.poke = { m, t: 0 }; } };
  }
  update(dt) {
    const p = this.cat, C = this.game.camera.position, d = flat(p.pos, HOME), seen = d < 95 || flat(C, HOME) < 95; for (const m of this.list) m.b.group.visible = seen && !(m.state === 'in' && m.hid > 0.98); if (!seen) return; this.t += dt; const play = this.game.state === 'play';
    if (play && d < 15 && !this.told) { this.told = true; this.game.hud.hint('Puffins. Anything that runs sends them underground. Keep still, and see who comes', 6); }
    const free = !p.host && p.grounded, still = play && free && p.speed < 0.25 && p.swatT <= 0; this.calm = still && d < 13 ? this.calm + dt : 0;
    const loud = p.host ? 0 : p.lunging || !p.grounded ? 6 : p.speed > 3.4 ? 5.5 : p.stalking ? 0.55 : p.speed > 0.5 ? 1.9 : 0;
    // Who is on the way to her? One goes first; when nothing has happened to it, the others follow
    const come = this.list.filter((m) => m.state === 'come' || m.state === 'near'), room = this.calm < 2.2 ? 0 : this.calm < 9 ? 1 : 5; if (come.length < room && (this.next = (this.next || 0) - dt) < 0) { const m = this.list.filter((q) => q.state === 'out' && q.pos.distanceTo(p.pos) < 14).sort((a, b) => a.pos.distanceTo(p.pos) - b.pos.distanceTo(p.pos))[0]; if (m) { m.state = 'come'; m.t = 0; m.stop = rnd(0.8, 1.6); m.n = [0, 1, 2, 3, 4].find((k) => !come.some((q) => q.n === k)) ?? 0; this.next = come.length ? rnd(0.5, 1.3) : 0.2; } }
    if (come.filter((m) => m.state === 'near').length >= 4) this.#once('circle', 5, 'A circle of puffins, and a cat in the middle', p.pos); this.#pair(dt); this.#poking(dt, p); this.#falling(dt); let close = null, cd = 2.6;
    for (const m of this.list) {
      const pd = m.pos.distanceTo(p.pos), s = {}; if (m.state !== 'fly' && m.state !== 'in' && pd < cd) { cd = pd; close = m; }
      if (loud && pd < loud && m.state !== 'run' && m.state !== 'in' && m.state !== 'fly' && play) this.#alarm(m);
      if (m.state === 'fly') this.#fly(dt, m, s, p); else this.#walk(dt, m, s, p, pd, loud); m.b.group.position.copy(m.pos); m.b.group.rotation.set(m.state === 'fly' ? m.pitch || 0 : 0, m.yaw, m.bank); m.b.update(dt, s); m.b.detail(C.distanceTo(m.pos)); this.catch.visible = !!this.list[FISHER].full;
    }
    if (close && still) p.gaze = tmp.copy(close.pos).setY(close.pos.y + 0.2).clone();
    if ((this.talk = (this.talk ?? 4) - dt) < 0) { this.talk = rnd(4, 10); const m = this.list[(Math.random() * 7) | 0]; if (m.state !== 'fly') this.#growl(m, m.state === 'in' ? 1 : 0.6); }
  }
  /** On foot. `hid` is how deep it sits in its burrow, 0 = outside */
  #walk(dt, m, s, p, pd, loud) {
    let goal = null, speed = 0.32, face = null; m.t -= dt; m.bank = damp(m.bank, 0, 6, dt); const door = tmp.set(m.home.x + m.sx * 0.22, 0, m.home.z + m.sz * 0.22), a = wrapAngle(Math.atan2(p.pos.x - m.pos.x, p.pos.z - m.pos.z) - m.yaw);
    if (m.state === 'out' && m.i === FISHER) { this.trip = (this.trip ?? 1) - dt; if (m.full && (m.land += dt) > 3.2) { m.state = 'run'; m.t = 0; } else if (!m.full && this.trip < 0) this.#off(m); if (m.state === 'fly') return; }
    if (m.state === 'out') {
      m.hid = damp(m.hid, 0, 4, dt); if (m.bill) { goal = m.bill.at; if (flat(m.pos, goal) < 0.06) { goal = null; face = m.bill.yaw; if (m.bill.on) { s.look = Math.sin(this.t * 9) * 0.55; s.nod = 0.28 + 0.1 * Math.sin(this.t * 4.5); } } }
      else if (flat(m.pos, m.spot) > 0.08) goal = m.spot; else { if (m.t < 0) { m.t = rnd(2, 7); const r = Math.random(); if (r < 0.4) this.#stand(m); m.s = r < 0.55 ? { look: rnd(-1.2, 1.2) } : r < 0.72 ? { nod: 0.9 } : r < 0.86 ? { flap: 1 } : { look: rnd(-0.4, 0.4) }; if (m.s.flap) m.t = 1.1; } Object.assign(s, m.s); if (s.flap) { s.fly = 0.22; s.flap = 1; } } if (pd < 5 && loud > 0 && !m.bill) s.look = clamp(a, -1.8, 1.8);
    } else if (m.state === 'run') {
      if (m.t > 0) { s.look = clamp(a, -1.8, 1.8); s.nod = -0.2; } else { speed = 1.9; goal = m.in ? m.home : door; s.fly = 0; if (!m.in && flat(m.pos, door) < 0.09) m.in = true; if (m.in) { goal = null; face = m.dir + PI; m.hid = Math.min(1, m.hid + dt * 2.6); if (m.hid >= 1) { m.state = 'in'; m.in = false; m.t = rnd(3.5, 6.5); m.yaw = m.dir; m.full = false; if (Math.random() < 0.5) this.#growl(m); } } }
    } else if (m.state === 'in') { // waits until it is quiet outside, then only the head comes up
      if (loud && pd < 7) m.t = Math.max(m.t, 2.2); const quiet = pd > 9 || p.idle > 1; if (this.poke?.m === m) m.t = 3; if (m.t < 0 && quiet) { m.state = 'peep'; m.t = rnd(1.8, 3.2); m.seen = pd < 10; }
    } else if (m.state === 'peep') { m.hid = damp(m.hid, 0.40, 5, dt); face = m.dir; s.look = Math.sin(this.t * 1.7 + m.i) * 1.1; if (m.t < 0) { if (m.seen) this.#once('peep', 3, 'One by one they look out again', m.pos); m.state = 'out'; this.#stand(m); m.t = 1; }
    } else if (m.state === 'come') { // a few steps, a look, a few more steps
      const place = this.#seat(m, p); if (this.calm <= 0) { m.state = 'out'; m.t = 0; } else if (flat(m.pos, place) < 0.07) { m.state = 'near'; m.t = 0; m.touch = 0; } else { m.stop -= dt; if (m.stop < -0.6) m.stop = rnd(0.9, 1.9); if (m.stop > 0) { goal = place; speed = 0.62; } else { s.look = clamp(a, -1.6, 1.6); s.nod = 0.15; } }
    } else if (m.state === 'near') {
      face = Math.atan2(p.pos.x - m.pos.x, p.pos.z - m.pos.z); m.touch += dt; if (this.calm <= 0) { m.state = 'out'; m.t = rnd(0, 1.5); } else if (m.n === 0) { const u = m.touch % 9, k = smooth(1.2, 1.9, u) * smooth(3.4, 2.7, u); s.nod = k * 0.5; s.look = u > 4 ? Math.sin(u * 2.1) * 0.7 : 0; if (m.touch > 2 && !m.kissed) { m.kissed = true; p.happy = Math.max(p.happy, 2.5); this.#growl(m, 0.5); this.#once('nose', 5, 'Beak to nose', m.pos); } } else { s.look = Math.sin(m.touch * 0.9 + m.i * 2) * 0.6; s.nod = Math.max(0, Math.sin(m.touch * 1.3 + m.i)) * 0.3; }
    }
    if (m.state !== 'near') m.kissed = m.state === 'come' ? m.kissed : false;
    if (goal) { const q = flat(goal, m.pos), want = Math.atan2(goal.x - m.pos.x, goal.z - m.pos.z), turn = Math.abs(wrapAngle(want - m.yaw)); m.yaw = dampAngle(m.yaw, want, speed > 1 ? 14 : 6, dt); m.v = damp(m.v, Math.min(speed, q * 5 + 0.05) * (turn > 1.2 ? 0.15 : 1), 10, dt); const st = Math.min(m.v * dt, q); m.pos.x += ((goal.x - m.pos.x) / (q || 1)) * st; m.pos.z += ((goal.z - m.pos.z) / (q || 1)) * st; } else { m.v = damp(m.v, 0, 12, dt); if (face !== null) m.yaw = dampAngle(m.yaw, face, 7, dt); }
    if (m.hid > 0.01) { const k = 0.22 - 0.62 * m.hid; m.pos.x = damp(m.pos.x, m.home.x + m.sx * k, 16, dt); m.pos.z = damp(m.pos.z, m.home.z + m.sz * k, 16, dt); if (m.state === 'in') m.pos.set(m.home.x + m.sx * k, 0, m.home.z + m.sz * k); s.nod = Math.max(s.nod || 0, m.state === 'run' ? 0.7 * smooth(0.1, 0.5, m.hid) : 0); }
    else for (const o of this.list) if (o !== m && o.state !== 'fly' && o.state !== 'in' && o.hid < 0.1 && !(m.bill && o.bill)) { const dx = m.pos.x - o.pos.x, dz = m.pos.z - o.pos.z, q = Math.hypot(dx, dz); if (q < 0.21 && q > 1e-4) { m.pos.x += (dx / q) * (0.21 - q) * 0.5; m.pos.z += (dz / q) * (0.21 - q) * 0.5; } }
    m.pos.y = this.#y(m.pos.x, m.pos.z) + 0.004 - 0.15 * smooth(0.25, 0.75, m.hid); if (speed > 1 && goal && m.v > 0.5) s.nod = 0.25; s.v = m.v;
  }
  /** Places around her: the first right in front of her nose, the others in a ring */
  #seat(m, p) { const a = p.yaw + [0, 0.95, -0.95, 1.9, -1.9][m.n], r = [0.50, 0.72, 0.74, 0.80, 0.78][m.n]; return tm2.set(p.pos.x + Math.sin(a) * r, 0, p.pos.z + Math.cos(a) * r); }
  /** The pair of the first burrow rattle their bills against each other */
  #pair(dt) {
    const [a, b] = this.list, both = a.state === 'out' && b.state === 'out'; if (!this.bill) { if (both && (this.wait = (this.wait ?? 3) - dt) < 0) { const y = rnd(0, TAU), x = a.home.x + a.sx * 0.95, z = a.home.z + a.sz * 0.95, k = 0.135; this.bill = { t: 0, clack: 0 }; a.bill = { at: new V(x - Math.sin(y) * k, 0, z - Math.cos(y) * k), yaw: y }; b.bill = { at: new V(x + Math.sin(y) * k, 0, z + Math.cos(y) * k), yaw: y + PI }; } return; }
    const B = this.bill, ready = [a, b].every((m) => flat(m.pos, m.bill.at) < 0.07 && Math.abs(wrapAngle(m.yaw - m.bill.yaw)) < 0.3); if (ready) B.t += dt; a.bill.on = b.bill.on = ready; B.old = (B.old || 0) + dt; if (ready && (B.clack -= dt) < 0) { B.clack = 0.17; const k = smooth(12, 1.5, a.pos.distanceTo(this.cat.pos)); if (k > 0.05) this.game.audio.hiss({ f0: 2100, f1: 1500, t: 0.025, g: 0.07 * k, q: 3 }); } if (!both || B.t > 6 || B.old > 20) { a.bill = b.bill = this.bill = null; this.wait = rnd(9, 20); }
  }
  /** A paw in the burrow: somebody lives there, and has a strong bill */
  #poking(dt, p) {
    const k = this.poke; if (!k) return; const was = k.t; k.t += dt; if (was < 0.45 && k.t >= 0.45) { this.#growl(k.m, 1.6); this.game.audio.hiss({ f0: 1700, f1: 900, t: 0.05, g: 0.10, q: 2 }); if (!p.host && p.grounded) { p.vel.set(k.m.sx * 2.6, 2.7, k.m.sz * 2.6); p.grounded = false; p.pos.y += 0.02; } k.m.state = 'peep'; k.m.t = 1.6; k.m.hid = 0.7; k.m.seen = false; this.#once('burrow', 3, 'Somebody lives here', k.m.home); } if (k.t > 0.45 && k.t < 1.4) k.m.state = 'peep'; if (k.t > 3) this.poke = null;
  }
  #falling(dt) { const f = this.fish; if (!f.on) return; f.t += dt; if (f.v.lengthSq() > 0) { f.v.y -= 9 * dt; f.pos.addScaledVector(f.v, dt); f.group.rotation.set(f.t * 7, f.yaw, 0, 'YXZ'); const y = this.#y(f.pos.x, f.pos.z) + 0.016; if (f.pos.y < y) { f.pos.y = y; f.v.set(0, 0, 0); f.group.rotation.set(0, f.yaw, PI / 2, 'YXZ'); } } f.group.position.copy(f.pos); f.group.visible = true; if (f.t > 90 && flat(this.cat.pos, f.pos) > 6) { f.on = false; f.group.visible = false; } }
  /** Fast wings, wide rounds over the water, then straight in. It has never landed well */
  #fly(dt, m, s, p) {
    m.t -= dt; const near = Math.hypot(p.pos.x - m.spot.x, p.pos.z - m.spot.z), back = m.t < 0 && (near > 7 || this.calm > 0.5 || p.stalking), H = m.i === FISHER; if (back && !m.back) { m.back = true; m.full = H; this.#stand(m); } if (!back) m.back = false; const to = back ? m.pos.distanceTo(m.spot) : 99; s.fly = 1; s.flap = 1;
    if (back) tmp.copy(m.spot).setY(m.spot.y + 0.05 + clamp(to * 0.24 - 0.12, 0, 5)); else { m.a += dt * 0.62; tmp.set(HOME.x - 27 + Math.cos(m.a) * 14, this.sea + (H ? 1.5 : 3) + Math.sin(this.t * 0.5 + m.i) * 1.5, HOME.z + Math.sin(m.a) * 17); }
    const speed = back ? clamp(to * 1.9, 1.6, 9) : 9.5; tmp.sub(m.pos); const l = tmp.length() || 1; tmp.multiplyScalar(speed / l); m.vel.lerp(tmp, 1 - Math.exp(-(back && to < 5 ? 6 : 2.2) * dt)); m.pos.addScaledVector(m.vel, dt); m.pos.y = Math.max(m.pos.y, this.#y(m.pos.x, m.pos.z) + (to < 1.2 ? 0.02 : 0.35), 2); const h = Math.hypot(m.vel.x, m.vel.z), was = m.yaw; m.yaw = dampAngle(m.yaw, Math.atan2(m.vel.x, m.vel.z), 6, dt); m.bank = damp(m.bank, clamp(-wrapAngle(m.yaw - was) / Math.max(dt, 1e-3) * 0.4, -0.8, 0.8), 5, dt); m.pitch = -Math.atan2(m.vel.y, Math.max(h, 2)) * 0.6 - (back ? smooth(4, 0.8, to) * 0.5 : 0);
    if (back && to < 0.28) { // a bump, and one fish less
      m.state = 'out'; m.back = false; m.t = rnd(4, 7); m.s = { nod: 0.7 }; m.pitch = 0; m.v = 1.1; m.spot.x += Math.sin(m.yaw) * 0.3; m.spot.z += Math.cos(m.yaw) * 0.3; if (m.pos.distanceTo(p.pos) < 14) this.game.audio.hiss({ f0: 300, f1: 160, t: 0.12, g: 0.10, q: 0.8 }); if (H && !this.fish.on) { const f = this.fish; f.on = true; f.t = 0; f.yaw = rnd(0, TAU); f.pos.copy(m.pos).setY(m.pos.y + 0.24); f.v.set(Math.sin(m.yaw) * 1.1 + rnd(-0.4, 0.4), 1.3, Math.cos(m.yaw) * 1.1 + rnd(-0.4, 0.4)); if (near < 25 && !this.done.has('fish')) this.game.hud.hint('It has lost one of its fish', 4); }
      if (H) { this.trip = rnd(30, 50); m.land = 0; }
    }
  }
}
