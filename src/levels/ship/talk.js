import { dampAngle, smooth } from '../../core/util.js';
import { Toy } from '../toy.js';

/**
 * Lines that are said one after the other. Each stays until it is clicked away, and between them there can be a question: { ask: 'text', answers: [{ label, then }] }, where `then` may give back more lines.
 * It can be left at any time: the way out is always on the screen (the space bar), and whoever walks away has left it as well.
 */
export class Telling {
  constructor(level) { this.level = level; this.on = null; }
  get game() { return this.level.game; }
  /** who: () => name; voice in hertz; face: a picture; end: when all of it has been said; left: when she has had enough before that */
  begin(list, how) { this.on = { list: [...list], i: 0, wait: 0.3, ...how }; }
  stop() { const S = this.on; if (!S) return; this.on = null; this.word = 0; this.game.audio.hushSpeech(); this.game.hud.hush(); S.left?.(); }
  #show(x) {
    const S = this.on, G = this.game, o = { portrait: S.face?.() }, text = x.ask || x; S.heard?.(text); this.word = S.voice ? Math.max(1.3, G.audio.murmur(text, S.voice, true)) : 1.6; if (!G.audio.ctx) this.word = 2; S.line = true; S.age = 0; S.quiz = null;
    if (x.ask) { S.quiz = { ...x, n: 0 }; S.full = 0.4; G.hud.ask(S.who(), text, x.answers.map((k) => k.label), o); } else S.full = G.hud.say(S.who(), text, this.word + 2.6, { ...o, next: S.i < S.list.length ? S.next || 'Continue' : 'Done' }); G.hud.leave = () => this.stop();
  }
  /** A click: first all the words, then the next line, or the answer that is marked */
  click() { const S = this.on, G = this.game; if (!S?.line) return; if (S.age < S.full) { S.age = S.full; G.hud.sayAll(); return; } if (S.quiz && S.age < 0.4) return; const more = S.quiz ? S.quiz.answers[S.quiz.n].then?.() : null; S.line = false; S.quiz = null; this.word = 0; G.audio.hushSpeech(); if (more) S.list.splice(S.i, 0, ...more); S.wait = 0.05; if (S.i < S.list.length) G.hud.linger(); else G.hud.hush(); }
  /** input: only while she sits and listens. Then W and S or the wheel go through the answers */
  update(dt, input) {
    const S = this.on, G = this.game; this.word = Math.max(0, (this.word || 0) - dt); if (!S) return; if (S.line) { S.age += dt; const Q = S.quiz; if (Q && input) { const y = input.move.y, x = input.move.x, push = Math.abs(y) > 0.5 && Math.abs(x) < 0.5 ? Math.sign(y) : 0, step = push && push !== Q.push ? -push : Math.sign(input.zoom || 0), n = Q.answers.length; Q.push = push; if (step) { Q.n = (Q.n + step + n) % n; G.hud.point(Q.n); G.audio.tick(1); } } return; }
    if ((S.wait -= dt) > 0) return; if (S.i >= S.list.length) { this.on = null; S.end?.(); return; } this.#show(S.list[S.i++]);
  }
}

/** Something to read, or to listen to, while she stands in front of it. A subclass says what: open(p) */
export class Page extends Toy {
  constructor(level, id, at, reach = 1.5) { super(level, id); this.at = at; this.reach = reach; this.tell = new Telling(level); }
  far(p) { return p.pos.distanceTo(this.at) > this.reach + 0.5; }
  update(dt) { const T = this.tell; if (T.on && (this.far(this.cat) || this.cat.host || this.level.drift.floating)) T.stop(); T.update(dt); }
  target(p) { if (p.host || this.level.drift.floating) return null; if (this.tell.on) return { pos: p.pos, label: null, range: 9, weight: -9, act: () => this.tell.click() }; return p.pos.distanceTo(this.at) < this.reach && this.label ? { pos: this.at, label: this.label, range: this.reach, weight: this.weight || 0, act: () => this.open(p) } : null; }
}

/** A seat where somebody talks to her. She hops up, sits down and listens; any step, or the space bar, and she is gone again */
export class Seat extends Toy {
  constructor(level, id, soul, seat, yaw, view) { super(level, id); this.soul = soul; this.seat = seat; this.yaw = yaw; this.view = view; this.tell = new Telling(level); this.rest = 0; this.exit = 'Hop down'; }
  talk(list, end) { const s = this.soul; this.tell.begin(list, { who: () => s.name, voice: s.P.voice, face: () => this.level.crew.faces[s.who], heard: (t) => this.heard?.(t), end }); }
  sit(p) { this.from = p.pos.clone(); this.t = 0; this.open = this.bye = false; this.soul.talks = this.soul.met = true; this.soul.said ||= 1; this.soul.owes = 0; this.level.game.note('cr_' + this.soul.who); this.level.game.hud.hush(); p.attach(this); this.game.audio.jump(); }
  control(dt, p, input, mv) {
    const was = this.t, t = (this.t += dt), u = smooth(0, 0.5, t), T = this.tell; if (t < 0.6) { p.pos.lerpVectors(this.from, this.seat, u); p.pos.y += Math.sin(u * Math.PI) * (0.12 + Math.abs(this.seat.y - this.from.y) * 0.35); p.pose = 'rise'; } else { if (was < 0.6) { p.pos.copy(this.seat); this.game.audio.land(0.35); } p.pose = this.eats ? 'stalk' : t < 0.8 ? 'stand' : 'sit'; } p.yaw = dampAngle(p.yaw, this.yaw, 8, dt); if (!this.open && t > 0.85) { this.open = true; this.greet(p); } const quiz = !!T.on?.quiz; T.update(dt, input); this.soul.word = T.word; this.soul.gaze = Math.max(this.soul.gaze, 1);
    if (this.eats) this.eat(dt, p); else if (t > 0.9 && input.hit('act') && T.on) T.click(); if (this.bye && !T.on && !this.eats) return this.off(p); if (t > 0.8 && (input.hit('jump') || (mv.mag > 0.4 && !this.eats && (!quiz || (Math.abs(input.move.x) > 0.5 && Math.abs(input.move.y) < 0.5))))) return this.off(p); return true;
  }
  /** The portal does not open while somebody has something to say to her, or to eat for her */
  get answers() { return this.cat.host === this && !!(!this.open || this.tell.on || this.eats || this.bye); }
  off(p) { const a = this.yaw + Math.PI; p.vel.set(Math.sin(a) * 2, 2.2, Math.cos(a) * 2); return false; }
  released(p) { this.tell.stop(); this.eats = null; p.gaze = null; this.soul.talks = false; this.soul.word = 0; this.rest = 1.2; this.gone?.(p); }
  update(dt) { this.rest -= dt; }
}
