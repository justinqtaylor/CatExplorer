import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth, TAU, wrapAngle } from '../../../core/util.js';
import { makePelican } from '../../../entities/afar.js';
import { nearShade } from '../../../entities/plume.js';
import { makeGull } from '../../../entities/shore.js';
import { Toy } from '../../toy.js';
import { airfield, coastAt, seaward } from '../island.js';
import { SEA, cover, outAt, siteAt } from '../layout.js';
import { V, WIND, bird, flat, fly, rnd, roll, toward } from './base.js';
import { Race, free } from './race.js';
import { laugh } from './turtles.js';

// What comes to her while she is on her way between two places. Now and then, never the same twice in a row, and never while something else is going on: two wild donkeys that want to race, a flock that sits on the open ground, pelicans along the beach, a cloud of yellow butterflies, a float that the wind rolls before it.
// Each of them begins where she cannot see it and ends by itself. Nothing is lost if she takes no notice.

const tmp = new V(), O = new THREE.Object3D(), GAP = [55, 95], LAND = (l, x, z) => l.heightAt(x, z);

/** No bushes here. */
const bare = (l, x, z) => cover(x, z, LAND(l, x, z), 0)[0] < 0.25;

/** Laughing gulls that rest on the bare ground. On foot she sees them come in; on a foal they sit there already. */
class Flock {
  constructor(home) { this.home = home; this.level = home.level; this.gone = true; }
  /** Ahead of her, on a bare and level piece of ground: there are some, and in the scrub nobody would see them. */
  can(c) {
    if (c.v < 3) return 0; const H = this.level, far = c.riding ? 128 : 10 + Math.min(c.v, 9) * 10.5; for (const [d, s] of [[0, 0], [6, 7], [6, -7], [14, 0], [16, 13], [16, -13], [24, 5], [24, -5], [30, 15], [30, -15], [38, 0], [40, 9], [40, -9], [48, 3], [48, -14]]) {
      const x = c.pos.x + c.dir.x * (far + d) + c.dir.z * s, z = c.pos.z + c.dir.z * (far + d) - c.dir.x * s, h = LAND(H, x, z); let ok = free(x, z, 4), n = 0; for (let i = 0; i < 12 && ok; i++) { const r = i % 2 ? 2.4 : 4.2, X = x + Math.sin(i * 0.52) * r, Z = z + Math.cos(i * 0.52) * r; ok = free(X, Z, 3) && Math.abs(LAND(H, X, Z) - h) < 0.7; n += bare(H, X, Z); } if (ok && n > 7) { this.at = new V(x, h, z); return 1; }
    } return 0;
  }
  begin(c) {
    const S = this.level.scene; this.list ||= Array.from({ length: 13 }, (_, i) => { const b = bird(makeGull()); b.i = i; S.add(b.group); return b; }); this.gone = this.end = false; this.t = 0; this.paid = false; this.state = c.riding ? 'sit' : 'come'; const a = rnd(0, TAU);
    for (const b of this.list) { let k = 0; do { const r = 0.7 + 1.15 * Math.sqrt(b.i + k * 0.6) + rnd(-0.2, 0.2), w = a + (b.i + k * 5) * 2.4; b.home = new V(this.at.x + Math.sin(w) * r, 0, this.at.z + Math.cos(w) * r); } while (k++ < 14 && (!bare(this.level, b.home.x, b.home.z) || this.list.some((o) => o.i < b.i && flat(o.home, b.home) < 0.55))); b.home.y = LAND(this.level, b.home.x, b.home.z); b.face = Math.atan2(-WIND.x, -WIND.z) + rnd(-0.5, 0.5); b.group.visible = true; b.group.scale.setScalar(1); b.v.set(0, 0, 0); b.up = !c.riding; b.look = 0; b.wait = 0; b.next = rnd(0, 3); b.bank = b.nose = 0; if (b.up) b.pos.set(this.at.x - c.dir.x * 30 + c.dir.z * 92 + rnd(-9, 9), this.at.y + 20 + rnd(-3, 4), this.at.z - c.dir.z * 30 - c.dir.x * 92 + rnd(-9, 9)); else { b.pos.copy(b.home); b.yaw = b.face; } b.group.position.copy(b.pos); }
  }
  update(dt, c) {
    this.t += dt; const p = this.home.cat, d = flat(p.pos, this.at), A = this.home.game.audio, C = this.home.game.camera.position; if (this.state === 'come' && this.list.every((b) => !b.up)) this.state = 'sit'; if (this.state === 'come' && d < 7) { this.state = 'off'; this.t = 0; this.paid = true; } /* she was there first */ const near = this.list.reduce((m, b) => (b.up ? m : Math.min(m, flat(b.pos, p.pos))), 99);
    if (this.state !== 'off' && this.state !== 'come' && near < (c.riding ? 13 : p.stalking ? 1.0 : c.v > 5 ? 3.6 : 1.9)) { this.state = 'off'; this.t = 0; for (const b of this.list) b.wait = flat(b.pos, p.pos) * 0.045 + rnd(0, 0.18); laugh(A, 1, 5); A.hiss({ f0: 500, f1: 1100, t: 0.7, g: 0.16, q: 0.7 }); }
    if (this.state === 'off') { if (!this.paid && this.t < 3 && d < (c.riding ? 6.5 : 4.5)) { this.paid = true; this.home.earn(2, 'Right through the middle', p.pos.clone().setY(p.pos.y + 0.8)); } if (Math.random() < dt * 3 && this.t < 7) laugh(A, clamp(1 - this.t / 9), 2); if (this.t > 15) this.leave(); } else { if (!this.told && d < 60 && this.state === 'sit') { this.told = true; this.home.say('A crowd of laughing gulls is resting ahead', 4); } if (Math.random() < dt * 0.35 && d < 60) laugh(A, 0.5 * clamp(1.1 - d / 60), 3); if ((d > 190 && this.t > 4) || this.t > 100) { this.state = 'off'; this.t = 0; this.paid = true; } }
    for (const b of this.list) {
      if (this.state === 'off' && !b.up && (b.wait -= dt) < 0) { b.up = true; b.v.set(rnd(-1.5, 1.5) + c.dir.z * (b.i % 2 ? 3 : -3), 3.4, rnd(-1.5, 1.5) - c.dir.x * (b.i % 2 ? 3 : -3)); }
      if (b.up) { const off = this.state === 'off'; if (off) { const k = this.t + b.i * 0.13, w = k * 0.42 + b.i * 0.25, r = 9 + k * 7; tmp.set(this.at.x + Math.sin(w) * r + WIND.x * -k * 3, this.at.y + 4 + k * 2.6 + (b.i % 4), this.at.z + Math.cos(w) * r + WIND.z * -k * 3); } else { const l = flat(b.pos, b.home); tmp.copy(b.home).setY(b.home.y + clamp(l * 0.22 - 0.05, 0, 16)); } const l = b.pos.distanceTo(off ? tmp : b.home); fly(b, tmp, off ? 11 : clamp(l * 1.3, 0.9, 15), dt, { k: off ? 2.4 : 3.2, stop: off ? 2 : 0.3 }); b.pos.y = Math.max(b.pos.y, LAND(this.level, b.pos.x, b.pos.z)); b.model.pose(dt, { wings: 1, legs: !off && l < 1.6 ? 0 : 1, fast: off ? 11 : l < 5 ? 12 : 5, pitch: 0 }); if (!off && l < 0.12) { b.up = false; b.pos.copy(b.home); b.bank = b.nose = 0; } }
      else { b.yaw = dampAngle(b.yaw, b.face, 2, dt); if ((b.next -= dt) < 0) { b.next = rnd(1.5, 5); b.look = d < 14 ? clamp(wrapAngle(toward(b.pos, p.pos) - b.yaw), -1.5, 1.5) : rnd(-1.1, 1.1); b.cry = Math.random() < 0.16 ? 0.8 : 0; } b.pos.y = LAND(this.level, b.pos.x, b.pos.z); b.group.position.copy(b.pos); b.group.rotation.set(0, b.yaw, 0); if (C.distanceTo(b.pos) < 90) b.model.pose(dt, { wings: 0, yaw: b.look, cry: b.cry || 0 }); }
    }
  }
  leave() { if (!this.list) return; this.gone = this.end = true; for (const b of this.list) b.group.visible = false; }
}

/** Brown pelicans, one behind the other, close over the water along the beach. A foal can keep up with them. */
class Line {
  constructor(home) { this.home = home; this.level = home.level; this.gone = true; }
  can(c) { const u = outAt(c.pos.x, c.pos.z); if (!c.riding || c.v < 9 || u < -48 || u > 6) return 0; const [a, b] = seaward(c.pos.x, c.pos.z), along = c.dir.x * -b + c.dir.z * a; if (Math.abs(along) < 0.8) return 0; this.turn = Math.sign(along); for (let s = 40; s <= 200; s += 40) { const [x, z] = coastAt(c.pos.x - b * this.turn * s, c.pos.z + a * this.turn * s, -16); if (siteAt(x, z).d < 6 || !free(x, z, 3)) return 0; } return 1; }
  begin(c) { this.list ||= Array.from({ length: 6 }, (_, i) => { const b = bird(makePelican()); b.i = i; this.level.scene.add(b.group); return b; }); this.gone = this.end = false; this.t = this.kept = 0; this.paid = false; const [a, b] = seaward(c.pos.x, c.pos.z); for (const g of this.list) { const s = -(52 + g.i * 2.6) * this.turn, [x, z] = coastAt(c.pos.x - b * s, c.pos.z + a * s, 7 + g.i * 0.5); g.pos.set(x, SEA + 3.2 + g.i * 0.1, z); g.v.set(-b * this.turn * 20, 0, a * this.turn * 20); g.yaw = Math.atan2(g.v.x, g.v.z); g.group.visible = true; } }
  update(dt, c) {
    this.t += dt; const p = this.home.cat, G = this.home.game, first = this.list[0], away = this.t > 34 || (this.paid && this.t > 24) || (this.t > 12 && flat(first.pos, p.pos) > 90), pass = c.riding ? clamp(c.v + 0.6, 12, 20.5) : 13; let near = 99;
    for (const g of this.list) {
      const u = outAt(g.pos.x, g.pos.z), [a, b] = seaward(g.pos.x, g.pos.z), wave = Math.sin(this.t * 0.8 - g.i * 0.45), want = away ? 150 : -3 + g.i * 0.6, k = clamp((want - u) * 0.10, -0.9, 0.9), lag = (g.pos.x - p.pos.x) * -b * this.turn + (g.pos.z - p.pos.z) * a * this.turn, target = 28 - g.i * 3, s = away ? 15 : lag < target - 12 ? Math.max(19, pass + 7) : pass + clamp((target - lag) * 0.35, -4, 4); tmp.set(g.pos.x + (-b * this.turn + a * k) * 12, SEA + (away ? 10 : 4.4) + 0.8 * wave, g.pos.z + (a * this.turn + b * k) * 12);
      fly(g, tmp, s, dt, { k: 2.2, stop: 20 }); g.model.pose(dt, { beat: wave > 0.35 ? 1 : 0 }); near = Math.min(near, flat(g.pos, p.pos));
    }
    if (!away && c.riding && c.v > 8 && near < 34 && !this.paid) { this.kept += dt; if (this.kept > 7) { this.paid = true; this.t = 20; this.home.earn(2, 'Side by side with the pelicans', c.pos.clone().setY(c.pos.y + 0.9)); p.happy = 1.5; } } if (away && flat(first.pos, p.pos) > 140) this.leave(); if (this.t > 60) this.leave(); if (this.t > 5 && this.t - dt <= 5 && near < 45) this.home.say('Brown pelicans, on their way along the beach', 4);
  }
  leave() { if (!this.list) return; this.gone = this.end = true; for (const b of this.list) b.group.visible = false; }
}

/** Sulphur butterflies on their way before the wind, all in the same direction. In some summers they cross the islands by the thousand. */
class Cloud {
  constructor(home) { this.home = home; this.level = home.level; this.gone = true; this.n = 96; }
  can(c) { if (c.riding || c.v < 1.5) return 0; const d = 16; return free(c.pos.x + c.dir.x * d, c.pos.z + c.dir.z * d, 6) && free(c.pos.x, c.pos.z, 6) ? 1 : 0; }
  #make() {
    // Half a pair of wings: rounded, clear yellow, with a narrow darker edge and one small dark ring
    const s = new THREE.Shape(); s.moveTo(0, 0.022); s.bezierCurveTo(0.020, 0.052, 0.054, 0.066, 0.066, 0.052); s.bezierCurveTo(0.070, 0.034, 0.056, 0.012, 0.046, 0.002); s.bezierCurveTo(0.060, -0.012, 0.054, -0.044, 0.030, -0.050); s.bezierCurveTo(0.014, -0.050, 0.004, -0.030, 0, -0.012); const g = new THREE.ShapeGeometry(s, 9).rotateX(Math.PI / 2), P = g.attributes.position, C = []; for (let i = 0; i < P.count; i++) { const e = smooth(0.052, 0.074, Math.hypot(P.getX(i), P.getZ(i))); C.push(0.95 - e * 0.10, 0.88 - e * 0.25, 0.13 - e * 0.07); } g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.75, emissive: 0xd0b818, emissiveIntensity: 0.20 }); this.mesh = new THREE.InstancedMesh(g, m, this.n * 2); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.level.scene.add(this.mesh); this.list = Array.from({ length: this.n }, (_, i) => ({ i, pos: new V(), v: new V(), yaw: 0, ph: rnd(0, 6), s: rnd(0.9, 1.15) }));
  }
  begin(c) { if (!this.mesh) this.#make(); this.gone = this.end = false; this.t = 0; this.got = 0; this.mesh.visible = true; this.mid = new V(c.pos.x + c.dir.x * 11 - WIND.x * 48, 0, c.pos.z + c.dir.z * 11 - WIND.z * 48); for (const b of this.list) { const along = rnd(-17, 9), side = (Math.random() + Math.random() - 1) * 4.6; b.along = along; b.side = side; b.high = rnd(0.35, 1.35); b.free = 0; b.pos.set(this.mid.x + WIND.x * along - WIND.z * side, 0, this.mid.z + WIND.z * along + WIND.x * side); b.pos.y = LAND(this.level, b.pos.x, b.pos.z) + b.high; } }
  update(dt, c) {
    this.t += dt; const p = this.home.cat, G = this.home.game, W = 2.5, near = flat(this.mid, p.pos); this.mid.x += WIND.x * W * dt; this.mid.z += WIND.z * W * dt; const across = (p.pos.x - this.mid.x) * -WIND.z + (p.pos.z - this.mid.z) * WIND.x, along = (p.pos.x - this.mid.x) * WIND.x + (p.pos.z - this.mid.z) * WIND.z; if (along > -4 && !c.riding) { const k = clamp(across, -0.9, 0.9) * dt; this.mid.x += -WIND.z * k; this.mid.z += WIND.x * k; }
    const big = smooth(0, 3, this.t) * smooth(-44, -30, along); this.list.forEach((b, i) => {
      const T = this.t * 1.7 + b.ph; b.free = Math.max(0, b.free - dt); const g = LAND(this.level, b.pos.x, b.pos.z); tmp.set(this.mid.x + WIND.x * b.along - WIND.z * b.side + Math.sin(T) * 0.7, 0, this.mid.z + WIND.z * b.along + WIND.x * b.side + Math.cos(T * 0.8) * 0.7); const dx = b.pos.x - p.pos.x, dz = b.pos.z - p.pos.z, l = Math.hypot(dx, dz), shy = p.speed > 2 && l < 0.9 ? (0.9 - l) * 5 : 0; b.v.x = damp(b.v.x, (tmp.x - b.pos.x) * 1.3 + WIND.x * W + (dx / (l || 1)) * shy, 3, dt); b.v.z = damp(b.v.z, (tmp.z - b.pos.z) * 1.3 + WIND.z * W + (dz / (l || 1)) * shy, 3, dt); b.pos.x += b.v.x * dt; b.pos.z += b.v.z * dt; b.pos.y = damp(b.pos.y, g + b.high + Math.sin(T * 2.3) * 0.16 + (b.free > 0 ? 2.4 : 0), 2.4, dt); b.yaw = dampAngle(b.yaw, Math.atan2(b.v.x, b.v.z) + Math.sin(T * 1.3) * 0.5, 4, dt);
      const f = 0.25 + Math.sin(this.t * 23 + b.ph * 7) * 0.95; for (const s of [0, 1]) { O.position.copy(b.pos); O.rotation.set(-0.25, b.yaw, s ? -f : f, 'YXZ'); O.scale.set((s ? -1 : 1) * b.s * 1.5 * big, b.s * big, b.s * 1.5 * big); O.updateMatrix(); this.mesh.setMatrixAt(i * 2 + s, O.matrix); }
    }); this.mesh.instanceMatrix.needsUpdate = true; this.rest = Math.max(0, (this.rest || 0) - dt); if ((p.lunging || !p.grounded) && !p.host && !this.rest) this.#bat(p); if (!this.told && near < 16 && !p.host) { this.told = true; this.home.say('Yellow butterflies, on their way before the wind', 4.5); } if (along < -44 || along > 130 || this.t > 70) this.leave();
  }
  target(p) { if (p.host || this.gone || this.rest > 0) return null; let best = null, bd = 1.9; for (const b of this.list) { if (b.free > 0) continue; const d = b.pos.distanceTo(tmp.copy(p.pos).setY(p.pos.y + 0.5)); if (d < bd) { bd = d; best = b; } } return best && { pos: best.pos, label: 'Leap at a butterfly', range: 2, pounce: true, weight: 0.1 }; }
  /** She does not hurt them. The ones she has touched fly higher for a while. */
  #bat(p) {
    let best = null, bd = 0.62; for (const b of this.list) { const d = b.free > 0 ? 9 : b.pos.distanceTo(tmp.copy(p.pos).setY(p.pos.y + 0.32)); if (d < bd) { bd = d; best = b; } } if (!best) return; this.rest = 0.7; for (const o of this.list) if (o.pos.distanceTo(best.pos) < 1.1) o.free = Math.max(o.free, rnd(1, 2)); best.free = 3; this.got++; this.home.game.audio.tone({ f: 1300, f1: 1700, t: 0.08, g: 0.04, type: 'triangle' }); if (this.got <= 3) this.home.earn(1, ['Touched one', 'And another', 'Three of them'][this.got - 1], best.pos.clone());
  }
  leave() { if (!this.mesh) return; this.gone = this.end = true; this.mesh.visible = false; }
}

/** A float from a fish trap that has come loose. The trade wind rolls it over the open ground, and it bounces on every bump. */
class Loose {
  constructor(home) { this.home = home; this.level = home.level; this.gone = true; }
  can(c) { if (c.v < 2) return 0; const lead = c.riding ? 60 : 13; this.to = new V(c.pos.x + c.dir.x * lead, 0, c.pos.z + c.dir.z * lead); for (let s = -10; s < 74; s += 7) if (!free(this.to.x - WIND.x * s, this.to.z - WIND.z * s, 3)) return 0; this.from = new V(this.to.x - WIND.x * 72, 0, this.to.z - WIND.z * 72); return this.home.unseen(this.from, 55) || c.riding ? 1 : 0; }
  #make() {
    const R = 0.19, g = new THREE.SphereGeometry(R, 48, 32), P = g.attributes.position, C = []; for (let i = 0; i < P.count; i++) { const y = P.getY(i) / R, x = P.getX(i), z = P.getZ(i), a = Math.atan2(x, z), worn = 0.88 + 0.12 * Math.sin(a * 7 + y * 9) * Math.sin(y * 13 + a * 3), band = smooth(0.30, 0.27, Math.abs(y)), hole = smooth(0.965, 0.98, Math.abs(y)); C.push(...[[0.86, 0.17, 0.035], [0.84, 0.81, 0.73]][band > 0.5 ? 1 : 0].map((v) => v * worn * (1 - 0.9 * hole))); } g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); const G = new THREE.Group(), m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })); m.castShadow = m.receiveShadow = true; m.customDepthMaterial = nearShade(); G.add(m);
    const pts = [new V(0, R * 0.9, 0), new V(0.02, R + 0.05, 0.01), new V(0.09, R + 0.11, 0.05), new V(0.16, R + 0.08, 0.13), new V(0.20, R - 0.02, 0.19)], rope = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.011, 8), new THREE.MeshStandardMaterial({ color: 0x3c6f8c, roughness: 0.9 })); rope.castShadow = true; G.add(rope); this.level.scene.add(G); this.o = { pos: new V(), v: new V(), r: R, drag: 0.35, m: G };
  }
  begin() { if (!this.o) this.#make(); this.gone = this.end = false; this.t = 0; this.kicks = 0; this.caught = false; const o = this.o; o.pos.set(this.from.x, LAND(this.level, this.from.x, this.from.z) + 0.6, this.from.z); o.v.set(WIND.x * 6.5, 1, WIND.z * 6.5); o.m.visible = true; o.low = false; this.lie = 0; this.lap = 9; }
  update(dt, c) {
    const o = this.o, p = this.home.cat, G = this.home.game; this.t += dt; const d = flat(o.pos, p.pos), g = LAND(this.level, o.pos.x, o.pos.z), gust = 0.8 + 0.35 * Math.sin(this.t * 0.9) + 0.2 * Math.sin(this.t * 2.3);
    if (!this.caught) { const s = o.v.x * WIND.x + o.v.z * WIND.z, want = 6.8 * gust, F = (want - s) * 1.3; o.v.x += WIND.x * F * dt; o.v.z += WIND.z * F * dt; o.v.x = damp(o.v.x, WIND.x * s, 0.7, dt); o.v.z = damp(o.v.z, WIND.z * s, 0.7, dt); if (o.low && (this.lap -= dt * o.v.length()) < 0) { this.lap = rnd(5, 11); o.v.y = rnd(1.4, 2.6); o.low = false; } }
    if (!this.caught && !p.host) { if (p.lunging) { this.leap = true; if (d < 0.62 && Math.abs(o.pos.y - p.pos.y - 0.25) < 0.55) this.#catch(p); } else if (this.leap) { this.leap = false; this.home.say('Run ahead of it a little, then pounce', 3.5); } }
    // A foal that runs into it sends it flying
    if (c.riding && d < 0.75 && o.pos.y - c.pos.y < 0.3 && !(this.hit > 0)) { this.hit = 0.7; this.kicks++; o.v.set(c.dir.x * (c.v * 0.9 + 4), 3.6 + c.v * 0.08, c.dir.z * (c.v * 0.9 + 4)); o.low = false; G.audio.tone({ f: 240, f1: 150, t: 0.12, g: 0.22, type: 'triangle' }); if (this.kicks === 1) this.home.earn(1, 'That went a long way', o.pos.clone()); if (this.kicks === 3) this.home.earn(2, 'Three times, and never lost it', o.pos.clone()); } this.hit = Math.max(0, (this.hit || 0) - dt);
    const hard = roll(o, dt, this.level, { cat: this.caught ? p : null, up: 0.52 }); o.m.position.copy(o.pos); if (hard > 0.7) { const k = clamp(1.15 - d / 55) * clamp(hard / 3); if (k > 0.03) { const f = rnd(205, 235); G.audio.tone({ f, f1: f * 0.8, t: 0.10, g: 0.16 * k, type: 'triangle' }); G.audio.tone({ f: f * 2.7, f1: f * 2.4, t: 0.04, g: 0.05 * k }); } if (d < 30) G.particles.dust(tmp.set(o.pos.x, g + 0.03, o.pos.z), 2, this.level.dust); }
    if (!this.told && d < 26 && !this.caught) { this.told = true; this.home.say('A float has come loose, and the wind has it', 4.5); } if (!free(o.pos.x, o.pos.z, 0.6)) this.lie += dt; if (this.caught) this.lie += d > 30 ? dt : 0; if (this.lie > 0.6 && !this.caught) o.v.multiplyScalar(Math.exp(-4 * dt)); if ((this.lie > 5 || this.t > 75) && (d > 60 || (d > 25 && this.home.unseen(o.pos, 20)))) this.leave();
    if (this.end !== true && this.t > 45) this.end = true;
  }
  #catch(p) { const o = this.o; this.caught = this.end = true; this.leap = false; o.v.multiplyScalar(0.12); o.v.y = 0.8; o.drag = 1.4; this.home.earn(3, 'Got it', o.pos.clone()); p.happy = 2; this.home.game.audio.trill(); }
  target(p) { return !this.gone && !this.caught && !p.host && p.pos.distanceTo(this.o.pos) < 2.8 ? { pos: this.o.pos, label: 'Stop it', range: 2.8, pounce: true } : null; }
  leave() { if (!this.o) return; this.gone = this.end = true; this.o.m.visible = false; this.o.drag = 0.35; }
}

export class Company extends Toy {
  constructor(level) { super(level, 'company'); this.kinds = { race: new Race(this), gulls: new Flock(this), pelicans: new Line(this), butterflies: new Cloud(this), float: new Loose(this) }; this.now = null; this.last = null; this.wait = 22; this.look = 0; this.c = { pos: new V(), dir: new V(0, 0, 1), v: 0, riding: false }; this.told = 0; this.count = {}; }
  get foals() { return this.level.town.folk.foals; }
  get donkeys() { return this.level.town.folk.donkeys; }
  get folk() { return this.donkeys.folk; }
  /** Nobody is looking there: far away, or behind the camera. */
  unseen(o, far = 150) { const C = this.game.camera, d = C.getWorldDirection(tmp), x = o.x - C.position.x, z = o.z - C.position.z, l = Math.hypot(x, z) || 1; return l > far || (x * d.x + z * d.z) / l < 0.25; }
  /** A line at the bottom of the screen, if it is free. Not more than twice for the same thing. */
  say(text, secs) { const n = (this.lines ||= new Map()).get(text) || 0; if (n > 1 || this.#busy()) return; this.lines.set(text, n + 1); this.game.hud.hint(text, secs); }
  #busy() { const H = this.game.hud; return H.hintT > 0 || H.root.classList.contains('talk') || H.root.classList.contains('showing') || document.getElementById('banner').classList.contains('on'); }
  /** Out in the empty country, where nothing else is going on. */
  empty(x, z) { return outAt(x, z) < 12 && siteAt(x, z, true).d > 30 && airfield(x, z) > 25 && !(z < 130 && x > -1050 && x < 330); }
  #lonely(p) { for (const t of this.level.toys) { if (t === this || t.id === 'donkey') continue; for (const m of t.markers()) if (m.pos && Math.abs(m.pos.x - p.x) < 45 && Math.abs(m.pos.z - p.z) < 45) return false; } return true; }
  target(p) { for (const k in this.kinds) { const t = !this.kinds[k].gone && this.kinds[k].target?.(p); if (t) return t; } return null; }
  update(dt) {
    if (this.game.state !== 'play') return; dt = Math.min(dt, 0.05); const p = this.cat, c = this.c; c.riding = p.host === this.foals && !!this.foals.chase; c.pos.copy(p.pos); c.v = p.speed || 0; if (c.v > 1.2) { const s = Math.sin(p.yaw), k = Math.cos(p.yaw); c.dir.x = damp(c.dir.x, s, 3.5, dt); c.dir.z = damp(c.dir.z, k, 3.5, dt); const l = Math.hypot(c.dir.x, c.dir.z) || 1; c.dir.x /= l; c.dir.z /= l; }
    for (const k in this.kinds) if (!this.kinds[k].gone) this.kinds[k].update(dt, c); if (this.now) { if (this.now.end) { this.wait = this.now.missed ? rnd(5, 12) : rnd(...GAP) * (this.activity.got >= this.activity.cap ? 1.5 : 1); this.now = null; } return; }
    if (c.v < 2 || (p.host && !c.riding)) return; if ((this.look -= dt) > 0) { this.wait -= this.out ? dt : 0; return; } this.look = 0.6; this.out = this.empty(p.pos.x, p.pos.z); if (!this.out || this.wait > 0 || this.#busy() || !this.#lonely(p.pos)) return;
    const can = Object.entries(this.kinds).filter(([k, m]) => k !== this.last && m.gone && m.can(c)); if (!can.length) return; can.sort((a, b) => (this.count[a[0]] || 0) - (this.count[b[0]] || 0) + rnd(-0.9, 0.9)); this.begin(can[0][0]);
  }
  begin(k) { this.last = k; this.count[k] = (this.count[k] || 0) + 1; this.now = this.kinds[k]; this.now.begin(this.c); }
}
