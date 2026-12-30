import * as THREE from 'three';
import { clamp, damp, smooth } from '../../core/util.js';
import { woof } from '../../entities/kevinMoves.js';

// What Kevin and the fox pup make of the orb when they float in the bubble with her. On the ground Kevin runs after it and the pup takes a ride on it (entities/orb.js), but there is nothing to run on in here, and the orb is on the other side of the skin.
// Kevin paddles after it and bumps his nose against the skin, and by then it is somewhere else. The pup only follows it with its nose, and turns head over heels because the orb goes all the way around.
// Only while the bubble is at rest and there is room around it, and it is over as soon as she wants to go on.

const V = THREE.Vector3, UP = new V(0, 1, 0), a = new V(), b = new V(), n = new V(), x = new V(), y = new V(), z = new V(), M = new THREE.Matrix4(), rnd = (p, q) => p + (q - p) * Math.random();

export class Tease {
  constructor(company) { this.on = company; this.r = null; this.k = 0; this.to = new V(0, 0, 1); this.home = new V(); this.turn = 0; this.reach = 0.4; this.goes = this.paddles = 0; this.next = 10; }
  start() { this.stop(); this.next = rnd(8, 13); }
  /** Who is playing, if it is this one */
  of(r) { return this.r === r && this.k > 0 ? this : null; }
  get orb() { return this.on.game.orb; }
  /** Over, one way or the other */
  stop() { const p = this.on.game.player, W = this.on.walk.wisp; if (W) W.lead = null; if (this.orb && p.gaze === this.orb.see) p.gaze = null; this.r = null; this.k = 0; this.step = null; }
  #calm() { const C = this.on, W = C.walk, F = C.float; return !!C.sees('orb') && !C.eye && !W.does && !W.busy && !W.home && !C.nap && C.open > 0.95 && !F.long && F.speed < 1.1 && C.game.state === 'play' && !(W.yarn?.mode && W.yarn.mode !== 'wait'); }
  /** Starts it with one of them. For testing: walk.company.tease.play('kevin') */
  play(k) { const r = this.on.list.find((q) => q.k === k); if (!r || !this.#calm()) return false; this.r = r; this.t = 0; this.k = 0; this.n = 0; this.step = 'see'; this.goes = this.paddles = 0; this.said = false; this.home.copy(r.p).normalize(); this.to.copy(this.home); if (k === 'kevin') { a.copy(this.on.game.camera.position).sub(this.on.float.c).normalize(); const s = this.to.dot(a); this.to.addScaledVector(a, -s * 0.8).normalize(); } return true; }

  update(dt) {
    const C = this.on, G = C.game, W = C.walk.wisp, F = C.float; if (!this.r) { if (this.#calm() && F.speed < 0.7 && C.list.length && C.walk.room > F.wide + 0.55) { this.next -= dt; if (this.next < 0) { this.next = this.play(C.list[this.turn++ % C.list.length].k) ? rnd(38, 70) : 4; } } return; }
    if (!C.list.includes(this.r) || !this.orb) { this.stop(); return; } const t = (this.t += dt), dog = this.r.k === 'kevin', o = this.r.b, p = G.player; if (this.step !== 'end' && (!this.#calm() || C.walk.room < F.wide + 0.2)) this.#end(); this.k = damp(this.k, this.step === 'end' ? 0 : 1, this.step === 'end' ? 3 : 5, dt);
    if (this.step === 'end') { if (this.k < 0.02) this.stop(); return; } if (!p.gaze) p.gaze = this.orb.see; W.lead = this.to; W.rate = 4; this.r.live = 'orb'; this.r.at = 1;
    if (this.step === 'see') { if (!this.said && t > 0.8) { this.said = true; if (dog) { woof(G.audio, 0.4); o.dog.bark(); } else o.yip(0.45); } if (t > 1.5) { this.step = dog ? 'go' : 'round'; this.t = 0; const c = G.camera; x.set(1, 0, 0).applyQuaternion(c.quaternion); y.set(0, 1, 0).applyQuaternion(c.quaternion); this.a = Math.atan2(this.home.dot(y), this.home.dot(x)); this.dir = Math.random() < 0.5 ? 1 : -1; } return; }
    if (this.step === 'go') { // his nose against the skin
      this.goes = damp(this.goes, 1, 4, dt); this.paddles = 0.9; W.rate = 8; a.copy(this.to).multiplyScalar(F.size - this.reach).sub(this.r.p); if ((a.length() < 0.1 && t > 0.6) || t > 2) { if (a.length() < 0.25) { F.jolt = 0.7; G.audio.tone({ f: 250, f1: 140, t: 0.13, g: 0.03, wet: 0.3 }); } this.t = 0; if (++this.n > 2 || !this.#other()) { this.step = 'glad'; this.goes = 0; } } return; }
    if (this.step === 'round') { // once around the whole bubble, where one sees it best
      const s = 1.75 * smooth(0, 0.8, t); this.a += s * this.dir * dt; this.n += s * dt; const c = G.camera; x.set(1, 0, 0).applyQuaternion(c.quaternion); y.set(0, 1, 0).applyQuaternion(c.quaternion); this.to.copy(x).multiplyScalar(Math.cos(this.a)).addScaledVector(y, Math.sin(this.a)); W.rate = 9; this.paddles = 0.5; if (this.n > Math.PI * 2.15) { this.step = 'glad'; this.t = 0; o.yip(0.4); } return; }
    // That was good
    W.lead = null; this.paddles = 0; if (t > 0.25 && this.said !== 2) { this.said = 2; if (dog) { woof(G.audio, 0.35); o.dog.bark(); } } this.r.live = t < 1 ? 'orb' : null; this.r.hers = true; if (t > 2.6) this.#end();
  }
  #end() { this.step = 'end'; this.goes = this.paddles = 0; this.on.walk.wisp.lead = null; }
  /** Somewhere else, on his side of the bubble, where there is room for it and one can see it */
  #other() {
    const C = this.on, F = C.float, w = C.walk; b.copy(C.game.camera.position).sub(F.c).normalize(); for (let i = 0; i < 30; i++) { a.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)); if (a.lengthSq() < 0.05) continue; a.normalize(); const s = a.angleTo(this.to); if (s < 0.9 || s > 1.9 || a.angleTo(this.home) > 1.3 || a.angleTo(b) < 0.8 || w.clear(z.copy(a).multiplyScalar(F.size + 0.1).add(F.c), n) < 0.3) continue; this.to.copy(a); return true; } return false;
  }
  /** Which way it is turned: with its nose to the orb. The pup comes with it whichever way that is, he keeps his back up */
  face(r, out) {
    z.copy(this.orb.pos).sub(this.on.float.c).sub(r.p).normalize(); if (this.step === 'glad' && this.t > 1) { z.copy(this.on.seat).sub(r.p).normalize(); } if (r.k !== 'kevin' && this.step === 'round') { a.set(0, 0, 1).applyQuaternion(r.q); return out.setFromUnitVectors(a, z).multiply(r.q); }
    z.y = clamp(z.y, -0.75, 0.75); x.crossVectors(UP, z).normalize(); y.crossVectors(z, x).normalize(); z.crossVectors(x, y); return out.setFromRotationMatrix(M.makeBasis(x, y, z));
  }
  /** His head a little to the side, and his mouth open when it was fun */
  shows(h) { h.wag = 1; if (this.step === 'see') h.cock = this.t > 0.3 && this.t < 1.2 ? 0.42 : 0; else if (this.step === 'glad') h.jaw = 0.25; else if (this.step === 'go') h.jaw = 0.12; }
}
