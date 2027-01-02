import { own, heard } from '../../core/bycat.js';
import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, smooth } from '../../core/util.js';
import { Ursu } from '../../entities/ursu.js';
import { makeRind, makeTop, Parcel, Yarn } from './goods.js';
import { stuff } from './matter.js';
import { Stall, spot } from './stalls.js';
import { Lesson } from './lesson.js';

// Four more stalls. Baba Reghina knits, and her yarn rolls away through the lanes. Smaranda ties parcels, and a paw holds the string. Behind Bade Ion's dog lies a cheese rind. Matei has a spinning top that must not fall.

const V = THREE.Vector3, tmp = new V(), tm2 = new V(), tm3 = new V(), PI = Math.PI, hut = (level, n) => { const [x, z, yaw] = level.world.mark.huts[n]; return { x, y: 0, z, yaw }; };
/** Into the frame of a stall */
const local = (m, p, out) => { const s = Math.sin(m.yaw), c = Math.cos(m.yaw), x = p.x - m.x, z = p.z - m.z; return out.set(x * c - z * s, p.y - m.y, x * s + z * c); };

/** The old woman with the knitting. A thread lies on the stones, and at its end a ball of yarn that wants to go back into the basket */
export class Wool extends Stall {
  constructor(level) {
    super(level, 'wool', 'reghina'); const M = (this.m = hut(level, 'wool')); this.takes = 'heart'; this.note = 'fed'; this.basket = level.world.mark.yarn; this.seat = spot(M, 1.88, 0, 1.80); this.seat.y = level.heightAt(this.seat.x, this.seat.z); this.head = spot(M, 2.05, 1.28, 0.95); this.yaw = Math.atan2(this.head.x - this.seat.x, this.head.z - this.seat.z); this.out = M.yaw; this.view = { yaw: M.yaw - 0.72, pitch: 0.16, dist: 2.1, dip: 0.3, look: spot(M, 2.0, 0.66, 1.42) }; this.range = 1.7; this.away_ = 0;
    this.ends = [[56.0, -20.9, 0x7a1418], [57.4, -39.6, 0xb5a283], [60.6, -30.7, 0x2f2a27]]; this.n = 0; for (let i = 0; i < 3; i++) if (level.game.noted('yarn_' + i)) this.n = i + 1; this.lesson = new Lesson(this);
  }
  /** From her fingers down into the basket */
#strand() { const G = this.man.group, a = this.man.palm('L', new V(), 0.09, 0.02), b = new V(this.basket.x + 0.03, 0.16, this.basket.z); G.worldToLocal(a); G.worldToLocal(b); const way = [a, new V(0.13, 0.69, 0.42), new V(0.255, 0.61, 0.36), new V(0.345, 0.42, 0.28), new V(lerp(0.36, b.x, 0.5), 0.24, lerp(0.26, b.z, 0.5)), b]; this.strand = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(way), 40, 0.0016, 5), stuff(12, { color: 0xb09a80, gloss: 0, scale: 9 })); G.add(this.strand); /* seen only when its program is ready: made in the middle of a picture, it would stop for a moment */ const s = this.strand, g = this.game, r = g.renderer, was = r.getRenderTarget(); if (!g.composer) return; s.visible = false; r.setRenderTarget(g.composer.renderTarget1); r.compileAsync(s, g.camera, this.level.scene).catch(() => {}).then(() => { s.visible = true; }); r.setRenderTarget(was); }
  /** The thread goes where people can walk, from the basket to where the ball has come to rest */
  lay() {
    if (this.yarn) return; const [x, z, color] = this.ends[this.n % 3], W = this.level.visitors.ways, B = this.basket, F = W.field(B.x, B.z), P = [], q = new V(x, 0, z), d = new V(); for (let i = 0; i < 400 && Math.hypot(q.x - B.x, q.z - B.z) > 0.5; i++) { if (i % 3 === 0) P.push([q.x, q.z]); if (!W.down(F, q.x, q.z, d)) break; q.addScaledVector(d, 0.2); }
    const S = P.map((p, i) => { let a = 0, b = 0, n = 0; for (let j = Math.max(0, i - 2); j <= Math.min(P.length - 1, i + 2); j++) { a += P[j][0]; b += P[j][1]; n++; } return i < 1 ? p : [a / n, b / n]; }); this.yarn = new Yarn(this.level.scene, [[B.x + 0.02, B.z], ...S.reverse()], color, (u, v) => this.level.physics.ground(u, v, 0.16).y); this.home = 0;
  }
  get hot() { const y = this.yarn; return y && !this.home ? y : null; }
  target(p) { const t = super.target(p), y = this.hot; if (t && !(t.weight < 0) && this.lesson.due) { t.label = `Show ${this.known ? this.me.name : this.me.whom} the old book`; t.weight = -0.6; } if (!y || p.pos.distanceTo(y.pos) > 0.95 || (t && t.weight < 0)) return t; return { pos: y.pos, label: 'Push the ball of yarn', range: 0.95, weight: -0.4, act: () => { p.yaw = Math.atan2(y.pos.x - p.pos.x, y.pos.z - p.pos.z); p.swat(); y.v = Math.max(y.v, 2.5); this.game.audio.hiss({ f0: 700, f1: 420, t: 0.07, g: 0.05 }); if (!this.told) { this.told = true; this.game.hud.hint('The thread shows where it belongs', 4); } this.level.hush = Math.max(this.level.hush, 6); } }; }
  get sign() { return this.lesson.due ? `${this.name} may know the old book` : super.sign; }
  /** With the spellbook in her pocket there is something else to talk about, see lesson.js */
  greet(p) { if (this.given || !this.lesson.due) { super.greet(p); return; } this.idle_ = false; this.lesson.begin(this.known ? [] : this.me.first, !this.game.noted('thx_wool')); }
  markers() { const y = this.hot; return [{ pos: this.head, label: this.sign }, ...(y ? [{ pos: y.pos, label: 'A ball of yarn' }] : [])]; }
  more() { const G = this.game, m = this.n ? own(G, 'wool', this.me.coats) : null; if (m) { heard(G, 'wool'); this.owed = true; return [m]; } const s = this.spun && own(G, 'spun', this.me.spun); if (s) { heard(G, 'spun'); return [s]; } return this.hot ? [this.me.how[0]] : this.activity.got < 15 || this.idle ? [this.pick('gone')] : [this.pick('back')]; }
  /** What she has spun for this cat lies on the corner of the counter, next to her: a gray ball from Tabby's fur, three small ones in Cali's colors */
  #spins() {
    const G = this.game, who = G.who, all = { tabby: [[0xa19c95, 0, 0, 0.056]], cali: [[0x7a5c40, -0.085, 0.0, 0.041], [0xc4733a, 0.005, 0.02, 0.041], [0xeee7da, 0.092, -0.01, 0.041]] }[who], key = who + G.noted(`bc_wool_${who}`); if (this.for === key || this.owed || this.cat.host === this) return; this.for = key; if (this.spun) this.level.scene.remove(this.spun); this.spun = null; if (!all || !key.endsWith('true')) return;
    const g = (this.spun = new THREE.Group()), M = this.m; spot(M, 1.30, 0.962, 1.06, g.position); g.rotation.y = M.yaw; for (const [c, x, z, r] of all) { const b = Yarn.ball(c); b.position.set(x, r * 0.93, z); b.rotation.set(x * 30, x * 50, 1); b.scale.setScalar(r); b.traverse((o) => { o.castShadow = o.receiveShadow = true; }); g.add(b); } this.level.scene.add(g);
  }
  start() { this.idle = true; if (!this.yarn) this.lay(); }
  get snug() { return true; }
  doing(dt, p) { if (this.lesson.phase) { this.lesson.doing(dt, p); return; } p.pose = this.t > 3 ? 'loaf' : 'sit'; p.model.purr = damp(p.model.purr || 0, 0.7, 1.5, dt); }
  update(dt) {
    super.update(dt); this.lesson.update(dt); const p = this.cat; if (this.owed && p.host !== this && p.pos.distanceTo(this.head) > 9) this.owed = false; /* she needs a while for it */ this.#spins(); if (!this.ready) { this.ready = true; if (this.n < 3) this.lay(); } if (!this.strand && this.man && this.level.time > 1) this.#strand(); const y = this.yarn; if (!y) return; const near = p.pos.distanceTo(this.head) < 20 || p.pos.distanceTo(y.pos) < 14; y.line.visible = y.ball.visible = near || this.game.state !== 'play'; if (!near) return;
    if (this.home) { // into the basket
      const t = (this.home += dt), B = this.basket, k = clamp((t - 0.01) / 0.55); y.ball.position.lerpVectors(y.pos, tmp.set(B.x - 0.02, 0.15, B.z + 0.02), k); y.ball.position.y += Math.sin(k * PI) * 0.16; if (k < 1) y.ball.rotation.x += dt * 6; if (this.n < 3) { /* until all three are home, the next one runs away by itself: nobody has to sit and wait for it */ if (t > 6.5 && !this.play && (!p.host || p.host === this)) { y.gone(); this.yarn = null; this.lay(); if (p.pos.distanceTo(this.head) < 9 && !this.level.busy) this.speak(this.pick('gone')); } return; } if (t > 9 && p.pos.distanceTo(this.head) > 3.2) { y.gone(); this.yarn = null; } return;
    }
    // Her own feet push it as well as her paw does; it only ever rolls along its thread
    const dx = y.pos.x - p.pos.x, dz = y.pos.z - p.pos.z, d = Math.hypot(dx, dz), r = y.radius; if (!p.host && d < r + 0.15 && Math.abs(p.pos.y - y.pos.y) < 0.25 && p.speed > 0.2) { const v = p.vel.x * y.way.x + p.vel.z * y.way.z, b = (dx * y.way.x + dz * y.way.z) / (d || 1); if (v > 0 && b > -0.3) y.v = Math.max(y.v, v * 1.15); else if (v < 0 && b < 0.3) y.v = Math.min(y.v, v * 0.5); }
    if (Math.abs(y.v) > 0.01) { const f = Math.max(0, 1 - (0.9 / Math.max(Math.abs(y.v), 0.05) + 0.35) * dt); y.place(y.v * dt); y.v *= f; if (Math.abs(y.v) < 0.04) y.v = 0; }
    if (y.s < 0.32) { this.home = 0.001; const i = this.n % 3; this.game.note('yarn_' + i); this.n++; this.earn(5, ['A ball of yarn back in the basket', 'The second ball', 'All of her yarn'][i], y.pos); this.glad = 6; this.game.audio.rustle(0.12); this.speak(this.full ? this.me.last : this.pick('bravo')); }
  }
}

/** Parcels: her string is crossed on top, a paw holds the cross while she makes the bow, and has to be gone before she pulls it tight */
export class Ginger extends Stall {
  constructor(level) {
    super(level, 'parcels', 'smaranda'); const M = (this.m = hut(level, 'ginger')); this.takes = 'string'; this.note = 'tied'; this.seat = spot(M, 0.08, 0.966, 1.285); this.yaw = M.yaw + PI; this.out = M.yaw; this.head = spot(M, 0.06, 1.72, 0.55); this.range = 1.8; this.view = { yaw: M.yaw + 0.62, pitch: 0.34, dist: 1.62, dip: 0.06, look: spot(M, 0.06, 1.16, 1.0) }; this.place = spot(M, 0.07, 0.968, 0.985); this.stack = spot(M, 0.56, 1.03, 1.0); this.count = 0; this.L = new V(); this.R = new V();
  }
  start() { if (!this.p) this.fresh(); if (!this.hinted) { this.hinted = true; this.game.hud.hint('Hold Click to keep your paw on the string. Let go when the bow is done', 6); } }
  fresh() { this.p = new Parcel(); const g = this.p.group; g.rotation.y = this.m.yaw; g.position.copy(this.stack); this.level.scene.add(g); this.phase = 'lay'; this.f = 0; this.loop = 0; this.tight = 0; this.secs = [2.2, 1.7, 2.6, 1.5, 2.1][this.count % 5]; this.grace = Math.max(0.62, 1.0 - this.count * 0.08); }
  get playing() { return !!this.p && !this.play; }
  away(mv, input) { return !(input.is('act')); }
  doing(dt, p, input) {
    if (!this.p) return; const hold = input.is('act'), P = this.phase, A = this.game.audio; this.f += dt; this.mood = 'tie'; p.pose = 'sit'; if (hold && P !== 'lay' && P !== 'done') { if (!this.held) { this.held = true; p.swat(); if (p.model.swat < 0.5) p.model.swat = 1; } [p.model.press, p.model.palm, p.model.cross] = [0.06, 0.235, 0.25]; if (p.model.swat < 0.62) p.model.swat = 0.6; } else { this.held = false; if (p.model.swat <= 0) this.#off(p); }
    if (P === 'lay') { const k = smooth(0, 0.7, this.f); this.p.group.position.lerpVectors(this.stack, this.place, k); this.p.group.position.y += Math.sin(k * PI) * 0.05; if (this.f > 0.75) this.#to('wait'); }
    else if (P === 'wait') { this.loop = damp(this.loop, 0, 9, dt); this.tight = damp(this.tight, 0, 9, dt); if (this.held && this.f > 0.15) { this.#to('bow'); A.hiss({ f0: 1400, f1: 900, t: 0.06, g: 0.05 }); } }
    else if (P === 'bow') { this.loop = Math.min(1, this.loop + dt / this.secs); if ((this.rub = (this.rub || 0) - dt) < 0) { this.rub = 0.32; A.hiss({ f0: 2600, f1: 3400, t: 0.12, g: 0.018, q: 2 }); } if (!this.held) { this.#to('wait'); A.hiss({ f0: 3000, f1: 1200, t: 0.12, g: 0.06 }); if (++this.slips % 2) this.speak(this.pick('late')); } else if (this.loop >= 1) { this.#to('ready'); this.speak(this.pick('now')); A.tone({ f: 880, t: 0.25, g: 0.05, wet: 1, type: 'triangle' }); } }
    else if (P === 'ready') { if (!this.held) this.#to('pull'); else if (this.f > this.grace + 0.35) { this.tight = 0.4; this.#to('stuck'); this.speak(this.pick('stuck')); } }
    else if (P === 'stuck') { p.pose = 'sit'; this.loop = damp(this.loop, 0.4, 2.5, dt); if (this.f > 1.5 && !this.held) this.#to('wait'); }
    else if (P === 'pull') { this.tight = Math.min(1, this.tight + dt * 3.2); if (this.tight >= 1 && this.f > 0.45) { this.count++; A.hiss({ f0: 2200, f1: 3800, t: 0.16, g: 0.05 }); this.earn(3, ['The first parcel', 'Tied', 'Neat', 'Another one done', 'The whole pile'][Math.min(this.count - 1, 4)], this.place); this.game.particles.sparkle(tmp.copy(this.place).setY(this.place.y + 0.1), 5, [1.8, 1.4, 0.8], 0.25); this.glad = 3; if (this.count % 5 === 1 && !this.full) this.speak(this.pick('bravo')); this.#to('done'); } }
    else if (P === 'done') { if (this.f > 0.7) { const g = this.p.group, i = (this.count - 1) % 4, to = spot(this.m, -0.02 + (i % 2) * 0.24 - 0.30, 0.968 + (i > 1 ? 0.074 : 0), 0.80, tm3); if (!this.gone) { this.gone = g.position.clone(); } const k = smooth(0.7, 1.2, this.f); g.position.lerpVectors(this.gone, to, k); g.position.y += Math.sin(k * PI) * 0.09; if (this.f > 1.25) { this.gone = null; (this.ready_ ||= []).push(this.p); if (this.ready_.length > 4) this.level.scene.remove(this.ready_.shift().group); if (this.full) { this.p = null; this.mood = null; this.#off(p); this.farewell(); } else this.fresh(); } } }
  }
  #to(p) { this.phase = p; this.f = 0; this.slips ??= 0; }
  #off(p) { p.model.press = p.model.palm = null; p.model.cross = 0; }
  released(p) { super.released(p); this.mood = null; this.#off(p); if (this.p) { this.level.scene.remove(this.p.group); this.p = null; } this.gone = null; }
  update(dt) {
    super.update(dt); const P = this.p; if (!P) return; const h = this.man, g = P.group; g.updateMatrixWorld(true); if (this.phase === 'done') { P.tie(1, 1, null, null); return; } if (this.phase === 'lay') { P.tie(0, 0, null, null); return; }
    // Both ends of the string are in her hands: they circle while the bow grows, and go apart when she pulls
    this.spin = (this.spin || 0) + (this.phase === 'bow' ? dt * 7 : 0); h.busy = { apart: this.tight, spin: this.phase === 'bow' ? this.spin : 0, on: 1 }; P.tie(this.loop, this.tight, g.worldToLocal(h.palm('L', this.L, 0.10, 0.02)), g.worldToLocal(h.palm('R', this.R, 0.10, 0.02)));
  }
}

const NEAR = 1.30;
/** The man with the cheese, and his dog. Behind the dog lies a rind. Whoever wants it walks while he snores and stands still while he listens */
export class Cheese extends Stall {
  constructor(level) {
    super(level, 'cheese', 'ion'); const M = (this.m = hut(level, 'cheese')), B = level.world.mark.bed || { ...spot(M, 2.5, 0.045, 0.42), yaw: M.yaw }; this.takes = 'mitten'; this.note = 'gloved'; this.seat = spot(M, 0.42, 0, 2.05); this.seat.y = level.heightAt(this.seat.x, this.seat.z); this.head = spot(M, -0.02, 1.70, 0.62); this.yaw = Math.atan2(this.head.x - this.seat.x, this.head.z - this.seat.z); this.out = M.yaw + 0.7; this.range = 1.8; this.view = { yaw: M.yaw + 0.62, pitch: 0.05, dist: 2.5, dip: 0.4, look: spot(M, 0.28, 0.94, 1.9) };
    const d = (this.dog = new Ursu(level.photo)); d.group.position.set(B.x, B.y, B.z); d.group.rotation.y = B.yaw; level.scene.add(d.group); this.bed = d.group.position; this.rind = makeRind(); this.back = spot(M, 2.44, 0.03, -0.24); this.phase = 'snore'; this.f = 0; this.secs = 4; this.breath = 0; this.zone = false; this.taken = false; this.reset(); level.physics.addCylinder({ x: B.x, z: B.z, r: 0.38, top: 1.4, bottom: 0, tag: 'nocam' });
  }
  reset() { const o = this.rind; o.position.copy(this.back); o.rotation.set(-PI / 2, 0.4, 0); o.scale.setScalar(1); this.level.scene.add(o); this.free = true; }
  target(p) { const E = this.level.errand; if (this.free && !E.has && this.wait <= 0 && this.phase !== 'awake' && p.pos.distanceTo(this.back) < 0.62) return { pos: this.back, label: 'Take the cheese rind', range: 0.62, weight: -0.8, act: () => { this.level.scene.remove(this.rind); this.free = false; E.take('rind', this.rind); } }; return this.zone ? null : super.target(p); }
  markers() { return [{ pos: this.head, label: this.sign }, ...(this.wait <= 0 && this.free ? [{ pos: this.back, label: 'Something that smells of cheese' }] : [])]; }
  doing(dt, p) { p.pose = 'sit'; }
  start() { if (!this.hinted) { this.hinted = true; this.game.hud.hint('It lies between the dog and the straw bales', 5); } }
  #to(k, secs) { this.phase = k; this.f = 0; this.secs = secs; }
  /** So deep that nothing wakes him, for a while. See Watch in tries2.js; `knows` means that she can tell how long he will go on snoring */
  sleep(secs) { this.deep = secs; this.breath = 0; this.#to('snore', secs); }
  #ring(left) { if (left === null && !this.rings) return; this.rings = left !== null; this.game.hud.timer(left, left && Math.ceil(left * this.secs), this.phase === 'snore' ? 'He is snoring' : 'He is listening'); }
  #sound(kind, g) { const A = this.game.audio; if (g <= 0.01 || !A.ctx) return; if (kind === 'in') { for (let i = 0; i < 7; i++) A.hiss({ f0: 210 + i * 16, f1: 250 + i * 16, t: 0.10, g: 0.30 * g, q: 2.2, delay: i * 0.105 }); A.tone({ f: 74, f1: 92, t: 0.8, g: 0.045 * g, type: 'sawtooth', a: 0.2 }); } else if (kind === 'out') A.hiss({ f0: 520, f1: 260, t: 0.75, g: 0.10 * g, q: 0.7 }); else if (kind === 'sniff') for (const d of [0, 0.16, 0.30]) A.hiss({ f0: 1700, f1: 1200, t: 0.08, g: 0.10 * g, q: 1.6, delay: d }); else A.voice({ pitch: [118, 164, 92], form1: [380, 640, 340], form2: [900, 1150, 760], t: 0.26, g: 0.34 * g }); }
  update(dt) {
    super.update(dt); this.wait = Math.max(0, (this.wait || 0) - dt); const p = this.cat, d = Math.hypot(p.pos.x - this.bed.x, p.pos.z - this.bed.z), E = this.level.errand, D = this.dog, cam = this.game.camera.position.distanceTo(this.bed); D.detail(cam); const inn = !p.host && this.game.state === 'play' && d < NEAR && p.pos.y < 0.7, I = this.game.input, loud = clamp(1 - (d - 0.8) / 6) ** 1.5; if (cam > 22) return; if (d < 5 && (E.has === 'rind' || (this.free && !this.full))) this.game.audio.hark(smooth(2.6, 5, d)); /* his snoring tells her when to walk */
    // She lowers herself and goes slowly near him
    if (inn && p.grounded) { I.held.add('stalk'); this.low = true; } else if (this.low) { this.low = false; I.held.delete('stalk'); } if (inn && !this.zone && this.phase !== 'awake' && !this.shown2) { this.shown2 = true; this.game.hud.hint('Walk while he snores, and stand still when he goes quiet', 5); } this.zone = inn; this.f += dt; const P = this.phase, moves = p.speed > 0.32 || !p.grounded; let how = { depth: 1, dream: this.deep > 0 ? 1 : 0 }; this.deep = Math.max(0, (this.deep || 0) - dt); if (this.still && P === 'snore') this.f = Math.min(this.f, this.secs - 1.5); this.still = 0; this.#ring(this.knows && this.free && !p.host && d < 3 && P !== 'awake' ? clamp(1 - this.f / this.secs, 0.01, 1) : E.has === 'rind' && this.knows && P !== 'awake' ? clamp(1 - this.f / this.secs, 0.01, 1) : null);
    if (P === 'snore') { if ((this.breath -= dt) < 0) { this.out_ = !this.out_; this.breath = this.out_ ? 1.05 : 0.95; this.game.audio.from(this.bed, () => this.#sound(this.out_ ? 'in' : 'out', loud)); } if (this.f > this.secs) this.#to('quiet', 1.7 + Math.random() * 1.1); }
    else if (P === 'quiet') { how = { depth: 0.35, ear: this.f < 0.5 || (this.f > 1.1 && this.f < 1.4) ? 1 : 0.35 }; if (inn && moves && this.f > 0.6) { this.#to('awake', 3); this.knows = false; this.#sound('sniff', 1); this.level.later(0.45, () => this.#sound('woof', 0.8)); if (E.has === 'rind') { E.give(); this.reset(); } this.caught = (this.caught || 0) + 1; this.level.later(1.0, () => this.speak(this.pick('hush'))); } else if (this.f > this.secs) { this.breath = 0; this.#to('snore', 3 + Math.random() * 2.2); } }
    else { local({ x: this.bed.x, y: 0, z: this.bed.z, yaw: this.dog.group.rotation.y }, p.pos, tmp); how = { depth: 0, up: 1, look: clamp(tmp.x * 0.8, -1, 1), ear: 0.2, bark: this.f > 0.4 && this.f < 0.7 ? 1 : 0, wag: 1 }; this.calm = moves ? 0 : (this.calm || 0) + dt; if (this.f > this.secs && (d > NEAR || this.calm > 3)) { /* he lies down again when she goes away, and also when she has kept still for a while */ this.breath = 0.5; this.#to('snore', 4.5); } }
    D.update(dt, how); if (E.has === 'rind' && d > NEAR + 0.12 && p.grounded) { E.give(); this.free = this.knows = false; this.wait = 7; this.eaten = { t: 0, at: null }; this.earn(5, ['And he is still asleep', 'Quiet as snow', 'The third one, and not a sound'][Math.min(2, (this.got = (this.got ?? -1) + 1))], p.pos); this.glad = 5; this.speak(this.full && !this.game.noted('thx_cheese') ? this.me.last : this.pick('bravo')); }
    // Then she eats it where she stands
    const Z = this.eaten; if (Z) { Z.t += dt; const o = this.rind; if (!Z.at) { Z.at = p.pos.clone().add(tmp.set(Math.sin(p.yaw), 0, Math.cos(p.yaw)).multiplyScalar(0.26)); Z.at.y = this.level.physics.ground(Z.at.x, Z.at.z, p.pos.y + 0.15).y + 0.02; o.position.copy(Z.at); o.rotation.set(-PI / 2, p.yaw, 0); this.level.scene.add(o); } const n = Math.floor(Z.t / 0.45); if (n !== Z.n && p.pos.distanceTo(Z.at) < 0.6) { Z.n = n; o.scale.setScalar(Math.max(0.25, 1 - n * 0.16)); this.game.audio.hiss({ f0: 1500, f1: 800, t: 0.05, g: 0.05 }); } if (Z.t > 2.4) { this.level.scene.remove(o); this.eaten = null; this.later = true; } }
    if (this.later && this.wait <= 0 && (d > 1.8 || (this.late = (this.late || 0) + dt) > 6)) { this.later = false; this.late = 0; this.reset(); } /* best while she is a few steps away, but she never waits in vain */
  }
  shade(b) { if (this.cat.pos.distanceTo(this.bed) > 7) return; const c = this.bed, y = c.y; for (const [a, r] of [[-0.6, 0.15], [1.6, 0.15], [3.6, 0.14]]) { const w = a + this.dog.group.rotation.y; b.add(c.x + Math.cos(w) * 0.26, y + 0.13, c.z - Math.sin(w) * 0.26, r); } }
}

const RIM = 0.196;
/** A spinning top on a round board. It wanders; a paw on the left and a paw on the right send it back and keep it going */
export class Toys extends Stall {
  constructor(level) {
    super(level, 'top', 'matei'); const M = (this.m = hut(level, 'toys')), D = level.world.mark.disc; this.takes = 'tuft'; this.note = 'woolly'; this.disc = new V(D.x, D.y, D.z); this.dl = local(M, this.disc, new V()); this.seat = spot(M, this.dl.x, 0.963, 1.345); this.yaw = M.yaw + PI; this.out = M.yaw; this.head = spot(M, 0.18, 1.72, 0.55); this.range = 1.8; this.view = { yaw: M.yaw + 0.74, pitch: 0.66, dist: 1.4, dip: 0.05, look: spot(M, this.dl.x + 0.02, 1.08, 1.04) }; const o = (this.top = new THREE.Group()); this.body = makeTop(); o.add(this.body); level.scene.add(o); this.rests = spot(M, this.dl.x + 0.06, this.dl.y + 0.028, this.dl.z - 0.05); this.x = 0.05; this.z = -0.04; this.vx = this.vz = 0; this.w = 0; this.a = 0; this.lie = 1; this.lean = 0; this.best = 0;
  }
  get goal() { const g = this.activity.got; return g < 5 ? 12 : g < 10 ? 18 : 25; }
  start() { this.mood = 'set'; this.set = 0.001; this.lasted = 0; if (!this.hinted) { this.hinted = true; this.game.hud.hint('A and D: left paw and right paw. Tap the top before it reaches the rim', 6); } }
  away(mv, input) { return input.move ? input.move.y < -0.5 && Math.abs(input.move.x) < 0.4 : true; }
  doing(dt, p, input) {
    p.pose = 'sit'; if (this.set > 0) { this.set += dt; this.mood = this.set < 0.8 ? 'set' : 'watch'; if (this.set > 1.15) { this.set = 0; this.lie = 0; this.w = 1; this.x = this.z = 0; const a = Math.random() * 6.28; this.vx = Math.cos(a) * 0.03; this.vz = Math.sin(a) * 0.02; this.wander = Math.random() * 6; this.live = true; this.lasted = 0; this.won = false; this.game.audio.hiss({ f0: 900, f1: 1500, t: 0.3, g: 0.05 }); } return; }
    const m = input.move?.x || 0, s = m > 0.5 ? 1 : m < -0.5 ? -1 : 0; if (s && s !== this.key && this.live) this.#tap(p, s); this.key = s; if (!s && input.hit('act') && this.live) this.#tap(p, this.x > 0 ? 1 : -1);
    if (this.live) { this.lasted += dt; const g = this.goal, left = g - this.lasted, on = !this.full || this.once; if (on) this.game.hud.timer(clamp(left / g), Math.ceil(left), 'Keep it turning'); if (left <= 0 && this.once) { this.game.hud.timer(null); this.farewell(); } else if (left <= 0 && !this.won && on) { this.won = true; this.earn(5, ['It has never run that long', 'Still turning', 'It will not stop'][Math.min(2, Math.floor(this.activity.got / 5))], this.head); this.glad = 5; this.speak(this.pick('bravo')); this.lasted = 0; this.won = false; if (this.full) { this.game.hud.timer(null); this.wrap = 2.4; } } }
    else if (!(this.wrap > 0) && (this.pause -= dt) < 0) { this.speak(this.pick('again')); this.pause = 99; this.level.later(1.4, () => { if (this.cat.host === this && !this.play) { this.set = 0.001; } }); }
  }
  /** s: 1 the right paw, from the right; -1 the left one */
  #tap(p, s) { if (this.busy > 0) return; this.busy = 0.24; p.model.swat = 0; p.model.swatSide = s; p.swat(); const near = this.x * s > -0.055; if (!near) return; this.vx = -s * (0.13 + Math.random() * 0.05); this.vz = damp(this.vz, -this.z * 0.8, 1, 1); this.w = Math.min(1, this.w + 0.20); this.lean += 0.16; this.game.audio.tone({ f: 520 + this.w * 200, f1: 420, t: 0.06, g: 0.09, type: 'triangle' }); }
  #fall(off) { this.live = false; this.pause = 1.1; this.w = 0; this.game.hud.timer(null); const A = this.game.audio; for (let i = 0; i < 6; i++) A.tone({ f: 520 - i * 25, f1: 380, t: 0.05, g: 0.08 * (1 - i / 7), type: 'triangle', delay: i * i * 0.022 }); if (this.cat.host === this && this.cat.model && !this.play && !(this.wrap > 0)) this.speak(this.pick(off ? 'rim' : 'slow')); }
  released(p) { super.released(p); this.mood = null; this.live = false; this.set = 0; this.game.hud.timer(null); }
  update(dt) {
    super.update(dt); this.busy = (this.busy || 0) - dt; const o = this.top, b = this.body, p = this.cat; if (p.pos.distanceTo(this.disc) > 18) return; const M = this.m, base = this.disc.y + 0.002, c = Math.cos(M.yaw), s = Math.sin(M.yaw); let y = base;
    if (this.set > 0) { const k = smooth(0.35, 0.95, this.set), h = this.man.palm('R', tm2, 0.12, 0.03); this.lie = damp(this.lie, 0, 8, dt); tm3.copy(this.disc).setY(base); if (this.set < 0.35) tm3.copy(h); else tm3.lerpVectors(h, tm3, k); o.position.copy(tm3); o.rotation.set(0, M.yaw, 0); b.rotation.set(0, (this.a += dt * 20 * k), 0); return; }
    if (this.live) {
      const d = Math.hypot(this.x, this.z), hard = 1 + Math.min(1, this.lasted / 26) * 0.7; this.w -= dt * 0.055 * hard; this.wander += dt * 1.1; this.vx += (Math.cos(this.wander) * 0.055 + (this.x / 0.2) * 0.17) * hard * dt; this.vz += (Math.sin(this.wander * 0.83) * 0.030 - this.z * 0.55) * dt; this.vx *= 1 - 0.32 * dt; this.vz *= 1 - 0.9 * dt; this.x += this.vx * dt; this.z += this.vz * dt; this.lean = damp(this.lean, 0.05 + (1 - this.w) * 0.30 + (d / RIM) * 0.05, 2.2, dt); this.a += dt * lerp(12, 46, this.w); this.prec = (this.prec || 0) + dt * lerp(9, 3.2, this.w);
      if ((this.hum = (this.hum || 0) - dt) < 0) { this.hum = 0.28; this.game.audio.tone({ f: 150 + this.w * 120, f1: 148 + this.w * 118, t: 0.36, g: 0.010 + 0.008 * this.w, type: 'triangle', a: 0.1 }); this.game.audio.hiss({ f0: 1900, t: 0.3, g: 0.006, q: 3 }); } if (d > RIM) { this.#fall(true); this.x *= 0.97; } else if (this.w < 0.12) this.#fall(false);
    } else { this.lie = damp(this.lie, 1, 9, dt); const r = Math.hypot(this.x, this.z); if (r > 0.13) { this.x *= 1 - dt * 1.4; this.z *= 1 - dt * 1.4; } this.roll = damp(this.roll || 0, 0, 1.6, dt); }
    y = base + this.lie * 0.0345; o.position.set(this.disc.x + this.x * c + this.z * s, y, this.disc.z - this.x * s + this.z * c); o.rotation.order = 'YXZ'; const q = this.lie > 0.02 ? 1.9 * this.lie : 0; o.rotation.set(0, M.yaw + (this.live ? this.prec : 0.9), 0); b.rotation.order = 'XYZ'; b.rotation.set(this.live ? this.lean : q, this.a, 0);
    if (this.lie > 0.5) { b.position.set(0, 0, 0); }
  }
}
