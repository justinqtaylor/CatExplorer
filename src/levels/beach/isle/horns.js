import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, rng, smooth, TAU, wrapAngle } from '../../../core/util.js';
import { conchGeo } from '../../../entities/shore.js';
import { photo } from '../../../photo/state.js';
import { TownKit, boxGeo } from '../town/parts.js';
import { INTO, Spot, V, WIND, flat, lash, piece, plain, rnd } from './base.js';

// Before there was a radio, a boat blew a conch shell when it came in. Five of those shells sit on posts by the sea, in places where nobody lives any more. A cat can pat one round until the wind blows into the cut tip, and then it sounds by itself.
// Conch horns are real here. That the wind plays these is made up.

const tmp = new V(), HIGH = 0.66;
/** Where they are, and the tone each of them has: together they make one chord. */
export const HORNS = [[-2690, 45, 146.8], [-1788, 572, 220], [-350, 1680, 293.7], [1576, 1936, 370], [985, -95, 185]];

/** One of the five. All of them pay into the same entry. */
export class Horn extends Spot {
  exit = 'Stop';
  constructor(level, i) {
    const [x, z, f] = HORNS[i]; super(level, 'horns', x, z); this.i = i; this.f = f; const Q = rng(40 + i), { c } = level.town.mats, k = new TownKit(level.physics, { x, y: this.at.y, z, yaw: Q() * 0.8 }), a = Q.range(-0.05, 0.05), b = Q.range(-0.05, 0.05);
    k.beam(i % 2 ? c.weathered : c.grey, [-a * 0.5, -0.3, -b * 0.5], [a * 0.5, HIGH - 0.075, b * 0.5], 0.105, 0.1); k.add(c.rust, new THREE.CylinderGeometry(0.008, 0.008, 0.12, 8), a * 0.5, HIGH - 0.03, b * 0.5); k.add(c.rust, new THREE.CylinderGeometry(0.036, 0.036, 0.006, 16), a * 0.5, HIGH - 0.072, b * 0.5); k.add(c.rope, lash(0.0525, 0.006, 3), a * 0.36, HIGH - 0.17, b * 0.36); k.finish(level.scene); level.fade(k.group, 0, 170);
    k.cylinder(0, 0, 0.075, HIGH - 0.06, -0.3, 'nocam'); this.kit = k; this.top = k.world(a * 0.5, HIGH + 0.012, b * 0.5);
    // The shell on its iron pin, with the hole where the tip has been cut off
    const g = (this.g = new THREE.Group()); g.position.copy(this.top); level.scene.add(g); const tip = (this.tip = new THREE.Group()); g.add(tip); this.shell = piece(conchGeo(7 + i, { size: 0.25, old: i % 2 === 0 }), plain(0xffffff, 0.45, { vertexColors: true, side: THREE.DoubleSide, envMap: level.env, envMapIntensity: 0.4 }), tip, 0, 0.055, 0); this.shell.rotation.set(0.1, 0, 0.15); if (photo.on) photo.things.wear(level, 'conch', this.shell, 0.25, { pale: i % 2 ? 0.25 : 0.55 });
    // A strip of old cloth on the post shows which way the wind goes
    const n = 12, s = new THREE.PlaneGeometry(0.42, 0.045, n, 1).translate(0.21, 0, 0); this.strip = piece(s, plain([0xa8402e, 0x3f6f86, 0xb58a3a, 0x7a4a62, 0x4f7a5a][i], 0.95, { side: THREE.DoubleSide }), level.scene, x, this.at.y + HIGH - 0.15, z); this.strip.rotation.y = Math.atan2(-WIND.z, WIND.x); this.own = s.attributes.position.array.slice();
    this.a = this.done ? INTO : INTO + (i % 2 ? 1 : -1) * Q.range(1.5, 2.7); this.w = 0; this.held = 0; this.hum = 0; this.next = 0; this.gust = rnd(1, 6); this.markAt = [{ pos: this.top, label: 'A shell on a post' }];
  }
  get done() { return this.game.noted('horn' + this.i); }
  static count(G) { return HORNS.filter((_, i) => G.noted('horn' + i)).length; }
  markers() { return this.done ? [] : this.markAt; }
  target(p) { return this.done || this.rest > 0 || !p.grounded || flat(p.pos, this.at) > 1.4 || Math.abs(p.pos.y - this.at.y) > 0.6 ? null : { pos: this.top, label: 'Turn the shell', range: 1.7, act: () => this.#hold(p) }; }
  #hold(p) {
    this.from = p.pos.clone(); this.t = 0; this.paw = 0; this.held = 0; const a = Math.atan2(p.pos.x - this.at.x, p.pos.z - this.at.z); this.side = a; this.to = new V(this.at.x + Math.sin(a) * 0.43, 0, this.at.z + Math.cos(a) * 0.43); this.to.y = this.level.physics.ground(this.to.x, this.to.z, p.pos.y + 0.5).y; p.attach(this);
    this.view = { yaw: a + 0.75, pitch: 0.2, dist: 2.1, look: this.top.clone().setY(this.top.y - 0.06) }; if (Horn.count(this.game) < 2) this.game.hud.hint('A and D turn it, and you listen for the wind in it', 6);
  }
  control(dt, p, input, mv) {
    const t = (this.t += dt), u = smooth(0, 0.35, t), x = input.move.x, A = this.game.audio; p.pos.lerpVectors(this.from, this.to, u); p.yaw = dampAngle(p.yaw, this.side + Math.PI, 12, dt); p.pose = u < 1 ? 'walk' : 'stand'; p.hostSpeed = u < 1 ? 1.4 : 0; p.gaze = this.top;
    if (this.done) { p.happy = 2; return t < this.end && !(t > 0.5 && (input.hit('jump') || input.hit('act'))); }
    const push = t < 0.4 ? 0 : Math.abs(x) > 0.25 ? Math.sign(x) : 0; if (push) { this.w = damp(this.w, push * 1.15, 6, dt); if ((this.paw -= dt) < 0) { this.paw = 0.5; p.model.startSwat(); A.hiss({ f0: 1400 + Math.random() * 500, f1: 900, t: 0.1, g: 0.05, q: 2.5 }); } } else this.w = damp(this.w, 0, 7, dt); if (t > 0.45 && input.hit('act')) { this.w += 1.1 * (this.last || 1); p.model.startSwat(); A.swipe(); } if (push) this.last = push;
    this.a += this.w * dt; const err = Math.abs(wrapAngle(this.a - INTO)), near = smooth(0.95, 0.06, err); this.hum = near;
    if ((this.next -= dt) < 0) { this.next = 0.15; A.hiss({ f0: 380 + 700 * near, f1: 420 + 760 * near, t: 0.32, g: 0.025 + 0.03 * near, q: 1.2 + 2 * near }); if (near > 0.12) this.#tone(0.34, 0.075 * near * near, 0.93 + 0.07 * near); }
    this.held = err < 0.13 && Math.abs(this.w) < 0.7 ? this.held + dt : 0; if (this.held > 0.45) this.#found(p); return !(t > 0.5 && (input.hit('jump') || Math.abs(input.move.y) > 0.6));
  }
  #tone(t, g, k = 1, delay = 0) { const A = this.game.audio, f = this.f * k; A.tone({ f: f * 0.99, f1: f, t, g, a: t * 0.3, type: 'triangle', delay, wet: 1 }); A.tone({ f: f * 2, f1: f * 2.004, t, g: g * 0.32, a: t * 0.35, delay }); A.tone({ f: f * 3, t: t * 0.8, g: g * 0.12, a: t * 0.4, delay }); }
  #found(p) {
    const G = this.game, L = this.level; G.note('horn' + this.i); this.end = this.t + 2.2; const n = Horn.count(G); this.#tone(2.6, 0.15); G.audio.hiss({ f0: 900, f1: 500, t: 2.2, g: 0.05, q: 1.4 }); G.particles.sparkle(this.top, 18); this.gust = 5; this.earn(4, ['The wind has found it', 'That is the second one', 'Three of them now', 'One more is out there', 'All five'][n - 1], this.top);
    const D = L.town?.folk?.donkeys; D?.hark(4, this.top); if (n < 5) { L.later(1.6, () => G.hud.hint(`${n} of 5. ${n === 1 ? 'There are more of them, far out by the sea' : 'You can hear them a long way off'}`, 5)); return; }
    // From five sides, over the whole island
    this.all = 9; G.awards.add('horns'); /* hers from now on. It is only shown when the island has become quiet again */
    L.later(2.6, () => { HORNS.forEach(([, , f], i) => { const A = G.audio; for (const [m, g] of [[1, 0.085], [2, 0.03]]) A.tone({ f: f * m, f1: f * m, t: 5.5 - i * 0.35, g, a: 0.7, delay: i * 0.55, type: m === 1 ? 'triangle' : 'sine', wet: 1 }); }); G.hud.banner('Salt Cay', 'All five horns', 'Every ear on the island goes up', 6); D?.hark(9, this.top); }); L.later(6.5, () => { G.hud.award('horns'); D?.bray(D.nearest); });
  }
  released(p) { this.rest = 0.6; p.gaze = null; p.hostSpeed = 0; }
  update(dt) {
    if (this.all > 0) { this.all -= dt; this.game.audio.hark(); } this.rest -= dt; const d = this.far; this.g.visible = this.strip.visible = d < 170; if (d > 170) return; const G = this.game, T = this.level.time;
    // The breath in it is faint. Whoever has turned one already is out looking for the others
    if (!this.done && d < 60) { const r = Horn.count(G) ? 60 : 24; G.audio.hark(this.cat.host === this ? 0 : smooth(r * 0.6, r, d)); }
    if (this.done) { this.a += wrapAngle(INTO - this.a) * (1 - Math.exp(-3 * dt)); if ((this.gust -= dt) < 0) { this.gust = rnd(7, 12); const g = 0.085 * smooth(95, 4, d) ** 1.5; if (g > 0.002 && G.state === 'play') { G.audio.from(this.top, () => this.#tone(rnd(2.2, 3.4), g, 1, 0)); this.sway = 1; } } } else if (!this.cat.host || this.cat.host !== this) { // not yet: only a breath in it, for those who listen
      if ((this.gust -= dt) < 0) { this.gust = rnd(2.5, 5); const g = 0.05 * smooth(55, 3, d); if (g > 0.002 && G.state === 'play') G.audio.from(this.top, () => G.audio.hiss({ f0: 420, f1: 640, t: 1.5, g, q: 3 })); } }
    this.sway = damp(this.sway || 0, 0, 0.6, dt); this.g.rotation.set(Math.sin(T * 1.7 + this.i) * 0.012, this.a + Math.sin(T * 2.3 + this.i * 2) * (0.012 + 0.02 * this.sway), 0); if (d > 45) return;
    const P = this.strip.geometry.attributes.position, o = this.own; for (let i = 0; i < P.count; i++) { const x = o[i * 3], u = x / 0.42; P.setXYZ(i, x * (1 - 0.12 * u), o[i * 3 + 1] - 0.10 * u * u + Math.sin(T * 7 - u * 5 + this.i) * 0.018 * u, Math.sin(T * 9 - u * 7 + this.i * 2) * 0.045 * u); } P.needsUpdate = true; this.strip.geometry.computeVertexNormals();
  }
}
