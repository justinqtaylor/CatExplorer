import * as THREE from 'three';
import { clamp, damp, dampAngle, rng, smooth, TAU, wrapAngle } from '../../../core/util.js';
import { makeFish } from '../../../entities/animals.js';
import { makeLeast } from '../../../entities/nestbirds.js';
import { site } from '../sites.js';
import { V, Wild, bird, eggGeo, flat, fly, rnd, toward } from './base.js';

// Least terns that nest together on open ground. They are hardly longer than a cat's foreleg, and afraid of nothing: whoever walks in among them has all of them over the head, and one after the other comes down. A cat can bat at them. What she gets is a feather, never a bird.
// Or she lies down at the edge and does nothing at all. Then they settle, one by one, and one brings a fish.

export const COLONIES = ['leastN', 'leastS'];
const tmp = new V(), tmp2 = new V(), N = 17, AIR = 5, CORE = 5.5, SIZE = 0.64, SINK = -0.028, FEATHERS = 3;
/** A small white feather, bent like a bowl. */
const featherGeo = () => { const g = new THREE.PlaneGeometry(0.026, 0.085, 6, 16).rotateX(-Math.PI / 2), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const v = P.getZ(i) / 0.0425, w = Math.sqrt(Math.max(0.02, 1 - Math.abs(v * 0.94 + 0.06) ** 2.6)), x = P.getX(i) * w; P.setXYZ(i, x, 0.012 * v * v + Math.abs(x) * 0.35, P.getZ(i)); } g.computeVertexNormals(); return g; };

export class Leasts extends Wild {
  constructor(level, i) { const S = site(COLONIES[i]); super(level, 'nests', S.x, S.z, 170); this.i = i; this.state = 'rest'; this.t = 0; this.quiet = 0; this.next = 2; this.bats = 0; this.callT = 0; this.mark = [{ pos: this.at.clone().setY(this.at.y + 2), label: 'A crowd of small terns' }]; }
  has(k) { return this.game.noted('wt' + this.i + k); }
  markers() { return this.mark; }
  make() {
    const S = this.level.scene, R = rng(300 + this.i), eggs = []; this.list = []; for (let i = 0; i < N; i++) { let x, z, n = 0; do { const a = R() * TAU, r = 4.6 * Math.sqrt(R()); x = this.at.x + Math.sin(a) * r; z = this.at.z + Math.cos(a) * r; } while (n++ < 60 && this.list.some((m) => Math.hypot(m.home.x - x, m.home.z - z) < 1.05)); const home = new V(x, this.floor(x, z), z), m = Object.assign(bird(makeLeast(), home), { i, home, face: 0.66 + R.range(-0.7, 0.7), up: false, t: R() * 6, s: {}, a: R() * TAU, wait: 0 }); m.group.scale.setScalar(SIZE * R.range(0.95, 1.05)); S.add(m.group); this.list.push(m); if (i >= AIR) eggs.push(home); }
    // Every pair has one or two eggs on the bare ground, and nothing round them
    const g = eggGeo(3), mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }), I = (this.eggs = new THREE.InstancedMesh(g, mat, eggs.length * 2)), O = new THREE.Object3D(); eggs.forEach((h, i) => { for (const s of [0, 1]) { O.position.set(h.x + (s - 0.5) * 0.024, h.y + 0.009, h.z + (s ? 0.004 : -0.004)); O.rotation.set(1.4, R() * TAU, 0, 'YXZ'); O.scale.setScalar(s && i % 3 === 0 ? 0.001 : 0.86); O.updateMatrix(); I.setMatrixAt(i * 2 + s, O.matrix); } }); I.receiveShadow = I.castShadow = true; S.add(I); this.level.fade(I, 0, 30);
    this.feather = new THREE.Mesh(featherGeo(), new THREE.MeshStandardMaterial({ color: 0xf6f4ef, roughness: 0.8, side: THREE.DoubleSide, emissive: 0x9a9890, emissiveIntensity: 0.25 })); this.feather.castShadow = true; this.feather.visible = false; S.add(this.feather); this.fall = { v: new V(), t: 0, on: false }; this.fish = makeFish(); this.fish.group.scale.setScalar(0.13); this.fish.group.visible = false; S.add(this.fish.group);
  }
  wake() { this.state = 'rest'; this.quiet = this.t = 0; this.eggs.visible = true; for (const m of this.list) { m.group.visible = true; m.up = m.i < AIR; m.pos.copy(m.home); if (m.up) m.pos.y += 5; m.v.set(0, 0, 0); m.dive = null; m.s = {}; } this.visit = null; this.next = 2; }
  sleep() { for (const m of this.list) m.group.visible = false; this.eggs.visible = this.feather.visible = this.fish.group.visible = false; this.fall.on = false; }
  /** High and thin, two and two: kit-kit, and a long rising one when they are angry. */
  #call(m, angry) { const k = this.ear(m.pos, 95); if (k < 0.06) return; const A = this.game.audio, f = rnd(3000, 3500); if (angry) A.tone({ f: f * 0.92, f1: f * 1.35, t: 0.17, g: 0.026 * k, a: 0.02, type: 'triangle', wet: 0.7, bus: A.air }); else for (let i = 0; i < 2; i++) A.tone({ f, f1: f * 0.9, t: 0.045, g: 0.024 * k, a: 0.006, type: 'triangle', delay: i * 0.09, wet: 0.8, bus: A.air }); }
  target(p) { const m = this.diver; if (!m || p.host || this.rest > 0) return null; const d = m.pos.distanceTo(tmp.copy(p.pos).setY(p.pos.y + 0.5)); return d > 2.9 || m.v.y > 0.5 ? null : { pos: m.pos, label: 'Bat at it', range: 3.4, weight: 0.5, act: () => this.#bat(p, m) }; }
  #bat(p, m) {
    p.swat(); this.rest = 0.55; const d = m.pos.distanceTo(tmp.copy(p.pos).setY(p.pos.y + 0.5)); if (d > 2.1) { this.early = (this.early || 0) + 1; if (this.early === 2) this.game.hud.hint('Too early, so wait until it is right over you', 3.5); return; }
    m.dive = null; this.diver = null; m.v.set(rnd(-3, 3), 6, rnd(-3, 3)); this.#call(m, true); this.game.audio.hiss({ f0: 900, f1: 2200, t: 0.18, g: 0.06, q: 0.8 }); this.bats++; if (this.bats <= FEATHERS) { this.earn(2, ['It has lost a feather', 'Close', 'That was a wing'][this.bats - 1], m.pos.clone()); const f = this.fall; if (!f.on || f.low) { f.on = true; f.low = false; f.t = 0; this.feather.visible = true; this.feather.position.copy(m.pos); f.v.set(rnd(-0.5, 0.5), 0.6, rnd(-0.5, 0.5)); } }
  }
  live(dt, d) {
    if (d < 12) for (const m of this.list) if (m.i >= AIR) this.spare(m.home, 0.45);
    const p = this.cat, C = this.game.camera.position, over = p.host && d < 30, loud = p.host ? 15 : p.stalking ? 5.5 : p.speed > 5 ? 12 : 10; this.t += dt; this.quiet = d < 14 && d > CORE && this.still > 0.3 ? this.quiet + dt : 0;
    if (this.state !== 'up' && d < loud && this.quiet < 0.1 && (p.speed > 0.6 || p.host || d < CORE) && this.game.state === 'play') this.#up(); else if (this.state === 'up' && ((d > 19 && !over) || (this.quiet > 4 && this.t > 5))) { this.state = 'down'; this.t = 0; } else if (this.state === 'down' && this.list.every((m) => m.i < AIR || !m.up)) { this.state = 'rest'; this.t = 0; }
    // One after the other falls on whoever is in the way
    if (this.state === 'up' && !this.diver && (this.next -= dt) < 0 && d < 13 && this.quiet < 1.5) { const up = this.list.filter((m) => m.up && m.pos.y > p.pos.y + 3 && flat(m.pos, p.pos) < 11); if (up.length) { const m = (this.diver = up[(Math.random() * up.length) | 0]); m.dive = { t: 0 }; this.#call(m, true); this.next = rnd(1.5, 2.6); if (!this.told && !p.host) { this.told = true; this.game.hud.hint('They come down on whoever is too near. Bat at one when it is right over you', 6); } } }
    if (this.quiet > 6 && this.state === 'rest' && d < 14 && !this.has('q')) { this.game.note('wt' + this.i + 'q'); this.earn(3, 'They have sat down again', this.at.clone().setY(this.at.y + 0.6)); this.visit ||= { t: 0 }; } if (this.quiet > 14 && this.state === 'rest' && !this.visit) this.visit = { t: 0 }; if (this.visit) this.#fish(dt, p);
    if (Math.random() < dt * (this.state === 'up' ? 3.4 : 1.1)) this.#call(this.list[(Math.random() * N) | 0], this.state === 'up' && Math.random() < 0.3);
    for (const m of this.list) this.#one(m, dt, p, C); this.#feather(dt, p);
  }
  #up() { this.state = 'up'; this.t = 0; this.next = 1.6; this.visit = null; this.fish.group.visible = false; for (const m of this.list) m.wait = 0.05 + flat(this.cat.pos, m.pos) * 0.04 + rnd(0, 0.3); this.game.audio.hiss({ f0: 600, f1: 1300, t: 0.45, g: 0.09 * this.ear(this.at, 40), q: 0.8 }); }
  #one(m, dt, p, C) {
    if (this.visit?.leg === 0 && m === this.list[0]) return; if (!m.up && this.state === 'up' && (m.wait -= dt) < 0) { m.up = true; m.v.set(rnd(-1, 1), 3.2, rnd(-1, 1)); }
    if (m.up) {
      let speed = 7.5, k = 2.6, l; const T = this.t * 0.9 + m.i * 0.57;
      if (m.dive) { // straight at her head, and up again at the last moment
        m.dive.t += dt; const D = m.dive; if (!D.gone) { tmp.copy(p.pos).addScaledVector(p.vel, 0.18); tmp.y += p.host ? 0.75 : 0.62; l = m.pos.distanceTo(tmp); fly(m, tmp, 12.5, dt, { k: 4.2, stop: 9 }); if (l < 0.75 || D.t > 2.2) { D.gone = true; D.t = 0; this.#call(m, true); this.game.audio.hiss({ f0: 1500, f1: 500, t: 0.16, g: 0.05, q: 0.8 }); if (this.diver === m) this.diver = null; if (l < 0.9 && !p.host) { p.gaze = null; this.taps = (this.taps || 0) + 1; } } } else { tmp.copy(m.pos).addScaledVector(m.v, 1).setY(p.pos.y + 6); fly(m, tmp, 10, dt, { k: 5, stop: 5 }); if (D.t > 0.8) m.dive = null; }
        m.update(dt, { fly: 1, flap: D.gone ? 1 : 0.1 }); m.detail(C.distanceTo(m.pos)); return;
      }
      const home = this.state === 'down' && this.t > (m.i - AIR) * 0.3 && m.i >= AIR; if (this.state === 'up') { const c = flat(p.pos, this.at) < 13 ? p.pos : this.at, r = 2.4 + (m.i % 4) * 1.1; tmp.set(c.x + Math.sin(T * (m.i % 2 ? 1 : -1)) * r, this.at.y + 3.6 + (m.i % 5) * 0.55 + Math.sin(T * 1.9) * 0.6, c.z + Math.cos(T * (m.i % 2 ? 1 : -1)) * r); } else if (home) { l = flat(m.pos, m.home); tmp.copy(m.home).setY(m.home.y + clamp(l * 0.35 - 0.08, 0, 3)); speed = clamp(m.pos.distanceTo(m.home) * 1.8, 0.6, 7); k = 4; } else { const r = 4 + (m.i % AIR) * 1.8; m.a += (dt * 6.5) / r; tmp.set(this.at.x + Math.sin(m.a + m.i * 2) * r, this.at.y + 3.6 + (m.i % AIR) * 0.9 + Math.sin(this.t * 0.7 + m.i) * 0.9, this.at.z + Math.cos(m.a + m.i * 2) * r); }
      l = fly(m, tmp, speed, dt, { k, stop: home ? 0.25 : 1.5 }); m.pos.y = Math.max(m.pos.y, this.floor(m.pos.x, m.pos.z) + 0.01); m.update(dt, { fly: home && l < 0.35 ? 0.25 : 1, flap: clamp(0.65 + m.v.y * 0.3 + (home ? 0.3 : 0.2 * Math.sin(this.t + m.i))), look: this.state === 'up' ? clamp(wrapAngle(toward(m.pos, p.pos) - m.yaw), -1, 1) : 0 }); if (home && m.pos.distanceTo(m.home) < 0.09) { m.up = false; m.pos.copy(m.home); m.bank = m.nose = 0; m.sink = 0; m.t = rnd(1, 4); m.s = {}; }
    } else { // on the eggs, with the bill into the wind
      m.sink = damp(m.sink ?? 1, 1, 2, dt); m.yaw = dampAngle(m.yaw, m.face, 2, dt); if ((m.t -= dt) < 0) { m.t = rnd(2, 7); m.s = { look: rnd(-1.3, 1.3), nod: Math.random() < 0.18 ? 0.5 : 0 }; } const near = flat(m.pos, p.pos) < 5 && this.quiet < 8; m.group.position.copy(m.pos); m.group.position.y += SINK * m.sink; m.group.rotation.set(0, m.yaw, 0, 'YXZ'); m.update(dt, near ? { look: clamp(wrapAngle(toward(m.pos, p.pos) - m.yaw), -1.8, 1.8) } : m.s);
    }
    m.detail(C.distanceTo(m.pos));
  }
  /** One comes from the sea with a fish across its bill, walks up to the one that sits, and hands it over. */
  #fish(dt, p) {
    const v = this.visit, m = this.list[0], to = this.list[AIR + 2 + this.i], g = this.fish.group; v.t += dt; if (to.up) { this.visit = null; g.visible = false; return; }
    if (!v.at) { v.at = to.home.clone(); const a = to.face + 0.5; v.at.x += Math.sin(a) * 0.30; v.at.z += Math.cos(a) * 0.30; v.at.y = this.floor(v.at.x, v.at.z); m.pos.set(this.at.x - 26, this.at.y + 7, this.at.z - 30); v.leg = 0; g.visible = true; }
    if (v.leg === 0) { const l = flat(m.pos, v.at); tmp2.copy(v.at).setY(v.at.y + clamp(l * 0.3 - 0.05, 0, 5)); m.v.multiplyScalar(1); const e = fly(m, tmp2, clamp(m.pos.distanceTo(v.at) * 1.6, 0.5, 9), dt, { k: 4, stop: 0.2 }); m.update(dt, { fly: e < 0.3 ? 0.2 : 1, flap: 1 }); if (m.pos.distanceTo(v.at) < 0.09) { v.leg = 1; v.t = 0; m.pos.copy(v.at); m.bank = m.nose = 0; } }
    else if (v.leg === 1) { m.yaw = dampAngle(m.yaw, toward(m.pos, to.home), 6, dt); m.up = false; m.home0 ||= m.home.clone(); m.home.copy(v.at); m.face = m.yaw; m.sink = 0; m.s = { nod: v.t > 1.2 && v.t < 2.2 ? 0.5 : 0, look: 0 }; m.t = 2; to.s = { look: clamp(wrapAngle(toward(to.home, m.pos) - to.yaw), -1.8, 1.8), nod: v.t > 2 && v.t < 3.2 ? 0.4 : 0 }; to.t = 2; if (v.t > 2.1 && g.visible) { g.visible = false; this.#call(to); if (!this.has('f') && this.quiet > 3) { this.game.note('wt' + this.i + 'f'); this.earn(3, 'A fish for the one that sits', to.home.clone().setY(to.home.y + 0.35)); p.happy = 1.2; } } if (v.t > 5) { m.home.copy(m.home0); m.up = true; m.v.set(0, 2.5, 0); v.leg = 2; v.t = 0; } }
    else if (v.t > 25) this.visit = null; if (g.visible) { const H = m.model.b.head; m.group.updateMatrixWorld(true); H.localToWorld(g.position.set(0, 0.012, 0.085)); g.rotation.set(0, m.yaw + Math.PI / 2, 0); }
  }
  #feather(dt, p) {
    const f = this.fall, m = this.feather; if (!f.on) return; f.t += dt; const g = this.floor(m.position.x, m.position.z) + 0.006, sway = Math.sin(f.t * 2.6); if (!f.low) { f.v.x = damp(f.v.x, -0.35 + Math.cos(f.t * 2.6) * 0.9, 3, dt); f.v.z = damp(f.v.z, -0.45 + sway * 0.35, 3, dt); f.v.y = damp(f.v.y, -0.42 - 0.22 * Math.abs(sway), 4, dt); m.position.addScaledVector(f.v, dt); m.rotation.set(sway * 0.5, f.t * 0.8, Math.cos(f.t * 2.6) * 0.7); if (m.position.y <= g) { m.position.y = g; m.rotation.set(0, m.rotation.y, 0); f.low = true; f.t = 0; } } else if (f.t > 25) { f.on = false; m.visible = false; return; }
    const h = m.position.y - p.pos.y; if (!f.low && f.t > 0.7 && !p.host && flat(m.position, p.pos) < 0.5 && h < 0.62 && h > -0.1) { f.on = false; m.visible = false; this.catches = (this.catches || 0) + 1; this.game.particles.sparkle(m.position, 8, [2, 2, 2], 0.3); if (this.catches <= 2) this.earn(2, 'Before it touched the ground', p.pos); p.happy = 1.5; }
  }
}
