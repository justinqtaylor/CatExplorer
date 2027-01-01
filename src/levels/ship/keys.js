import * as THREE from 'three';
import { clamp, dampAngle, smooth } from '../../core/util.js';
import { Toy } from '../toy.js';
import { DECK, where } from './plan.js';
import { Rain } from './rain.js';

// The keyboard under the middle of the big window. A cat lies down on it, letters fill the screen, and the window does something that nobody has asked it for in nine years: the shutters come down outside, and they show the film of a rainy day (rain.js).
// Another key, and it snows, and one more ends it. It also ends by itself. While the captain counts the keys are left alone, and while the film runs the engines do not rest.

const V = THREE.Vector3, F = DECK.bridge.y, PI = Math.PI, SEAT = new V(0.02, F + 0.832, 8.90), FAR = new V(0, F + 2.1, 11.6), F0 = 7.75, LASTS = 32;
/** From close by, while she makes herself comfortable, and then over the captain's shoulder, for the window */
const NEAR = { yaw: PI + 0.62, pitch: 0.34, dist: 1.75, fov: 46, dip: 0, soft: true }, WIDE = { yaw: PI - 0.29, pitch: 0.20, dist: 2.42, fov: 62, dip: 0 };
const SAY = { watch: 'Captain, the shutters are coming down, and I haven\u2019t touched anything.', captain: ['That\u2019s the pond behind the shipyard, on our last day on Earth.', 'They filmed it for this window, so we\u2019d have some weather.', 'I\u2019d forgotten about it, so leave it on for a while.'] };

export class Keys extends Toy {
  constructor(level) { super(level, 'keys'); this.rain = level.film = new Rain(level); this.exit = 'Get up'; this.stands = true; this.rest = 0; this.line = []; this.known = this.game.noted('keys'); this.told = this.game.noted('keys_told'); this.view = { ...NEAR, look: new V(0, F + 1.0, 8.95) }; this.near = this.view.look.clone(); this.wide = new V(-0.1, F + 0.98, 8.52); }
  get hold() { return (this.quest ||= this.level.toys.find((t) => t.id === 'hold')); }
  /** Nothing starts while the captain counts, or while there is no weight */
  get free() { return !this.hold?.phase && this.level.drift.phase === 'way'; }
  get clicks() { return this.t > 3.3 && (this.rain.want || (this.rain.rests && this.free)) ? 'Press another key' : null; }

  target(p) {
    const R = this.rain; if (p.host || this.rest > 0 || !this.free || Math.abs(p.pos.y - F) > 1.3 || Math.hypot(p.pos.x - SEAT.x, p.pos.z - SEAT.z) > 1.45) return null;
    const dx = SEAT.x - p.pos.x, dz = SEAT.z - p.pos.z, weight = p.pos.z > F0 && dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw) > 0.7 * Math.hypot(dx, dz) ? -1.3 : 0; // whoever stands in front of it and looks at it means the keys, and not the mug that has rolled under the desk
    return R.want ? { pos: SEAT, weight, label: 'Press another key', range: 1.5, act: () => { p.swat(); this.#next(); } } : R.rests ? { pos: SEAT, weight, label: 'Lie down on the keyboard', range: 1.5, act: () => this.sit(p) } : null;
  }
  sit(p) { this.from = p.pos.clone(); this.t = 0; this.open = this.bye = false; this.typed = 0; Object.assign(this.view, NEAR); this.eye = (this.game.rig?.focus || this.near).clone(); this.view.look.copy(this.eye); this.side = Math.cos(p.yaw - PI / 2) >= 0 ? 1 : -1; this.game.hud.hush(); p.attach(this); this.game.audio.jump(); }
  control(dt, p, input, mv) {
    const was = this.t, t = (this.t += dt), u = smooth(0, 0.55, t), A = this.game.audio, S = this.view; if (t < 0.6) { p.pos.lerpVectors(this.from, SEAT, u); p.pos.y += Math.sin(u * PI) * 0.22; p.pose = 'rise'; } else { if (was < 0.6) { p.pos.copy(SEAT); A.land(0.25); } p.pose = t < 1.1 ? 'stand' : t < 9 ? 'loaf' : 'sleep'; } p.yaw = dampAngle(p.yaw, (this.side * PI) / 2, 6, dt); p.model.purr = clamp((t - 9) / 3); p.gaze = this.rain.show > 0.1 && t < 9 ? FAR : null;
    // Every key she lies on writes its letter for as long as she lies on it
    if (t > 0.6 && this.typed < 34 && t > 0.62 + this.typed * 0.07) { this.typed++; A.tick(this.typed % 4 ? 0.5 : 1); this.level.picture.panels.type(this.typed, false); }
    if (was < 3.1 && t >= 3.1) this.#start();
    const k = smooth(3.2, 6.6, t); S.look.lerpVectors(this.near, this.wide, k); if (t < 1.1) { /* up first, and then over the edge of the console, or it would push the view right up to her */ const e = 1 - smooth(0.2, 1.1, t); S.look.x += (this.eye.x - this.near.x) * e; S.look.z += (this.eye.z - this.near.z) * e; S.look.y += (this.eye.y - this.near.y) * (1 - smooth(0, 0.35, t)); } for (const n of ['yaw', 'pitch', 'dist', 'fov']) S[n] = NEAR[n] + (WIDE[n] - NEAR[n]) * k;
    if (this.clicks && input.hit('act')) { this.typed = 0; if (this.rain.want) this.#next(); else this.#start(); } if (mv.mag < 0.2) this.open = true; return !(t > 0.9 && (input.hit('jump') || (this.open && mv.mag > 0.4)));
  }
  released(p) { p.gaze = null; p.model.purr = 0; p.yaw = PI; p.vel.set(0, 1.6, -2.3); this.rest = 1; if (this.t < 3.1) this.level.picture.panels.type(0); }
  #start() { const L = this.level; this.away = false; this.rain.kind(false); this.rain.on(); this.left = 0; this.wide.x = L.crew.captain.f.pos.x * 0.7 - 0.1; L.still = this.mine = true; L.picture.panels.type(34, true); L.sound.card(0.6); this.line = [...(this.known || L.crew.watch.away || L.crew.watch.deck !== 'bridge' ? [] : [[1.6, L.crew.watch, SAY.watch]]), ...(this.told ? [] : SAY.captain.map((t) => [9.5, L.crew.captain, t]))]; this.clock = 0; }
  /** From the ship's computer (computer.js): 0 the stars, 1 rain, 2 snow. That stays for as long as she is on the bridge, but not forever, or the engines would never have their turn */
  shows(k) { const L = this.level, R = this.rain; if (!k) { if (R.want) this.#end(true); return; } R.kind(k > 1); if (R.want) return; R.on(); this.away = true; /* that is not the keyboard, and it gives no points */ this.left = LASTS - 300; this.clock = -300; this.line = []; this.wide.x = L.crew.captain.f.pos.x * 0.7 - 0.1; L.still = this.mine = true; }
  /** Another key: at once new letters on the screen, and the other film, or the window again */
  #next() { const L = this.level; L.sound.card(0.6); L.picture.panels.type(34, true); this.left = Math.min(this.left, 0); this.clock = Math.min(this.clock, 12); this.rain.next(); if (!this.rain.want) this.line = []; }
  #end(key) { if (key) { this.game.audio.tick(1); } this.rain.off(); this.line = []; }

  update(dt) {
    this.rest -= dt; const L = this.level, R = this.rain, p = this.cat, C = L.crew, G = this.game; if (G.state !== 'play') return; R.update(dt); if (R.rests) { if (this.mine) this.#over(); return; }
    // Both of them look up at it
    C.quiet = Math.max(C.quiet, 1.5); const up = R.want && (R.shut > 0.25 || R.show > 0) && !this.hold?.phase; for (const s of [C.captain, C.watch]) { if (up && !s.talks) { s.ahead = FAR; s.gaze = Math.max(s.gaze, 0.3); s.film = true; } else if (s.film) { s.ahead = null; s.film = false; } }
    this.clock += dt; if (C.captain.talks) this.line = []; const k = this.line[0]; if (k && this.clock > k[0] && !G.hud.leave && C.captain.word <= 0 && C.watch.word <= 0 && !C.captain.talks && (k[1] !== C.captain || R.show > 0.7)) { this.line.shift(); k[1].met = true; k[1].said ||= 1; k[1].owes = 0; k[1].say(k[2]); if (!this.line.length) { this.told = true; G.note('keys_told'); } }
    if (R.show > 0.6 && !this.known && !this.away) { this.known = true; G.note('keys'); this.earn(10, 'Some weather for the bridge', p.pos); }
    if (R.show > 0.98) this.left += dt; if (R.want && (this.left > LASTS || this.clock > LASTS + 25 /* the picture has not come, because there is no connection */ || this.hold?.phase || L.drift.phase !== 'way' || where(p.pos.x, p.pos.y + 0.3, p.pos.z, 0.2) !== 'bridge')) this.#end();
  }
  /** The window is a window again */
  #over() { const L = this.level, D = L.drift; this.mine = false; L.picture.panels.type(0); if (this.hold?.phase || this.hold?.calm > 0) return; L.still = false; if (D.phase === 'way') D.t = Math.min(D.t, D.wait - 15); }
  markers() { return this.known ? [] : [this.level.lead(SEAT, 'The keyboard under the big window on the bridge')]; }
}
