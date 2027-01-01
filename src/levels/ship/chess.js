import * as THREE from 'three';
import { dampAngle, smooth } from '../../core/util.js';
import { Glow } from '../beach/glow.js';
import { Toy } from '../toy.js';
import { place } from './furnish.js';
import { LINES } from './words.js';
import { Telling } from './talk.js';

// The game of chess that somebody left in March. She sits down on the free stool and pushes a man, the woman on the other side answers, four times. It goes on from where it was whenever she comes back, and when it is over it is over.
// Whoever plays it may know nothing about chess: the piece that is next glows, the square it goes to is marked, and the prompt says that it is her move. When it is not, the woman says so.

const V = THREE.Vector3, v = new V(), SQ = 0.052, BASE = 0.7345, MID = [-1, 8.4, 0.1];
/** The men that are moved: [piece, file, rank]. The light ones are hers */
const MEN = { pawn: ['pawn', 3, 3], rook: ['rook', 0, 0], bishop: ['bishop', 2, 2], black: ['bishopd', 5, 5], side: ['pawnd', 1, 6], mid: ['pawnd', 4, 4], last: ['pawnd', 0, 6], king: ['kingd', 4, 7], white: ['king', 4, 0] };
const GAME = [
  { man: 'pawn', to: [3, 4], label: 'Your move: push the pawn', answer: 'black', goes: [6, 4], says: 'That\u2019s not a bad move, and now it\u2019s my turn.' },
  { man: 'rook', to: [0, 4], label: 'Your move: push the rook', answer: 'side', goes: [1, 5], says: 'All the way up the side? Nobody\u2019s ever tried that on me. My turn.' },
  { man: 'bishop', to: [4, 4], takes: 'mid', label: 'Your move: take her pawn with the bishop', answer: 'black', goes: [7, 3], says: 'And there goes my pawn, so now it\u2019s my turn.' },
  { man: 'black', off: true, label: 'Your move: push her bishop off the table', says: 'That\u2019s against the rules.', end: 'I\u2019ve wanted to do that since March. So that\u2019s the end of the game, and thank you, it was a good one.', late: 'Matti would\u2019ve laughed at that. So that\u2019s the end of the game, and thank you.' },
];
/** A square, and how high above it, out in the world */
const spot = ([i, j], out, up = 0) => { const p = place([MID[0], MID[1] + (j - 3.5) * SQ, MID[2] + (i - 3.5) * SQ], 'commons', BASE + up); return out.set(p.x, p.y, p.z); };

export class Chess extends Toy {
  constructor(level) {
    super(level, 'chess'); this.tell = new Telling(level); const G = this.game, q = place([-1, 7.73, 0.1], 'commons', 0.45), l = place([-1, 7.92, 0.1], 'commons', 0.585), c = place([-1, 8.42, 0.1], 'commons', 0.62); this.soul = level.crew.chess; this.seat = new V(q.x, q.y, q.z); this.lean = new V(l.x, l.y, l.z); this.yaw = q.yaw; this.exit = 'Hop down'; this.view = { yaw: q.yaw + Math.PI + 1.3, pitch: 0.58, dist: 1.55, dip: 0.3, fov: 40, look: new V(c.x, c.y, c.z) }; this.rest = 0; this.n = [1, 2, 3, 4].filter((k) => G.noted('chess' + k)).length;
    this.men = Object.fromEntries(Object.entries(MEN).map(([k, [piece, ...at]]) => { const m = level.picture.piece(piece, 'commons'); m.matrixAutoUpdate = true; spot(at, m.position); level.scene.add(m); return [k, { m, at }]; })); GAME.slice(0, this.n).forEach((g) => { if (g.to) this.#set(g.man, g.to); if (g.takes) this.#taken(g.takes); if (g.answer) this.#set(g.answer, g.goes); if (g.off) this.#taken(g.man); }); this.glow = new Glow(level.scene, undefined, { r: 0.055, least: 0.016 }); this.hand = new V(); this.step = null; const sq = (this.square = new THREE.Mesh(new THREE.PlaneGeometry(SQ * 0.96, SQ * 0.96).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffa312, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }))); sq.rotation.y = this.yaw; sq.visible = false; level.scene.add(sq); this.nut = level.picture.piece('nut', 'commons'); this.nut.matrixAutoUpdate = true; this.nut.rotation.y = 0.4; level.scene.add(this.nut); this.king();
  }
  /** Whoever began this game has taken his king along. A nut stands there until it is back, and then it lies beside the board */
  king() { const G = this.game, back = G.noted('o_king'); this.men.white.m.visible = back || !G.noted('fare2'); this.nut.visible = G.noted('farewell'); spot(back ? [-2.5, 1.4] : MEN.white.slice(1), this.nut.position, back ? -0.0145 : 0); this.#ends(); }
  /** Once it is over, nobody says any more that the seat is free */
  #ends() { const s = this.soul; if (this.n > 3 && !s.late) s.late = { more: LINES.chess.over, float: LINES.chess.float }; }
  #set(k, at) { this.men[k].at = at; spot(at, this.men[k].m.position); }
  /** Off the board, on the table beside it */
  #taken(k) { this.men[k].at = null; spot([k === 'mid' ? -2.2 : -2.8, k === 'mid' ? 4.6 : 5.6], this.men[k].m.position, -0.0145); }
  target(p) { const s = this.seat, d = Math.hypot(s.x - p.pos.x, s.z - p.pos.z); if (p.host || this.level.farewell?.on || this.n > 3 || this.rest > 0 || this.level.drift.floating || Math.abs(p.pos.y - s.y) > 1.3 || d > 1.5) return null; return { pos: s, label: this.n ? 'Hop onto the stool and go on with the game of chess' : 'Hop onto the free stool and play chess', range: 1.5, act: () => this.sit(p) }; }
  sit(p) { this.from = p.pos.clone(); this.t = 0; this.up = 0; this.step = null; this.greeted = false; this.over = 0; this.soul.talks = true; this.game.hud.hush(); p.attach(this); this.game.audio.jump(); }
  /** What the woman says stays until it is clicked away, and until then nothing goes on */
  #says(list, end) { this.tell.begin(list, { who: () => this.soul.name, voice: this.soul.P.voice, face: () => this.level.crew.faces.chess, last: 'Continue', end }); }
  /** What she pushes, and then what the other side does. All of it on one clock, which stands still while somebody is talking */
  #push(p) { const g = GAME[this.n], o = this.men[g.man]; this.step = { g, t: 0, hit: false, from: o.m.position.clone(), to: g.off ? spot([9.1, 3.1], new V(), -0.0145) : spot(g.to, new V()) }; p.swat(); }
  #play(dt) {
    const S = this.step, { g } = S, was = S.t, L = this.level, G = this.game, t = this.tell.on ? S.t : (S.t += dt), at = (x) => was < x && t >= x, m = this.men[g.man].m, u = smooth(0.16, g.off ? 0.42 : 0.6, t); if (at(0.16)) G.audio.hiss({ f0: 900, f1: 520, t: 0.22, g: 0.05, q: 1.1 });
    if (u < 1 || !S.there) { m.position.lerpVectors(S.from, S.to, g.off ? Math.min(1, (t - 0.16) / 0.26 > 0 ? (t - 0.16) / 0.26 : 0) : u); if (g.takes) { const k = this.men[g.takes].m, w = smooth(0.42, 0.75, t); if (w > 0) { spot([4 - 6.2 * w, 4 + 0.6 * w], k.position, Math.sin(w * Math.PI) * 0.09 - 0.0145 * w); k.rotation.z = Math.sin(w * Math.PI) * 1.2; } } if (u >= 1) { S.there = true; if (g.off) this.#drop(m); else { this.#set(g.man, g.to); G.audio.tick(0.7); } } }
    if (at(0.85)) this.#counts(S); if (at(g.off ? 1.0 : 0.9)) this.soul.awe = Math.max(this.soul.awe, 0.7);
    if (at(1.5)) this.#says(g.answer ? [g.says] : [g.says, this.level.crew.grave ? g.late : g.end], g.answer ? null : () => { this.step = null; this.over = 0.01; }); if (!g.answer) return;
    // Her answer: the hand goes over, takes the man by its head, and puts it down where it belongs
    const h0 = 1.6, o = this.men[g.answer]; if (t < h0) return; const w = t - h0, a = spot(o.was || o.at, v.set(0, 0, 0)), k = smooth(0.95, 1.75, w); S.a ||= a.clone(); S.b ||= spot(g.goes, new V()); this.hand.lerpVectors(S.a, S.b, k); const lift = Math.sin(k * Math.PI) * 0.055; if (w > 0.95 && w < 1.8) o.m.position.copy(this.hand).setY(this.hand.y + lift); this.hand.y += 0.055 + lift + 0.10 * (1 - smooth(0.45, 0.9, w)) + 0.10 * smooth(1.85, 2.2, w); this.soul.moves = w < 2.3 ? this.hand : null; if (was - h0 < 1.8 && w >= 1.8) { this.#set(g.answer, g.goes); G.audio.tick(0.8); } if (w > 2.5) { this.step = null; this.soul.moves = null; }
  }
  /** The move is made */
  #counts(S) { const k = S.g.takes; if (S.hit) return; S.hit = true; if (k) { this.#taken(k); this.men[k].m.rotation.z = 0; } this.n++; this.game.note('chess' + this.n); this.#ends(); this.earn(4, ['Her first move', 'All the way up', 'One pawn less for her', 'Off the table'][this.n - 1], S.to); }
  /** Over the edge of the table and onto the floor. There it is one of the loose things */
  #drop(m) { const L = this.level, h = 0.052, g = new THREE.Group(), a = this.yaw; g.position.copy(m.position).setY(m.position.y + h / 2); m.position.set(0, -h / 2, 0); g.add(m); L.scene.add(g); const o = L.loose.add(g, { h: [0.017, h / 2, 0.017], foot: [1250, 0.05], ways: [0, 2] }); o.still = false; o.v.set(Math.cos(a) * 1.5, 0.7, -Math.sin(a) * 1.5); o.w.set(3, 1, -5); }
  control(dt, p, input, mv) {
    const was = this.t, t = (this.t += dt), u = smooth(0, 0.5, t), S = this.step, push = S ? smooth(0, 0.14, S.t) * smooth(1.1, 0.75, S.t) : 0, G = this.game; p.yaw = dampAngle(p.yaw, this.yaw, 8, dt); this.soul.gaze = S && S.t < 1.4 ? 1 : this.soul.moves ? -1 : 0.6;
    if (t < 0.6) { p.pos.lerpVectors(this.from, this.seat, u); p.pos.y += Math.sin(u * Math.PI) * 0.2; p.pose = 'rise'; } else { if (was < 0.6) G.audio.land(0.35); p.pos.lerpVectors(this.seat, this.lean, push); this.stands = push > 0.6; p.pose = push > 0.15 ? 'stand' : t < 0.8 ? 'stand' : 'sit'; }
    if (!this.greeted && t > 1.0) { this.greeted = true; this.soul.met = true; this.soul.owes = 0; G.note('cr_chess'); const first = !this.soul.said; this.soul.said ||= 1; this.#says([this.nut.visible && this.men.white.m.visible === false && !G.noted('nut') ? (G.note('nut'), 'The white king\u2019s gone. I\u2019ve put a metal nut in its place until it turns up.') : this.n ? 'There you are. I haven\u2019t touched anything, and it\u2019s your move.' : this.level.crew.grave ? 'Sit down, I\u2019m glad somebody\u2019s sitting there. It\u2019s your move.' : first ? 'A cat at my chessboard? Well, why not, it\u2019s your move.' : 'Nobody\u2019s sat there since March, so it\u2019s your move.']); }
    const T = this.tell, talks = !!T.on; T.update(dt); this.soul.word = T.word; if (talks) this.soul.gaze = 1; if (talks && input.hit('act')) T.click(); if (this.step) this.#play(dt); const free = this.greeted && !this.step && !talks && !T.on && this.n < 4 && !this.over; this.ready = free; this.idle = free ? (this.idle || 0) + dt : 0; if (free) { if (!this.n && !this.told) { this.told = true; G.hud.hint('The glowing piece is next, and it goes to the marked square', 6); } if (G.state === 'play') G.hud.prompt(GAME[this.n].label); (p.gaze ||= new V()).copy(this.men[GAME[this.n].man].m.position); if (input.hit('act')) this.#push(p); } else if (this.step) (p.gaze ||= new V()).copy(this.soul.moves || this.men[this.step.g.man].m.position.clone().setY(this.seat.y + 0.3)); else p.gaze = null;
    if ((this.over && (this.over += dt) > 0.8) || (t > 0.8 && push < 0.05 && (input.hit('jump') || mv.mag > 0.4))) { const a = this.yaw + Math.PI + 0.5; p.vel.set(Math.sin(a) * 2, 2.2, Math.cos(a) * 2); return false; } return true;
  }
  /** Whatever was under way is finished without her. If the man was not yet where it goes, it is back where it was */
  released(p) { this.tell.stop(); const S = this.step, s = this.soul; s.word = 0; if (S) { const g = S.g; if (S.there) { this.#counts(S); if (g.answer) this.#set(g.answer, g.goes); } else { this.men[g.man].m.position.copy(S.from); if (g.takes) { this.#set(g.takes, MEN[g.takes].slice(1)); this.men[g.takes].m.rotation.z = 0; } } this.step = null; } p.gaze = null; s.moves = null; s.talks = false; s.gaze = 2; this.stands = this.ready = false; this.rest = 1.2; }
  update(dt) { this.rest -= dt; const o = GAME[this.n], on = this.ready && this.cat.host === this; const sq = this.square, g = on && o?.to; sq.material.opacity += ((g ? 0.9 : 0) - sq.material.opacity) * Math.min(1, dt * 6); if (g) spot(o.to, sq.position, 0.0012); sq.visible = sq.material.opacity > 0.01; this.glow.at(o ? v.copy(this.men[o.man].m.position).setY(this.men[o.man].m.position.y + 0.03) : v.set(0, 0, 0), on && !!o, dt); if (!on) this.ready = false; }
  markers() { return this.n > 3 ? [] : [this.level.lead(this.seat, 'The free stool at the chessboard')]; }
}
