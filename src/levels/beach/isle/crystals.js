import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, dampAngle, rng, smooth, TAU } from '../../../core/util.js';
import { site } from '../sites.js';
import { SEA, POND } from '../layout.js';
import { TownKit, boxGeo } from '../town/parts.js';
import { Spot, V, flat, lash, piece, rnd, ropeGeo } from './base.js';

// Behind the South District, at the end of a track, a rope hangs in the brine between two stakes, and the salt grows on it. Salt grows in cubes. The biggest lump hangs on a cord of its own: it has to be set swinging, a little further every time, until it comes off.
// Donkeys can smell it. With a salt crystal she can call one: press M, and the nearest one comes to have a look.

const tmp = new V(), CORD = 0.40, G0 = 14, BREAK = 0.95;
/** One cube of salt. The faces of the larger ones are sunk in steps, because the edges grow faster. */
function cube(s, Q) {
  const P = [], C = [], quad = (a, b, c, d, k) => { for (const v of [a, b, c, a, c, d]) { P.push(...v); C.push(...k(v)); } }, deep = s > 0.024, drop = s * 0.022;
  for (const ax of [0, 1, 2]) for (const e of [-1, 1]) { const rings = !deep || Q() < 0.35 ? [1] : Q() < 0.6 ? [1, Q.range(0.6, 0.88)] : [1, Q.range(0.78, 0.9), Q.range(0.4, 0.62)], at = (u, v, h) => { const p = [0, 0, 0]; p[ax] = e * h; p[(ax + 1) % 3] = e * u; p[(ax + 2) % 3] = v; return p; }, k = Q.range(0.84, 1); let h = s / 2; const col = (d) => () => [k * (1 - 0.055 * d), k * (1 - 0.035 * d), k * (1 - 0.025 * d)]; rings.forEach((r, i) => { const a = (r * s) / 2, b = ((rings[i + 1] || 0) * s) / 2, l = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (let j = 0; j < 4; j++) { const [x, y] = l[j], [X, Y] = l[(j + 1) % 4]; if (b) { quad(at(x * a, y * a, h), at(X * a, Y * a, h), at(X * b, Y * b, h), at(x * b, y * b, h), col(i)); quad(at(x * b, y * b, h), at(X * b, Y * b, h), at(X * b, Y * b, h - drop), at(x * b, y * b, h - drop), col(i + 1.2)); } } if (!b) quad(at(-a, -a, h), at(a, -a, h), at(a, a, h), at(-a, a, h), col(i)); h -= drop; }); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g;
}
/** A lump of them, grown into each other. */
export function salt(Q, n, size, spread = 1) {
  const L = []; for (let i = 0; i < n; i++) { const s = size * (i ? Q.range(0.4, 0.86) : 1), d = i ? size * 0.56 * spread * Math.cbrt(Q.range(0.25, 1)) : 0, u = Q.range(-1, 1), w = Q() * TAU, q = Math.sqrt(1 - u * u), g = cube(s, Q); g.rotateX(Q() * 1.5); g.rotateY(Q() * 1.5); g.rotateZ(Q() * 1.5); g.translate(d * q * Math.cos(w), d * u, d * q * Math.sin(w)); L.push(g); } return mergeGeometries(L);
}

export class Crystals extends Spot {
  exit = 'Stop';
  constructor(level) {
    const S = site('crystals'); super(level, 'crystals', S.x, S.z); const y = (this.y = SEA + POND), k = (this.k = new TownKit(level.physics, { x: S.x, y, z: S.z, yaw: S.yaw })), { c } = level.town.mats, Q = rng(88), white = new THREE.MeshStandardMaterial({ color: 0xe9edee, vertexColors: true, roughness: 0.16, envMap: level.env, envMapIntensity: 1.1, emissive: 0x6f7f88, emissiveIntensity: 0.16 });
    // A plank to stand on, and two stakes with the rope
    k.add(c.weathered, boxGeo(0.30, 0.045, 2.6, 1, true), 0, 0.205, 0.35, 0.028, 0.02); k.add(c.grey, boxGeo(0.055, 0.05, 0.5, 1, true).rotateY(Math.PI / 2), 0, 0.15, 1.45); for (const s of [-1, 1]) k.beam(c.dark, [s * 0.2, -0.4, 1.45], [s * 0.19, 0.2, 1.45], 0.05); k.solid(0.32, 2.6, 0, 0.35, [0.265, 0.192], -0.05, 0, 'nocam'); const X = 1.15, Z = 2.12, TOP = 0.98; for (const s of [-1, 1]) { k.beam(s > 0 ? c.weathered : c.dark, [s * X, -0.5, Z], [s * (X + 0.05), TOP + 0.14, Z + 0.03 * s], 0.075); k.cylinder(s * X, Z, 0.06, TOP, -0.3, 'nocam'); k.add(c.rope, lash(0.0375, 0.0075, 3), s * (X + 0.046), TOP - 0.022, Z + 0.027 * s); }
    const curve = (u) => { const a = (u - 0.5) * 2; return [a * (X + 0.02), TOP - 0.17 * (1 - a * a) - 0.02 * Math.sin(u * 9), Z]; }; k.add(c.rope, ropeGeo(Array.from({ length: 17 }, (_, i) => curve(i / 16)), 0.0078), 0, 0, 0); this.hang = curve(0.5); const ends = [[0.12, 0.86], [0.24, 0.80], [0.36, 0.88], [0.67, 0.84], [0.78, 0.79], [0.9, 0.9]], salts = []; const put = (g, x, h, z) => salts.push(g.translate(x, h, z)); for (const [u, l] of ends) { const [a, b, d] = curve(u); k.add(c.rope, ropeGeo([[a, b + 0.004, d], [a + 0.004, b - l / 2, d + 0.005], [a + 0.008, b - l, d + 0.01]], 0.0052, { side: 7, step: 0.012 }), 0, 0, 0); k.add(c.rope, new THREE.TorusGeometry(0.0125, 0.005, 6, 14).rotateY(Math.PI / 2), a, b, d); for (let i = 0; i < 40; i++) { const v = Math.sqrt((i + Q()) / 40), s = 0.006 + 0.027 * v ** 2.2; put(salt(Q, v > 0.62 ? 4 : 2, s * Q.range(0.75, 1.25), 1.25), a + 0.008 * v + Q.range(-0.006, 0.006), b - l * (0.12 + 0.86 * v), d + 0.01 * v + Q.range(-0.006, 0.006)); } } for (let i = 0; i < 90; i++) { const u = Q.range(0.04, 0.96), [a, b, d] = curve(u); put(salt(Q, 1, Q.range(0.006, 0.017)), a + Q.range(-0.009, 0.009), b + Q.range(-0.012, 0.006), d + Q.range(-0.009, 0.009)); }
    for (const s of [-1, 1]) for (let i = 0; i < 46; i++) { const a = Q() * TAU, h = 0.02 + 0.20 * Q() ** 1.8; put(salt(Q, 1, Q.range(0.010, 0.036) * (1 - h * 2.2)), s * X + Math.sin(a) * 0.045, h, Z + Math.cos(a) * 0.045); } const all = piece(mergeGeometries(salts), white, k.group); all.castShadow = true; k.finish(level.scene); level.fade(k.group, 0, 130);
    // The big one
    const g = (this.g = new THREE.Group()); k.group.add(g); g.position.set(...this.hang); const cord = new TownKit(null); cord.add(c.rope, ropeGeo([[0, 0.004, 0], [0.002, -CORD / 2, 0], [0, -CORD, 0]], 0.0052, { side: 7, step: 0.012 }), 0, 0, 0); cord.add(c.rope, new THREE.TorusGeometry(0.0125, 0.005, 6, 14).rotateY(Math.PI / 2), 0, 0, 0); g.add(cord.finish().group); this.lump = piece(salt(rng(5), 30, 0.052, 1.35), white, g, 0, -CORD, 0); this.bits = piece(mergeGeometries(Array.from({ length: 26 }, (_, i) => salt(Q, 2, 0.007 + 0.0006 * i, 1.3).translate(Q.range(-0.005, 0.005), -0.07 - i * 0.0118, Q.range(-0.005, 0.005)))), white, g);
    this.a = 0; this.w = 0; this.b = 0; this.wb = 0; this.top = k.world(0, this.hang[1] - CORD, this.hang[2]); this.spot = k.world(0, 0.2, 1.33); this.marks = [{ pos: this.top, label: 'Salt on a rope' }]; this.lump.visible = !this.have; this.loose = null;
  }
  get have() { return this.game.pockets.has('crystal'); }
  markers() { return this.marks; }
  target(p) { return this.rest > 0 || this.loose || !p.grounded || !this.lump.visible || p.pos.distanceTo(this.spot) > 1.6 || p.pos.y < this.y + 0.05 ? null : { pos: this.top, label: 'Reach for the salt', range: 2.2, act: () => this.#sit(p) }; }
  #sit(p) { this.from = p.pos.clone(); this.t = 0; this.cool = 0; this.bats = 0; p.attach(this); const y = this.k.yaw; this.view = { yaw: y + Math.PI - 1.0, pitch: 0.16, dist: 2.3, look: this.k.world(0, 0.52, 1.85) }; if (!this.told) { this.told = true; this.game.hud.hint('Click to bat it. It swings further if you wait until it turns away from you', 7); } }
  control(dt, p, input, mv) {
    const t = (this.t += dt), u = smooth(0, 0.4, t); p.pos.lerpVectors(this.from, this.spot, u); p.pos.y = Math.max(p.pos.y, this.level.physics.ground(p.pos.x, p.pos.z, p.pos.y + 0.3).y); p.yaw = dampAngle(p.yaw, this.k.yaw, 11, dt); p.pose = u < 1 ? 'walk' : 'stand'; p.hostSpeed = u < 1 ? 1.2 : 0; p.gaze = this.top; this.cool -= dt;
    if (t > 0.5 && this.cool <= 0 && !this.loose && input.hit('act')) { this.cool = 0.42; p.swat(); const A = this.game.audio, reach = this.a > -0.62; if (reach) { this.w += 2.1; this.wb += rnd(-0.7, 0.7); this.bats++; for (let i = 0; i < 3; i++) A.tone({ f: 3000 + Math.random() * 1700, f1: 2900, t: 0.10, g: 0.035, wet: 1, delay: i * 0.03 }); this.game.particles.sparkle(this.top, 3, [1.8, 1.9, 2], 0.25); } }
    if (this.loose && t > this.end) return false; return !(t > 0.6 && !this.loose && (input.hit('jump') || mv.mag > 0.5));
  }
  released(p) { this.rest = 0.6; p.gaze = null; p.hostSpeed = 0; }
  #off(p) {
    const A = this.game.audio, G = this.game; this.end = this.t + 1.5; this.lump.getWorldPosition(this.loose = new V()); const from = this.loose.clone(), to = this.k.world(0.03, 0.27, 1.62); this.g.remove(this.lump); this.level.scene.add(this.lump); this.fly = { from, to, t: 0 }; A.tone({ f: 1500, f1: 900, t: 0.06, g: 0.15, type: 'triangle' }); A.ice?.(0.3); this.earn(6, 'It has come off', from); for (let i = 0; i < 8; i++) this.game.particles.sparkle(from, 2, [1.8, 1.9, 2], 0.4);
    this.level.later(1.4, () => G.found({ icon: 'crystal', title: 'A salt crystal', text: 'The sun dried the sea water on the rope, and the salt stayed behind.', then: () => { G.keep('crystal'); this.lump.visible = false; this.level.later(1.2, () => G.hud.hint('Donkeys can smell salt, so press M when one is near', 6)); } }));
  }
  update(dt) {
    this.rest -= dt; this.#call(dt); const d = this.far; if (d > 60) return; this.greet(9, 'Somebody has hung a rope in the brine'); if (this.fly) { const F = this.fly; F.t += dt; const v = clamp(F.t / 0.45); this.lump.position.lerpVectors(F.from, F.to, v); this.lump.position.y += Math.sin(v * Math.PI) * 0.12; this.lump.rotation.set(F.t < 0.45 ? F.t * 5 : 2.2, 0.4, 0); if (v === 1 && !F.hit) { F.hit = true; this.game.audio.tone({ f: 700, f1: 500, t: 0.06, g: 0.12, type: 'triangle' }); } }
    // A pendulum toward her and away (a), and a little to the side (b)
    const n = Math.max(1, Math.ceil(dt / 0.01)), h = dt / n, T = this.level.time; for (let i = 0; i < n; i++) { this.w += (-G0 / CORD * 0.62 * Math.sin(this.a) - 0.16 * this.w) * h; this.a += this.w * h; this.wb += (-G0 / CORD * 0.62 * Math.sin(this.b) - 0.5 * this.wb) * h; this.b += this.wb * h; if (this.a < -0.75) { this.a = -0.75; this.w *= -0.4; } } if (this.a > BREAK && !this.loose && this.lump.visible && this.cat.host === this) this.#off(this.cat);
    this.g.rotation.set(-this.a + 0.012 * Math.sin(T * 1.3), 0.15 * Math.sin(T * 0.7), this.b); this.g.updateWorldMatrix(true, false); if (!this.loose) this.g.localToWorld(this.top.set(0, -CORD, 0));
  }
  /** M, with the crystal in her pocket: the nearest donkey comes for the salt, at its own pace, and goes back when she has gone. */
  #call(dt) {
    const p = this.cat, G = this.game, D = this.level.town?.folk?.donkeys, g = this.guest; if (!D) return; if (g) { const a = g.a; g.t += dt; const d = flat(a.pos, p.pos); if (!g.here && d < 1.9) { g.here = true; a.state = 'look'; a.t = 7; a.v *= 0.3; this.level.game.audio.hiss({ f0: 700, f1: 420, t: 0.5, g: 0.12, q: 0.6 }); if (!this.fed) { this.fed = true; this.earn(3, 'It has come for the salt', a.pos.clone().setY(a.pos.y + 1.2)); } this.lick = 1.2; } if (g.here && d < 2.1 && (this.lick -= dt) < 0) { this.lick = rnd(0.5, 0.9); G.audio.lap(); } if (g.here && d < 2.1) a.t = Math.max(a.t, 2); if (d > 13 || g.t > 45) { this.guest = null; if (flat(a.pos, g.home) > 2 && a.state !== 'walk' && D.folk.line(a.pos, g.home.x, g.home.z, a.r)) { a.to = g.home; a.state = 'walk'; a.t = 60; } } }
    if (G.state !== 'play' || p.host || !this.have || !G.input.hit('meow')) return; let best = null, bd = 30; for (const a of D.list) { const d = flat(a.pos, p.pos); if (d < bd && Math.abs(a.pos.y - p.pos.y) < 4) { bd = d; best = a; } } if (!best) return; best.hark = 3; best.harkAt = p.pos; const s = (best.pos.x - p.pos.x) / (bd || 1), c = (best.pos.z - p.pos.z) / (bd || 1), to = new V(p.pos.x + s * 1.35, 0, p.pos.z + c * 1.35); if (bd < 1.9) { this.guest = { a: best, t: 0, home: best.pos.clone() }; return; }
    if (!D.folk.line(best.pos, to.x, to.z, best.r)) { if (!this.blocked) { this.blocked = true; this.level.later(1, () => G.hud.hint('It has smelled the salt, but it cannot get through to you', 4)); } return; } const home = g?.a === best ? g.home : best.pos.clone(); this.guest = { a: best, t: 0, home }; best.to = to; best.state = 'walk'; best.t = bd / 0.8 + 4; if (!this.known) { this.known = true; this.level.later(0.8, () => G.hud.hint('It has smelled the salt', 3)); }
  }
}
