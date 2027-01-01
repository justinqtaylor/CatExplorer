import * as THREE from 'three';
import { clamp, damp, smooth } from '../../../core/util.js';
import { Stall, spot } from '../stalls.js';
import { mesh, Seller } from '../tries.js';
import { stuff } from '../matter.js';
import { ANA } from './words.js';

// Two children behind their walls of snow. They throw snowballs high into the air, and she catches them before they come down. She is free all the while: whoever runs away has stopped playing.
// Ten balls are one round, and with five of them it was a good one. And their ball lies on the roof of a closed hut (Ball), where only a cat can get at it.

const V = THREE.Vector3, PI = Math.PI, UP = new V(0, 1, 0), a = new V(), b = new V(), c = new V(), G = 9.8, N = 10, GOOD = 5;
/** Where the two stand, each behind a wall of snow: [x, z] and the way they look. Asked for before there are any people */
export function places(R) { const [[ax, az], [bx, bz]] = R, l = Math.hypot(bx - ax, bz - az), x = (bx - ax) / l, z = (bz - az) / l, yaw = Math.atan2(x, z); return { ana: { x: ax - x * 0.72, y: 0, z: az - z * 0.72, yaw }, mihai: { x: bx + x * 0.72, y: 0, z: bz + z * 0.72, yaw: yaw + PI } }; }

export class Kids extends Stall {
  constructor(level) {
    super(level, 'snow', 'ana'); const M = level.world.mark; this.two = ['ana', 'mihai'].map((n) => { const s = new Seller(level, n), m = M[n]; s.p.pos.y = s.home.y = level.heightAt(m.x, m.z); level.physics.addCylinder({ x: m.x, z: m.z, r: 0.18, top: 1.35, bottom: 0, tag: 'nocam' }); return s; }); this.p = this.two[0].p; this.stand_ = { group: { position: this.p.pos } }; this.head = this.p.pos.clone().setY(1.2);
    this.mid = new V((M.ana.x + M.mihai.x) / 2, 0, (M.ana.z + M.mihai.z) / 2); this.seat = spot(M.ana, -1.05, 0, 0.35); this.seat.y = level.heightAt(this.seat.x, this.seat.z); this.yaw = Math.atan2(this.p.pos.x - this.seat.x, this.p.pos.z - this.seat.z); this.out = M.ana.yaw; this.range = 1.7; this.view = { yaw: M.ana.yaw - 0.95, pitch: 0.03, dist: 2.0, dip: 0.3, look: spot(M.ana, -0.42, 0.7, 0.15) };
    const m = stuff(2, { color: 0xf4f7ff, gloss: 0.05, scale: 1.2, relief: 1 }), g = new THREE.IcosahedronGeometry(0.062, 3), P = g.attributes.position; for (let i = 0; i < P.count; i++) { a.fromBufferAttribute(P, i); const k = 1 + 0.07 * Math.sin(a.x * 90) * Math.cos(a.y * 80 + a.z * 70); P.setXYZ(i, a.x * k, a.y * k, a.z * k); } g.computeVertexNormals(); const dark = new THREE.MeshBasicMaterial({ color: 0x05070c, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    this.balls = Array.from({ length: 4 }, () => { const o = new THREE.Mesh(g, m), s = new THREE.Mesh(new THREE.CircleGeometry(0.2, 24).rotateX(-PI / 2), dark.clone()); o.visible = s.visible = false; level.scene.add(o, s); return { o, s, p: o.position, v: new V(), on: '' }; }); this.game_ = null; this.high = 0; // after a poor round they throw higher
  }
  get man() { return this.stand_; } get me() { return ANA; }
  get round() { return Math.min(2, Math.floor(this.activity.got / 5)); }
  get sign() { return this.known ? 'Ana and Mihai' : 'Two children on the snow'; }
  speak(line, next) { const t = super.speak(line, next); this.p.word = this.talk; return t; }
  target(p) { return this.game_ ? null : super.target(p); }
  /** Right after a round she has not been away, so nobody says that she is back */
  more() { return this.level.time - (this.ended ?? -99) < 60 ? [] : super.more(); }
  /** Their ball first, then playing */
  get wish() { return this.level.quests.ask('ball'); }
  greet(p) {
    const g = this.game, B = this.level.south.ball; if (B.down && !g.noted('ball_back')) { g.note('ball_back'); this.glad = 8; const hello = this.known ? [] : ANA.first; this.idle_ = false; this.shown = true; B.home(); this.begin([ANA.ball.thanks[0], ...hello, ANA.ball.thanks[1]], () => { B.paid(this.head); this.start(); }); return; }
    super.greet(p);
  }
  /** She is asked before it begins, and gets up to play */
  start() { if (this.once) { this.up_ = true; return; } this.begin([{ ask: ANA.play, answers: [{ label: ANA.yes, then: () => { this.up_ = true; } }, { label: ANA.no }] }], () => { if (!this.up_) this.idle_ = true; }); }
  doing(dt, p) { if (this.up_) { this.up_ = false; this.extra = this.once; this.once = false; this.game_ = { n: 0, got: 0, t: 1.7, who: 0, far: 0, said: 2 }; /* the box goes before the first ball comes down */ this.speak(ANA.go[0]); if (!this.told) { this.told = true; this.game.hud.hint('Follow the shadow, and be there when the snowball comes down', 6); } return false; } }
  released(p) { super.released(p); this.up_ = false; }
  /** One of the two lifts an arm and throws, to where she can be when the ball gets there */
  #throw(g) {
    const S = this.two[g.who], k = this.balls.find((q) => !q.on), p = this.cat, F = this.mid; if (!k) return; g.who = 1 - g.who; g.n++; k.on = 'hand'; k.t = 0; k.by = S; k.far = [1.45, 1.35, 1.25][this.round] + Math.min(0.45, this.high * 0.15); const w = Math.random() * 6.3, r = 0.5 + Math.random() * (0.9 + this.round * 0.35); a.set(p.pos.x + p.vel.x * 0.5 + Math.sin(w) * r, 0, p.pos.z + p.vel.z * 0.5 + Math.cos(w) * r).sub(F); a.y = 0; const d = a.length(); if (d > 2.3) a.multiplyScalar(2.3 / d); (k.to ||= new V()).copy(F).add(a); k.to.y = this.level.heightAt(k.to.x, k.to.z) + 0.55; k.o.visible = true;
  }
  #hand(S, s, out) { // from the hip over the shoulder to the front, in the frame of the child
    const m = { x: S.p.pos.x, y: S.p.pos.y, z: S.p.pos.z, yaw: S.p.yaw }, u = smooth(0, 0.45, s), w = smooth(0.5, 0.7, s); return spot(m, -0.24, 0.62 + 0.55 * u + 0.05 * w, 0.12 - 0.34 * u + 0.62 * w, out);
  }
  #burst(p, n = 14) { this.game.particles.burst(n, p, () => ({ vx: (Math.random() - 0.5) * 2.2, vy: Math.random() * 1.7, vz: (Math.random() - 0.5) * 2.2, g: -5, drag: 1.6, life: 0.5 + Math.random() * 0.4, size: 0.035 + Math.random() * 0.03, grow: 0.05, r: 0.62, gr: 0.66, b: 0.74, a: 0.7 })); this.game.audio.hiss({ f0: 2100, f1: 700, t: 0.11, g: 0.13, q: 0.7 }); this.game.audio.tone({ f: 190, f1: 90, t: 0.07, g: 0.07 }); }
  update(dt) {
    super.update(dt); for (const S of this.two) S.update(dt); const p = this.cat, L = this.level, g = this.game_;
    if (g) {
      const busy = this.balls.some((k) => k.on); g.t -= dt; if (g.said > 0 && (g.said -= dt) <= 0) this.game.hud.hush(); if (g.t < 0 && g.n < N) { this.#throw(g); g.t = [2.3, 2.0, 1.7][this.round]; } this.game.hud.timer(Math.max(0.02, 1 - g.n / N), N - g.n, `Caught: ${g.got}`); g.far = Math.hypot(p.pos.x - this.mid.x, p.pos.z - this.mid.z) > 8.5 || p.host ? g.far + dt : 0; if (g.far > 1.5) this.#end(true); else if (g.n >= N && !busy && g.t < 0.8) this.#end();
      for (const S of this.two) S.p.look = p.pos.clone().setY(p.pos.y + 0.3);
    }
    // Their slide: when she goes a good part of it in one go, they call over to her. Nothing depends on it
    this.told_ = Math.max(0, (this.told_ || 0) - dt); this.slid = p.grounded && !p.host && L.grip(p.pos) < 1 ? (this.slid || 0) + Math.hypot(p.vel.x, p.vel.z) * dt : 0; if (this.slid > 5 && !g && !this.told_ && !this.play && !L.busy && !(L.hush > 0)) { this.told_ = 40; L.hush = 6; this.glad = 4; this.speak(ANA.slide[(this.ns = (this.ns ?? -1) + 1) % ANA.slide.length]); }
    for (const k of this.balls) {
      if (!k.on) continue; k.t += dt; const S = k.by; if (k.on === 'hand') {
        this.#hand(S, k.t, k.p); a.set(Math.sin(S.p.yaw), 0.6, Math.cos(S.p.yaw)); S.reach('R', k.p, a, b.set(-Math.sin(S.p.yaw), 0.5, -Math.cos(S.p.yaw))); if (k.t > 0.62) { k.on = 'air'; k.t = 0; const T = k.far; k.v.set((k.to.x - k.p.x) / T, (k.to.y - k.p.y) / T + (G * T) / 2, (k.to.z - k.p.z) / T); this.game.audio.swipe(); S.free = 0.35; } k.s.visible = false; continue;
      }
      k.v.y -= G * dt; k.p.addScaledVector(k.v, dt); k.o.rotation.x += dt * 5; k.o.rotation.z += dt * 3; const y = L.heightAt(k.to.x, k.to.z), u = clamp(k.t / k.far); k.s.visible = true; k.s.position.set(k.to.x, y + 0.03, k.to.z); k.s.scale.setScalar(1.5 - 0.75 * u); k.s.material.opacity = 0.12 + 0.42 * u;
      if (!p.host) { a.copy(p.pos).setY(p.pos.y + 0.3); const d = a.distanceTo(k.p); if (d < 0.5 && k.t > 0.3) { k.on = ''; if (g) { g.got++; this.game.audio.trill(); } p.happy = 2; this.#burst(k.p, 22); } } if (k.on && k.p.y < L.heightAt(k.p.x, k.p.z) + 0.03) { k.on = ''; this.#burst(k.p, 10); } if (!k.on) k.o.visible = k.s.visible = false;
    }
    for (const S of this.two) if (S.free > 0 && (S.free -= dt) <= 0) S.reach('R');
  }
  #end(left) {
    const g = this.game_, H = this.game.hud; this.game_ = null; this.ended = this.level.time; H.timer(null); for (const k of this.balls) { k.on = ''; k.o.visible = k.s.visible = false; } for (const S of this.two) { S.reach('R'); S.p.look = null; } if (left) return; const n = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][g.got], say = (L) => this.speak(this.#pick(L).replace('{n}', n).replace('{N}', n[0].toUpperCase() + n.slice(1))), ok = g.got >= GOOD; this.glad = ok ? 6 : 2;
    this.high = ok ? 0 : this.high + 1; if (ok) { this.cat.happy = 4; if (!this.extra) this.earn(5, ['Out of the air', 'Snow on her nose', 'Hardly one got past her'][this.round], this.cat.pos); } if (this.extra) { say(ok ? ANA.bravo : ANA.poor); return; } if (ok && this.full) { this.game.note('thx_snow'); this.speak(ANA.done[0]); this.level.later(5.2, () => { if (!this.cat.host) this.speak(ANA.done[1]); }); } else say(ok ? ANA.well : ANA.poor);
  }
  #pick(L) { return L[(this.nth = (this.nth ?? -1) + 1) % L.length]; }
  shade(B) { for (const S of this.two) if (this.cat.pos.distanceTo(S.p.pos) < 3) B.add(S.p.pos.x, S.p.pos.y + 0.55, S.p.pos.z, 0.2); }
}

/** The red ball. It has got stuck in the snow of a roof; one push, and it rolls down, falls, and lies in the lane until the children have fetched it */
export class Ball {
  constructor(level, south) {
    this.level = level; this.game = level.game; const [hx, hz, yaw] = level.world.mark.shops[8], m = { x: hx, y: 0, z: hz, yaw }, k = document.createElement('canvas'); k.width = 128; k.height = 64; const g = k.getContext('2d'); g.fillStyle = '#a81c1c'; g.fillRect(0, 0, 128, 64); g.fillStyle = '#e8dcc0'; g.fillRect(0, 26, 128, 12); g.fillStyle = 'rgba(0,0,0,.12)'; for (let i = 0; i < 40; i++) g.fillRect((i * 37) % 128, (i * 23) % 64, 3, 2); const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace;
    this.r = 0.115; this.o = mesh(new THREE.SphereGeometry(this.r, 28, 20), new THREE.MeshStandardMaterial({ map: t, roughness: 0.42 })); this.o.rotation.set(0.5, 0.4, 0.7); level.scene.add(this.o); this.pos = this.o.position; this.v = new V(); spot(m, -0.62, 0, 0.25, this.pos); this.side = spot(m, -1, 0, 0, new V()).sub(spot(m, 0, 0, 0, a)); const roof = level.physics.ground(this.pos.x, this.pos.z, 5); this.pos.y = roof.y + this.r * 0.8; this.at = this.pos.clone(); this.lies = level.world.mark.ana; this.mode = this.game.noted('ball_back') ? 'home' : this.game.noted('ball_down') ? 'kids' : 'roof'; if (this.mode !== 'roof') this.home();
  }
  get down() { return this.mode !== 'roof' && this.mode !== 'rolls'; }
  /** Beside Ana, where it stays */
  home() { const M = this.level.world.mark.ana; this.mode = this.game.noted('ball_back') ? 'home' : 'kids'; spot(M, 0.55, 0, 0.1, this.pos); this.pos.y = this.level.heightAt(this.pos.x, this.pos.z) + this.r - 0.01; }
  target(p) { if (this.mode !== 'roof' || p.pos.distanceTo(this.pos) > 1.05 || p.pos.y < 1.7) return null; return { pos: this.pos, label: 'Push the ball', range: 1.05, weight: -0.5, act: () => { p.swat(); this.mode = 'rolls'; this.t = 0; this.v.copy(this.side).multiplyScalar(0.9); this.v.y = 0.4; } }; }
  markers() { return this.mode === 'roof' ? [{ pos: this.pos, label: 'Something round and red' }] : []; }
  paid(pos) { this.level.south.corners.pay('ball', 'Their ball is back', pos); }
  update(dt) {
    const p = this.game.player; if (this.mode === 'lies' && ((this.t += dt) > 45 || p.pos.distanceTo(this.pos) > 9)) this.home(); if (this.mode !== 'rolls' && this.mode !== 'lies') return; const { v, pos, r } = this, ph = this.level.physics; if (this.mode === 'rolls') this.t += dt;
    const g = ph.ground(pos.x, pos.z, pos.y), y = g.y + r - 0.01, s = Math.hypot(v.x, v.z); v.y -= G * dt; pos.addScaledVector(v, dt); if (pos.y <= y) { pos.y = y; if (v.y < -0.8) { v.y *= -0.5; this.game.audio.tone({ f: 210, f1: 120, t: 0.12, g: 0.12 * clamp(-v.y / 3 + 0.3) }); } else v.y = 0; if (g.y > 1.5) { v.x += this.side.x * 5 * dt; v.z += this.side.z * 5 * dt; } else { const f = Math.exp(-1.1 * dt); v.x *= f; v.z *= f; } }
    if (g.y < 1.5 || pos.y < 1.9) { const was = c.copy(pos); if (ph.resolve(pos, r, r, 0.03)) { a.copy(pos).sub(was).setY(0); if (a.lengthSq() > 1e-9) { a.normalize(); const q = v.x * a.x + v.z * a.z; if (q < 0) { v.x -= 1.55 * q * a.x; v.z -= 1.55 * q * a.z; } } } } if (s > 0.02) this.o.rotateOnWorldAxis(a.set(v.z, 0, -v.x).normalize(), (s * dt) / r);
    if (!p.host && pos.y < 1) { const dx = pos.x - p.pos.x, dz = pos.z - p.pos.z, e = Math.hypot(dx, dz); if (e < 0.3 && p.speed > 0.4 && Math.abs(pos.y - p.pos.y) < 0.5) { v.x = (dx / (e || 1)) * p.speed; v.z = (dz / (e || 1)) * p.speed; } }
    if (this.mode === 'rolls' && ((pos.y < 0.6 && s < 0.4) || this.t > 6)) { this.mode = 'lies'; this.t = 0; this.game.note('ball_down'); this.level.quests.take('ball'); this.game.hud.hint('It is down, and Ana and Mihai will want to know', 5); }
  }
}
