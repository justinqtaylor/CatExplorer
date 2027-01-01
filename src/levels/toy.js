import { fluff } from '../core/bycat.js';
import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth } from '../core/util.js';

const V = THREE.Vector3, tmp = new V();

/**
 * Something to play with. Override what you need:
 *  update(dt)   runs every frame
 *  target(p)    returns { pos, label, range, act, pounce? } when the cat could use it right now
 *  markers()    places to point at when the player uses Sense (F)
 */
export class Toy {
  constructor(level, id) { this.level = level; this.game = level.game; this.id = id; }
  get cat() { return this.game.player; }
  get activity() { return this.level.activities.find((k) => k.id === this.id); }
  earn(points, label, pos) { return this.game.fulfill(this.id, points, label, pos || this.cat.pos); }
  update() {} target() { return null; } markers() { return []; }
}

/**
 * Somebody's lap: hop up, be petted until the ring runs out, hop down. A subclass sets
 *  g      the person: lap(out) gives the spot, stroke counts pets so far
 *  yaw    which way they face     secs   seconds per pet     knees   collider to land on
 *  words  { first, more: [...], done }     speak(text)     paw(p)  optional: what the act button does there, true if it did something. Otherwise it is one more way down
 */
export class LapSeat extends Toy {
  constructor(level, id) { super(level, id); this.pos = new V(); this.on = 0; this.talk = 0; this.gap = 0; this.line = 0; }
  sit(p) { this.from = p.pos.clone(); this.t = 0; this.paid = 0; this.g.stroke = 0; const a = this.activity; this.need = Math.max(3, Math.ceil((a.cap - a.got) / 3)); this.full = false; p.attach(this); this.line = 0; this.game.audio.jump(); }
  control(dt, p, input, mv) {
    this.t += dt; const u = smooth(0, 0.55, this.t), t = this.t, more = this.words.more; this.g.lap(this.pos); p.pos.lerpVectors(this.from, this.pos, u); p.pos.y += Math.sin(u * Math.PI) * 0.35; p.yaw = dampAngle(p.yaw, this.yaw + Math.PI / 2, u < 1 ? 6 : 9, dt); p.pose = t < 0.55 ? 'rise' : t < 0.95 ? 'stand' : t < 1.7 ? 'loaf' : 'sleep'; p.happy = 1; this.on = t > 0.9; p.model.purr = damp(p.model.purr || 0, t > 1.2 ? 1 : 0, 2, dt);
    if (t > 1.5 && this.line === 0) { this.line = 1; this.speak(this.words.first); } const n = Math.floor(this.g.stroke + 0.35); this.#clock(); if (n > this.paid) { this.paid = n; if (n <= this.need && !this.capped) this.earn(3, ['Pet, pet', 'Purring', 'Pure contentment'][n % 3], p.pos); this.game.particles.sparkle(tmp.copy(p.pos).setY(p.pos.y + 0.5), 4, [2.4, 1.3, 1.4], 0.35); fluff(this.game, p.pos); if (n % 3 === 0 && n < this.need && this.talk <= 0) { this.speak(more[(this.line++ - 1) % more.length]); } }
    if (t > 0.9 && (mv.mag > 0.4 || input.hit('jump') || (input.hit('act') && !this.paw?.(p)))) { const a = this.yaw + 0.15; p.yaw = a; p.vel.set(Math.sin(a) * 2.6, 3.4, Math.cos(a) * 2.6); return false; } return true;
  }
  /** Counts down the petting, then says plainly that it is over. */
  #clock() {
    const a = this.activity, total = this.need * this.secs, left = clamp((this.need - 0.35 - this.g.stroke) / (this.need - 0.35)); this.capped = a.got >= a.cap; if (this.full) return; this.game.hud.timer(left, Math.ceil(left * total), 'Being petted. Stay put!'); if (left > 0) return;
    this.full = true; this.game.hud.timer(0, 0, 'Fully petted! Press W or Space to hop down'); this.game.audio.gain(5); this.game.particles.sparkle(tmp.copy(this.pos).setY(this.pos.y + 0.6), 26); this.speak(this.words.done); this.petted?.();
  }
  released(p) { p.model.purr = 0; this.on = 0; this.wait = 1.2; this.game.hud.timer(null); }
}
