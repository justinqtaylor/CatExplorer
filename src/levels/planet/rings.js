import * as THREE from 'three';
import { clamp, smooth } from '../../core/util.js';
import { Toy } from '../toy.js';
import { R, apart, at } from './ball.js';
import { LAKE, RUN, keepRings, onSalt, stepRing, tapRing } from './salt.js';

// Walk on the mirror. The evening lake wears a skin of salt that carries a cat, but none of the large animals (salt.js). Every step on it draws a ring. When she stops, somebody on the far shore answers, too far away to be seen:
// the ball curves away between them. She walks over to it, and then they tap to each other, she with a paw and it with a hoof. It answers in the time in which she tapped. What their rings draw between them stays in the salt.

const V = THREE.Vector3, v = new V(), w = new V(), rnd = (a, b) => a + Math.random() * (b - a);
/** The two shores that are farthest from each other: one where the sun still stands over the land, one where the first stars are out. It waits on the one that is far from her. `stand`: where it stands, at the very edge of the salt, `hoof`: where its hoof comes down,
 * `out`: what it looks at, `enter`: a good way onto the salt for somebody who does not know yet that it is there, named after what is next to it. */
const SHORES = [
  { stand: at(604.95, 40), hoof: at(605.8, 40), out: at(640, 38), enter: at(722.6, 16), label: 'The salt behind the flat stones' },
  { stand: at(723.45, 16.2), hoof: at(722.6, 16.2), out: at(690, 20), enter: at(641, 6), label: 'The salt next to the gravel bar' },
];
/** So long she has to be quiet until it answers, how near she has to come to it, how far she must have walked on the salt until that counts, and how many times they tap to each other. */
const QUIET = 1.05, NEAR = 9, WALK = 22, TIMES = 3;

/** It hears her after so many steps. Until then the card doesn't tell her to stand still */
const ENOUGH = 5;

export class Rings extends Toy {
  constructor(level) {
    super(level, 'rings'); const G = this.game; this.done = G.noted('rings'); this.begun = this.done || this.activity.got > 0; this.answered = this.crossed = this.done; this.on = false; this.steps = this.way = this.still = this.rest = this.times = this.kept = this.idle = 0; this.beats = []; this.reply = null; this.mine = null; this.dog = 0; this.trail = new Map(); this.ph = 0; this.side = SHORES[0];
    level.log.add({ id: 'planet:rings', title: 'Walk on the mirror', from: 'The lake where the evening is', act: 'rings', about: 'A skin of salt lies on the lake where the evening is. It\u2019s thin, but it carries a cat. The large animals can\u2019t walk on it. Every step draws a ring, and the rings run on until they reach a shore.', begun: () => this.begun, done: () => this.done, next: () => this.#next(), marks: () => this.markers().map(({ pos, label }) => ({ x: pos.x, y: pos.y, z: pos.z, near: 9, label })) });
    if (this.done) for (const k of G.progress.notes) if (/^tapped\w+$/.test(k)) { const n = parseInt(k.slice(6), 36); if (n >= 0) { this.mine = at(560 + Math.floor(n / 1000) / 5, (n % 1000) / 5 - 40).multiplyScalar(R); const d = v.copy(this.mine).normalize(); this.side = SHORES.reduce((a, b) => (apart(a.hoof, d) <= apart(b.hoof, d) ? a : b)); this.kept = 1; this.#keep(); } }
    this.#move(this.side); this.#wait();
  }
  /** The one that lives on the far shore */
  get other() { return this.level.herd.shore; }
  /** It stands at the edge of the salt and looks out over the lake. Until the quest is done it does nothing else. */
  #wait() { const H = this.level.herd, a = this.other; if (a.called?.stays || a === H.rider) return; H.send(a, this.side.stand, this.side.out); a.called.stays = true; }
  #move(side) { const a = this.other; this.side = side; a.called = null; this.level.herd.bring(a, (i) => at2(side.stand, i), side.out); a.home.copy(side.stand); }
  /** Before she has heard of it, it is always on the other side. Both places have to be behind the curve of the ball while it changes from one to the other. */
  #across() { const L = this.level, [a, b] = SHORES.map((s) => apart(s.stand, L.top)), far = SHORES[a > b ? 0 : 1]; if (far !== this.side && Math.min(a, b) > 62 && !this.reply && this.other !== L.herd.rider) { this.#move(far); this.#wait(); } }
  #keep() { keepRings(this.mine, v.copy(this.side.hoof).multiplyScalar(R), smooth(0, 1, this.kept)); }
  get there() { const a = this.other; return !!a.called?.stays && a.called.there && a.v < 0.1; }
  #next() { return !this.answered && this.steps < ENOUGH ? 'Walk out on the salt' : !this.answered ? 'Stand still on the salt for a moment' : !this.crossed ? 'Somebody on the far shore answered you. Walk over the salt to them' : this.times ? 'Tap on the salt again, and wait for the answer' : 'Tap on the salt, and wait for the answer'; }
  markers() { const C = this.level.compass; const s = this.side; return [this.answered ? { pos: C.place(s.hoof, 1.6, s, new V()), label: this.crossed ? 'The one who answers' : 'The far shore' } : { pos: C.place(s.enter, 1.4, s.enter, new V()), label: s.label }]; }

  /** Tapping is offered wherever she stands on the salt: it is a nice thing to do also when nobody is near. */
  target(p) { if (p.host || !this.on || !p.grounded || p.speed > 0.5 || p.stalking) return null; return { pos: v2.set(p.pos.x + Math.sin(p.yaw) * 0.42, p.pos.y + 0.05, p.pos.z + Math.cos(p.yaw) * 0.42), label: 'Tap on the salt', range: 1, weight: 0.4, act: () => this.tap(p) }; }
  tap(p) { if (this.pat > 0 || this.beats.length > 7) return; p.model.press = 0.03; p.swat(); this.pat = 0.17; }
  /** The paw has come down. */
  #pat(p) { const s = Math.sin(p.yaw), c = Math.cos(p.yaw), b = this.level.frame.ball(p.pos.x + s * 0.40, 0, p.pos.z + c * 0.40, new V()).setLength(R), t = this.level.time; tapRing(b); this.at = b; this.#sing(1, 0); const r = this.reply; if (r) { if (r.tapped && r.i < r.n) return; /* it is still answering */ this.reply = null; if (r.tapped) this.#heard(r); } this.beats.push(t); this.still = 0; }

  /** Thin ice sings when something touches it, and so does this: high first, then lower, because the high part of the sound runs faster. */
  #sing(kind, far) { const A = this.game.audio, k = clamp(1.05 - far / 130, 0.12, 1), r = rnd(0.97, 1.03); if (!kind) { A.tone({ f: rnd(1250, 1650), f1: 620, t: 0.17, g: 0.010, wet: 1 }); return; } const f = (kind === 1 ? 940 : 560) * r; A.tone({ f, f1: f * 0.34, t: 0.55, g: 0.060 * k, wet: 1 }); A.tone({ f: f * 2.03, f1: f * 0.5, t: 0.30, g: 0.024 * k, wet: 1 }); if (kind > 1) { A.tone({ f: 170, f1: 74, t: 0.16, g: 0.11 * k }); A.tone({ f: f * 0.5, f1: f * 0.2, t: 0.9, g: 0.035 * k, wet: 1, delay: 0.05 }); } A.hiss({ f0: 2600, f1: 1500, t: 0.05, g: 0.030 * k, q: 1.2 }); }

  /** Its answer: the same number of taps, in the same time. `after`: how long it waits first. */
  #answer(gaps, after) { this.reply = { gaps, i: 0, t: after, n: gaps.length + 1, first: 0 }; this.beats = []; }
  #stamp() { const a = this.other; a.w.stamp((b) => { b.setLength(R); tapRing(b); const d = apart(b.clone().normalize(), this.level.top); this.#sing(2, d); const r = this.reply; if (r && !r.first) r.first = this.level.time + d / RUN; }); }
  #talk(dt) {
    const r = this.reply, p = this.cat, t = this.level.time; if (r) {
      if (!this.there) { if ((r.lost = (r.lost || 0) + dt) > 20) this.reply = null; return; } r.t -= dt; if (r.i < r.n && r.t <= 0) { this.#stamp(); r.t += r.gaps[r.i] ?? 0; r.i++; if (r.i < r.n) r.t = Math.max(0.40, r.t); } // no faster than a hoof can
      if (r.i === r.n && r.first && t > r.first + 0.25 && r.t < -0.5) { this.reply = null; this.still = 0; this.#heard(r); } return;
    }
    if (this.beats.length) { const last = this.beats[this.beats.length - 1]; if (t - last > QUIET) { this.idle = 0; const g = this.beats.slice(1).map((x, i) => x - this.beats[i]); this.#answer(g, 0.15); this.reply.tapped = true; } return; }
    // She has walked and now stands still: it has heard her steps
    if (!this.on || p.host) return; this.still = p.speed < 0.15 ? this.still + dt : 0; if (this.steps >= ENOUGH && this.still > 0.9 && (!this.answered || (this.rest <= 0 && !this.crossed))) { this.rest = 9; this.#answer([0.55, 0.55], 0.2); }
  }
  /** One answer has reached her. */
  #heard(r) {
    const G = this.game, p = this.cat, d = apart(this.level.top, this.side.hoof); if (!this.answered) { this.answered = true; this.#lead(); this.earn(5, 'An answer from the far shore', p.pos); if (!this.#meet()) G.hud.hint('Somebody on the far shore answered you. Walk over the salt to them', 6); return; }
    if (this.done || !r.tapped || !this.crossed || d > NEAR + 6) return; if (++this.times === 1) { this.mine = this.at.clone(); } if (this.times < TIMES) { this.earn(3, 'It answers', p.pos); G.hud.hint(this.times === 1 ? 'It answers the way you tap. Look, your rings stay where they meet' : 'Once more', 5); return; }
    this.done = true; this.level.log.ended('planet:rings'); /* before the last points, or the log forgets which one she was following */ const k = this.activity; this.earn(Math.max(8, k.cap - k.got), 'What the rings have drawn', p.pos); G.note('rings'); const m = this.mine.clone().normalize(), a = Math.round((((Math.atan2(m.z, m.y) * R + Math.PI * 2 * R) % (Math.PI * 2 * R)) - 560) * 5), l = Math.round((Math.asin(m.x) * R + 40) * 5); G.note('tapped' + (a * 1000 + l).toString(36));
    G.hud.hint('Nobody had ever answered it before. From now on it\u2019ll tap back whenever you tap on the salt', 7);
  }
  /** She has to know now where the far shore is, whatever she was following before. That comes back when this has ended, or when she has gone somewhere else. */
  #lead() { const L = this.level.log, id = 'planet:rings', was = L.followed; if (was?.id === id) return; if (was) L.back = { id: was.id, q: id, far: 350 }; L.follow(id); }
  /** Is she over there, and has she come over the salt? */
  #meet() { if (this.crossed || !this.answered || !this.on || this.way < WALK || apart(this.level.top, this.side.hoof) > NEAR) return false; this.crossed = true; this.earn(6, 'Across the mirror', this.cat.pos); this.game.hud.hint('It can\u2019t come to you, the salt is too thin for it. Click to tap, and wait for the answer', 7); return true; }
  #begin() { if (this.begun) return; this.begun = true; this.level.log.began('planet:rings'); this.game.hud.hint('A skin of salt lies on this lake. It\u2019s thin, but it carries a cat', 6); }

  update(dt) {
    const L = this.level, p = this.cat, F = L.frame, away = apart(L.top, LAKE); if (away > 190) { this.on = false; this.reply = null; this.beats = []; return; } this.rest = Math.max(0, this.rest - dt); if (!this.answered) this.#across(); if (!this.begun && away < 110 && this.#edge()) this.#begin();
    if (!this.done || this.beats.length || this.reply) { this.idle = 0; this.#wait(); } else if (this.other.called?.stays && (this.idle += dt) > 45 && apart(L.top, this.side.stand) > 25) this.level.herd.dismiss(this.other, 5, 'stand');
    this.on = !p.host && onSalt(L.top); if (this.pat > 0 && (this.pat -= dt) <= 0) this.#pat(p); if (p.model.press === 0.03 && p.model.swat <= 0) p.model.press = null;
    if (this.on) {
      this.way += p.speed * dt; if (p.grounded && p.speed > 0.4 && p.stepPh !== this.ph) { this.ph = p.stepPh; const s = Math.sin(p.yaw), c = Math.cos(p.yaw), k = this.steps % 2 ? 0.09 : -0.09, z = this.steps % 2 ? 0.16 : 0.10; stepRing(F.ball(p.pos.x + s * z + c * k, 0, p.pos.z + c * z - s * k, v)); this.#sing(0, 0); this.steps++; }
      if (p.lastLanding?.v > 3) { tapRing(F.ball(p.pos.x, 0, p.pos.z, v)); this.#sing(1, 0); this.steps += 2; } this.#meet();
    }
    if ((this.dog -= dt) < 0) { this.dog = 0.2; for (const b of L.game.buddies?.pack || []) { const o = b.pos; if (!o || Math.abs(o.y) > 0.06) continue; const q = F.ball(o.x, 0, o.z, new V()), was = this.trail.get(b); if (was && was.distanceTo(q) < 0.45) continue; this.trail.set(b, q); if (was && onSalt(w.copy(q).normalize())) stepRing(q); } }
    this.#talk(dt); const k = this.done ? 1 : this.times / TIMES; if (this.mine && this.kept < k) { this.kept = Math.min(k, this.kept + dt * 0.16); this.#keep(); }
  }
  /** Is she within a few steps of the salt? */
  #edge() { const F = this.level.frame, p = this.cat.pos; if (this.on) return true; for (let i = 0; i < 6; i++) { const q = F.ball(p.x + Math.cos(i) * 4, 0, p.z + Math.sin(i) * 4, w).normalize(); if (onSalt(q)) return true; } return false; }
}
const v2 = new V(), at2 = (d, i) => (i ? new V().copy(d).addScaledVector(w.set(Math.sin(i * 2.4), Math.cos(i * 1.7), Math.cos(i * 2.4)), (0.25 * i) / R).normalize() : d);
