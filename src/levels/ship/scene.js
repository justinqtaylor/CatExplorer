import * as THREE from 'three';
import { clamp, damp, dampAngle, wrapAngle } from '../../core/util.js';
import { Toy } from '../toy.js';
import { Telling } from './talk.js';
import { watchers } from './pals.js';

// She walks up to somebody, sits down and listens. A scene is told by a generator: each step gives back a function that is called with every picture until it says true.
// Any step or the space bar, and she is on her way again. What has not been told is told the next time.

const V = THREE.Vector3, v = new V(), w = new V();
export const wait = (secs) => (dt) => (secs -= dt) < 0;

export class Scene extends Toy {
  constructor(level, id) { super(level, id); this.tell = new Telling(level); this.exit = 'Get up'; this.stands = true; this.rest = 0; this.view = { yaw: 0, pitch: 0.2, dist: 3, dip: 0.3, fov: 40, soft: true, look: new V() }; this.shot = { yaw: 0, pitch: 0.2, dist: 3, look: new V() }; }
  get on() { return this.cat.host === this; }
  /** soul: with whom. seat: where she sits. by: places to go round by. watch: where whoever came along with her sits down, and past: the way there. shot: how one looks at it */
  begin(p, soul, tale, { seat, by = [], watch = [], past = watch[0], shot }) {
    const G = this.game, R = G.rig, s = (this.soul = soul); this.t = 0; this.free = this.bye = this.idle = this.sits = this.shows = false; this.now = null; this.base = null; this.airs = false; this.stands = true; this.seat = seat; this.by = by; this.ease = 0; s.talks = s.met = true; s.said ||= 1; s.owes = 0; G.hud.hush(); this.look(shot); const y = this.shot.yaw; this.view.yaw = y + wrapAngle(R.yaw - y); this.view.pitch = R.pitch; this.view.dist = R.dist; this.view.look.copy(p.pos).setY(p.pos.y + 0.5); p.attach(this); if (watch.length) watchers(this.level, watch, past, () => p.host === this); this.tale = tale;
  }
  /** How one looks at it from now on. It moves over there slowly */
  look(o) { const S = this.shot; for (const k of ['yaw', 'pitch', 'dist']) if (o[k] != null) S[k] = o[k]; if (o.at) S.look.copy(o.at); this.ease = 0; }
  say(list, heard, how) { const s = this.soul; let done = false; this.tell.begin([].concat(list), { who: () => s.name, voice: s.P.voice, face: () => this.level.crew.faces[s.who], heard, ...how, end: () => { done = true; } }); return () => done; }
  /** Somebody who is not here talks to her over the intercom */
  over(who, list, heard) { const s = this.level.crew[who]; return this.say(list, heard, { far: true, who: () => `${s.name}, over the intercom`, voice: s.P.voice, face: () => this.level.crew.faces[who] }); }
  /** Several of them talk to each other: [who, what], one after the other */
  talk(list) { const C = this.level.crew; let done = false; this.tell.begin(list.map((k) => k[1]), { who: () => this.soul.name, face: () => C.faces[this.soul.who], heard: (t) => { const s = C[list.find((k) => k[1] === t)[0]], o = this.soul; if (s !== o) { o.word = 0; o.talks = false; s.talks = true; this.soul = s; } this.tell.on.voice = s.P.voice; }, end: () => { done = true; } }); return () => done; }
  /** She decides when it goes on */
  choose(label) { let t = 0; return (dt, input) => { this.idle = (t += dt) > 8; if (input.hit('act')) return !(this.idle = false); if (this.game.state === 'play') this.game.hud.prompt(label); return false; }; }
  /** Is there nothing between two places on the floor, and nobody? */
  #clear(a, b) { const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 0.12), y = this.soul.floor + 0.24; let ok = true; for (let i = 1; i < n && ok; i++) { const k = i / n; this.level.physics.touch(a.x + (b.x - a.x) * k, y, a.z + (b.z - a.z) * k, 0.15, (x, up, z, e, c) => { if (up < 0.7 && c.on) ok = false; }); } return ok; }
  /** On her own feet, and round whatever is in the way. via: places that she has to come past at the end */
  *walk(p, end = this.seat, via = []) {
    const from = p.pos.clone(), by = this.by, way = [], to = via[0] || end; if (!this.#clear(from, to)) { let best = 1e9; const len = (l) => l.reduce((m, q, i) => m + (i ? Math.hypot(q.x - l[i - 1].x, q.z - l[i - 1].z) : 0), 0); for (const a of by) for (const b of [null, ...by]) { const l = b && b !== a ? [from, a, b, to] : [from, a, to]; if (l.every((q, i) => !i || this.#clear(l[i - 1], q)) && len(l) < best) { best = len(l); way.length = 0; way.push(...l.slice(1, -1)); } } } way.push(...via, end); this.sits = false; let speed = 0;
    for (const [i, q] of way.entries()) yield (dt) => { const last = i === way.length - 1, dx = q.x - p.pos.x, dz = q.z - p.pos.z, d = Math.hypot(dx, dz); if (d < (last ? 0.03 : 0.22)) return true; const k = Math.atan2(dx, dz), o = Math.abs(wrapAngle(k - p.yaw)); if (d > 0.08) p.yaw = dampAngle(p.yaw, k, 7, dt); speed = damp(speed, o < 0.8 || d < 0.08 ? Math.min(last ? 1.2 : 1.7, 0.22 + d * 1.8) : 0.15, 8, dt); const m = Math.min(d, speed * dt); p.pos.x += (dx / d) * m; p.pos.z += (dz / d) * m; p.hostSpeed = speed; return false; };
    yield (dt) => { const k = this.#face(p); p.yaw = dampAngle(p.yaw, k, 6, dt); const o = Math.abs(wrapAngle(k - p.yaw)); p.hostSpeed = o > 0.3 ? 0.4 : 0; return o < 0.12; }; this.sits = true;
  }
  /** With a leap to a place that is higher or lower than the floor: onto a lap, onto a desk. There she stays until she gets up. yaw: which way she looks when she lands */
  *leap(p, to, { secs = 0.5, up = 0.22, yaw } = {}) {
    const from = p.pos.clone(), A = this.game.audio; let t = 0; if (yaw == null) yaw = Math.atan2(to.x - from.x, to.z - from.z); this.sits = false; yield (dt) => { p.yaw = dampAngle(p.yaw, Math.atan2(to.x - from.x, to.z - from.z), 9, dt); return (t += dt) > 0.3; }; t = 0; this.airs = true; this.base = to.y; A.jump();
    yield (dt) => { const u = Math.min(1, (t += dt) / secs); p.pos.lerpVectors(from, to, u); p.pos.y += Math.sin(u * Math.PI) * (up + Math.max(0, to.y - from.y) * 0.25); p.yaw = dampAngle(p.yaw, yaw, 7, dt); return u >= 1; }; this.airs = false; p.pos.copy(to); A.land(0.2); this.toward = yaw; this.sits = true;
  }
  #face(p) { if (this.toward != null) return this.toward; const q = this.soul.f.pos; return Math.atan2(q.x - p.pos.x, q.z - p.pos.z); }
  /** What she looks at: whoever talks to her, unless there is something else (`eyes`). toward: which way she sits, if it is not toward them. posed: how, if she does not sit. picks: W A S D choose something, and only the space bar gets her up */
  control(dt, p, input, mv) { const on = this.#goes(dt, p, input, mv); if (!on && this.base != null) this.hops?.(p); return on; }
  #goes(dt, p, input, mv) {
    const T = this.tell, s = this.soul, quiz = !!T.on?.quiz || this.picks; this.t += dt; p.hostSpeed = 0; p.pos.y = damp(p.pos.y, this.base ?? s.floor, 14, dt); T.update(dt, input); s.word = T.on?.far ? 0 : T.word; s.gaze = Math.max(s.gaze, 0.5); if (T.on && input.hit('act')) T.click();
    if (!this.now || this.now(dt, input)) { const k = this.tale.next(); if (k.done || this.bye) return false; this.now = k.value; }
    if (this.sits) p.yaw = dampAngle(p.yaw, this.#face(p), 6, dt); p.pose = this.airs ? 'rise' : p.hostSpeed > 0.05 ? 'walk' : this.sits ? this.posed || 'sit' : 'stand'; p.gaze ||= new V(); if (this.eyes) p.gaze.copy(this.eyes); else p.gaze.copy(s.eyes).setY(p.gaze.y - 0.12);
    const S = this.view, W = this.shot, L = S.look, r = (this.ease = damp(this.ease, 1.9, 1, dt)); L.x = damp(L.x, W.look.x, r, dt); L.y = damp(L.y, W.look.y, r, dt); L.z = damp(L.z, W.look.z, r, dt); S.yaw = dampAngle(S.yaw, W.yaw, r, dt); S.pitch = damp(S.pitch, W.pitch, r, dt); S.dist = damp(S.dist, W.dist, r, dt);
    // The key that brought her here has to be let go first, and so has the one she has just chosen an answer with
    if (this.chose && !quiz) this.free = false; this.chose = quiz; if (mv.mag < 0.2) this.free = true; return !(this.t > 0.5 && (input.hit('jump') || (this.free && mv.mag > 0.4 && (!quiz || (!this.picks && Math.abs(input.move.x) > 0.5 && Math.abs(input.move.y) < 0.5)))));
  }
  released(p) { const s = this.soul; this.tell.stop(); this.tale = this.now = this.eyes = this.toward = this.posed = this.base = null; this.airs = false; this.picks = false; p.gaze = null; p.hostSpeed = 0; p.vel.set(0, 0, 0); s.talks = false; s.word = 0; this.rest = 0.8; this.sits = false; this.level.crew.hold = false; this.left?.(p); }
  update(dt) { this.rest -= dt; }
}
