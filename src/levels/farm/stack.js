import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, damp, dampAngle, lerp, noise2, rng, smooth, TAU, wrapAngle } from '../../core/util.js';
import { makePuffin } from '../../entities/puffin.js';
import { wreath } from '../../entities/wreath.js';
import { scatter } from '../../world/plants.js';
import { rockMaterial } from '../../world/materials.js';
import { drape, hollow, strew } from '../naps.js';
import { Toy } from '../toy.js';
import { STACK } from './layout.js';
import { thrift } from './puffins.js';

// The rock in the sea. Long ago somebody lived out here by himself, in a hut of dry stones like those on Skellig Michael. Half of it has fallen in. His bell still hangs beside it, and the puffins still know what it means.
// It is one leap from the cliffs for the donkeycorn, and for nobody else. Nothing in the game says so.

const V = THREE.Vector3, PI = Math.PI, tmp = new V(), tm2 = new V(), rnd = (a, b) => a + (b - a) * Math.random(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** The hut: its middle, and which way it lies open. Half the opening, in radians. */
const HUT = { x: STACK.x - 2.2, z: STACK.z - 1.6, yaw: 0.55, r: 1.22, open: 1.02 }, BELL = [1.85, 1.35];
const at = (x, z, out = new V()) => { const s = Math.sin(HUT.yaw), c = Math.cos(HUT.yaw); return out.set(HUT.x + x * c + z * s, 0, HUT.z - x * s + z * c); };
/** How high the wall still stands, at an angle from the middle of the opening. */
const wall = (a) => { const k = Math.abs(wrapAngle(a)); return k < HUT.open ? 0 : lerp(0.42, 1.62, smooth(HUT.open, 2.0, k)) + (noise2(a * 3 + 20, 4) - 0.5) * 0.35; };

/** One stone, with its edges worn off. */
function stone(R, w, h, d) {
  const g = new THREE.BoxGeometry(1, 1, 1, 3, 2, 3), p = g.attributes.position, o = R() * 50, v = new V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const l = Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)) / (v.length() || 1), k = lerp(1, l * 1.28, 0.42), n = 1 + (noise2(v.x * 2.3 + v.y * 1.7 + o, v.z * 2.3 - v.y + o) - 0.5) * 0.3; p.setXYZ(i, v.x * k * n * w, v.y * k * n * h, v.z * k * n * d); } g.computeVertexNormals(); return g;
}

export class Stack extends Toy {
  exit = 'Get up';
  constructor(level) {
    super(level, 'stack'); this.top = new V(STACK.x, level.heightAt(STACK.x, STACK.z), STACK.z); this.rest = this.t = 0; this.swing = this.swung = 0; this.rung = -1; const y = level.heightAt(HUT.x, HUT.z); this.y = y; this.view = { yaw: HUT.yaw + 0.35, pitch: 0.2, dist: 2.6, look: new V(HUT.x, y + 0.35, HUT.z) };
    this.#build(level, y); this.birds = Array.from({ length: 5 }, (_, i) => { const b = makePuffin(); b.group.rotation.order = 'YXZ'; b.group.visible = false; level.scene.add(b.group); return { b, i, pos: new V(), vel: new V(), spot: new V(), state: 'away', yaw: 0, v: 0, bank: 0, pitch: 0, t: 0, s: {} }; });
  }
  #build(level, y0) {
    const { scene, physics: ph, M, heightAt: H } = level, R = rng(303), list = []; const put = (g, x, y, z, ry = 0, rx = 0, rz = 0) => { g.rotateZ(rz); g.rotateX(rx); g.rotateY(ry); g.translate(x, y, z); list.push(g); };
    // The hut: rings of flat stones, each a little farther in than the one below
    for (let j = 0, y = 0; y < 1.75; j++) { const h = R.range(0.105, 0.135), r = HUT.r * Math.sqrt(Math.max(0.03, 1 - (y / 1.86) ** 2.1)), n = Math.max(5, Math.round((TAU * r) / 0.33)); for (let i = 0; i < n; i++) { const a = ((i + (j % 2) * 0.5 + R.range(-0.12, 0.12)) / n) * TAU; if (y > wall(a) + R.range(-0.08, 0.08)) continue; const w = HUT.yaw + a, x = HUT.x + Math.sin(w) * r, z = HUT.z + Math.cos(w) * r; put(stone(R, ((TAU * r) / n) * R.range(0.95, 1.12), h * 1.12, R.range(0.27, 0.36)), x, Math.max(y0 - 0.1, H(x, z) - 0.12 + (j ? 0.12 : 0) * 0) + y + h / 2, z, w + R.range(-0.09, 0.09), R.range(-0.05, 0.05), R.range(-0.05, 0.05)); } y += h; }
    // What has fallen out of it
    for (let i = 0; i < 17; i++) { const a = R.range(-0.9, 1.3) * (i % 3 ? 1 : 2), r = HUT.r + R.range(0.25, 1.5), x = HUT.x + Math.sin(HUT.yaw + a) * r, z = HUT.z + Math.cos(HUT.yaw + a) * r; if (Math.abs(wrapAngle(a)) < 0.5) continue; const s = R.range(0.5, 1); put(stone(R, 0.33 * s, 0.14 * s, 0.3 * s), x, H(x, z) + 0.02, z, R() * TAU, R.range(-0.3, 0.3), R.range(-0.3, 0.3)); }
    // Two stones that carry the beam with the bell
    const b0 = at(BELL[0] - 0.42, BELL[1]), b1 = at(BELL[0] + 0.42, BELL[1]), mid = at(...BELL), hb = Math.max(H(b0.x, b0.z), H(b1.x, b1.z)) + 0.98; for (const b of [b0, b1]) { const g0 = H(b.x, b.z); put(stone(R, 0.24, (hb - g0 + 0.3) * 0.92, 0.17), b.x, (hb + g0 - 0.3) / 2, b.z, HUT.yaw, R.range(-0.03, 0.03), R.range(-0.04, 0.04)); ph.addCylinder({ x: b.x, z: b.z, r: 0.12, top: hb, bottom: g0 - 0.5, tag: 'nocam' }); }
    // Boulders at the foot, where the waves are
    { const wet = []; for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU + R.range(-0.12, 0.12), r = STACK.r + R.range(3.6, 6.4), s = R.range(0.9, 2.1), g = new THREE.IcosahedronGeometry(1, 4), p = g.attributes.position, o = R() * 60, v = new V(); for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k); let n = 0.72 + 0.75 * noise2(v.x * 1.3 + o, v.z * 1.3 + v.y * 0.9) + 0.22 * noise2(v.x * 4 + o, v.z * 4 - v.y * 3); if (v.y > 0.35) n *= 1 - 0.35 * (v.y - 0.35); p.setXYZ(k, v.x * n * s, v.y * n * s * 0.8, v.z * n * s * 0.8); } g.rotateY(R() * TAU); g.translate(STACK.x + Math.sin(a) * r, R.range(-0.7, 0.2), STACK.z + Math.cos(a) * r); wet.push(g); } const g = mergeVertices(mergeGeometries(wet).deleteAttribute('uv').deleteAttribute('normal'), 1e-3); g.computeVertexNormals(); const m = new THREE.Mesh(g, rockMaterial({ moss: 0.05, color: 0x5d5a53, roughness: 0.5 })); m.castShadow = m.receiveShadow = true; scene.add(m); }
    const all = mergeGeometries(list), rocks = new THREE.Mesh(all, M.rock); rocks.castShadow = rocks.receiveShadow = true; scene.add(rocks);
    for (let a = HUT.open + 0.12; a < TAU - HUT.open; a += 0.3) { const w = HUT.yaw + a, x = HUT.x + Math.sin(w) * HUT.r * 0.95, z = HUT.z + Math.cos(w) * HUT.r * 0.95; ph.addBox({ x, z, hx: 0.21, hz: 0.17, yaw: w, top: y0 + Math.max(0.3, wall(a)), bottom: y0 - 0.6 }); }
    // The beam, worn by the salt, and the bell on two rings
    const wood = new THREE.CylinderGeometry(0.045, 0.055, 1.24, 9, 6), wp = wood.attributes.position; for (let i = 0; i < wp.count; i++) wp.setX(i, wp.getX(i) + 0.02 * Math.sin(wp.getY(i) * 4)); const beam = new THREE.Mesh(wood, M.bark); beam.position.set(mid.x, hb + 0.03, mid.z); beam.rotation.set(0, HUT.yaw, PI / 2, 'YXZ'); beam.castShadow = true; scene.add(beam);
    const bell = (this.bell = new THREE.Group()), bronze = new THREE.MeshStandardMaterial({ color: 0x77694a, roughness: 0.56, metalness: 0.9, side: THREE.DoubleSide, envMap: level.env, envMapIntensity: 1.2 }), shell = []; bell.position.set(mid.x, hb - 0.03, mid.z); bell.rotation.set(0, HUT.yaw, 0, 'YXZ');
    // Four-sided with round corners, as they were made then: [how far down, half its width, half its depth]
    { const P = [], I = [], K = 36, S = [[0, 0.02, 0.015], [0.004, 0.062, 0.040], [0.02, 0.072, 0.048], [0.14, 0.090, 0.066], [0.23, 0.106, 0.082], [0.245, 0.114, 0.090], [0.255, 0.112, 0.088], [0.25, 0.102, 0.078], [0.12, 0.080, 0.058], [0.02, 0.060, 0.038]]; for (const [d, w, h] of S) for (let i = 0; i <= K; i++) { const a = (i / K) * TAU, c = Math.cos(a), s = Math.sin(a), n = 1 / (Math.abs(c) ** 4 + Math.abs(s) ** 4) ** 0.25; P.push(c * n * w, -0.10 - d, s * n * h); } for (let j = 0; j < S.length - 1; j++) for (let i = 0; i < K; i++) { const a = j * (K + 1) + i, b = a + K + 1; I.push(a, a + 1, b, a + 1, b + 1, b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); shell.push(g); }
    const loop = new THREE.TorusGeometry(0.042, 0.008, 7, 20, PI); loop.translate(0, -0.105, 0); const ring = new THREE.TorusGeometry(0.052, 0.006, 6, 24); ring.rotateY(PI / 2); ring.translate(0, -0.012, 0); for (const g of [...shell, loop, ring]) { const m = new THREE.Mesh(g, bronze); m.castShadow = true; bell.add(m); } this.tongue = new THREE.Group(); this.tongue.position.y = -0.13; const t = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.2, 6).translate(0, -0.1, 0), bronze), k = new THREE.Mesh(new THREE.SphereGeometry(0.019, 12, 8).translate(0, -0.205, 0), bronze); this.tongue.add(t, k); bell.add(this.tongue); scene.add(bell); this.hang = mid.clone().setY(hb - 0.24);
    // Heather for a bed, and the pink that one sees from the land
    const bed = new THREE.Mesh(drape(hollow(0.56, 0.12, 12, 0.3), HUT.x, HUT.z, H), M.hay); bed.position.set(HUT.x, y0 + 0.01, HUT.z); bed.receiveShadow = true; const straw = new THREE.PlaneGeometry(0.010, 0.26, 1, 2); straw.attributes.position.setZ(2, 0.02); straw.attributes.position.setZ(3, 0.02); strew(bed, 0.56, 300, straw, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9 }), [0xb99a5e, 0x9a8250, 0xcdb27a, 0x7d6a45, 0xa0708c], 44, { from: 0.1 }); scene.add(bed); this.bed = new V(HUT.x, y0 + 0.06, HUT.z);
    const cushion = mergeGeometries(thrift(rng(5))), items = []; for (let i = 0; i < 900 && items.length < 430; i++) { const a = R() * TAU, r = Math.sqrt(R()) * (STACK.r + 1), x = STACK.x + Math.sin(a) * r, z = STACK.z + Math.cos(a) * r, d = Math.hypot(x - HUT.x, z - HUT.z), front = Math.abs(wrapAngle(Math.atan2(x - HUT.x, z - HUT.z) - HUT.yaw)); if (d < 1.5 || (d < 3 && front < 0.5) || noise2(x * 0.5 + 3, z * 0.5) < 0.36 || H(x, z) < STACK.y - 1.6) continue; items.push({ x, y: H(x, z) - 0.005, z, s: R.range(1.2, 2.5), ry: R() * TAU, rx: 0, rz: 0 }); } scene.add(scatter(cushion, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }), items, { cast: false }));
    if (!this.game.pockets.has('wreath')) { const w = (this.wreath = wreath(level.env)), p = at(-0.42, 0.30); p.y = H(p.x, p.z) + 0.10; w.position.copy(p); w.scale.setScalar(1.9); w.rotation.set(0.12, 0.6, -0.1); scene.add(w); }
  }

  target(p) {
    if (p.host || this.rest > 0 || flat(p.pos, this.top) > 12 || p.pos.y < this.top.y - 3) return null; const W = this.wreath, h = Math.abs(p.pos.y - this.hang.y) < 1.2 ? flat(p.pos, this.hang) : 9;
    if (W && p.pos.distanceTo(W.position) < 0.95) return { pos: W.position, label: 'Take the wreath', range: 0.95, weight: -0.4, act: () => this.#take(p) };
    if (h < 1.05 && this.rung < 0) return { pos: this.hang, label: 'Bat the bell', range: 1.1, act: () => this.#ring(p) };
    if (p.grounded && p.pos.distanceTo(this.bed) < 0.95) return { pos: tmp.copy(this.bed).setY(this.bed.y + 0.15).clone(), label: 'Curl up in the old hut', range: 1.2, weight: 0.1, act: () => { this.t = 0; this.from = p.pos.clone(); p.attach(this); } }; return null;
  }
  #take(p) { const G = this.game, W = this.wreath; p.yaw = Math.atan2(W.position.x - p.pos.x, W.position.z - p.pos.z); p.swat(); this.level.scene.remove(W); this.wreath = null; G.audio.rustle(0.15); G.found({ icon: 'wreath', title: 'You found a wreath of sea pinks!', text: 'The flowers are dry, but they have kept their color.', then: () => { G.keep('wreath'); G.particles.sparkle(p.pos, 24); } }); }
  #ring(p) {
    p.yaw = Math.atan2(this.hang.x - p.pos.x, this.hang.z - p.pos.z); p.swat(); this.rung = 0; const a = p.yaw - HUT.yaw; this.swung += Math.cos(a) >= 0 ? 4.6 : -4.6;
    if (this.birds.every((b) => b.state === 'away')) this.birds.forEach((b) => { b.state = 'due'; b.t = 1.6 + b.i * rnd(0.5, 0.8); b.a = rnd(-0.4, 0.4); });
  }
  /** An old bell with a crack in it: low, and it does not ring for long. */
  #toll(g) { const A = this.game.audio, f = 410; for (const [m, k, t] of [[1, 0.10, 1.6], [2.02, 0.055, 1.0], [2.74, 0.05, 0.8], [4.1, 0.025, 0.45], [5.9, 0.014, 0.25]]) A.tone({ f: f * m, f1: f * m * 0.997, t, g: k * g, wet: 1, a: 0.002, type: m < 2 ? 'triangle' : 'sine' }); A.hiss({ f0: 2600, t: 0.03, g: 0.05 * g, q: 2 }); }

  // ---- In the hut, out of the wind
  control(dt, p, input, mv) {
    const was = this.t, t = (this.t += dt), u = smooth(0, 0.6, t), yaw = HUT.yaw + 0.5; p.pos.lerpVectors(this.from, this.bed, u); p.yaw = t < 0.7 ? dampAngle(p.yaw, Math.atan2(this.bed.x - this.from.x, this.bed.z - this.from.z), 8, dt) : dampAngle(p.yaw, yaw, 4, dt); p.pose = t < 0.6 ? 'walk' : t < 2 ? 'stand' : t < 4 ? 'loaf' : 'sleep'; p.hostSpeed = t < 0.6 ? 0.8 : t < 2 ? 0.42 : 0; p.happy = Math.max(p.happy || 0, 1); p.model.purr = damp(p.model.purr || 0, t > 2.5 ? 1 : 0, 2, dt); if (was < 0.4 && t >= 0.4) this.game.audio.rustle(0.12);
    if ((t > 0.8 && (input.hit('jump') || input.hit('act'))) || (t > 1.2 && mv.mag > 0.5)) { p.vel.set(Math.sin(HUT.yaw) * 2, 2.2, Math.cos(HUT.yaw) * 2); return false; } return true;
  }
  released(p) { p.model.purr = 0; this.rest = 0.7; }

  update(dt) {
    if (this.rest > 0) this.rest -= dt; const p = this.cat, C = this.game.camera.position, near = flat(p.pos, this.top) < 70 || flat(C, this.top) < 70; if (!near) { for (const b of this.birds) { b.state = 'away'; b.b.group.visible = false; } return; }
    // The bell: a pendulum, and its tongue strikes on the way through
    const s0 = this.swing; this.swung += (-26 * this.swing - 0.85 * this.swung) * dt; this.swing = clamp(this.swing + this.swung * dt, -0.9, 0.9); this.bell.rotation.x = this.swing; this.tongue.rotation.x = clamp(-this.swing * 1.9 - this.swung * 0.05, -0.32, 0.32); if (this.rung >= 0) { this.rung += dt; if (s0 * this.swing < 0 && Math.abs(this.swung) > 1.4) this.#toll(clamp(Math.abs(this.swung) / 4.6) * smooth(40, 4, p.pos.distanceTo(this.hang))); if (this.rung > 3.5) this.rung = -1; }
    let down = 0; for (const b of this.birds) { this.#bird(dt, b, p); if (b.state === 'here') down++; b.b.group.visible = b.state !== 'away' && b.state !== 'due'; if (!b.b.group.visible) continue; b.b.group.position.copy(b.pos); b.b.group.rotation.set(b.state === 'here' ? 0 : b.pitch, b.yaw, b.bank); b.b.update(dt, b.s); b.b.detail(C.distanceTo(b.pos)); }
    if (down === 5 && !this.game.noted('stack_birds')) { this.game.note('stack_birds'); this.game.treat(5, 'They still know the bell', tmp.copy(this.hang).setY(this.hang.y + 0.5).clone()); }
  }
  /** Out of the evening over the sea, down onto the turf round the bell, and after a while back again. */
  #bird(dt, b, p) {
    const s = (b.s = {}), H = this.level.heightAt; b.t -= dt; if (b.state === 'away') return;
    if (b.state === 'due') { if (b.t > 0) return; const a = -2.1 + b.a; b.pos.set(STACK.x + Math.sin(a) * 46, STACK.y + rnd(4, 9), STACK.z + Math.cos(a) * 46); b.yaw = a + PI; b.vel.set(Math.sin(b.yaw) * 9, 0, Math.cos(b.yaw) * 9); const w = HUT.yaw + 0.55 + (b.i - 2) * 0.62, r = 2.2 + (b.i % 2) * 0.7; b.spot.set(HUT.x + Math.sin(w) * r, 0, HUT.z + Math.cos(w) * r); b.spot.y = H(b.spot.x, b.spot.z); b.state = 'come'; b.v = 0; }
    if (b.state === 'here') {
      const d = p.pos.distanceTo(b.pos), loud = !p.host && p.speed > 3.4 && d < 1.7; if (loud || (b.t < 0 && d > 1.2)) { b.state = 'go'; b.vel.set(Math.sin(b.yaw), 2.2, Math.cos(b.yaw)); this.game.audio.hiss({ f0: 420, f1: 900, t: 0.35, g: 0.05 * smooth(14, 2, d), q: 0.8 }); return; }
      const a = wrapAngle(Math.atan2(p.pos.x - b.pos.x, p.pos.z - b.pos.z) - b.yaw), k = (b.t * 0.7 + b.i * 1.9) % 6; b.bank = damp(b.bank, 0, 6, dt); if (Math.abs(a) > 1.4) b.yaw += clamp(a, -1, 1) * dt * 1.4; s.look = k < 4 ? clamp(a, -1.6, 1.6) : Math.sin(k * 3) * 0.7; s.nod = k > 5 ? 0.6 : 0.08; s.v = b.v = damp(b.v, 0, 5, dt); b.pos.y = H(b.pos.x, b.pos.z) + 0.004;
      if (Math.random() < dt * 0.09) { const g = smooth(14, 2, d); if (g > 0.05) this.game.audio.voice({ pitch: [150, 124, 142, 98], form1: [430, 640, 520, 380], form2: [1200, 1500, 1350, 1000], t: rnd(0.8, 1.2), g: 0.06 * g, vib: 14 }); } return;
    }
    s.fly = s.flap = 1; const back = b.state === 'come', to = back ? b.pos.distanceTo(b.spot) : 99; if (back) tm2.copy(b.spot).setY(b.spot.y + 0.05 + clamp(to * 0.24 - 0.12, 0, 6)); else { const a = -2.1 + b.a; tm2.set(STACK.x + Math.sin(a) * 90, STACK.y - 6 + b.i, STACK.z + Math.cos(a) * 90); if (flat(b.pos, STACK) > 55) { b.state = 'away'; return; } }
    const speed = back ? clamp(to * 1.9, 1.6, 9.5) : 9.5; tm2.sub(b.pos).setLength(speed); b.vel.lerp(tm2, 1 - Math.exp(-(back && to < 5 ? 6 : 2.2) * dt)); b.pos.addScaledVector(b.vel, dt); b.pos.y = Math.max(b.pos.y, H(b.pos.x, b.pos.z) + (to < 1.2 ? 0.02 : 0.35), 1); const h = Math.hypot(b.vel.x, b.vel.z), was = b.yaw; b.yaw = dampAngle(b.yaw, Math.atan2(b.vel.x, b.vel.z), 6, dt); b.bank = damp(b.bank, clamp((-wrapAngle(b.yaw - was) / Math.max(dt, 1e-3)) * 0.4, -0.8, 0.8), 5, dt); b.pitch = -Math.atan2(b.vel.y, Math.max(h, 2)) * 0.6 - (back ? smooth(4, 0.8, to) * 0.5 : 0);
    if (back && to < 0.28) { b.state = 'here'; b.t = rnd(38, 60); b.pitch = 0; b.v = 1; }
  }
}
