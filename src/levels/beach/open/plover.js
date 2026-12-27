import * as THREE from 'three';
import { clamp, damp, dampAngle, rng, smooth, wrapAngle } from '../../../core/util.js';
import { makeChick } from '../../../entities/hens.js';
import { makePlover } from '../../../entities/nestbirds.js';
import { site } from '../sites.js';
import { V, Wild, bird, eggGeo, flat, fly, rnd, toward } from './base.js';

// A Wilson's plover on the bare sand. When somebody comes near its eggs it runs off, lets one wing hang and flutters along the ground as if it could not fly, always just out of reach and always away from the nest. Far enough off there is nothing wrong with the wing.
// The eggs are what it is about: they lie where it started, and are hard to see. A cat that lies still a little way off can watch it come home. The next time she comes by they have hatched.

export const PLOVERS = ['ploverN', 'ploverS'];
const tmp = new V(), NEAR = 10, LED = 21, SIT = -0.045;
export class Plover extends Wild {
  exit = 'Stop';
  constructor(level, i) { const S = site(PLOVERS[i]); super(level, 'nests', S.x, S.z, 130); this.i = i; this.nest = this.at.clone(); this.state = 'nest'; this.t = 0; this.quiet = 0; this.home = this.nest.clone(); this.marks = [{ pos: this.nest, label: 'A bird on the sand' }]; this.peepT = 0; this.off = 0; }
  has(k) { return this.game.noted('wp' + this.i + k); }
  get hatched() { return this.grown; }
  markers() { return this.marks; }
  make() {
    const S = this.level.scene, y = this.nest.y, x = this.nest.x, z = this.nest.z, R = rng(40 + this.i); this.b = bird(makePlover(), this.nest); this.mate = bird(makePlover(), this.nest); S.add(this.b.group, this.mate.group); this.perch = new V();
    // A hollow no deeper than a saucer, lined with bits of shell and stalks. That is all the nest there is
    const g = (this.eggs = new THREE.Group()); g.position.set(x, y, z); S.add(g); const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }); for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.4, m = new THREE.Mesh(eggGeo(7 + i + this.i * 5), mat); m.position.set(Math.sin(a) * 0.0145, 0.0115, Math.cos(a) * 0.0145); m.rotation.set(1.25, a + 3.0, 0, 'YXZ'); m.castShadow = m.receiveShadow = true; g.add(m); }
    const bits = [], C = [], white = [0.80, 0.75, 0.66], straw = [0.42, 0.33, 0.21]; for (let i = 0; i < 46; i++) { const a = R() * 6.28, r = 0.045 + R() ** 2 * 0.075, s = R.range(0.003, 0.008), st = i % 3 === 0, q = new THREE.BoxGeometry(st ? 0.0022 : s, 0.0016, st ? s * 4.5 : s * R.range(0.6, 1.2)).toNonIndexed(); q.rotateY(R() * 6); q.rotateX(R.range(-0.25, 0.25)); q.translate(Math.sin(a) * r, 0.003 + R() * 0.003, Math.cos(a) * r); for (let k = 0; k < q.attributes.position.count; k++) C.push(...(st ? straw : white).map((v) => v * (0.8 + 0.2 * Math.sin(i)))); bits.push(...q.attributes.position.array); }
    const l = new THREE.BufferGeometry(); l.setAttribute('position', new THREE.Float32BufferAttribute(bits, 3)); l.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); l.computeVertexNormals(); const lm = new THREE.Mesh(l, mat); lm.receiveShadow = true; g.add(lm); this.level.fade(g, 0, 40);
  }
  /** Between two visits the eggs have hatched: nothing is left of the nest, and three chicks run along with the old bird. */
  wake() {
    this.grown = this.has('s'); this.eggs.visible = !this.grown; this.b.group.visible = true; this.mate.group.visible = !this.grown; this.sink = 1; this.mate.up = true; this.mate.a = rnd(0, 6); this.mate.pos.copy(this.nest).add(tmp.set(8, 5, 0)); this.state = this.grown ? 'brood' : 'nest'; this.b.pos.copy(this.nest); this.b.v.set(0, 0, 0); this.told = this.told || 0; this.quiet = this.t = 0; this.off = 0;
    if (this.grown && !this.chicks) this.chicks = [0, 1, 2].map((i) => { const c = makeChick(4), g = new THREE.Group(); g.scale.setScalar(0.46); g.add(c.group); this.level.scene.add(g); return { c, g, pos: this.nest.clone().add(tmp.set(rnd(-0.5, 0.5), 0, rnd(-0.5, 0.5))), yaw: 0, v: 0, t: rnd(0, 2), i }; }); for (const c of this.chicks || []) c.g.visible = true;
  }
  sleep() { this.b.group.visible = this.mate.group.visible = false; for (const c of this.chicks || []) c.g.visible = false; }
  #peep(k = 1, n = 1, o = this.b, r = 45) { const g = 0.05 * k * this.ear(o.pos, r); if (g < 0.003) return; for (let i = 0; i < n; i++) this.game.audio.tone({ f: 2350 + rnd(-90, 90), f1: 3150, t: 0.075, g, delay: i * 0.13, a: 0.008, wet: 0.7 }); }
  target(p) { return this.rest > 0 || this.grown || !this.on || p.host || !p.grounded || this.state === 'nest' || this.has('e') || p.pos.distanceTo(this.nest) > 1.05 ? null : { pos: this.nest, label: 'Sniff at the eggs', range: 1.3, act: () => this.#sniff(p) }; }
  #sniff(p) { this.from = p.pos.clone(); this.st = 0; const a = toward(this.nest, p.pos); this.to = new V(this.nest.x + Math.sin(a) * 0.46, 0, this.nest.z + Math.cos(a) * 0.46); this.to.y = this.floor(this.to.x, this.to.z); p.attach(this); this.view = { yaw: a + 0.9, pitch: 0.34, dist: 1.5, look: this.nest.clone().setY(this.nest.y + 0.12) }; }
  control(dt, p, input, mv) {
    const t = (this.st += dt), u = smooth(0, 0.6, t); p.pos.lerpVectors(this.from, this.to, u); p.pos.y = this.floor(p.pos.x, p.pos.z); p.yaw = dampAngle(p.yaw, toward(p.pos, this.nest), 10, dt); p.pose = u < 1 ? 'walk' : 'stalk'; p.hostSpeed = u < 1 ? 0.8 : 0; p.gaze = this.nest;
    if (t > 1.2 && t - dt <= 1.2) { this.game.audio.hiss({ f0: 900, f1: 1300, t: 0.12, g: 0.03 }); this.level.later(0.22, () => this.game.audio.hiss({ f0: 900, f1: 1300, t: 0.12, g: 0.03 })); } if (t > 1.9 && !this.has('e')) { this.game.note('wp' + this.i + 'e'); this.earn(4, 'Three eggs, the color of sand', this.nest); this.game.hud.hint('It will not come back while you stand here. Lie down a little way off, and keep still', 6); }
    return !(t > 2.1 && (mv.mag > 0.4 || input.hit('jump') || input.hit('act')));
  }
  released(p) { p.gaze = null; p.hostSpeed = 0; this.rest = 1; }

  live(dt, d) {
    if (d < 12 && !this.grown) this.spare(this.nest, 0.6);
    const p = this.cat, b = this.b, P = b.pos, C = this.game.camera.position, dn = flat(p.pos, this.nest), db = flat(p.pos, P); this.t += dt; this.peepT -= dt; let s = {}, want = 0, goal = null, tilt = 0;
    if (this.state !== 'air') { b.group.rotation.order = 'YXZ'; }
    const loud = p.host ? 15 : p.stalking ? 5 : p.speed > 5 ? NEAR + 2 : NEAR;
    if (this.state === 'nest') { P.copy(this.nest); s = { look: Math.sin(this.t * 0.6) * 0.8, nod: 0 }; b.yaw = dampAngle(b.yaw, 0.9, 1, dt); if (dn < loud && this.game.state === 'play' && !(this.calm > 0 && this.still > 0.4)) this.#start(p); else if (this.calm > 0) this.calm -= dt; }
    else if (this.state === 'off') { // low and quick, before anybody has seen where it came from
      goal = this.lead; want = 2.6; if (flat(P, this.nest) > 4.2 || this.t > 2.4) { this.state = 'lame'; this.t = 0; this.run = 0; this.#peep(1, 3); if (!this.told) { this.told = 1; this.game.hud.hint('One of its wings hangs down', 4); } }
    } else if (this.state === 'lame') {
      // It keeps just out of reach. If she turns back to the nest, it comes closer again and makes more noise
      const back = dn < 5 && db > 5, out = flat(P, this.nest); this.run -= dt; if (this.peepT < 0) { this.peepT = back ? 0.35 : rnd(0.7, 1.4); this.#peep(back ? 1.3 : 0.9, back ? 2 : 1); }
      if (back) { goal = toward(P, p.pos); want = db > 3.2 ? 2.4 : 0; } else if (db < 3.4 && this.run < 0.3) this.run = rnd(0.7, 1.2); if (!back && this.run > 0) { const a = toward(p.pos, P); if (out > 6) this.lead = dampAngle(this.lead, toward(this.nest, P) + clamp(wrapAngle(a - toward(this.nest, P)), -0.9, 0.9), 3, dt); goal = this.lead; want = clamp(1.6 + p.speed * (db < 2 ? 1.08 : 0.85), 1.6, 7.5); }
      const beat = 0.5 + 0.5 * Math.sin(this.t * 3.1); this.beat = want > 0.5 ? 1 : 0.15 + 0.6 * smooth(0.6, 1, beat); s = { spread: 1, look: clamp(wrapAngle(toward(P, p.pos) - b.yaw), -1.6, 1.6) }; tilt = (this.i ? 1 : -1) * (0.26 + 0.10 * Math.sin(this.t * 13) * (want > 0.5 ? 1 : 0.3));
      if (out > LED && !p.host) this.#up(p); else if (d > 60 || (dn > 32 && db > 24)) this.#up(null); else if (this.quiet > 5 && dn > 1.7) this.state = 'back';
    } else if (this.state === 'air') { const l = fly(b, this.land, this.t < 1.2 ? 5 : 8.5, dt, { k: 2.4, stop: 0.9 }); s = { fly: l < 0.5 ? 0.3 : 1, flap: 1 }; P.y = Math.max(P.y, this.floor(P.x, P.z) + 0.02); if (l < 0.22 || (l < 0.8 && this.t > 9)) { if (this.leg === 0) { this.leg = 1; this.#spot(p); } else { this.state = 'wait'; this.t = 0; b.nose = b.bank = 0; P.y = this.floor(P.x, P.z); } } }
    else if (this.state === 'wait') { // it stands there and looks at her, and bobs
      s = { look: clamp(wrapAngle(toward(P, p.pos) - b.yaw), -1.5, 1.5), nod: Math.sin(this.t * 1.7) > 0.93 ? 0.5 : 0 }; if (this.peepT < 0) { this.peepT = dn < 6 ? 0.8 : 2.4; this.#peep(0.8); } if (db < (p.host ? 9 : 3) && this.t > 1) this.#up(p, true); else if ((dn > 13 && this.t > 3) || (this.quiet > 4 && dn > 1.7)) { this.state = 'back'; this.t = 0; } else if (dn < 5 && db > 7 && dn > 1.5 && this.t > 2) { goal = toward(P, p.pos); want = 1.8; }
    } else if (this.state === 'back') { // home, a few steps at a time
      const l = flat(P, this.nest), go = Math.sin(this.t * 2.2) > -0.35; goal = toward(P, this.nest); want = go ? clamp(l * 1.5, 0.35, l > 6 ? 2.6 : 1.1) : 0; s = { look: go ? 0 : clamp(wrapAngle(toward(P, p.pos) - b.yaw), -1.5, 1.5), nod: go ? 0 : 0.2 };
      if ((dn < 13 && p.speed > 1.2) || p.host) { if (dn < loud) this.#start(p); } else if (l < 0.05) { this.state = 'nest'; this.calm = 9; this.t = 0; if (dn < 13 && this.has('e') && !this.has('s')) { this.game.note('wp' + this.i + 's'); this.earn(5, 'It has sat down again', P.clone().setY(P.y + 0.3)); p.happy = 1.5; } }
    } else if (this.state === 'brood') { // with three chicks
      if ((this.go = (this.go || 0) - dt) < 0) { this.go = rnd(1.5, 4); const a = rnd(0, 6.28), r = rnd(0.5, 3.4); this.home.set(this.nest.x + Math.sin(a) * r, 0, this.nest.z + Math.cos(a) * r); } const l = flat(P, this.home), flee = db < (p.host ? 9 : p.speed > 3 ? 4.5 : 2.2); if (flee) { goal = toward(p.pos, P); want = 3; this.dash = 0.8; if (flat(P, this.nest) > 13) goal = toward(P, this.nest) + 0.9; } else if (l > 0.25) { goal = toward(P, this.home); want = 0.9; } s = { look: d < 9 ? clamp(wrapAngle(toward(P, p.pos) - b.yaw), -1.4, 1.4) : 0, nod: l < 0.25 && Math.sin(this.t * 3) > 0.5 ? 0.9 : 0 };
      if (this.peepT < 0) { this.peepT = flee ? 0.5 : rnd(2, 4); this.#peep(0.7); } if (d < 7 && !p.host && !this.has('h')) { this.game.note('wp' + this.i + 'h'); this.earn(3, 'They have hatched', P.clone().setY(P.y + 0.3)); }
    }
    this.quiet = dn < 13 && dn > 1.5 && this.still > 0 ? this.quiet + dt : 0;
    if (this.state !== 'air') { b.gait = damp(b.gait || 0, want, 9, dt); if (goal != null && b.gait > 0.05) { b.yaw = dampAngle(b.yaw, goal, 9, dt); P.x += Math.sin(b.yaw) * b.gait * dt; P.z += Math.cos(b.yaw) * b.gait * dt; } s.v = this.state === 'lame' ? 0 : b.gait; if (this.state === 'back' && flat(P, this.nest) < 0.3) { P.x = damp(P.x, this.nest.x, 3, dt); P.z = damp(P.z, this.nest.z, 3, dt); } const low = (this.state === 'nest' ? 1 : 0); this.sink = damp(this.sink || 0, low, 4, dt); P.y = this.floor(P.x, P.z); b.tilt = damp(b.tilt || 0, tilt, 9, dt); b.group.position.set(P.x, P.y + this.sink * SIT + (this.state === 'lame' ? 0.012 * Math.abs(Math.sin(this.t * 14)) * smooth(0, 1, b.gait) : 0), P.z); b.group.rotation.set(0, b.yaw, b.tilt, 'YXZ');
      if (this.state === 'lame' && b.gait > 1 && db < 14 && Math.random() < dt * 14) this.game.particles.dust(tmp.copy(P), 1, this.level.dust); }
    b.update(dt, s); if (this.state === 'lame') this.#wing(b.model.b); b.detail(C.distanceTo(P)); if (!this.grown) this.#mate(dt, p, d); this.marks[0].pos = this.state === 'nest' || this.state === 'brood' ? P : this.has('e') ? P : this.nest; if (this.chicks && this.grown) this.#brood(dt, p);
  }
  /** One wing lies on the sand, half open, and jerks. The other stays where it belongs. */
  #wing(B) { const [k, s] = this.i ? ['r', -1] : ['l', 1], w = Math.sin(this.t * 17) * this.beat; B['fold' + k].scale.setScalar(0.001); B['arm' + k].scale.setScalar(0.95); B['arm' + k].rotation.set(0, s * (0.55 + 0.10 * w), s * (-0.50 + 0.20 * w)); B['fore' + k].rotation.set(0, -s * 0.75, s * (0.05 + 0.16 * w)); B['hand' + k].rotation.set(0, s * 0.8, s * (-0.05 + 0.2 * w)); }
  /** The other one of the pair keeps watch. Whoever comes from far away sees and hears it first: it flies its rounds over the place, and comes down when somebody is near. */
  #mate(dt, p, d) {
    const m = this.mate, C = this.game.camera.position; m.t = (m.t || 0) - dt; if (d < 13 && m.up && !m.down) { m.down = true; const a = toward(p.pos, this.nest) + rnd(0.9, 1.4) * (this.i ? 1 : -1); this.perch.set(this.nest.x + Math.sin(a) * 10, 0, this.nest.z + Math.cos(a) * 10); this.perch.y = this.floor(this.perch.x, this.perch.z); } else if ((d > 30 || flat(m.pos, p.pos) < 2.5) && !m.up) { m.up = true; m.down = false; m.v.y = 2; }
    if (m.up) { if (m.down) tmp.copy(this.perch); else { m.a += dt * 0.85; tmp.set(this.nest.x + Math.sin(m.a) * 9, this.nest.y + 4.6 + Math.sin(m.a * 2.3) * 1.2, this.nest.z + Math.cos(m.a) * 9); } const l = fly(m, tmp, m.down ? 7 : 8.5, dt, { k: 2.4, stop: 0.9 }); m.pos.y = Math.max(m.pos.y, this.floor(m.pos.x, m.pos.z) + 0.02); m.update(dt, { fly: m.down && l < 0.5 ? 0.3 : 1, flap: 1 }); if (m.down && l < 0.25) { m.up = false; m.pos.copy(this.perch); } if (m.t < 0) { m.t = rnd(0.7, 1.3); this.#peep(1.5, 2, m, 110); } }
    else { m.yaw = dampAngle(m.yaw, toward(m.pos, p.pos) + 0.5, 2, dt); m.group.position.copy(m.pos); m.group.rotation.set(0, m.yaw, 0, 'YXZ'); m.update(dt, { look: clamp(wrapAngle(toward(m.pos, p.pos) - m.yaw), -1.5, 1.5), nod: Math.sin(this.t * 1.3) > 0.94 ? 0.5 : 0 }); if (m.t < 0) { m.t = rnd(1.8, 4); this.#peep(0.6, 1, m); } } m.detail(C.distanceTo(m.pos));
  }
  /** Off the nest, to the side: never straight away from her, and never past her. */
  #start(p) { const a = toward(p.pos, this.nest), s = Math.random() < 0.5 ? 1 : -1; this.lead = a + s * rnd(0.6, 1.1); this.state = 'off'; this.t = 0; this.quiet = 0; }
  #up(p, again) {
    const b = this.b; this.state = 'air'; this.t = 0; this.leg = 0; b.v.set(Math.sin(b.yaw) * 2, 2.6, Math.cos(b.yaw) * 2); b.group.position.copy(b.pos); const a = toward(this.nest, b.pos) + rnd(0.7, 1.2); this.land = new V(this.nest.x + Math.sin(a) * 17, this.nest.y + 5, this.nest.z + Math.cos(a) * 17); this.#peep(1.2, 4); this.game.audio.hiss({ f0: 700, f1: 1500, t: 0.25, g: 0.05 * this.ear(b.pos, 30), q: 0.8 });
    if (p && !again && !this.has('w')) { this.game.note('wp' + this.i + 'w'); this.earn(2, 'It can fly after all', b.pos.clone()); }
  }
  /** Where it comes down: near the nest, on the side away from her. */
  #spot(p) { const a = toward(p.pos, this.nest) + rnd(-0.6, 0.6), r = rnd(6.5, 8.5); this.land.set(this.nest.x + Math.sin(a) * r, 0, this.nest.z + Math.cos(a) * r); this.land.y = this.floor(this.land.x, this.land.z); }
  #brood(dt, p) {
    const M = this.b.pos; for (const c of this.chicks) { const l = flat(c.pos, M), dc = flat(c.pos, p.pos), scared = dc < (p.speed > 2 ? 3 : 1.4); c.t -= dt; let want = 0, goal = 0; if (scared && l < 5) { goal = toward(p.pos, c.pos) + (c.i - 1) * 0.5; want = 2.2; } else if (l > 0.45 + c.i * 0.18) { goal = toward(c.pos, M) + (c.i - 1) * 0.25; want = clamp(l * 1.3, 0.4, 2.8); } else if (c.t < 0) { c.t = rnd(0.6, 2.4); c.peck = Math.random() < 0.6 ? 1 : 0; }
      c.v = damp(c.v, want, 10, dt); if (want) c.yaw = dampAngle(c.yaw, goal, 11, dt); c.pos.x += Math.sin(c.yaw) * c.v * dt; c.pos.z += Math.cos(c.yaw) * c.v * dt; c.pos.y = this.floor(c.pos.x, c.pos.z); c.g.position.copy(c.pos); c.g.rotation.y = c.yaw; c.c.pose(dt, { v: c.v, peck: want ? 0 : c.peck ? 0.5 + 0.5 * Math.sin(this.t * 9 + c.i) : 0, look: 0 }); }
  }
}
