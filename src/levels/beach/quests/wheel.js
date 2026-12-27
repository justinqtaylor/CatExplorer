import * as THREE from 'three';
import { damp, dampAngle, lerp, rng, smooth, TAU } from '../../../core/util.js';
import { SEA } from '../layout.js';
import { TownKit, boxGeo, rubble } from '../town/parts.js';
import { Quest } from './quest.js';

// The windmill by the pond in the south. It lifted brine from one pond to the next, until the wheel rusted fast. A cat that hangs on the rim pulls it round a little, and the third time the rust gives way.

const V = THREE.Vector3, N = Math.PI / 2, tmp = new V(), Y = new V(0, 1, 0);
/** Half the wheel, height of its axle, height of the deck under it, how far in front of the tower it is. */
const R = 1.2, AXLE = 2.62, DECK = 1.05, OUT = 0.86, GRAB = 0.80, LET = 2.32;

export class Wheel extends Quest {
  exit = 'Let go';
  constructor(level) {
    super(level, 'wheel'); const x = -2300, z = 486.6, y = level.heightAt(x, z) - 0.05, yaw = Math.atan2(0.613, 0.79), k = (this.kit = new TownKit(level.physics, { x, y, z, yaw })), { c, paint } = level.town.mats, Q = rng(8);
    // Four posts that lean together, boards and struts, a deck to stand on when it had to be oiled
    const foot = 0.95, head = 0.26, top = AXLE - 0.12, at = (s, t, h) => [s * lerp(foot, head, h / top), h, t * lerp(foot, head, h / top)]; for (const s of [-1, 1]) for (const t of [-1, 1]) { k.beam(c.weathered, at(s, t, -0.5 * 0), at(s, t, top), 0.13); const f = k.world(...at(s, t, 0.5)); level.physics.addBox({ x: f.x, z: f.z, hx: 0.09, hz: 0.09, top: y + DECK, bottom: y - 0.5, yaw, tag: 'nocam' }); }
    for (const h of [0.5, 1.72]) for (const s of [-1, 1]) { k.beam(c.weathered, at(-1, s, h), at(1, s, h), 0.05, 0.12); k.beam(c.weathered, at(s, -1, h), at(s, 1, h), 0.05, 0.12); } for (const s of [-1, 1]) { k.beam(c.dark, at(-s, -1, 0.1), at(s, -1, DECK - 0.1), 0.05, 0.09); k.beam(c.dark, at(s, -s, DECK + 0.1), at(s, s, 1.68), 0.045, 0.08); }
    for (let i = 0; i < 15; i++) { if (i === 3) continue; const w = 0.158; k.add(i % 4 === 1 ? c.dark : c.weathered, boxGeo(w - 0.012, 0.045, 2.6 + Q.range(-0.06, 0.06), 1, true), -1.16 + i * 0.166, DECK - 0.022, 0.24, 0, Q.range(-0.006, 0.006), 0); } for (const s of [-0.85, 0, 1.35]) k.box(c.weathered, 2.4, 0.12, 0.09, 0, DECK - 0.165, s, { solid: false }); for (const s of [-1, 1]) { k.beam(c.weathered, [s * 1.05, DECK - 0.1, 1.38], [s * 0.86, 0.05, 0.86], 0.08); } k.solid(2.5, 2.6, 0, 0.24, DECK, DECK - 0.12); k.solid(0.5, 0.5, 0, 0, top, DECK, 0, 'nocam');
    // What is left of the pump: a rod in the middle, an iron pipe to the pond, a box at the bottom
    k.box(c.dark, 0.5, 0.42, 0.5, 0, -0.05, -0.02, { solid: false }); k.add(c.rust, new THREE.CylinderGeometry(0.045, 0.045, 3.2, 10), 0.0, 0.42, 2.0, N); k.add(c.rust, new THREE.CylinderGeometry(0.045, 0.045, 0.5, 10), 0, 0.22, 3.6); k.add(c.rust, new THREE.TorusGeometry(0.05, 0.012, 8, 16), 0, 0.42, 1.2); for (const s of [1.3, 2.9]) k.beam(c.dark, [-0.12, -0.3, s], [-0.02, 0.44, s], 0.06); rubble(k, c.ruin, Q, 12, 0, 0.2, 3.6, 3.2, 0, { min: 0.08, max: 0.24 });
    k.add(c.iron, new THREE.CylinderGeometry(0.05, 0.05, 1.5, 12), 0, AXLE, 0.12, N); k.add(c.rust, new THREE.CylinderGeometry(0.17, 0.17, 0.34, 16), 0, AXLE, 0.02, N); k.add(c.rust, boxGeo(0.34, 0.16, 0.42), 0, AXLE - 0.16, 0.02); k.beam(c.rust, [0, AXLE, -0.1], [0, AXLE + 0.06, -1.5], 0.045);
    const vane = [[-1.15, 0.24], [-1.32, 0.42], [-2.1, 0.56], [-2.1, -0.36], [-1.32, -0.24], [-1.15, -0.06]], sh = new THREE.Shape(vane.map(([a, b]) => new THREE.Vector2(a, b))), vg = new THREE.ExtrudeGeometry(sh, { depth: 0.006, bevelEnabled: false }); k.add(paint(0x9a8f86, 0.75), vg, 0, AXLE + 0.05, 0, 0, -N, 0); k.finish(level.scene); this.rod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, AXLE - 0.4, 8), new THREE.MeshStandardMaterial({ color: 0x4a2a1c, roughness: 0.9 })); this.rod.castShadow = true; k.group.add(this.rod);
    // The wheel: eighteen bent blades between two rings. Two of them have gone
    const w = new TownKit(null), tone = [paint(0x8a7c70, 0.8), paint(0x7d4a32, 0.95), paint(0x93897f, 0.72)]; for (const [r, t] of [[R * 0.52, 0.016], [R * 0.93, 0.019]]) w.add(c.rust, new THREE.TorusGeometry(r, t, 8, 72)); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; for (const s of [-1, 1]) w.beam(c.rust, [0, 0, s * 0.11], [Math.cos(a) * R * 0.93, Math.sin(a) * R * 0.93, 0], 0.022); } w.add(c.rust, new THREE.CylinderGeometry(0.10, 0.10, 0.28, 16), 0, 0, 0, N);
    for (let i = 0; i < 18; i++) { if (i === 5 || i === 13) continue; const g = new THREE.PlaneGeometry(1, 1, 6, 5), p = g.attributes.position; for (let q = 0; q < p.count; q++) { const u = p.getX(q), v = p.getY(q) + 0.5, wide = lerp(0.145, 0.355, v); p.setXYZ(q, u * wide, lerp(R * 0.47, R, v), (u * u - 0.12) * wide * 0.55); } g.rotateY(0); g.applyMatrix4(new THREE.Matrix4().makeTranslation(0, R * 0.7, 0).multiply(new THREE.Matrix4().makeRotationY(0.52)).multiply(new THREE.Matrix4().makeTranslation(0, -R * 0.7, 0))); if (i === 9) g.rotateX(0.13); g.rotateZ((i / 18) * TAU); g.computeVertexNormals(); w.add(tone[i % 3], g); } w.finish(k.group); this.rotor = w.group; this.rotor.position.set(0, AXLE, OUT); level.fade(k.group, 0, 520);
    this.a = 0.12; this.w = 0; this.n = 0; this.rest = 0; this.yaw = yaw; this.c = k.world(0, AXLE, OUT); this.rim = new V(); this.pump = 0; if (this.done) this.n = 3; this.stand = k.world(0.9, DECK, OUT + 0.35);
    this.view = { yaw: yaw + 0.55, pitch: 0.06, dist: 4.6, look: k.world(0.1, AXLE - 0.25, OUT) }; // from the pond, so that the wheel is not in front of her
  }
  /** A place on the rim, f from the top, clockwise for somebody who looks at it from the pond. */
  #edge(f, out) { return out.copy(this.kit.world(Math.sin(f) * R * 0.95, AXLE + Math.cos(f) * R * 0.95, OUT + 0.05)); }
  markers() { return this.done ? [] : [{ pos: this.c, label: 'The old windmill' }]; }
  target(p) { this.#edge(GRAB, this.rim); return this.rest > 0 || p.pos.distanceTo(this.stand) > 1.7 || p.pos.y < this.kit.o.y + DECK - 0.25 ? null : { pos: this.rim, label: 'Jump onto the wheel', range: 2.9, weight: -1, act: () => this.#grab(p) }; }
  #grab(p) { this.from = p.pos.clone(); this.t = 0; this.f = GRAB; this.turned = 0; this.free = false; p.attach(this); this.game.audio.jump(); }
  control(dt, p, input, mv) {
    const t = (this.t += dt), u = smooth(0, 0.34, t), A = this.game.audio; if (this.n >= 3) this.f += this.w * dt; else if (t > 0.42) {
      // Her weight pulls that side down, in jerks. The third time it does not stop
      const v = 0.95 * (0.35 + 0.65 * Math.max(0, Math.sin(t * 7.5)) ** 0.5); this.f += v * dt; this.a += v * dt; if ((this.sq = (this.sq || 0) - dt) < 0) { this.sq = 0.42; A.voice({ pitch: [310, 380, 290], form1: [1300, 1700, 1400], form2: [3100, 3500, 3000], t: 0.34, g: 0.07 }); this.game.particles.dust(this.#edge(this.f, tmp), 5, [0.42, 0.21, 0.12]); }
      if (this.n === 2 && this.f > 1.75) { this.n = 3; this.w = 0.5; this.game.hud.hint('It is turning! Space to let go', 5); A.tone({ f: 98, f1: 70, t: 0.5, g: 0.22, type: 'triangle', wet: 1 }); for (let i = 0; i < 14; i++) this.game.particles.dust(this.c, 3, [0.42, 0.21, 0.12]); }
    }
    this.#edge(this.f, this.rim); const s = Math.sin(this.yaw), k = Math.cos(this.yaw); tmp.set(this.rim.x + s * 0.13, this.rim.y - 0.92, this.rim.z + k * 0.13); p.pos.lerpVectors(this.from, tmp, u); if (u < 1) p.pos.y += Math.sin(u * Math.PI) * 0.3; p.yaw = dampAngle(p.yaw, this.yaw + Math.PI, 10, dt); p.pose = u < 0.7 ? 'pounce' : 'hang'; p.hostSpeed = 0;
    if (this.n < 3) { if (this.f > LET || (t > 0.6 && input.hit('jump'))) { this.n += this.f > 1.5 ? 1 : 0; if (this.n) { this.earn(1, this.n === 1 ? 'It moved' : 'A little further', this.rim); this.level.later(0.6, () => this.game.hud.hint(this.n === 1 ? 'It gives a little. Once more' : 'The rust is coming off. Once more', 4)); } p.vel.set(s * 0.6, 1.2, k * 0.6); return false; } return true; }
    this.turned += this.w * dt; if ((t > 0.6 && (input.hit('jump') || input.hit('act'))) || this.turned > TAU * 2.6) { const v = this.w * R * 1.35, c = Math.cos(this.f), q = -Math.sin(this.f); p.vel.set(c * k * v + s * 4.4, Math.max(1.5, q * v + 4.2), -c * s * v + k * 4.4); return false; } return true;
  }
  released(p) { this.rest = 0.7; if (this.n >= 3 && !this.done) this.level.later(1.5, () => this.finish('The wind has it now', p.pos)); }
  update(dt) {
    this.rest -= dt; const far = this.far; if (far > 540) return; if (!this.done) this.greet(20, 'The wheel has rusted fast'); const on = this.n >= 3; if (on) { const T = this.level.time, wind = 2.0 + 0.35 * Math.sin(T * 0.21) + 0.2 * Math.sin(T * 0.73 + 1); this.w = damp(this.w, wind, 0.45, dt); this.a += this.w * dt; } this.rotor.rotation.z = -this.a; const lift = Math.sin(this.a) * 0.11; this.rod.position.set(0, (AXLE + 0.3) / 2 + lift, 0.02);
    if (!on || far > 60) return; // Every stroke brings up a gush of brine, and the axle would like some oil
    const c = Math.cos(this.a), up = c > 0; if (up && Math.random() < dt * 26 * c) { this.kit.world(0, 0.02, 3.6); const P = this.kit.world(0, 0.0, 3.6); this.game.particles.burst(2, P, () => ({ vx: (Math.random() - 0.5) * 0.3, vy: -0.4, vz: (Math.random() - 0.5) * 0.3, g: -9, life: 0.5, size: 0.03 + Math.random() * 0.03, r: 0.8, gr: 0.88, b: 0.9, a: 0.8 })); } if (up !== this.was) { this.was = up; const g = smooth(26, 3, far); if (g > 0.02) { if (up) this.game.audio.hiss({ f0: 900, f1: 1500, t: 0.7, g: 0.05 * g, q: 0.8 }); else this.game.audio.voice({ pitch: [420, 470, 400], form1: [1500, 1800, 1500], form2: [3200, 3600, 3100], t: 0.22, g: 0.018 * g }); } }
  }
}
