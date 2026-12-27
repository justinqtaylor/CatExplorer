import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, smooth } from '../../core/util.js';
import { Toy } from '../toy.js';
import { B } from './crowd.js';
import { mug, photographer } from './folk.js';
import { TRIES } from './lines.js';
import { LOOK, stuff } from './matter.js';
import { spot } from './stalls.js';
import { makeNut } from './things.js';

// Things that could go either way: the die decides, together with what she is good at (core/stats.js), and one of three things happens.
//   the grill (Charisma), the counter with the hot wine (Dexterity), a sled that has frozen to the stones (Strength), the heat of the fire (Constitution)
//   and in tries2.js: a box with a secret (Intelligence), the potter's clay (Strength), the roofs with the eyes (Wisdom)
// Nobody gets stuck: it can be tried again at once, and every time that it has not worked makes the next time a little easier. How well it has gone at best is kept in the notes: grill_1, grill_2 and so on.

const V = THREE.Vector3, tmp = new V(), tm2 = new V(), tm3 = new V(), PI = Math.PI, UP = new V(0, 1, 0);
export const hut = (level, n) => { const [x, z, yaw] = level.world.mark.huts[n]; return { x, y: 0, z, yaw }; }, facing = (p, at) => Math.atan2(at.x - p.x, at.z - p.z);
export const mesh = (g, m, p, r) => { const o = new THREE.Mesh(g, m); p && o.position.set(...p); r && o.rotation.set(...r); return o; };
/** A point on the way from a to b that goes up in between */
export const arc = (a, b, k, up, out) => { out.lerpVectors(a, b, k); out.y += Math.sin(clamp(k) * PI) * up; return out; };

/** o: key (for the notes), ability, need, ask (the prompt), what (on the roll), sign (what Sense says) */
export class Try extends Toy {
  constructor(level, o) { super(level, 'tries'); Object.assign(this, o); this.range = o.range || 1.8; this.t = 0; this.s = -1; this.fails = 0; this.rest = 0; this.wait = 0; this.seat = new V(); this.yaw = 0; this.out = 0; this.end = [1.4, 2, 2]; }
  get best() { return this.game.noted(this.key + '_2') ? 2 : this.game.noted(this.key + '_1') ? 1 : 0; }
  get lines() { return TRIES[this.key]; }
  target(p) { if (this.rest > 0 || this.wait > 0 || p.pos.distanceTo(this.seat) > this.range) return null; return { pos: this.seat, label: this.game.stats.label(this.ask, this.ability), range: this.range, weight: this.weight ?? 0.3, act: () => this.sit(p) }; }
  markers() { return this.wait > 0 ? [] : [{ pos: this.head || this.seat, label: this.sign }]; }
  sit(p) { this.from = p.pos.clone(); this.t = 0; this.s = -1; this.asked = false; this.tier = -1; this.level.errand.rest(p); p.attach(this); this.game.audio.jump(); this.game.hud.hush(); }
  /** Lets the die decide, and then the scene begins */
  roll(p) { this.asked = true; this.game.stats.check({ ability: this.ability, need: Math.max(6, this.need - 2 * this.fails), what: this.what }, (r) => { this.tier = r.tier; this.die = r.die; this.s = 0; this.fails = r.tier ? 0 : this.fails + 1; if (p.host === this) this.begin?.(p, r); }); }
  control(dt, p, input, mv) {
    const was = this.t, t = (this.t += dt); if (t < 0.6) { arc(this.from, this.seat, smooth(0, 0.5, t), 0.12 + Math.abs(this.seat.y - this.from.y) * 0.35, p.pos); p.pose = 'rise'; p.yaw = dampAngle(p.yaw, this.yaw, 9, dt); } else if (was < 0.6) { p.pos.copy(this.seat); this.game.audio.land(0.35); }
    if (t > 0.6 && this.s < 0) { p.yaw = dampAngle(p.yaw, this.yaw, 7, dt); this.ready(p, dt); } if (!this.asked && t > 1) this.roll(p);
    if (this.s >= 0) { const w = this.s; this.s += dt; if (this.scene(dt, p, w, this.s, input, mv) === false) return this.off(p); /* once it has paid, nobody has to watch the rest */ if (this.tier && this.s > 1 && this.best >= this.tier && (input.hit('jump') || mv.mag > 0.4)) return this.off(p); if (this.s > this.end[this.tier]) { if (!this.tier && !this.once) { if (!this.told_ && this.s > this.end[0] + 0.6) { this.told_ = true; this.game.hud.hint('Click to try again, or walk off', 4); } if (input.hit('act')) { this.s = -1; this.t = 0.61; this.asked = false; this.again?.(p); return true; } } if (input.hit('jump') || mv.mag > 0.4) return this.off(p); } } return true;
  }
  ready(p) { p.pose = 'sit'; }
  off(p) { p.vel.set(Math.sin(this.out) * 2.1, 2.6, Math.cos(this.out) * 2.1); p.yaw = this.out; return false; }
  released(p) { this.rest = 0.8; this.wait = this.tier > 0 ? this.pause ?? 25 : 0; this.s = -1; p.model.purr = 0; p.model.press = null; p.hostSpeed = 0; this.hostSpeed = 0; this.stands = false; p.gaze = null; this.gone?.(p); }
  /** Two points for having done it, four for having done it very well, once and for all */
  pay(label, pos, tier = this.tier) { const had = this.best, n = [0, 2, 4][tier] - [0, 2, 4][had]; if (tier > had) this.game.note(`${this.key}_${tier}`); if (n > 0) this.earn(n, label, pos); else this.game.hud.pop(0, label, pos || this.cat.pos); }
  /** Has this moment of the scene just come? */
  at(was, s, t) { return was < t && s >= t; }
  /** Bites, until nothing is left of it */
  eat(p, o, from, was, s) { p.pose = 'stalk'; (p.gaze ||= new V()).copy(o.position); const n = Math.floor((s - from) / 0.42), n0 = Math.floor((was - from) / 0.42); if (n !== n0 && n > 0 && n < 7) { o.scale.setScalar(1 - n * 0.14); this.game.audio.hiss({ f0: 1500, f1: 800, t: 0.05, g: 0.05 }); } if (n >= 7) { this.level.scene.remove(o); p.gaze = null; return true; } return false; }
  line(kind) { const L = this.lines[kind], n = ((this.nth ||= {})[kind] = (this.nth[kind] ?? -1) + 1); return L[n % L.length]; }
  update(dt) { this.rest = Math.max(0, this.rest - dt); this.wait = Math.max(0, this.wait - dt); }
}

/** Somebody who sells in one of the other huts: gets a voice and a face, comes over, and reaches for things */
export class Seller {
  constructor(level, stall) { this.level = level; this.stall = stall; this.p = level.visitors.sell.find((s) => s.stall === stall); this.home = this.p.pos.clone(); this.yaw0 = this.p.yaw; this.k = 0; this.to = this.home.clone(); this.goes = 0; this.turn = this.yaw0; this.arm = { at: new V(), z: new V(), y: new V(), out: 0.5 }; this.other = { at: new V(), z: new V(), y: new V(), out: 0.5 }; }
  speak(line) { const G = this.level.game, L = TRIES[this.stall], [text, gloss] = Array.isArray(line) ? line : [line]; let talk = Math.max(1.3, G.audio.murmur(text, L.voice, true)); if (!G.audio.ctx) talk = 2; this.p.word = talk; G.hud.say(L.name, text, talk + 2.6, { portrait: this.level.faces[this.stall], gloss }); }
  /** A hand goes to a place in the world, fingers along `z`, its back to `y`. Without a place it comes back */
  reach(s, at, z, y) { const A = s === 'R' ? this.arm : this.other, p = this.p; if (!at) { delete p.arms[s]; return; } p.local(at, A.at); const c = Math.cos(p.yaw), n = Math.sin(p.yaw), turn = (v, o) => o.set(v.x * c - v.z * n, v.y, v.x * n + v.z * c); turn(z, A.z).normalize(); turn(y, A.y).normalize(); p.arms[s] = A; }
  update(dt) { const p = this.p; this.k = damp(this.k, this.goes, 3.2, dt); if (this.k < 0.001 && !this.goes) { p.pos.copy(this.home); p.yaw = this.yaw0; return; } p.pos.lerpVectors(this.home, this.to, this.k); p.pos.y += Math.abs(Math.sin(this.k * PI * 2)) * 0.012; p.yaw = lerp(this.yaw0, this.turn, this.k); }
}
/** Their faces for the speech frame, taken once with nobody else in the picture */
export function sellersFaces(level, list) {
  const C = photographer(level), crowd = level.visitors.crowd, on = crowd.list.map((p) => p.on), eye = new V(), way = new V(); for (const n of list) { const p = level.visitors.sell.find((s) => s.stall === n); if (!p) continue; crowd.list.forEach((o) => { o.on = o === p; }); way.set(Math.sin(p.yaw), 0, Math.cos(p.yaw)); LOOK.uSee.value.copy(p.pos).setY(90); p.look = new V().copy(p.pos).addScaledVector(way, 2).setY(p.pos.y + 1.6); for (let i = 0; i < 40; i++) p.tick(0.05); p.fresh = false; C.cam.position.copy(p.pos).addScaledVector(way, 1.6).setY(p.pos.y + 1.6); C.cam.lookAt(p.pos.x, p.pos.y + 1.6, p.pos.z); crowd.update(0.5, C.cam); p.fresh = false; crowd.update(0.5, C.cam); p.lips(eye); level.faces[n] = C.take(n, eye, way); p.look = null; } crowd.list.forEach((o, i) => { o.on = on[i]; o.fresh = false; }); C.done();
}

const steel = () => new THREE.MeshStandardMaterial({ color: 0xb9b9bd, metalness: 0.85, roughness: 0.32 });
/** Tongs, 36 cm long, that open and close. They point along z from the hand */
function makeTongs() { const o = new THREE.Group(), m = steel(), g = new THREE.BoxGeometry(0.014, 0.0022, 0.35).translate(0, 0, 0.155), a = [1, -1].map((s) => { const q = new THREE.Group(); q.add(mesh(g, m), mesh(new THREE.BoxGeometry(0.024, 0.0025, 0.035), m, [0, 0, 0.33])); q.userData.s = s; o.add(q); return q; }); o.open = (k) => { for (const q of a) { q.rotation.x = -q.userData.s * (0.035 + 0.075 * k); q.position.y = q.userData.s * 0.004; } }; o.open(1); return o; }
/** A small grilled sausage: brown, with darker stripes from the bars */
function makeMic(long = 0.085) { const g = new THREE.CapsuleGeometry(0.0145, long - 0.029, 6, 16, 18).rotateZ(PI / 2), P = g.attributes.position, C = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), bar = Math.exp(-(((((x + 1) % 0.017) - 0.0085) / 0.0032) ** 2)) * (y > 0 ? 1 : 0.4), n = 0.9 + 0.2 * Math.sin(x * 420 + z * 300) * Math.sin(y * 500); P.setXYZ(i, x, y * (0.94 + 0.05 * Math.sin(x * 90)), z); const k = 1 - bar * 0.72; C.set([0.155 * n * k, 0.062 * n * k, 0.028 * n * k], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.computeVertexNormals(); return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38 })); }
const makePlate = () => mesh(new THREE.LatheGeometry([[0.0005, 0.002], [0.055, 0.002], [0.062, 0.006], [0.078, 0.011], [0.079, 0.0125], [0.062, 0.0085], [0.055, 0.0045], [0.0005, 0.0045]].map(([x, y]) => new THREE.Vector2(x, y)), 36), stuff(19, { color: 0xd9cdb4, gloss: 0.1, scale: 1.4 }));

/** At the grill: she sits at the end of the counter and looks hungry */
export class Grill extends Try {
  constructor(level) {
    super(level, { key: 'grill', ability: 'cha', need: 12, ask: 'Look hungry', what: 'Look hungry at the grill', sign: 'Something smells of smoke and meat' }); const m = (this.m = hut(level, 'grill')); this.seat = spot(m, 1.36, 0.963, 1.3); this.food = spot(m, 1.29, 0.963, 1.03); this.yaw = facing(this.seat, spot(m, 1.12, 0, 0.6, tmp)); this.out = m.yaw + 0.3; this.head = spot(m, 0.1, 1.5, 0.6);
    this.view = { yaw: m.yaw + 0.02, pitch: 0.24, dist: 2.05, dip: 0.42, look: spot(m, 0.95, 1.16, 0.95) }; this.man = new Seller(level, 'grill'); this.man.to = spot(m, 0.86, 0.09, 0.44); this.man.turn = this.man.yaw0 + 0.32; this.end = [2.2, 5.6, 6.4]; this.tongs = makeTongs(); this.tongs.visible = false; level.scene.add(this.tongs); this.tip = new V(); this.grid = spot(m, 0.02, 1.185, 1.12); this.plate = makePlate(); this.face = spot(m, 0.95, 1.6, 0.45);
  }
  ready(p) { p.pose = 'sit'; (p.gaze ||= new V()).copy(this.face); this.man.goes = 1; }
  begin(p) { this.tip.copy(this.grid).add(tmp.set(0, 0.2, 0)); if (this.tier) { this.bit = makeMic(this.tier > 1 ? 0.085 : 0.04); this.bit.rotation.y = this.m.yaw + 0.5; this.bit.visible = false; this.level.scene.add(this.bit); if (this.tier > 1) { this.plate.position.copy(this.food); this.level.scene.add(this.plate); this.plate.visible = false; } } }
  scene(dt, p, was, s) {
    const M = this.man, A = this.game.audio, T = this.tip, high = tmp.copy(this.grid).add(tm2.set(0, 0.2, 0)), over = tm3.copy(this.food).add(tm2.set(0, 0.2, 0)); this.tongs.visible = true; p.yaw = dampAngle(p.yaw, this.yaw, 6, dt);
    if (!this.tier) { // the tongs say no
      p.pose = 'sit'; T.copy(spot(this.m, 0.86 + Math.sin(s * 9) * 0.07 * smooth(0.3, 0.6, s) * smooth(1.9, 1.5, s), 1.34, 1.02, tm2)); if (this.at(was, s, 0.35)) M.speak(this.line(this.die === 1 ? 'smoke' : 'no')); if (this.die === 1 && s > 0.2 && s < 1.3 && Math.random() < dt * 60) { const d = tm2.copy(p.pos).sub(this.grid).normalize(), w = () => (Math.random() - 0.5) * 0.5; this.game.particles.emit({ x: this.grid.x + w() * 0.5, y: this.grid.y + 0.05, z: this.grid.z + w() * 0.5, vx: d.x * 1.15 + w(), vy: 0.3 + Math.random() * 0.5, vz: d.z * 1.15 + w(), drag: 0.9, life: 1 + Math.random() * 0.9, size: 0.07, grow: 0.34, r: 0.36, gr: 0.32, b: 0.28, a: 0.045 }); }
      if (this.die === 1 && this.at(was, s, 1.35)) { p.model.squash = 0.5; A.hiss({ f0: 3200, f1: 900, t: 0.16, g: 0.16, q: 0.7 }); A.tone({ f: 700, f1: 420, t: 0.1, g: 0.05 }); } if (s > 2) { M.reach('R'); this.tongs.visible = false; } return true;
    }
    const big = this.tier > 1, down = big ? 0.022 : 0.13; if (s < 0.9) T.lerpVectors(high, this.grid, smooth(0.35, 0.85, s)); else if (s < 1.15) T.copy(this.grid); else if (s < 1.6) T.lerpVectors(this.grid, high, smooth(1.15, 1.6, s)); else if (s < 2.5) T.lerpVectors(high, over, smooth(1.6, 2.4, s)); else T.copy(over).setY(this.food.y + lerp(0.2, down, smooth(2.5, 2.9, s) * (1 - smooth(3.1, 3.5, s)))); this.tongs.open(s < 0.9 ? 1 : s < 3 ? 0.12 : 1);
    if (this.at(was, s, 0.9)) A.hiss({ f0: 4200, f1: 5200, t: 0.5, g: 0.05, q: 0.7 }); if (big && s > 0.4) this.plate.visible = true; if (this.at(was, s, big ? 3.1 : 1.3)) M.speak(this.line(big ? 'great' : 'yes')); const o = this.bit; if (o && s > 0.9 && s < 3) { o.visible = true; o.position.copy(T); this.drop = 0; } else if (o && s >= 3) { const y = this.food.y + (big ? 0.0175 : 0.0135); if (o.position.y > y && s < 3.6) { this.drop += 9.8 * dt; o.position.y = Math.max(y, o.position.y - this.drop * dt); if (o.position.y === y) A.tone({ f: 210, f1: 140, t: 0.05, g: 0.07 }); } }
    if (s < 3.3) { p.pose = 'sit'; (p.gaze ||= new V()).copy(T); } if (this.at(was, s, 3)) this.pay(big ? 'A whole one, still hot' : 'A bite from the grill', this.face); if (s > 3.4) { this.tongs.visible = false; M.reach('R'); } if (o && s > 3.3 && this.eat(p, o, 3.3, was, s)) { this.bit = null; p.happy = 3; if (big) this.game.particles.sparkle(tmp.copy(p.pos).setY(p.pos.y + 0.45), 10, [2.2, 1.6, 0.8], 0.3); } if (!this.bit && s > 3.3) { p.pose = 'sit'; p.model.purr = damp(p.model.purr || 0, big ? 1 : 0.4, 2, dt); } return true;
  }
  gone() { this.man.goes = 0; this.man.reach('R'); this.tongs.visible = false; if (this.bit) this.level.scene.remove(this.bit); this.bit = null; this.level.scene.remove(this.plate); }
  update(dt) {
    super.update(dt); const M = this.man; M.update(dt); if (!this.tongs.visible) return; const p = M.p, S = tm2.copy(p.pos).add(tm3.set(0, 1.28, 0)), d = tm3.copy(this.tip).sub(S).normalize(), H = this.hand_ || (this.hand_ = new V()); d.y = Math.min(d.y, -0.18); d.normalize(); H.copy(this.tip).addScaledVector(d, -0.36); M.reach('R', H, d, UP); this.tongs.position.copy(H); this.tongs.quaternion.setFromRotationMatrix(this.mat ||= new THREE.Matrix4()); this.tongs.up.copy(UP); this.tongs.lookAt(this.tip);
  }
}

/** On the counter with the hot wine: past the mugs, to the warm corner beside the kettle */
export class Wine extends Try {
  constructor(level) {
    super(level, { key: 'wine', ability: 'dex', need: 12, ask: 'Walk along the counter', what: 'Past the mugs without a sound', sign: 'A warm kettle, behind a lot of mugs' }); const m = (this.m = hut(level, 'wine')); this.seat = spot(m, 1.42, 0.966, 1.37); this.yaw = m.yaw - PI / 2; this.out = m.yaw; this.head = spot(m, -0.6, 1.5, 1.0);
    this.way = new THREE.CatmullRomCurve3([[1.42, 1.37], [1.1, 1.415], [0.84, 1.36], [0.6, 1.405], [0, 1.415], [-0.6, 1.415], [-1.1, 1.41], [-1.33, 1.33], [-1.37, 1.17]].map(([x, z]) => spot(m, x, 0.966, z))); this.long = this.way.getLength(); this.view = { yaw: m.yaw + PI / 2 + 0.1, pitch: 0.3, dist: 1.85, dip: 0.08, look: new V().copy(this.seat) }; this.man = new Seller(level, 'wine'); this.near_ = spot(m, -1.2, 0.09, 0.42); this.far_ = spot(m, 0.66, 0.09, 0.5); this.man.to = this.near_; this.end = [1.2, 5.4, 5.4]; this.once = true;
    this.home = spot(m, 0.8, 0.966, 1.462); this.under = spot(m, 0.74, 0.7, 0.68); this.mug = this.fresh(this.home); this.vel = new V();
  }
  fresh(at) { const o = mug(); o.scale.setScalar(1.02); o.rotation.order = 'YXZ'; o.rotation.y = this.m.yaw; o.position.copy(at); this.level.scene.add(o); return o; }
  ready(p) { p.pose = 'stand'; this.view.look.copy(p.pos).setY(p.pos.y + 0.2); this.view.yaw = this.m.yaw + PI / 2 + 0.1; this.view.dist = 1.85; this.view.dip = 0.08; }
  begin() { this.gone_ = 0; this.v = 0; this.man.to = this.near_; }
  scene(dt, p, was, s) {
    const G = this.game, A = G.audio, T = this.tier, stop = T ? this.long : 0.86, left = stop - this.gone_, v = (this.v = damp(this.v, left > 0.02 ? Math.min(0.78, 0.12 + left * 2.4) : 0, 6, dt)); this.gone_ = Math.min(stop, this.gone_ + v * dt); const u = this.gone_ / this.long; this.way.getPointAt(u, p.pos); const d = this.way.getTangentAt(Math.min(u, 0.999), tmp), moving = left > 0.03; this.hostSpeed = moving ? v : 0; this.stands = moving;
    const off = T && this.gone_ > 1.7 ? 0.45 : 0; /* in front of the counter, or the post and the kettle would stand between her and the camera */ this.view.look.set(damp(this.view.look.x, p.pos.x + Math.sin(this.m.yaw) * off, 5, dt), damp(this.view.look.y, p.pos.y + 0.24, 5, dt), damp(this.view.look.z, p.pos.z + Math.cos(this.m.yaw) * off, 5, dt)); if (moving) { p.yaw = dampAngle(p.yaw, Math.atan2(d.x, d.z), 8, dt); p.pose = 'stalk'; } if (T && this.gone_ > 1.7) { this.view.yaw = this.m.yaw - 0.5; this.view.dist = 1.6; this.view.dip = 0.36; } if (!T && this.hit) { this.view.yaw = this.m.yaw + 0.42; this.view.dist = 2.3; this.view.dip = 0.5; }
    const by = this.gone_ > 0.8 && was < s && !this.hit; if (by) { this.hit = true; this.hitS = s; if (T === 1) { this.rock = 1; G.level.clink(this.home, 0.5); } else if (!T) { this.fall = { t: 0 }; const f = this.out; this.vel.set(Math.sin(f) * 0.75, 0.5, Math.cos(f) * 0.75); G.level.clink(this.home, 0.8); } }
    if (!T) { if (!moving) p.pose = 'stalk'; if (this.hit) { (p.gaze ||= new V()).copy(this.mug.position); if (s > this.hitS + 0.5 && was <= this.hitS + 0.5) this.man.speak(this.line('no')); if (s > this.hitS + 1.9) return false; } return true; }
    if (moving) { this.come = s; return true; } const w = s - this.come, w0 = w - dt; p.yaw = dampAngle(p.yaw, this.m.yaw - 0.1, 3, dt); p.pose = w < 0.9 ? 'stand' : w < 1.6 ? 'sit' : 'loaf'; p.model.purr = damp(p.model.purr || 0, w > 1.6 ? 1 : 0, 1.5, dt); this.end[T] = this.come + 1.2; if (this.at(w0, w, 0.8)) this.pay(T > 1 ? 'Not one mug has moved' : 'The warmest corner of the square', p.pos);
    if (this.at(w0, w, T > 1 ? 2.4 : 1.2)) { this.man.speak(this.line(T > 1 ? 'great' : 'yes')); if (T > 1) this.man.goes = 1; } if (T > 1 && w > 3) { const k = w - 3, q = (k * 0.62) % 1, on = smooth(0, 0.5, k) * smooth(9.5, 8.8, k); if (on > 0) { const f = tm2.set(Math.sin(p.yaw), 0, Math.cos(p.yaw)); tm3.copy(p.pos).addScaledVector(f, 0.13 - 0.24 * smooth(0, 0.7, q)); tm3.y += 0.255 + 0.05 * smooth(0.7, 0.85, q) * smooth(1, 0.85, q); this.man.reach('R', tm3, tmp.copy(tm3).sub(this.man.p.pos).setY(-0.12), UP); } else { this.man.reach('R'); this.man.goes = 0; } } return true;
  }
  gone() { this.man.goes = 0; this.man.reach('R'); this.hit = false; this.come = 0; }
  update(dt) {
    super.update(dt); this.man.update(dt); const o = this.mug, L = this.level, A = this.game.audio; if (this.rock > 0) { this.rock = Math.max(0, this.rock - dt * 0.75); const a = this.rock ** 2 * 0.24; o.rotation.set(Math.sin(L.time * 21) * a, this.m.yaw, Math.cos(L.time * 21) * a); o.position.y = this.home.y + a * 0.02; }
    const l = this.lost; if (l && (l.t += dt) > 20 && this.cat.pos.distanceTo(l.o.position) > 4) { L.scene.remove(l.o); this.lost = null; }
    const F = this.fall; if (!F) return; F.t += dt; if (!F.lies) { this.vel.y -= 9.8 * dt; o.position.addScaledVector(this.vel, dt); F.a = (F.a || 0) + dt * (F.n ? 2 : 7); o.rotation.set(Math.min(F.a, PI / 2), this.out, 0); const y = L.heightAt(o.position.x, o.position.z) + 0.036; if (o.position.y < y && this.vel.y < 0) { o.position.y = y; F.n = (F.n || 0) + 1; L.clink(o.position, 0.5 / F.n); this.vel.multiplyScalar(0.5); this.vel.y = Math.abs(this.vel.y) * 0.45; F.a = PI / 2; if (F.n > 3) F.lies = true; } return; }
    // He takes another one from under the counter and puts it where the first one stood
    const M = this.man; if (F.t > 2.6 && !F.set) { if (!M.goes && M.k < 0.03) { M.to = this.far_; M.goes = 1; } if (M.goes && M.k > 0.93) { if (!F.o) { F.o = this.fresh(this.under); F.k = 0; } F.k = Math.min(1, F.k + dt * 0.85); arc(this.under, this.home, smooth(0, 1, F.k), 0.3, F.o.position); M.reach('R', tmp.copy(F.o.position).add(tm2.set(0, 0.115, 0)).addScaledVector(tm3.subVectors(M.p.pos, F.o.position).setY(0).normalize(), 0.07), tm2.copy(tm3).negate().setY(-0.35), UP); if (F.k === 1) { F.set = true; M.reach('R'); M.goes = 0; A.tone({ f: 420, f1: 300, t: 0.05, g: 0.05 }); if (this.lost) L.scene.remove(this.lost.o); this.lost = { o, t: 0 }; this.mug = F.o; } } } if (F.set && M.k < 0.03) this.fall = null;
  }
  target(p) { return this.fall ? null : super.target(p); }
}

/** Close to the heat: the best chestnut lies at the bottom, and it takes its time */
const kernel = (big) => { const g = new THREE.SphereGeometry(big ? 0.0175 : 0.0145, 18, 14).scale(1, 0.72, 0.95), P = g.attributes.position, C = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), f = 1 - 0.1 * Math.exp(-((x / 0.0022) ** 2)) - 0.05 * Math.sin(z * 700 + x * 300), k = big ? 1 : 0.86; P.setXYZ(i, x * f, y * f, z * f); C.set([0.60 * k * f, 0.40 * k * f ** 3, 0.135 * k * f ** 4], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.computeVertexNormals(); return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 })); };
export class Heat extends Try {
  constructor(level) {
    super(level, { key: 'fire', ability: 'con', need: 12, ask: 'Sit right in the heat', what: 'Stay until the best one is done', sign: 'The hottest place at the fire', range: 1.25 }); const D = (this.D = { ...level.world.mark.drum, y: 0 }); this.seat = spot(D, -0.14, 0, 0.86); this.seat.y = level.heightAt(this.seat.x, this.seat.z); this.yaw = facing(this.seat, D); this.out = this.yaw + PI; this.head = spot(D, 0, 0.6, 0.5); this.view = { yaw: D.yaw - 0.95, pitch: 0.1, dist: 2.1, dip: 0.55, look: spot(D, -0.1, 0.5, 0.8) }; this.end = [2.4, 6.4, 8.4]; this.weight = 0.15; this.lay = spot(D, -0.13, 0, 0.57); this.lay.y = level.heightAt(this.lay.x, this.lay.z) + 0.011; this.pan = spot(D, 0, level.world.mark.drum.y + 0.05, 0.15);
  }
  ready(p) { p.pose = 'sit'; p.model.eyesClosed = 0.4; }
  scene(dt, p, was, s) {
    const T = this.tier, G = this.game, A = G.audio, F = this.level.fire; if (s < 3 && Math.random() < dt * (T > 1 ? 22 : 12)) G.particles.emit({ x: this.lay.x + (Math.random() - 0.5) * 0.4, y: 0.16 + Math.random() * 0.15, z: this.lay.z + (Math.random() - 0.5) * 0.2, vx: (Math.random() - 0.5) * 0.2, vy: 0.6 + Math.random() * 0.7, vz: 0.1, g: -0.4, drag: 0.8, life: 0.5 + Math.random() * 0.5, size: 0.009, r: 3, gr: 1.1, b: 0.2 });
    if (!T) { const bang = this.die === 1, go = bang ? 0.3 : 0.9; if (bang && this.at(was, s, 0.25)) { /* one that nobody has cut open bursts in the pan */ A.hiss({ f0: 2600, f1: 500, t: 0.09, g: 0.3, q: 0.6 }); A.tone({ f: 190, f1: 70, t: 0.12, g: 0.22 }); G.particles.burst(30, this.pan, () => ({ vx: (Math.random() - 0.5) * 2, vy: 1.2 + Math.random() * 2, vz: (Math.random() - 0.5) * 2, g: -5, drag: 0.8, life: 0.5 + Math.random() * 0.7, size: 0.013, r: 3, gr: 1.2, b: 0.25 })); } if (s < go) { p.pose = s < 0.5 ? 'sit' : 'stand'; return true; } if (!this.back) { this.back = p.pos.clone(); this.far = spot(this.D, -0.3, 0, 1.75); this.far.y = this.level.heightAt(this.far.x, this.far.z); A.jump(); F.speak(this.line(bang ? 'bang' : 'no')); } arc(this.back, this.far, smooth(go, go + 0.45, s), bang ? 0.5 : 0.22, p.pos); p.pose = s < go + 0.45 ? 'fall' : 'sit'; if (this.at(was, s, go + 0.45)) { A.step('snow'); p.model.squash = 0.4; } return true; }
    const fly = T > 1 ? 4.2 : 2.6; if (s < fly) { p.pose = 'sit'; p.model.purr = 0.3; if (T > 1 && s > 2) p.pose = 'loaf'; if (this.at(was, s, fly - 0.7)) F.speak(this.line(T > 1 ? 'great' : 'yes')); return true; }
    if (!this.bit && !this.done) { this.bit = kernel(T > 1); this.bit.position.copy(this.pan); this.level.scene.add(this.bit); if (T > 1) { this.shell = [makeNut(), makeNut()]; for (const o of this.shell) { o.scale.set(1.1, 0.55, 1.1); o.visible = false; this.level.scene.add(o); } } A.tone({ f: 300, f1: 180, t: 0.06, g: 0.08 }); } const k = clamp((s - fly) / 0.62), o = this.bit; if (o && k < 1) { arc(this.pan, this.lay, k, 0.34, o.position); o.rotation.set(s * 9, s * 5, 0); p.pose = 'sit'; (p.gaze ||= new V()).copy(o.position); return true; }
    if (this.at(was, s, fly + 0.62) || (o && !this.down)) { this.down = true; o.position.copy(this.lay); o.rotation.set(0, 0.6, 0); A.tick(1); this.pay(T > 1 ? 'The very best one' : 'Hot, sweet and peeled', p.pos); if (this.shell) this.shell.forEach((q, i) => { q.visible = true; q.position.copy(this.lay).add(tmp.set(i ? 0.045 : -0.04, -0.003, i ? 0.012 : -0.018)); q.rotation.set(i ? 2.6 : 3.4, i * 2, 0.3); }); }
    if (o && Math.random() < dt * (T > 1 ? 16 : 7)) G.particles.emit({ x: this.lay.x, y: this.lay.y + 0.02, z: this.lay.z, vx: 0.02, vy: 0.24, vz: 0, drag: 0.4, life: 1.1, size: 0.03, grow: 0.08, r: 0.5, gr: 0.45, b: 0.4, a: 0.13 }); if (o && s > fly + 1.1) { if (this.eat(p, o, fly + 1.1, was, s)) { this.bit = null; this.done = true; p.happy = 3; if (T > 1) G.particles.sparkle(tmp.copy(p.pos).setY(p.pos.y + 0.4), 12, [2.4, 1.5, 0.7], 0.3); } } else if (this.done) { p.pose = T > 1 ? 'loaf' : 'sit'; p.model.purr = damp(p.model.purr || 0, 1, 1.5, dt); } return true;
  }
  again(p) { this.back = null; this.from = p.pos.clone(); this.t = 0; }
  gone() { this.back = null; this.done = this.down = false; for (const o of [this.bit, ...(this.shell || [])]) if (o) this.level.scene.remove(o); this.bit = this.shell = null; }
}

/** The wooden sled with Nea Costel's chestnuts: made here, because everything else on the square has its light baked in */
function makeSled() {
  const o = new THREE.Group(), wood = stuff(6, { color: 0x6e5c48, gloss: 0.25, scale: 0.6 }), light = stuff(5, { color: 0x94826a, gloss: 0.2, scale: 0.6 }), iron = stuff(15, { color: 0x3b3b3e, gloss: 0.5, scale: 0.6 }), rope = stuff(24, { color: 0x8d8270, gloss: 0, scale: 9 });
  for (const s of [-1, 1]) { const run = new THREE.CatmullRomCurve3([[0, 0.018, -0.5], [0, 0.016, 0.25], [0, 0.034, 0.42], [0, 0.105, 0.53], [0, 0.19, 0.55]].map((p) => new V(s * 0.17, p[1], p[2]))); o.add(mesh(new THREE.TubeGeometry(run, 28, 0.016, 7), wood), mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(run.points.slice(0, 4).map((p) => p.clone().setY(p.y - 0.012))), 22, 0.0075, 5), iron)); for (const z of [-0.36, 0, 0.32]) o.add(mesh(new THREE.BoxGeometry(0.026, 0.15, 0.034), wood, [s * 0.165, 0.1, z], [0, 0, -s * 0.08])); o.add(mesh(new THREE.BoxGeometry(0.03, 0.026, 0.96), wood, [s * 0.155, 0.178, -0.01])); }
  for (let i = 0; i < 8; i++) o.add(mesh(new THREE.BoxGeometry(0.385, 0.015, 0.072), light, [Math.sin(i * 5) * 0.003, 0.199, -0.43 + i * 0.115], [0, Math.sin(i * 3) * 0.012, 0])); o.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.36, 8), wood, [0, 0.185, 0.55], [0, 0, PI / 2])); const line = new THREE.CatmullRomCurve3([[-0.12, 0.185, 0.56], [-0.13, 0.06, 0.66], [-0.05, 0.012, 0.8], [0.06, 0.012, 0.79], [0.13, 0.06, 0.66], [0.12, 0.185, 0.56]].map((p) => new V(...p))); o.add(mesh(new THREE.TubeGeometry(line, 40, 0.0055, 6), rope));
  // Two sacks, heavy, and tied at the end. The upper one lies across, just where her paws come when she leans on it
  const cloth = stuff(13, { color: 0x8c8474, gloss: 0, scale: 1.5, relief: 1.6 }), sack = (w, h, l, k) => { const g = new THREE.SphereGeometry(1, 48, 32), P = g.attributes.position; for (let i = 0; i < P.count; i++) { let x = P.getX(i), y = P.getY(i), z = P.getZ(i); const sq = (v) => Math.sign(v) * Math.abs(v) ** 0.72, neck = smooth(0.72, 0.98, z), lump = 0.02 * Math.sin(x * 9 + z * 5 + k) * Math.sin(y * 8 + z * 7 + k) + 0.008 * Math.sin(x * 26 + y * 19 + z * 23 + k); x = sq(x) * w * (1 - neck * 0.8) + lump * 0.5; y = sq(y) * h * (1 - neck * 0.72) + lump * 0.5; z = sq(z) * l + neck * 0.06; if (y < 0) y *= 0.86; P.setXYZ(i, x + Math.sin(Math.atan2(y, x) * 9) * 0.008 * smooth(0.5, 0.95, z / l), y, z); } g.computeVertexNormals(); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 1.1, u.getY(i) * 0.8); const q = new THREE.Group(); q.add(mesh(g, cloth), mesh(new THREE.TorusGeometry(0.045, 0.011, 7, 20).scale(1, 0.75, 1.3), rope, [0, 0.002, l * 0.95])); return q; };
  const a = sack(0.172, 0.115, 0.36, 0), b = sack(0.166, 0.108, 0.24, 4); a.position.set(0, 0.3, -0.05); b.position.set(0.02, 0.482, -0.19); b.rotation.set(0.03, PI / 2 + 0.09, 0); o.add(a, b); o.traverse((k) => { k.castShadow = true; }); return o;
}
/** A soft dark patch on the ground under something that moves */
export function patch(w, d, k = 0.55) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.MultiplyBlending, premultipliedAlpha: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, vertexShader: 'varying vec2 vU; void main(){ vU = uv*2. - 1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }', fragmentShader: `varying vec2 vU; void main(){ vec2 q = abs(vU); float a = (1. - smoothstep(.35, 1., q.x))*(1. - smoothstep(.45, 1., q.y)); gl_FragColor = vec4(vec3(1. - ${k.toFixed(2)}*a), 1.); }` })); m.renderOrder = 2; return m; }

const START = -18.9, STOP = -25.35, LANE = 56.62;
/** It has frozen to the stones in the middle of the lane, on its way to the fire. Once it is loose it slides by itself, and with luck she rides on it */
export class Sled extends Try {
  constructor(level) {
    super(level, { key: 'sled', ability: 'str', need: 12, ask: 'Push the sled', what: 'Push the sled free', sign: 'A sled in the middle of the lane', range: 1.35 }); this.o = makeSled(); this.o.rotation.order = 'YXZ'; this.dark = patch(0.62, 1.35); level.scene.add(this.o, this.dark); this.pos = new V(LANE, 0, START); this.v = 0; this.end = [1.5, 1.3, 1.2]; this.once = false; this.pause = 0.5; if (this.game.noted('sled_home')) this.pos.z = STOP; this.body = [[0.5, 0.21], [0.35, 0.56]].map(([hz, top]) => level.physics.addBox({ x: this.pos.x, z: this.pos.z, hx: 0.19, hz, top, bottom: 0, tag: 'nocam' })); this.view = null; this.put();
  }
  get home() { return this.pos.z <= STOP + 0.02; }
  put() { const P = this.pos, H = this.level.heightAt; P.y = (H(P.x, P.z - 0.35) + H(P.x, P.z + 0.35)) / 2; this.o.position.copy(P); this.o.rotation.set(Math.atan2(H(P.x, P.z - 0.35) - H(P.x, P.z + 0.35), 0.7), PI, 0); this.dark.position.set(P.x, P.y + 0.008, P.z); for (const b of this.body) this.level.physics.move(b, P.x, P.z); this.block(); this.seat.set(P.x, H(P.x, P.z + 0.74), P.z + 0.74); this.head = tm3.copy(P).setY(P.y + 0.4).clone(); this.yaw = PI; this.out = 0; }
  /** The visitors walk around it */
  block() { const P = this.pos; this.level.visitors.ways.put('sled', [-0.32, 0, 0.32].map((d) => [P.x, P.z + d, 0.22])); }
  target(p) { return this.home || this.v > 0 || p.pos.y > 0.3 ? null : super.target(p); }
  markers() { return this.home ? [] : super.markers(); }
  sit(p) { super.sit(p); this.view = { yaw: 0.34, pitch: 0.17, dist: 2.35, dip: 0.2, look: this.pos.clone().add(tmp.set(0, 0.4, 0.3)) }; }
  /** Both front paws against the sack */
  ready(p, dt) { p.pose = 'scratch'; p.pos.z = damp(p.pos.z, this.pos.z + 0.55, 6, dt); if ((this.heave = (this.heave || 0) + dt) > 0.5) { this.heave = 0; this.game.audio.creak(); } }
  begin(p) { this.at0 = this.pos.z; this.held = 0; this.ride = this.tier > 1; if (this.tier) { this.v = this.tier > 1 ? 3.35 : 2.25; this.game.audio.ice(0.2, true); this.game.audio.thud(); for (const b of this.body) b.on = false; this.leap = p.pos.clone(); this.burst(18); } }
  burst(n) { this.game.particles.burst(n, tmp.copy(this.pos).setY(this.pos.y + 0.04), () => ({ vx: (Math.random() - 0.5) * 1.6, vy: 0.5 + Math.random() * 0.9, vz: (Math.random() - 0.3) * 1.4, g: -4, drag: 1.2, life: 0.5 + Math.random() * 0.4, size: 0.03, r: 0.8, gr: 0.85, b: 0.95, a: 0.5 })); }
  scene(dt, p, was, s, input) {
    const T = this.tier, A = this.game.audio, P = this.pos; if (!T) { if (s < 0.9) { p.pose = 'scratch'; p.pos.z = this.pos.z + 0.55 + smooth(0.1, 0.9, s) * 0.16; p.model.squash = Math.sin(s * 30) * 0.05; if (this.at(was, s, 0.25) || this.at(was, s, 0.55)) A.scratch(); } else { p.pose = this.die === 1 ? 'belly' : 'stand'; if (this.at(was, s, 0.95)) { A.land(this.die === 1 ? 1 : 0.5); if (this.die === 1) this.burst(8); } } return true; }
    if (!this.ride) { p.pose = s < 0.3 ? 'scratch' : 'stand'; if (s < 0.3) p.pos.z = damp(p.pos.z, P.z + 0.55, 12, dt); this.view.look.set(P.x, P.y + 0.4, damp(this.view.look.z, (P.z + p.pos.z) / 2, 3, dt)); this.view.yaw = damp(this.view.yaw, 0.2, 2, dt); (p.gaze ||= new V()).copy(P); return true; }
    const on = tm2.set(P.x, P.y + 0.578, P.z + 0.2); if (s < 0.5) { arc(this.leap, on, smooth(0.05, 0.5, s), 0.28, p.pos); p.pose = s < 0.1 ? 'scratch' : 'fall'; } else { p.pos.copy(on); p.pose = this.v > 0.5 ? 'stalk' : 'sit'; if (this.at(was, s, 0.5)) A.land(0.5); } p.yaw = dampAngle(p.yaw, PI, 9, dt); p.vel.set(0, 0, -this.v); this.view.look.set(P.x, P.y + 0.5, damp(this.view.look.z, P.z - 0.1, 7, dt)); this.view.yaw = damp(this.view.yaw, 0.38, 0.8, dt); this.end[2] = this.v > 0 ? 99 : Math.min(this.end[2], s + 0.8); return !(this.v < 0.05 && this.held > 0.4 && input.hit('jump'));
  }
  again(p) { this.t = 0; this.from = p.pos.clone(); }
  off(p) { const a = this.ride ? PI * 0.62 : 0.4; p.vel.set(Math.sin(a) * 1.9, this.ride ? 2.2 : 0.6, Math.cos(a) * 1.9); p.yaw = a; return false; }
  update(dt) {
    super.update(dt); if (!(this.v > 0)) return; const P = this.pos, G = this.game, A = G.audio, rides = this.ride && this.cat.host === this, goal = this.ride ? STOP : Math.max(STOP, this.at0 - 2.6), left = P.z - goal; let want = Math.min(rides && this.held ? 2.2 : this.v, Math.sqrt(Math.max(0, left) * 2 * 0.95) + 0.12); for (const o of this.level.visitors.near({ pos: tm3.copy(P).setZ(P.z - 1.1) }, 1.1)) if (Math.abs(o.pos.x - P.x) < 0.5 && o.pos.z < P.z) { if (rides && o.state === 'stand') o.t = Math.min(o.t, 0.2); want = Math.min(want, Math.max(0, (P.z - o.pos.z - 0.95) * 2.2)); } /* with her on it, it waits until the way is clear, and goes on */ const held = rides && want < 0.13 && left > 0.3 && (this.held = (this.held || 0) + dt) < 7; if (held) { want = 0; if (!this.waits) { this.waits = true; this.block(); } } else this.waits = false; this.v = want < this.v ? Math.max(want, this.v - 5 * dt) : rides && this.held ? Math.min(want, this.v + 1.6 * dt) : this.v; if (held) this.v = Math.max(this.v, 1e-3); P.z -= this.v * dt;
    if ((this.scrape = (this.scrape || 0) - dt) < 0) { this.scrape = 0.09; A.hiss({ f0: 1500 + this.v * 500, f1: 1100, t: 0.12, g: 0.03 + this.v * 0.014, q: 0.8 }); } if (Math.random() < dt * this.v * 16) G.particles.emit({ x: P.x + (Math.random() < 0.5 ? -0.17 : 0.17), y: P.y + 0.03, z: P.z + 0.45, vx: (Math.random() - 0.5) * 0.5, vy: 0.4 + Math.random() * 0.4, vz: 0.3, g: -3, drag: 1.5, life: 0.5, size: 0.03, grow: 0.04, r: 0.75, gr: 0.8, b: 0.9, a: 0.35 });
    if ((this.v < 0.13 && !held && !(rides && this.held && want > 0.13)) || P.z <= goal) { this.v = 0; P.z = Math.max(P.z, STOP); for (const b of this.body) b.on = true; this.put(); A.thud(); if (P.z < STOP + 0.25) { P.z = STOP; this.put(); G.note('sled_home'); this.pay(rides ? 'All the way to the fire' : 'The chestnuts have arrived', P, 2); this.level.later(0.5, () => this.level.fire.speak(this.line(rides ? 'great' : 'yes'))); this.level.fire.glad = 6; } else this.pay('It has come loose', P, 1); } else { const H = this.level.heightAt; P.y = damp(P.y, (H(P.x, P.z - 0.35) + H(P.x, P.z + 0.35)) / 2, 14, dt); this.o.position.copy(P); this.dark.position.set(P.x, P.y + 0.008, P.z); }
  }
  shade(b) { if (this.cat.pos.distanceTo(this.pos) < 5) for (const [y, z] of [[0.27, -0.24], [0.4, 0.18]]) b.add(this.pos.x, this.pos.y + y, this.pos.z + z, 0.18); }
}
