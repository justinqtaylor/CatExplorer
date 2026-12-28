import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, noise2, rng, smooth, TAU } from '../../../core/util.js';
import { CAT_SCALE } from '../../../entities/catModel.js';
import { makeDonkey } from '../../../entities/island.js';
import { makeTurnstone } from '../../../entities/shorebirds.js';
import { makeGull } from '../../../entities/waterbirds.js';
import { Glow } from '../glow.js';
import { Hermits } from '../hermits.js';
import { Spot, V, flat, rnd } from '../isle/base.js';
import { coastAt, seaward } from '../island.js';
import { SEA, edgeAt } from '../layout.js';
import { site } from '../sites.js';
import { TownKit } from '../town/parts.js';
import { NAMES, makeThing, spill } from './things.js';

// Where the nine things from groceries.js have come down, and what has happened to them since. They are only there once somebody has asked her to look for them. What she has picked up goes into the bag on her back, see saddlebag.js.

const tmp = new V(), tmp2 = new V(), toward = (a, b) => Math.atan2(b.x - a.x, b.z - a.z), HALF = Math.PI / 2;
/** What is remembered about each: she has it, or has brought it. */
export const HAS = (k) => 'gro_' + k;

/** One thing that lies about. `sees`: from how far away it is there at all. */
class Find extends Spot {
  constructor(level, quest, k, x, z, { sees = 90 } = {}) { super(level, 'groceries', x, z); this.q = quest; this.kind = k; this.o = makeThing(k, level.env); this.size = this.o.userData; this.sees = sees; this.more = []; this.o.position.copy(this.at); this.o.rotation.order = 'YXZ'; level.scene.add(this.o); this.t = 0; this.glow = new Glow(level.scene, undefined, { r: 0.55, least: 0.026, front: 1 }); }
  get taken() { return this.game.noted(HAS(this.kind)); }
  get here() { return this.q.asked && !this.taken; }
  /** The middle of it. */
  get pos() { return (this.mid ||= new V()).copy(this.o.position).setY(this.o.position.y + (this.size.lies ? 0.04 : this.size.h / 2)); }
  add(o) { this.level.scene.add(o); this.more.push(o); return o; }
  ground(x, z, y = 1e4) { return this.level.physics.ground(x, z, y).y; }
  markers() { return this.here ? [{ pos: this.pos, label: NAMES[this.kind] }] : []; }
  /** Whether she could reach it from where she is. */
  close(p, r = 1.3) { return !p.host && p.grounded && this.rest <= 0 && Math.abs(p.pos.y - this.o.position.y) < 0.6 && flat(p.pos, this.o.position) < r; }
  offer(label, act, range = 1.5) { return { pos: this.pos, label, range, act }; }
  target(p) { return this.here && this.close(p) ? this.offer('Take it', () => this.take(p)) : null; }
  update(dt) {
    this.rest -= dt; this.glow.at(this.pos, this.here && !this.held && this.far < this.sees, dt); this.glow.look(this.level, this.game.camera.position, this.game.rig?.walls, dt); if (this.held) return this.living?.(dt, this.cat, this.far); const p = this.cat, d = this.far, on = this.q.asked && !this.q.over, near = on && d < this.sees; if (!this.taken) this.o.visible = near; for (const m of this.more) m.visible = near && d < 60; if (!near) { this.asleep?.(); return; }
    this.living?.(dt, p, d); if (this.here && d < 60 && (this.shine = (this.shine ?? 1) - dt) < 0) { this.shine = rnd(1.6, 3.4); this.game.particles.sparkle(tmp.copy(this.pos).setY(this.pos.y + this.size.h * 0.4), 2, [2.6, 2.5, 2.2], 0.12); }
  }

  // ---- Into the bag ----
  /** She takes it in her mouth, turns her head, and lets go of it over one of the pockets. */
  take(p) { this.held = true; this.th = 0; this.from = p.pos.clone(); const a = toward(p.pos, this.o.position), l = flat(p.pos, this.o.position); this.to = p.pos.clone(); if (l > 0.42) { this.to.x += Math.sin(a) * (l - 0.42); this.to.z += Math.cos(a) * (l - 0.42); } this.face = a; this.step3 = 0; p.attach(this); }
  /** The way it hangs in her mouth: cans across, everything else by one end. */
  #mouth() { const g = new THREE.Group(), o = this.o, s = this.size, k = 1 / CAT_SCALE; o.scale.setScalar(k); if (['peas', 'beans', 'milk', 'beef'].includes(this.kind)) { o.rotation.set(0, 0, HALF); o.position.set((s.h / 2) * k, -s.r * 0.7 * k, 0.006); } else if (s.lies) { o.rotation.set(HALF, 0, 0); o.position.set(0, -s.long * 0.42 * k, -s.h * 0.5 * k + 0.008); } else { o.rotation.set(0, 0.2, 0); o.position.set(0, -s.h * 0.94 * k, 0.008); } g.add(o); return g; }
  control(dt, p) {
    const t = (this.th += dt), u = smooth(0, 0.3, t); p.pos.lerpVectors(this.from, this.to, u); p.pos.y = this.ground(p.pos.x, p.pos.z, p.pos.y + 0.4); p.yaw = dampAngle(p.yaw, this.face, 14, dt); p.hostSpeed = 0; p.pose = t < 0.5 ? 'stalk' : 'stand'; p.happy = 1;
    if (this.step3 === 0 && t > 0.38) { this.step3 = 1; this.o.removeFromParent(); if (!p.model.held) p.model.carry((this.mine = this.#mouth())); this.game.audio.rustle(0.18); this.lifted?.(p); }
    if (this.step3 === 1 && t > 0.62) p.gaze = tmp2.set(p.pos.x + Math.sin(p.yaw - 1.9) * 0.5, p.pos.y + 0.3, p.pos.z + Math.cos(p.yaw - 1.9) * 0.5);
    if (this.step3 === 1 && t > 1.05) { this.step3 = 2; if (this.mine && p.model.held === this.mine) p.model.carry(null); this.mine = null; this.game.note(HAS(this.kind)); this.q.stow(this); } return t < 1.35;
  }
  released(p) { p.gaze = null; this.held = false; this.rest = 0.6; if (this.step3 === 1) { if (this.mine && p.model.held === this.mine) p.model.carry(null); this.mine = null; this.o.scale.setScalar(1); this.o.rotation.set(0, 0, 0); this.o.position.copy(this.to).setY(this.ground(this.to.x, this.to.z, this.to.y + 0.4)); this.level.scene.add(this.o); } }
}

/** On the slope at the north end: a can of peas that does not want to be picked up on a hill. */
class Peas extends Find {
  constructor(level, q) {
    super(level, q, 'peas', 1767, 2391, { sees: 130 }); const r = this.size.r; this.r = r; this.v = new V(); this.home = this.at.clone(); this.g = new THREE.Group(); this.s = new THREE.Group(); this.g.add(this.s); this.o.position.set(this.size.h / 2, 0, 0); this.o.rotation.set(0, 0, HALF); this.s.add(this.o); level.scene.add(this.g); this.g.rotation.order = 'YXZ'; this.lie = this.home.clone(); this.lie.y += r; this.g.position.copy(this.lie); const [gx, gz] = this.#slope(this.lie); this.yaw = Math.atan2(-gx, -gz); this.g.rotation.y = this.yaw; this.ran = false;
    // A stick that was in its way
    const k = new TownKit(null, { x: this.at.x + Math.sin(this.yaw) * (r + 0.012), y: this.at.y, z: this.at.z + Math.cos(this.yaw) * (r + 0.012), yaw: this.yaw }); k.beam(level.town.mats.c.grey, [-0.17, 0.004, 0.01], [0.14, 0.009, 0.004], 0.024); k.finish(level.scene); this.stick = this.add(k.group);
  }
  get pos() { return this.lie; }
  #slope(P) { const e = 0.4, H = this.level.heightAt; return [(H(P.x + e, P.z) - H(P.x - e, P.z)) / (2 * e), (H(P.x, P.z + e) - H(P.x, P.z - e)) / (2 * e)]; }
  close(p, r = 1.3) { return !p.host && this.rest <= 0 && Math.abs(p.pos.y - this.lie.y) < 0.7 && flat(p.pos, this.lie) < r; }
  target(p) {
    if (!this.here) return null; if (this.rolls) return this.close(p, 1.25) ? this.offer('Stop it', () => { p.yaw = toward(p.pos, this.lie); p.swat(); this.v.set(0, 0, 0); this.rolls = false; this.caught = true; this.rest = 0.45; this.game.audio.tone({ f: 900, f1: 520, t: 0.08, g: 0.1, type: 'triangle' }); p.happy = 2; }, 1.8) : null; if (!p.grounded || !this.close(p)) return null;
    return this.offer('Take it', () => (this.caught ? this.take(p) : this.#off(p)));
  }
  /** One touch, and it is over the stick and away. */
  #off(p) { p.yaw = toward(p.pos, this.lie); p.model.startSwat(); this.rest = 0.5; this.level.later(0.16, () => { this.rolls = true; this.v.set(Math.sin(this.yaw) * 1.5, 0, Math.cos(this.yaw) * 1.5); this.game.audio.tone({ f: 760, f1: 430, t: 0.07, g: 0.1, type: 'triangle' }); this.n = (this.n || 0) + 1; }); }
  take(p) { this.o.position.copy(this.lie).setY(this.lie.y - this.r); super.take(p); }
  lifted() { this.g.visible = false; }
  released(p) { super.released(p); if (!this.taken) { this.g.visible = true; this.o.scale.setScalar(1); this.s.add(this.o); this.o.position.set(this.size.h / 2, 0, 0); this.o.rotation.set(0, 0, HALF); } }
  update(dt) { super.update(dt); if (this.held && this.step3 === 0) { this.o.position.set(this.size.h / 2, 0, 0); } this.g.visible = this.here && this.far < 130 && !(this.held && this.step3); }
  living(dt, p) {
    if (!this.rolls || this.held) return; const P = this.lie, v = this.v, [gx, gz] = this.#slope(P), s0 = v.length(); v.x -= gx * 6.4 * dt; v.z -= gz * 6.4 * dt; const s = v.length(), drag = 0.36 + 0.05 * s * s + smooth(16, 22, flat(P, this.home)) * 2.6 /* loose sand down there */, k = Math.max(0, s - drag * dt) / (s || 1); v.multiplyScalar(k); v.y = 0; const x = P.x, z = P.z; P.addScaledVector(v, dt); P.y -= this.r; const hit = this.level.physics.resolve(P, this.r, this.r * 2, 0.04); P.y += this.r; if (hit) { v.multiplyScalar(-0.3); }
    const l = Math.hypot(P.x - x, P.z - z); P.y = damp(P.y, this.ground(P.x, P.z, P.y + 0.3) + this.r, 30, dt); if (l > 1e-5) { this.yaw = dampAngle(this.yaw, Math.atan2(v.x, v.z), 6, dt); this.s.rotation.x += l / this.r; } this.g.position.copy(P); this.g.position.y += Math.abs(Math.sin(this.s.rotation.x * 1.7)) * 0.008 * smooth(0.6, 2.5, s); this.g.rotation.set(0, this.yaw, Math.sin(this.s.rotation.x * 0.9) * 0.05 * smooth(0.5, 2, s));
    if ((this.rattle = (this.rattle || 0) - dt * s) < 0) { this.rattle = 0.45; const g = smooth(26, 2, flat(p.pos, P)); if (g > 0.03) this.game.audio.tone({ f: rnd(820, 1300), f1: 600, t: 0.035, g: 0.05 * g, type: 'triangle' }); if (s > 1.5) this.game.particles.dust(tmp.copy(P).setY(P.y - this.r), 1); } if (s < 0.12 && s0 < 0.14) { this.rolls = false; this.caught = true; v.set(0, 0, 0); }
  }
}

/** On a white roof in North Bay. An oil drum stands next to the water tank, and the tank next to the roof. */
class Beef extends Find {
  constructor(level, q) {
    const S = site('h286'), c = Math.cos(S.yaw), s = Math.sin(S.yaw), W = (u, v) => [S.x + u * c + v * s, S.z - u * s + v * c], [x, z] = W(-1.6, 1.9); super(level, q, 'beef', x, z, { sees: 150 }); const y = this.ground(x, z), e = 0.25, ax = (this.ground(x + e, z) - this.ground(x - e, z)) / (2 * e), az = (this.ground(x, z + e) - this.ground(x, z - e)) / (2 * e); this.o.position.set(x, y + 0.002, z); this.o.quaternion.setFromUnitVectors(new V(0, 1, 0), new V(-ax, 1, -az).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(new V(0, 1, 0), S.yaw + 0.5));
    // The drum: two rings, a dent, and blue paint that the rust has eaten from the edges
    const [dx, dz] = W(5.55, -1.18), gy = level.heightAt(dx, dz), k = new TownKit(level.physics, { x: dx, y: gy, z: dz, yaw: S.yaw }), pr = [[0.1, 0], [0.288, 0], [0.29, 0.015], [0.281, 0.03], [0.281, 0.275], [0.293, 0.29], [0.293, 0.305], [0.281, 0.32], [0.281, 0.555], [0.293, 0.57], [0.293, 0.585], [0.281, 0.6], [0.283, 0.85], [0.29, 0.87], [0.286, 0.885], [0.274, 0.885], [0.262, 0.87], [0.001, 0.87]], pts = pr.flatMap(([a, b], i) => { if (!i) return [new THREE.Vector2(a, b)]; const [q, w] = pr[i - 1], n = Math.max(1, Math.ceil(Math.hypot(a - q, b - w) / 0.018)); return Array.from({ length: n }, (_, u) => new THREE.Vector2(lerp(q, a, (u + 1) / n), lerp(w, b, (u + 1) / n))); });
    const g = new THREE.LatheGeometry(pts, 84), P = g.attributes.position, C = []; for (let i = 0; i < P.count; i++) { const a = P.getX(i), b = P.getY(i), d = P.getZ(i), t = Math.atan2(a, d), n = 1 - 0.09 * Math.exp(-(((b - 0.45) / 0.1) ** 2 + ((t - 0.7) / 0.3) ** 2)); P.setX(i, a * n); P.setZ(i, d * n); const X = Math.cos(t) * 2.2, Z = Math.sin(t) * 2.2, e = noise2(X * 1.6 + 9, b * 6 + Z * 1.6) * 0.6 + noise2(X * 6 + 3, b * 21 + Z * 6) * 0.3 + noise2(X * 19, b * 60 + Z * 19) * 0.16, edge = Math.max(0, 1 - Math.min(Math.abs(b - 0.298), Math.abs(b - 0.578), Math.abs(b - 0.88), b + 0.02) / 0.07), top = b > 0.862 ? 0.4 : 0, rust = smooth(0.52, 0.66, e + edge * 0.26 + top), m = 0.75 + 0.5 * noise2(X * 9 + 31, b * 30 + Z * 9); C.push(lerp(0.115, 0.235, rust) * m, lerp(0.2, 0.088, rust) * m, lerp(0.27, 0.036, rust) * m); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); const drum = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.1, envMap: level.env, envMapIntensity: 0.6 })); drum.position.y = -0.02; drum.castShadow = drum.receiveShadow = true; k.group.add(drum); k.cylinder(0, 0, 0.285, 0.865, -0.2, 'nocam'); k.finish(level.scene); level.fade(k.group, 0, 160);
  }
  close(p, r = 1.1) { return super.close(p, r); }
}

/** The sea has the milk powder. Every wave brings it in, and takes it out again. */
class Milk extends Find {
  constructor(level, q) { super(level, q, 'milk', 898, 420, { sees: 160 }); const [x, z] = coastAt(898, 420); this.c = { x, z }; this.sea = seaward(x, z); this.u = 4; this.w = 0; this.roll = 0; this.o.rotation.order = 'YXZ'; }
  get floats() { return !this.out; }
  target(p) {
    if (!this.here || p.host || !p.grounded || this.rest > 0) return null; if (this.out) return this.close(p) ? this.offer('Take it', () => this.take(p)) : null; const d = flat(p.pos, this.o.position); return d < 1.6 && Math.abs(p.pos.y - this.o.position.y) < 0.8 ? this.offer('Hook it', () => this.#hook(p), 2) : null;
  }
  /** Up on the sand with it, further than this wave and the next one come, if it is not too far for one paw. */
  #hook(p) { const T = this.level.tide, x = this.c.x; p.yaw = toward(p.pos, this.o.position); p.model.startSwat(); this.rest = 0.7; this.out = { y: this.o.position.y, vy: 2.3, to: Math.max(this.u - 4.5, Math.min(this.u - 1.6, edgeAt(Math.max(T.reach(x), T.reach(x, 1))) - 0.7)) }; this.game.audio.hiss({ f0: 1900, f1: 3000, t: 0.16, g: 0.1, q: 0.8 }); this.game.particles.splash(tmp.copy(this.o.position), 9); p.happy = 2; }
  living(dt, p, d) {
    if (this.held || this.taken) return; const T = this.level.tide, C = this.c, [sx, sz] = this.sea, o = this.o; if (this.out) { const f = this.out, { to } = f; if (!f.still) { this.u = Math.max(this.u - 3.6 * dt, to); f.vy -= 9 * dt; f.y += f.vy * dt; const x = C.x + sx * this.u, z = C.z + sz * this.u, g = this.ground(x, z, f.y + 0.6) + this.size.r * 0.94; if (f.y <= g) { f.y = g; f.vy *= -0.3; if (this.u <= to + 0.01) f.still = true; } o.position.set(x, f.y, z); this.#pose(dt, 0, true); } else if (T.front(C.x) + 0.15 < this.u) this.out = null; /* the tide has come up, and has it back */ return; }
    // The front of the wave carries it in quickly, and what runs back takes it along more slowly
    const front = T.front(C.x) + 0.55, was = this.u; if (Math.abs(this.u - front) > 9) this.u = front; this.u = damp(this.u, front, front < this.u ? 5 : 1.5, dt); const x = C.x + sx * this.u + sz * Math.sin(this.level.time * 0.21) * 0.5, z = C.z + sz * this.u - sx * Math.sin(this.level.time * 0.21) * 0.5, h = this.level.heightAt(x, z), y = Math.max(h + this.size.r * 0.94, SEA + T.surf(x, z, h - SEA) + this.size.r * 0.25); o.position.set(x, y, z); this.#pose(dt, (this.u - was) / Math.max(dt, 1e-3), false); if (d < 30 && Math.abs(this.w) > 0.8 && (this.clink = (this.clink || 0) - dt) < 0) { this.clink = rnd(0.5, 1.3); this.game.audio.tone({ f: rnd(500, 700), f1: 360, t: 0.05, g: 0.03 * smooth(30, 3, d), type: 'triangle' }); }
  }
  /** It lies on its side, and rolls with the water. Its middle is in the place that is remembered. */
  #pose(dt, v, dry) { this.w = damp(this.w, v, 5, dt); this.roll += (this.w / this.size.r) * dt * (dry ? 0 : 0.8); const o = this.o, a = Math.atan2(this.sea[0], this.sea[1]), bob = dry ? 0 : Math.sin(this.level.time * 1.7) * 0.12; this.spun ||= (() => { for (const m of o.children) m.position.y = -this.size.h / 2; return true; })(); o.rotation.set(this.roll, a + (dry ? 0.5 : Math.sin(this.level.time * 0.4) * 0.35), HALF + bob, 'YXZ'); }
  get pos() { return (this.mid ||= new V()).copy(this.o.position); }
  lifted() { for (const m of this.o.children) m.position.y = 0; }
}

/** A crowd that somebody else has invited: batting them is for fun. */
class Crowd extends Hermits { earn() { return 0; } markers() { return []; } }
/** Behind the windward beach: the bag has burst, and the hermit crabs have found the hole. */
class Sugar extends Find {
  constructor(level, q) { super(level, q, 'sugar', 100, 1866, { sees: 70 }); this.o.rotation.set(-0.16, 0.7, 0.1); this.o.position.y -= 0.004; this.crowd = new Crowd(level, { id: 'groceries', at: { x: 100, z: 1866 }, many: 9, wide: [0.52, 0.52], game: false }); const s = spill('sugar', level.env, { r: 0.075, n: 420, seed: 9 }); tmp.set(0.045, 0, 0.035).applyAxisAngle(new V(0, 1, 0), 0.7); s.position.copy(this.at).add(tmp); s.position.y = level.heightAt(s.position.x, s.position.z) + 0.001; this.add(s); }
  asleep() { for (const c of this.crowd.list) c.group.visible = false; }
  target(p) { if (!this.here) return null; const c = this.crowd.target(p), mine = this.close(p) ? this.offer('Take it', () => this.take(p)) : null; return mine && (!c || flat(p.pos, this.at) < 0.75) ? mine : c || mine; }
  /** One of them does not let go. */
  lifted() { this.hang = this.crowd.list.reduce((a, b) => (flat(a.pos, this.at) < flat(b.pos, this.at) ? a : b)); }
  living(dt, p) {
    this.crowd.update(dt); const c = this.hang; if (!c) return; if (this.held && this.th < 0.95) { p.model.bones.head.updateWorldMatrix(true, false); c.pos.set(0.03, -this.size.h / CAT_SCALE + 0.004, 0.13).applyMatrix4(p.model.bones.head.matrixWorld); c.state = 'fly'; c.t = 0; c.v.set(0, 0, 0); c.spin = 0; c.group.position.copy(c.pos); c.group.rotation.set(0, p.yaw + Math.sin(this.th * 20) * 0.3, Math.sin(this.th * 26) * 0.4); } else { this.hang = null; c.v.set(Math.sin(p.yaw + 1.3) * 1.3, 1.1, Math.cos(p.yaw + 1.3) * 1.3); c.spin = 9; this.game.audio.tone({ f: 520, f1: 380, t: 0.05, g: 0.12, type: 'triangle' }); }
  }
  take(p) { super.take(p); }
}

/** In the hills of the south, a donkey has found a box and cannot get it open. It puts it down now and then to think. */
class Crackers extends Find {
  constructor(level, q) {
    super(level, q, 'crack', -1950, 330, { sees: 260 }); const a = (this.a = makeDonkey(1)); level.scene.add(a.group); this.folk = level.town.folk.donkeys.folk; Object.assign(a, { pos: this.at.clone(), yaw: 2.2, v: 0, r: 0.42 }); a.group.rotation.set(0, a.yaw, 0); a.group.position.copy(a.pos); for (let i = 0; i < 90; i++) a.pose(1 / 30, 0, { down: true, ears: 0, yaw: 0 });
    // Where its mouth is on the bone of the head, and how far in front of it that comes down
    const sk = a.mesh.skeleton, h = sk.bones.indexOf(a.b.head); this.lips = new V(0, 1.015, 1.045).applyMatrix4(sk.boneInverses[h]); a.group.updateMatrixWorld(true); this.#lip(tmp); this.reach = flat(tmp, a.pos); a.pos.x -= Math.sin(a.yaw) * this.reach; a.pos.z -= Math.cos(a.yaw) * this.reach; this.do = 'nose'; this.t = 2; this.vy = 0; this.o.rotation.set(0, a.yaw + HALF + 0.3, 0); this.crumbs = 0;
  }
  #lip(out) { this.a.b.head.updateWorldMatrix(true, false); return out.copy(this.lips).applyMatrix4(this.a.b.head.matrixWorld); }
  asleep() { this.a.group.visible = false; }
  get free() { return this.do === 'think' || this.do === 'look'; }
  target(p) { if (!this.here || !this.close(p, 1.05)) return null; if (this.free) return this.offer('Take it', () => this.take(p)); if (!this.said && this.level.time - (this.told ?? -9) > 4) { this.said = true; this.game.hud.hint('The donkey will not let go of it now. Wait until it puts the box down', 5); } return null; }
  living(dt, p, d) {
    const a = this.a, o = this.o, G = this.game; a.group.visible = true; if (d > 120) return; const mine = !this.taken && !this.held, s = { down: false, ears: 0.2, yaw: 0, reach: 0, raise: 0, jaw: 0 }, dc = flat(a.pos, p.pos); this.folk.block(a, p, 0.45, p.grounded ? 0.95 : 0.6, [0.34, -0.42]); this.t -= dt;
    if (mine) {
      if (this.do === 'nose') { s.down = true; s.jaw = Math.max(0, Math.sin(this.level.time * 9)) * 0.5; if (this.t < 1.6) { o.rotation.y += Math.sin(this.level.time * 13) * 0.4 * dt; o.position.x = this.at.x + Math.sin(this.level.time * 11) * 0.006; } if (this.t < 0) { this.do = 'lift'; this.t = 2.3; this.grip = 0; G.audio.rustle(0.15 * smooth(16, 2, d)); } }
      else if (this.do === 'lift') { s.raise = 0.25 * smooth(2.3, 1.6, this.t); s.jaw = 0.25; s.ears = -0.2; const w = smooth(1.7, 1.5, this.t) * smooth(0.35, 0.55, this.t), shake = Math.sin(this.t * 22) * w; s.yaw = shake * 0.5; this.shake = shake; if (w > 0.5 && (this.crumbs -= dt) < 0) { this.crumbs = 0.12; G.audio.rustle(0.12 * smooth(18, 2, d)); } if (this.t < 0) { this.do = 'fall'; this.vy = 0; this.vx = [o.position.x, o.position.z]; } }
      else if (this.do === 'think') { s.ears = 0.6; s.jaw = 0.2 + 0.2 * Math.sin(this.level.time * 6); if (dc < 5) { s.yaw = clamp(this.#side(p), -1, 1); } if (this.t < 0) { this.do = 'nose'; this.t = rnd(2.2, 3.4); } }
    } else { s.down = d > 6 || this.t < -4; if (dc < 6) { s.ears = 1; s.yaw = clamp(this.#side(p), -1.2, 1.2); if (dc < 1.75 && p.speed < 0.3 && Math.abs(this.#side(p)) < 0.8) s.reach = 1; s.down = false; } }
    a.pos.y = this.level.heightAt(a.pos.x, a.pos.z); this.folk.step(a, 0); a.pose(dt, 0, s); a.detail(G.camera.position.distanceTo(a.pos)); if (!mine) return;
    if (this.do === 'lift') { this.#lip(tmp); this.grip = smooth(2.3, 2.05, this.t); const h = this.size.h; tmp2.set(tmp.x, tmp.y - h * 0.86, tmp.z); o.position.lerpVectors(this.at, tmp2, this.grip); o.rotation.set((this.shake || 0) * 0.35, a.yaw + HALF + s.yaw * 0.7, (this.shake || 0) * 0.5); }
    else if (this.do === 'fall') { this.vy -= 9.8 * dt; o.position.y += this.vy * dt; o.position.x = damp(o.position.x, this.at.x, 5, dt); o.position.z = damp(o.position.z, this.at.z, 5, dt); o.rotation.x += dt * 3; const g = this.level.heightAt(o.position.x, o.position.z); if (o.position.y <= g) { o.position.copy(this.at); o.rotation.set(0, a.yaw + HALF + rnd(-0.5, 0.5), 0); this.do = 'think'; this.t = rnd(4.2, 5.4); if (d < 25) { G.audio.thud?.(); G.particles.dust(this.at, 4); } } }
  }
  #side(p) { const a = this.a, x = toward(a.pos, p.pos) - a.yaw; return Math.atan2(Math.sin(x), Math.cos(x)); }
}

/** On the cliff in the south: the loaf has guests, and one of them has gone in. */
class Bread extends Find {
  constructor(level, q) {
    super(level, q, 'bread', -3050, 107, { sees: 170 }); this.o.rotation.set(0, 0.6, 0); const H = level.heightAt, y = this.o.rotation.y; this.out = [Math.sin(y + Math.PI), Math.cos(y + Math.PI)]; this.gull = makeGull(); this.birds = [[-0.5, -0.62, 1], [0.62, -0.5, 2], [0, -0.2, 0]].map(([u, v, i]) => { const b = makeTurnstone(), x = this.at.x + this.out[0] * -v + this.out[1] * u, z = this.at.z + this.out[1] * -v - this.out[0] * u; b.group.rotation.order = 'YXZ'; level.scene.add(b.group); return { b, in: i === 0, i, s: {}, pos: new V(x, H(x, z), z), home: new V(x, H(x, z), z), yaw: Math.atan2(this.at.x - x, this.at.z - z), v: new V(), wait: 0, up: false, t: i }; }); this.birds.push({ b: this.gull, gull: true, i: 3, s: {}, pos: new V(this.at.x + 0.7, H(this.at.x + 0.7, this.at.z + 0.6), this.at.z + 0.6), yaw: -2.2, v: new V(), wait: 0, up: false, t: 0 }); this.gull.group.rotation.order = 'YXZ'; level.scene.add(this.gull.group); for (const b of this.birds) b.home ||= b.pos.clone(); { const b = this.birds[2]; b.pos.set(this.at.x + this.out[0] * 0.15, H(this.at.x, this.at.z), this.at.z + this.out[1] * 0.15); b.yaw = y; b.home.copy(b.pos); }
    // Crumbs all round
    const R = rng(8), n = 90, m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.004, 0), new THREE.MeshStandardMaterial({ color: 0xe9ddc0, roughness: 0.9, envMap: level.env, envMapIntensity: 0.4 }), n), M = new THREE.Matrix4(); for (let i = 0; i < n; i++) { const a = R() * TAU, d = 0.12 + 0.75 * R() ** 1.4, x = this.at.x + this.out[0] * 0.2 + Math.cos(a) * d, z = this.at.z + this.out[1] * 0.2 + Math.sin(a) * d, s = 0.5 + R() * 1.4; m.setMatrixAt(i, M.makeScale(s, s * 0.7, s).setPosition(x, H(x, z) + 0.002, z)); } m.frustumCulled = false; m.receiveShadow = true; this.add(m);
  }
  asleep() { for (const b of this.birds) b.b.group.visible = false; }
  get guest() { return this.birds[2]; }
  target(p) { if (!this.here || !this.close(p, 1.15)) return null; return this.guest.up || this.gone ? this.offer('Take it', () => this.take(p)) : this.offer('Tap it', () => { p.yaw = toward(p.pos, this.at); p.model.startSwat(); this.rest = 1.1; this.level.later(0.2, () => this.#fly(this.guest, p, 1)); }); }
  #fly(b, p, loud = 0.5) { if (b.up) return; b.up = true; b.t = 0; const a = toward(p.pos, b.pos) + rnd(-0.6, 0.6); if (b.in) { b.v.set(this.out[0] * 2.4, 0.6, this.out[1] * 2.4); this.game.audio.rustle(0.4); } else b.v.set(Math.sin(a) * 2, 2.4, Math.cos(a) * 2); this.game.audio.hiss({ f0: 500, f1: 1200, t: 0.4, g: 0.09 * loud, q: 0.8 }); for (let i = 0; i < 3; i++) this.game.audio.tone({ f: b.gull ? rnd(760, 900) : rnd(2300, 2700), f1: b.gull ? 640 : 1900, t: 0.08, g: 0.04 * loud, a: 0.01, type: 'triangle', delay: i * 0.1, wet: 1 }); }
  living(dt, p, d) {
    const G = this.game, T = this.level.time, o = this.o, scare = !p.host && d < (p.stalking ? 1.7 : p.speed > 5 ? 4 : 2.6); for (const b of this.birds) {
      const g = b.b.group; if (b.dead) { g.visible = false; continue; } g.visible = true; if (scare && !b.up && !b.in && (b.wait += dt) > 0.05 + b.i * 0.07) this.#fly(b, p); b.t += dt;
      if (b.up) {
        // Away over the edge of the cliff, and out to sea
        const k = smooth(0, 1.4, b.t); tmp.set(Math.sin(2.7 + b.i * 0.5) * 7, 1.6 + Math.sin(b.t * 0.7 + b.i), Math.cos(2.7 + b.i * 0.5) * 7); b.v.lerp(tmp, 1 - Math.exp(-(0.4 + k * 1.6) * dt)); b.pos.addScaledVector(b.v, dt); const f = this.ground(b.pos.x, b.pos.z, b.pos.y + 1) + 0.03; if (b.pos.y < f) { b.pos.y = f; b.v.y = Math.max(b.v.y, 1); } b.yaw = dampAngle(b.yaw, Math.atan2(b.v.x, b.v.z), 7, dt); g.position.copy(b.pos); g.rotation.set(-Math.atan2(b.v.y, Math.hypot(b.v.x, b.v.z) + 1) * 0.6, b.yaw, 0); if (b.gull) b.b.pose(dt, { yaw: 0, wings: 1, fast: 15, legs: 1, cry: b.t < 1 ? 1 : 0 }); else b.b.update(dt, { fly: 1, flap: 1 }); if (b.t > 9 || b.pos.distanceTo(p.pos) > 110) b.dead = true; continue;
      }
      if (b.in) { const wig = Math.sin(T * 17) * smooth(0.2, 0.7, Math.sin(T * 1.3)); g.position.copy(b.pos); g.position.y += 0.004; g.rotation.set(0.12, b.yaw + wig * 0.12, wig * 0.1); b.b.update(dt, { nod: 0.75 + 0.25 * wig }); if (this.here && !this.held) { o.rotation.y = 0.6 + wig * 0.045; o.rotation.z = wig * 0.05; } if (d < 14 && Math.abs(wig) > 0.6 && (this.hush = (this.hush || 0) - dt) < 0) { this.hush = 0.4; G.audio.rustle(0.09 * smooth(14, 2, d)); } if (!this.here) { b.up = true; b.t = 0; } continue; }
      const peck = Math.max(0, Math.sin(T * 5 + b.i * 2)) * (Math.sin(T * 0.7 + b.i) > -0.2 ? 1 : 0); g.position.copy(b.pos); g.rotation.set(0, b.yaw, 0); if (b.gull) b.b.pose(dt, { yaw: Math.sin(T * 0.6) * 1.1, pitch: 0.1, wings: 0, cry: Math.sin(T * 0.23) > 0.93 ? 1 : 0 }); else b.b.update(dt, { nod: peck, look: peck ? 0 : Math.sin(T * 1.1 + b.i) * 0.8 });
    }
  }
  lifted() { this.gone = true; }
}

/** In the middle of the scrub, a box of tea stands among prickly pears. It is easy to get in there. Slowly. */
class Tea extends Find {
  constructor(level, q) { const S = site('gr_tea'); super(level, q, 'tea', S.x, S.z, { sees: 90 }); this.o.rotation.set(0.1, 0.5, 0.06); this.o.position.y -= 0.003; this.pears = S.pears.map(([x, z, , s]) => ({ x: S.x + x, z: S.z + z, r: 0.2 * s + 0.36 })); }
  living(dt, p) {
    if (this.far > 5 || p.host || (this.sting = (this.sting || 0) - dt) > 0 || p.speed < 2.1 || p.pos.y > this.at.y + 0.75) return; const c = this.pears.find((k) => flat(k, p.pos) < k.r); if (!c) return; const a = toward(c, p.pos); this.sting = 0.7; p.vel.set(Math.sin(a) * 2.8, 2.6, Math.cos(a) * 2.8); p.grounded = false; p.flung = true; p.lunging = false; p.peak = p.pos.y; const A = this.game.audio; A.voice({ pitch: [820, 1050, 760], form1: [1100, 1400, 1100], form2: [2500, 2800, 2400], t: 0.2, g: 0.12 }); A.rustle(0.3); if ((this.ouch = (this.ouch || 0) + 1) < 3) this.game.hud.hint('Thorns. Go slowly between them', 4);
  }
}

/** A small crater next to a track in the south. Whatever it was, it came down standing up. */
/** The grain of loose sand: light, dark and a few shells. */
let grain = null; const sandGrain = () => (grain ||= (() => { const S = 128, c = document.createElement('canvas'), g = c.getContext('2d'), R = rng(21); c.width = c.height = S; const D = g.createImageData(S, S); for (let i = 0; i < S * S; i++) { const e = R(), v = 205 + (R() - 0.5) * 60 + (e > 0.985 ? 40 : e < 0.03 ? -70 : 0); D.data.set([v, v * 0.985, v * 0.955, 255], i * 4); } g.putImageData(D, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; })());
class Beans extends Find {
  constructor(level, q) {
    super(level, q, 'beans', -2550, 620, { sees: 90 }); this.deep = 0.088; this.paws = 0; this.o.position.y -= this.deep; this.o.rotation.set(0.24, 0.8, 0.16);
    // Sand thrown up in a ring, and clods that flew further
    const n = 72, m = 26, P = [], C = [], I = [], U = [], H = level.heightAt, R = rng(17); for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = (i / n) * TAU, d = (j / m) * 0.62 * (1 + (noise2(Math.cos(a) * 2 + 5, Math.sin(a) * 2 + 5) - 0.5) * 0.35), x = this.at.x + Math.cos(a) * d, z = this.at.z + Math.sin(a) * d, f = j / m, h = 0.012 + 0.075 * Math.exp(-(((f - 0.48) / 0.17) ** 2)) * (0.75 + 0.6 * noise2(x * 9, z * 9)) + (noise2(x * 40, z * 40) - 0.5) * 0.016 + (noise2(x * 95, z * 95) - 0.5) * 0.008; U.push(x * 5, z * 5); P.push(x, H(x, z) + h * (1 - smooth(0.82, 1, f)) - 0.006 * smooth(0.9, 1, f), z); const q2 = lerp(0.62, 1, smooth(0.1, 0.5, f)) * (0.9 + 0.2 * noise2(x * 23, z * 23)); C.push(0.86 * q2, 0.79 * q2, 0.66 * q2, 1 - smooth(0.78, 1, f)); } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; I.push(a, a + 1, b, a + 1, b + 1, b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const mat = new THREE.MeshStandardMaterial({ map: sandGrain(), bumpMap: sandGrain(), bumpScale: 1.6, vertexColors: true, transparent: true, roughness: 0.98, envMap: level.env, envMapIntensity: 0.6 }), ring = new THREE.Mesh(g, mat); ring.receiveShadow = true; this.add(ring);
    const lump = new THREE.IcosahedronGeometry(0.011, 2), lp = lump.attributes.position; for (let i = 0; i < lp.count; i++) { const k = 0.55 + 0.9 * noise2(lp.getX(i) * 130 + lp.getY(i) * 90 + 5, lp.getZ(i) * 130 - lp.getY(i) * 60 + 5); lp.setXYZ(i, lp.getX(i) * k, lp.getY(i) * k, lp.getZ(i) * k); } lump.computeVertexNormals(); const clods = new THREE.InstancedMesh(lump, new THREE.MeshStandardMaterial({ map: sandGrain(), color: 0xfff3df, roughness: 0.98, envMap: level.env, envMapIntensity: 0.6 }), 110), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(); for (let i = 0; i < 110; i++) { const a = R() * TAU, d = 0.3 + R() ** 1.6 * 0.9, x = this.at.x + Math.cos(a) * d, z = this.at.z + Math.sin(a) * d, s = 0.25 + R() ** 2 * 1.2; clods.setMatrixAt(i, M.compose(tmp.set(x, H(x, z) + (d < 0.5 ? 0.045 : 0.004), z), Q.setFromEuler(E.set(R() * 3, R() * 3, 0)), tmp2.set(s, s * 0.7, s))); } clods.receiveShadow = true; clods.frustumCulled = false; this.add(clods);
  }
  get pos() { return (this.mid ||= new V()).copy(this.at).setY(this.at.y + 0.05); }
  close(p, r = 1.3) { return !p.host && p.grounded && this.rest <= 0 && Math.abs(p.pos.y - this.at.y) < 0.6 && flat(p.pos, this.at) < r; }
  target(p) { return this.here && this.close(p) ? (this.paws < 5 ? this.offer('Dig', () => this.#dig(p)) : this.offer('Take it', () => this.take(p))) : null; }
  /** Every click is one paw full of sand. */
  #dig(p) { const a = toward(p.pos, this.at); this.digs = true; this.from2 = p.pos.clone(); this.spot = new V(this.at.x - Math.sin(a) * 0.42, 0, this.at.z - Math.cos(a) * 0.42); this.turn = a; this.td = 0; this.stroke = 0; p.attach(this); this.#paw(p); }
  #paw(p) { this.paws++; this.stroke = 0.3; p.model.startSwat(); const A = this.game.audio; A.hiss({ f0: 1500 + Math.random() * 900, f1: 700, t: 0.14, g: 0.12, q: 0.7 }); if (this.paws > 2) A.tone({ f: 1100, f1: 800, t: 0.04, g: 0.05, type: 'triangle' }); this.game.particles.dust(tmp.copy(this.at).setY(this.at.y + 0.08), 6); }
  control(dt, p, input, mv) {
    if (!this.digs) return super.control(dt, p, input, mv); const t = (this.td += dt); this.stroke -= dt; p.pos.lerpVectors(this.from2, this.spot, smooth(0, 0.25, t)); p.pos.y = this.level.heightAt(p.pos.x, p.pos.z); p.yaw = dampAngle(p.yaw, this.turn, 12, dt); p.pose = 'stalk'; p.hostSpeed = 0; if (this.stroke < 0) { if (this.paws >= 5) { this.game.particles.sparkle(this.pos, 8); this.game.audio.trill(); return false; } if (input.hit('act')) this.#paw(p); else if (t > 0.5 && (mv.mag > 0.5 || input.hit('jump'))) return false; } return true;
  }
  released(p) { if (this.digs) { this.digs = false; this.rest = 0.25; return; } super.released(p); }
  living(dt) { if (this.held || this.taken) return; const y = this.at.y - this.deep + (this.paws / 5) * 0.075, o = this.o; o.position.y = damp(o.position.y, y, 12, dt); o.rotation.z = 0.16 + Math.max(0, this.stroke || 0) * Math.sin(this.level.time * 60) * 0.3; }
}

/** On a wall between two salt ponds. There is a hole in the bag, and it lies on the wrong side. */
class Rice extends Find {
  constructor(level, q) {
    // The top of the wall, wherever exactly that is
    let bx = -661, bz = 196, b = -1; const H = level.heightAt; for (let i = -14; i <= 14; i++) { const x = -661 + i * 0.15, h = Math.min(H(x, 196), H(x, 196.3), H(x, 195.7)); if (h > b) { b = h; bx = x; } } super(level, q, 'rice', bx, bz, { sees: 80 }); this.o.rotation.set(0, 0.35, 0); this.o.position.y += 0.002; this.up = false; this.f = 0; const s = spill('rice', level.env, { r: 0.075, n: 420, seed: 3, trail: 1.5 }); for (const m of s.children) if (m.isInstancedMesh) { const M = new THREE.Matrix4(), P = new V(); for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, M); P.setFromMatrixPosition(M); M.setPosition(P.x, P.y + H(bx + P.x, bz + 0.1 + P.z) - H(bx, bz), P.z); m.setMatrixAt(i, M); } } s.position.copy(this.at); s.position.z += 0.1; this.add(s);
  }
  target(p) { return this.here && this.close(p) ? (this.up ? this.offer('Take it', () => this.take(p)) : this.offer('Turn it over', () => { p.yaw = toward(p.pos, this.at); p.model.startSwat(); this.rest = 0.7; this.level.later(0.15, () => { this.up = true; this.game.audio.rustle(0.3); this.game.audio.hiss({ f0: 5200, f1: 3800, t: 0.35, g: 0.05, q: 0.7 }); }); })) : null; }
  living(dt, p, d) { if (this.held || this.taken) return; this.f = damp(this.f, this.up ? 1 : 0, 9, dt); const o = this.o, h = this.size.h; o.rotation.set(0, 0.35, this.f * Math.PI, 'YXZ'); o.position.y = this.at.y + 0.002 + this.f * h * 0.98 + Math.sin(this.f * Math.PI) * 0.06; if (!this.up && d < 8 && (this.hush = (this.hush || 0) - dt) < 0) { this.hush = rnd(1.2, 2.6); this.game.audio.hiss({ f0: 6000, f1: 5000, t: 0.25, g: 0.018 * smooth(8, 1, d), q: 0.7 }); } void p; }
}

export const makeFinds = (level, quest) => [new Beef(level, quest), new Milk(level, quest), new Sugar(level, quest), new Tea(level, quest), new Rice(level, quest), new Peas(level, quest), new Crackers(level, quest), new Beans(level, quest), new Bread(level, quest)];
