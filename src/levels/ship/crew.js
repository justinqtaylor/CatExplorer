import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth, wrapAngle } from '../../core/util.js';
import { Figure, fetchFigure } from './figure.js';
import { DECK, LIVE, STEP, deckAt, level as floorAt } from './plan.js';
import { place } from './furnish.js';
import { LATE, LINES, PALS, PALS_LATE, TOLD } from './words.js';
import { cameos } from './cameos.js';
import { RAIL as LAMPS } from './light.js';
import { Dark } from './dark.js';
import { work } from './matti.js';
import { Pot } from './pot.js';
import { Hair, tuck, gather } from './hair.js';

// Who is on board: ten in the commons, two in the hold and two on the bridge. Everybody has a place and something to do there, and two of them walk about. What they say is in words.js, how a body moves in figure.js.
// None of them has seen an animal for eleven years. So whoever sees her for the first time stops, looks for a long time, and says one sentence. After that they look up now and then, and sometimes say something.
// While the engines rest everybody holds on: toes under a loop, a hand on an edge. Only the child lets go, because she was born here, and the two who walk pull themselves along the rail under the ceiling.

const V3 = THREE.Vector3, Q4 = THREE.Quaternion, v = (x, y, z) => new V3(x, y, z), a = v(), b = v(), c = v(), q = new Q4(), E = new THREE.Euler(), PI = Math.PI;
const turn = (x, y, z) => new Q4().setFromEuler(new THREE.Euler(x, y, z)), LEAN = v(), N1 = v(), N2 = v(), N3 = v(), W4 = new Q4(), polar = (deg, r) => { const w = (deg * PI) / 180; return v(Math.sin(w) * r, 0, Math.cos(w) * r); };

/** Where everybody is: `on` is [side, how far from the middle, how far along], `out`: looks toward the hull. `sit`: how high the seat is. `glass`: sees in the big window what is behind. `turned`: turns round for the picture. `voice` in hertz */
const PLACE = {
  renzo: { deck: 'commons', on: [-2, 10.5, 0.5], do: 'rest', voice: 104 }, juno: { deck: 'commons', on: [-1, 4.1, 0.52], out: true, sit: 0, do: 'chair', voice: 262 },
  table1: { deck: 'commons', on: [1, 7.86, -0.36], out: true, sit: 0.45, do: 'table', voice: 118 }, table2: { deck: 'commons', on: [1, 9.44, 0.12], sit: 0.45, do: 'table2', voice: 205 }, cup: { deck: 'commons', on: [2, 9.39, 1.0], sit: 0.45, do: 'table', voice: 96 },
  sofa: { deck: 'commons', on: [0, 10.62, -1.95], turn: PI / 2, sit: 0.37, do: 'ease', voice: 196 }, chess: { deck: 'commons', on: [-1, 9.12, 0.1], sit: 0.45, do: 'muse', voice: 212 },
  matti: { deck: 'commons', on: [0, 6.8244, 0.0907], turn: 1.7802, sit: 0, do: 'chair', voice: 132, turned: true },
  walk1: { deck: 'commons', do: 'rest', voice: 126, walks: true }, walk2: { deck: 'commons', do: 'idle', voice: 184, walks: true },
  captain: { deck: 'bridge', on: [0, 6.75, 0], out: true, sit: 0.53, do: 'ease', voice: 172, glass: (crew) => crew.watch.said }, watch: { deck: 'bridge', on: [0, 7.47, -2.16], turn: (-48 * PI) / 180, sit: 0.51, do: 'table', voice: 122, glass: () => true },
  bench: { deck: 'hold', on: [-1, 11.28, 1.15], out: true, do: 'rest', voice: 110 }, rack: { deck: 'hold', on: [0, 10.86, 1.05], out: true, do: 'rest', voice: 220 },
};
/** The two rounds: from one place to another and back, round the shaft. [degrees, how far from the middle]; `ring` are the two corners between which the rail under the ceiling is near */
const RING = 5.45, ROUND = {
  walk1: { ends: [{ on: [2, 11.6, 0.55], reach: [0.12, 1.42, 0.5], hold: 1.34 }, { on: [-2, 11.42, 2.15], reach: [0.1, 0.9, 0.5] }], by: [[52, 10.9], [45.3, 10.2], [45.3, 7.4], [43, RING], [-43, RING], [-45, 7.4], [-46, 10.2]] },
  walk2: { ends: [{ on: [1, 11.62, 0.75], reach: [-0.12, 1.02, 0.5] }, { on: [-1, 11.5, 0.95], reach: [0.12, 1.3, 0.5], hold: 0.95 }], by: [[41, 10.9], [45.3, 10.2], [45.3, 7.4], [43, RING], [-43, RING], [-45, 7.4], [-44, 10.2], [-37, 11.0]] },
};
const RAIL = { d: 6.4, y: 2.86 };

/** How a right hand with a pencil lies on a page (see `scribe`): where the fingers point and where the back of the hand does */
export const onPage = (out, to, lift = 0) => { LEAN.set(0.6, 0.7, 0.2 - lift).normalize(); N1.set(...out).normalize(); N2.set(...to).addScaledVector(N1, -N1.dot(N2.set(...to))).normalize(); N3.set(0, 0, 1).addScaledVector(LEAN, -LEAN.z).normalize(); q.setFromRotationMatrix(M.makeBasis(a.crossVectors(N1, N2), N1, N2)); W4.setFromRotationMatrix(M.makeBasis(a.crossVectors(LEAN, N3), LEAN, N3)).invert(); q.multiply(W4); const z = N2.set(0, 0, 1).applyQuaternion(q).toArray(), y = N1.set(0, 1, 0).applyQuaternion(q).toArray(); return [z, y]; };
/** A way through the room: points every few centimeters, with the corners rounded */
class Way {
  constructor(list) {
    const pts = []; list.forEach((p, i) => { if (!i) return void pts.push(p); const o = list[i - 1], r0 = Math.hypot(o.x, o.z), r1 = Math.hypot(p.x, p.z), arc = Math.abs(r0 - RING) < 0.1 && Math.abs(r1 - RING) < 0.1; if (!arc) return void pts.push(p); const w0 = Math.atan2(o.x, o.z), w1 = Math.atan2(p.x, p.z); for (let k = 1; k <= 16; k++) { const w = w0 + ((w1 - w0) * k) / 16; pts.push(v(Math.sin(w) * RING, 0, Math.cos(w) * RING)); } });
    let P = [pts[0]]; for (let i = 1; i < pts.length; i++) { const d = pts[i].distanceTo(pts[i - 1]), n = Math.max(1, Math.round(d / 0.12)); for (let k = 1; k <= n; k++) P.push(pts[i - 1].clone().lerp(pts[i], k / n)); }
    for (let j = 0; j < 26; j++) P = P.map((p, i) => (i && i < P.length - 1 ? P[i - 1].clone().add(P[i + 1]).multiplyScalar(0.25).addScaledVector(p, 0.5) : p)); this.P = P; this.S = [0]; for (let i = 1; i < P.length; i++) this.S.push(this.S[i - 1] + P[i].distanceTo(P[i - 1])); this.length = this.S.at(-1);
    const near = P.map((p, i) => [Math.abs(Math.hypot(p.x, p.z) - RING) < 0.22, this.S[i]]).filter((k) => k[0]); this.ring = [near[0][1] + 0.5, near.at(-1)[1] - 0.5];
  }
  at(s, out) { const S = this.S; let i = 1; while (i < S.length - 1 && S[i] < s) i++; return out.lerpVectors(this.P[i - 1], this.P[i], clamp((s - S[i - 1]) / (S[i] - S[i - 1]))); }
}

class Soul {
  constructor(crew, who) {
    const P = PLACE[who], level = crew.level; Object.assign(this, { crew, level, who, P, deck: P.deck, t: Math.random() * 20, gaze: 0, awe: 0, next: 3 + Math.random() * 5, seen: 0, word: 0, k: 0, float: 0, said: 0, own: v(), ph: Math.random() * 6 }); this.said = +level.game.noted('cr_' + who); /* what has been said once is not said again after a reload */ this.met = !!this.said || level.game.noted('saw_' + who);
    const f = (this.f = new Figure(who)); this.floor = DECK[P.deck].y; if (P.on) { const at = place(P.on, P.deck); f.pos.set(at.x, at.y, at.z); f.yaw = at.yaw + (P.turn ?? (P.out ? 0 : PI)); } if (P.sit != null) f.sit = P.sit; f.glad = 0.12; this.home = { pos: f.pos.clone(), yaw: f.yaw }; level.scene.add(f.group); f.play(P.do, true);
    const h = P.sit != null ? P.sit + 0.9 : f.S.tall - 0.05; this.wall = level.physics.addCylinder({ x: f.pos.x, z: f.pos.z, r: P.sit != null ? 0.17 : 0.21, bottom: this.floor + (P.sit ? P.sit : 0), top: this.floor + h, tag: 'nocam', moves: true });
  }
  get eyes() { return this.f.joint('Head', a).setY(a.y + 0.09); }
  /** Something small that this one uses: a piece of the ship's own things. stays: it lies somewhere and is not in a hand */
  thing(name, stays) { const o = this.level.picture.piece(name, this.deck, stays ? undefined : this.f.S.solid); o.matrixAutoUpdate = true; return o; }
  /** A hand goes to a place. at: the wrist; z: along the fingers; y: the back of the hand */
  hand(s, at, z, y, curl, pole) { const A = (this['A' + s] ||= { at: v(), z: v(), y: v() }); A.at.copy(at); A.z.set(...z); A.y.set(...y); A.pole = pole; A.quick = this.fast; this.f.arms[s] = A; if (curl) this.f.curl[s] = curl; }
  /** The pencil writes at `at`, on a page that faces `out`, and the fingers point to `to` on it. The side of the hand lies on the page then, and the pencil leans back over the thumb. lift: how far the wrist comes off the page */
  scribe(at, out, to, pole, lift = 0) { const [z, y] = onPage(out, to, lift); this.tip('R', at, z, y, this.f.nib, null, pole); }
  /** A hand goes where the tip of what it holds has to be */
  tip(s, at, z, y, off, curl, pole) { const x = b.set(...y).cross(c.set(...z)).normalize(), Y = a.crossVectors(c.normalize(), x); q.setFromRotationMatrix(M.makeBasis(x, Y, c)); this.hand(s, G.copy(at).sub(H.copy(off).applyQuaternion(q)), z, y, curl, pole); }
  let(s) { delete this.f.arms[s]; this.f.curl[s] = [0.35, 0.3, 0.3]; }
  foot(s, x, y, z, up = 0) { const A = (this['F' + s] ||= { at: v(), z: v(), y: v() }); A.at.set(x, y, z); A.z.set(0, -up, 1); A.y.set(0, 1, up); this.f.legs[s] = A; }
  feet(on) { if (!on) { delete this.f.legs.L; delete this.f.legs.R; } }
  /** Held by the edge of something in front: x along it, y its height, z how far away it is */
  edge(s, x, y, z) { this.hand(s, G.set(x, y + 0.028, z - 0.055), [s === 'L' ? -0.12 : 0.12, -0.12, 1], [0, 1, 0.12], [0.42, 0.75, 0.2]); }
  say(text) { const G = this.level.game, t = Math.max(1.4, G.audio.murmur(text, this.P.voice, true)); this.word = G.audio.ctx ? t : 2; G.hud.say(this.name, text, this.word + 2.4, { portrait: this.crew.faces[this.who] }); return this.word; }
  get name() { return this.called || (LINES[this.who].name && this.level.game.noted('met_' + this.who) ? LINES[this.who].name : LINES[this.who].who); }

  /** She is seen, or not */
  #heed(dt) {
    const { level, crew, f } = this, p = level.cat, play = level.game.state === 'play'; a.copy(p.pos).setY(p.pos.y + 0.3); const d = f.pos.distanceTo(p.pos), same = deckAt(p.pos.y + 0.3).key === this.deck && Math.hypot(p.pos.x, p.pos.z) > 3.6, w = Math.atan2(p.pos.x - f.pos.x, p.pos.z - f.pos.z), ahead = Math.cos(w - f.yaw), sees = same && d < 6.2 && (ahead > -0.05 || d < 1.1 || this.P.glass?.(crew)); this.near = same ? d : 99; this.awe = Math.max(0, this.awe - dt / 6); this.gaze -= dt;
    if (!play) return; if (!this.met) { if (sees && d < 5) this.seen += dt * (d < 3 ? 1.6 : 1); if (this.seen > 0.7) { this.met = true; level.game.note('saw_' + this.who); this.gaze = 6.5; this.awe = 1; } } /* they stare, and nobody says a word before she comes up to them (chat.js) */
    else if ((this.next -= dt) < 0) { this.next = 8 + Math.random() * 12; if (sees && d < 5) { this.gaze = 1.6 + Math.random() * 2.4; } }
    if (d < 1.5 && sees && this.gaze < 0.3 && Math.random() < dt * 0.35) this.gaze = 1.5;
  }
  look(at) { this.f.look = at; }
  /** To another place, while nobody looks. role: what this one does there instead of the usual */
  put(x, z, yaw, deck, role = null) { const { f, wall: w } = this; this.deck = deck; this.floor = DECK[deck].y; f.pos.set(x, this.floor, z); f.yaw = yaw; this.home = { pos: f.pos.clone(), yaw }; this.role = role; this.spin = this.turns = this.step = 0; f.done = false; this.level.physics.move(w, x, z); w.b0 = w.b1 = this.floor + (f.sit || 0); w.t0 = w.t1 = this.floor + (f.sit != null ? f.sit + 0.9 : f.S.tall - 0.05); }
  /** Not there at all */
  leave(on = true) { this.away = on; this.wall.on = !on; this.f.group.visible = false; this.word = 0; this.near = 99; }
  update(dt) {
    const { f, level } = this, D = level.drift, g = D.weight; this.t += dt; this.#heed(dt); this.word = Math.max(0, this.word - dt); this.k = 1 - g; this.float = damp(this.float, D.phase === 'drift' ? 1 : 0, D.phase === 'drift' ? 0.9 : 3.2, dt) * (D.floating ? 1 : 0.94); if (this.float < 0.002) this.float = 0;
    f.talk = damp(f.talk, this.word > 0.25 ? 1 : 0, 9, dt); f.wonder = damp(f.wonder || 0, this.mood ? this.mood[1] : this.awe > 0.25 ? 0.55 : 0, 5, dt); f.gape = damp(f.gape || 0, this.awe > 0.6 ? 0.10 : 0, 4, dt); f.glad = this.crew.grave ? 0 : this.talks || this.word > 0 ? 0.85 : this.awe > 0 && this.awe < 0.75 ? 0.8 : this.gaze > 0 ? 0.55 : 0.15; if (this.mood) f.glad = this.mood[0]; const p = level.cat; this.cat ||= v(); const o = this.other > 0 ? ((this.other -= dt), this.pal) : p; this.cat.set(o.pos.x, o.pos.y + (o === p ? 0.3 : 0.2), o.pos.z); f.look = this.heeds || ((this.gaze > 0 || this.word > 0) && !this.shy ? this.cat : this.sees || null); /* heeds: whom these words are for. sees: where everybody looks just now, see farewell.js */
    const n = this.float, t = this.t * 0.6 + this.ph; f.free = n; f.tip.setFromEuler(E.set(Math.sin(t) * 0.05 * n - 0.2 * Math.sin(Math.min(1, (this.jolt || 0) * 1.3) * 3.14) /* a start, see sheet.js */, Math.sin(t * 0.7 + 1) * 0.04 * n, Math.sin(t * 0.83 + 2) * 0.06 * n)); f.rise = 0; (this.role || DO[this.who])(this, dt, n, f); if (this.P.on) this.wall.b0 = this.wall.b1 = this.floor + (this.P.sit || 0) + f.rise * 0.8;
  }
}
/** How a mug stands in a right hand: upright, with its handle to the front */
const GRIP = turn(0, 0, -PI / 2).multiply(turn(0, -PI / 2, 0));
const M = new THREE.Matrix4(), G = v(), H = v(), T = v(), W = v();
/** Between two places, softly */
const mix = (p, r, u, out) => out.lerpVectors(p, r, u * u * (3 - 2 * u));

/** Turns a body by d, or as much of it as it gets done now: it sets off softly, slows down in time, and the shoulders go ahead of the feet. Those step over by themselves (figure.js) */
export function turns(s, f, d, dt, most = 1.9, go = true) { const m = Math.abs(d); s.spin = damp(s.spin || 0, go ? Math.sign(d) * Math.min(most, 0.16 + m * 2.0) : 0, 5, dt); f.yaw += Math.abs(s.spin * dt) > m && Math.sign(s.spin) === Math.sign(d) ? ((s.spin = 0), d) : s.spin * dt; f.lead = go && m > 0.06 ? clamp(d * 0.4, -0.55, 0.55) : 0; }
/** Whoever stands at work turns round to her with a few small steps (`turns`: for how many seconds), and afterwards back to the work. True as long as the work has to wait */
export function aside(s, dt, n, f) {
  s.turns = n > 0.02 || !(s.turns > 0) ? 0 : s.turns - dt; const p = s.level.cat.pos, on = s.turns > 0, d = wrapAngle((on ? Math.atan2(p.x - f.pos.x, p.z - f.pos.z) : s.home.yaw) - f.yaw), m = Math.abs(d); if (!on && m < 0.02) { if (s.spin) { s.spin = 0; f.lead = 0; f.yaw = s.home.yaw; f.play('rest'); } return false; }
  s.go = on ? (s.go ? m > 0.12 : m > 0.75) : m > 0.02; turns(s, f, d, dt, 1.9, s.go); s.spin ||= 1e-6; f.play('rest'); s.way = 0; f.bow = 0; s.let('L'); s.let('R'); stand(s, n, f); return on || m > 0.3;
}
/** What each of them does. n: how much of the body floats, 0 to 1 */
export const DO = {
  // Two who eat, opposite each other
  table1(s, dt, n, f) {
    if (!s.bowl) { s.bowl = s.thing('bowl', true); s.bowl.position.copy(f.world(v(-0.05, 0.775, 0.5))); s.level.scene.add(s.bowl); s.spoon = f.hold('R', s.thing('spoon'), v(0.012, -0.012, 0.115), turn(0.25, 0.75, 0)); s.u = 0; s.off = v(0, 0, 0.075).applyQuaternion(turn(0.25, 0.75, 0)).add(v(0.012, -0.012, 0.115)); }
    f.rise = 0.07 * n + Math.sin(s.t * 0.7) * 0.012 * n; f.bow = 0.16 * (1 - n * 0.6); const busy = s.gaze > 0 || s.word > 0 || s.crew.grave; s.u += busy && s.u < 0.02 ? 0 : dt / 6.4; if (s.u >= 1) s.u = 0; const u = s.u, dip = W.set(-0.05, 0.785, 0.5), up = f.mouth(T).add(G.set(0, 0.004, 0.035)); // one spoonful takes six seconds
    const at = mix(dip, up, clamp(u < 0.5 ? (u - 0.16) / 0.16 : (0.58 - u) / 0.14), c).clone(); s.fast = false; s.tip('R', at, [0.62, -0.10 + 0.2 * smooth(0.2, 0.32, u), 0.8], [0.15, 1, 0.2], s.off, [0.62, 0.8, 0.1], P1); f.bite = u > 0.46 && u < 0.92; f.gape = Math.max(f.gape, u > 0.31 && u < 0.42 ? 0.16 : 0);
    if (n > 0.3) s.edge('L', 0.24, 0.74, 0.36); else s.hand('L', G.set(0.2, 0.772, 0.36), [-0.62, 0, 0.8], [0, 1, 0], [0.16, 0.25, 0.4]); if (n > 0.05) { s.foot('L', 0.1, 0.1, 0.42, 0.2); s.foot('R', -0.1, 0.1, 0.4, 0.2); } else s.feet(false);
  },
  table2(s, dt, n, f) {
    if (!s.mug) { s.mug = f.hold('R', s.thing('mugc'), v(0.0, -0.060, 0.080), GRIP); s.u = 0.3; } f.rise = 0.09 * n + Math.sin(s.t * 0.6 + 2) * 0.012 * n; f.bow = 0.05; s.u = (s.u + dt / 11) % 1; const sip = smooth(0.6, 0.68, s.u) * smooth(0.86, 0.79, s.u) * (1 - n), up = f.mouth(T).add(G.set(-0.10, -0.055, 0.05)); mix(W.set(-0.19, 0.80, 0.33), up, sip, c);
    s.hand('R', c.clone(), [0.75, 0.05 + sip * 0.6, 0.66], [-0.66, 0.05 + 0.1 * sip, 0.75], [0.40, 0.62, 0.05]); if (n > 0.3) s.edge('L', 0.22, 0.74, 0.36); else s.let('L'); if (n > 0.05) { s.foot('L', 0.09, 0.1, 0.44, 0.2); s.foot('R', -0.11, 0.1, 0.4, 0.2); } else s.feet(false);
  },
  // Alone at the end of the other table, both hands round the mug
  cup(s, dt, n, f) {
    if (!s.mug) { s.mug = f.hold('R', s.thing('mugb'), v(0.0, -0.064, 0.082), GRIP); s.u = 0; } f.rise = 0.08 * n + Math.sin(s.t * 0.52) * 0.014 * n; f.bow = 0.1; if (!s.crew.grave || s.u > 0.3) s.u = (s.u + dt / 14) % 1; const sip = smooth(0.5, 0.58, s.u) * smooth(0.8, 0.72, s.u) * (1 - n), up = f.mouth(T).add(G.set(-0.104, -0.055, 0.046)), low = W.set(-0.055, 0.815, 0.36); mix(low, up, sip, c); const at = c.clone();
    s.hand('R', at, [0.72, 0.05 + sip * 0.6, 0.7], [-0.7, 0.05 + 0.1 * sip, 0.72], [0.36, 0.6, 0.05]); if (n > 0.4) s.hand('L', at.clone().add(G.set(0.154, 0.068, -0.06)), [-0.55, -0.1, 0.8], [0.05, 1, 0.1], [0.3, 0.4, 0.4]); else s.hand('L', at.clone().add(G.set(0.206, 0, 0)), [-0.72, 0.05 + sip * 0.6, 0.7], [0.7, 0.05 + 0.1 * sip, 0.72], [0.34, 0.55, 0.05]); if (n > 0.05) { s.foot('L', 0.1, 0.1, 0.42, 0.2); s.foot('R', -0.1, 0.1, 0.45, 0.2); } else s.feet(false);
    if (f.look === null && s.gaze < -4) f.look = null;
  },
  // Reads on the sofa, and turns a page now and then
  sofa(s, dt, n, f) {
    if (!s.book) { s.book = s.thing('novel'); f.group.add(s.book); s.u = 0; } f.rise = 0.10 * n + Math.sin(s.t * 0.5) * 0.02 * n; f.bow = 0.02; if (!s.crew.grave || s.u > 0.6) s.u = (s.u + dt / 17) % 1; /* the same page all evening */ const y = 0.72 + f.rise - 0.13 * (s.sunk = damp(s.sunk || 0, s.sinks ? 1 : 0, 0.8, dt)) /* she lets the book sink */, z = 0.34, lift = Math.sin(s.t * 0.9) * 0.004; s.book.position.set(0, y + lift, z); s.book.rotation.set(-0.85, 0, 0);
    const holds = n > 0.3 /* one hand for the book, one for the sofa */, page = holds ? 0 : smooth(0.80, 0.86, s.u) * smooth(0.97, 0.91, s.u); s.hand('L', G.set(holds ? 0.05 : 0.115, y - 0.07, z - 0.055), [-0.1, 0.72, 0.7], [0.25, -0.7, 0.7], [0.35, 0.35, 0.3]); mix(W.set(-0.115, y - 0.07, z - 0.055), T.set(0.03, y + 0.015, z - 0.13), page, c); if (holds) s.edge('R', -0.31, 0.44, 0.20); else s.hand('R', c.clone(), [0.1 + page * 0.5, 0.72, 0.7], [-0.25 - page * 0.3, -0.7 + page * 0.5, 0.7], [0.35, 0.35, 0.3]); if (!f.look) f.look = f.world(s.sinks ? P2.set(0.2, 0.3, 1.6) : P2.set(0, y, z)); if (n > 0.05) { s.foot('L', 0.12, 0.16, 0.36, 0.3); s.foot('R', -0.08, 0.22, 0.42, 0.3); } else s.feet(false);
  },
  // Thinks about the next move. The other side of the board has been empty for a while
  chess(s, dt, n, f) { f.rise = 0.09 * n + Math.sin(s.t * 0.55) * 0.012 * n; f.bow = 0.12; if (n > 0.3 || s.grips /* a hand on the edge of the board */) { s.edge('L', 0.26, 0.72, 0.34); s.edge('R', -0.26, 0.72, 0.34); } else { s.let('L'); if (s.moves) s.tip('R', f.local(s.moves, T).clone(), [0.12, -0.72, 0.68], [0, 0.68, 0.72], s.off ||= v(0.01, -0.03, 0.165), [0.34, 0.55, 0]); else s.let('R'); } if (n > 0.05) { s.foot('L', 0.09, 0.1, 0.42, 0.2); s.foot('R', -0.09, 0.1, 0.42, 0.2); } else s.feet(false); if (!f.look) f.look = f.world(P2.set(0, 0.74, 0.7)); },
  // At the workbench: a fan that rattles, and a screwdriver
  bench(s, dt, n, f) {
    if (!s.fan) { s.fan = new THREE.Group(); s.fan.add(s.thing('fan', true), (s.rotor = s.thing('rotor', true))); s.fan.position.copy(f.world(v(0.02, 0.975, 0.55))); s.fan.rotation.set(0, f.yaw + 0.3, 0); s.level.scene.add(s.fan); f.hold('R', s.thing('driver'), v(0.0, -0.035, 0.075), turn(1.2, 0.35, 0)); s.off = v(0, 0, 0.1).applyQuaternion(turn(1.2, 0.35, 0)).add(v(0, -0.035, 0.075)); s.u = 0; }
    if (aside(s, dt, n, f)) return; f.bow = 0.2 * (1 - n * 0.5); f.rise = 0.10 * n + Math.sin(s.t * 0.6) * 0.015 * n; s.u += dt; const w = s.u % 9, on = w < 6 && s.gaze < 0 ? 1 : 0, r = Math.floor(s.u / 9) % 4, A = PI / 4 + (r * PI) / 2; T.set(0.02 + Math.cos(A) * 0.1, 1.0 + (1 - (s.on = damp(s.on ?? 0, on, 4, dt))) * 0.09, 0.55 + Math.sin(A) * 0.08); const tw = Math.sin(s.u * 5) * 0.22 * s.on; s.tip('R', T.clone(), [0.32 + tw, -0.55, 0.8], [0.2 - tw, 0.8, 0.55], s.off, [0.66, 0.6, 0]);
    if (n > 0.35) s.edge('L', 0.36, 0.92, 0.4); else s.hand('L', G.set(0.2, 1.005, 0.5), [-0.75, -0.15, 0.5], [0.5, 0.75, 0.3], [0.5, 0.5, 0.2]); if (!f.look) f.look = f.world(P2.set(0.02, 0.98, 0.55)); stand(s, n, f);
  },
  // Counts the bags in the rack, and writes it down
  rack(s, dt, n, f) {
    if (!s.board) { s.board = s.thing('board'); f.group.add(s.board); s.u = 0; } const busy = !aside(s, dt, n, f); f.bow = 0; f.rise = 0.14 * n + Math.sin(s.t * 0.5 + 1) * 0.02 * n; s.u = (s.u + dt / 13) % 1; const count = busy ? smooth(0.45, 0.5, s.u) * smooth(0.92, 0.86, s.u) * (1 - n) : 0; s.board.position.set(0.1, 1.12 + f.rise, 0.33); s.board.rotation.set(0.95, 0.12, 0, 'YXZ');
    s.hand('L', G.set(0.17, 1.0 + f.rise, 0.215), [-0.2, 0.55, 0.8], [0.2, -0.8, 0.55], [0.4, 0.4, 0.2]); if (!busy) return; if (n > 0.3) s.hand('R', G.set(-0.28, 1.24, 0.52), [0.2, -0.05, 1], [0, 1, 0], [0.75, 0.8, 0]); else { const k = Math.floor(s.t / 1.3) % 3; mix(W.set(-0.02, 1.13, 0.25), T.set(-0.2 + k * 0.1, 1.42 - k * 0.06, 0.46), count, c); s.hand('R', c.clone(), [0.35 - 0.2 * count, 0.1 + 0.3 * count, 0.9], [-0.3, 0.9, -0.1], count > 0.4 ? [0.75, 0.6, 0] : [0.6, 0.7, 0]); }
    if (!f.look) f.look = count > 0.3 ? f.world(P2.set(-0.1, 1.5, 1.1)) : f.world(P2.set(0.1, 1.12, 0.33)); stand(s, n, f);
  },
  // The child: on the floor, her back against the pink wall, a big book on her knees. She does not hold on to anything
  juno(s, dt, n, f) {
    if (!s.book) { s.book = s.thing('tale'); f.group.add(s.book); s.u = 0; } s.up = damp(s.up || 0, s.level.drift.phase === 'drift' ? 1 : 0, s.level.drift.phase === 'drift' ? 0.35 : 1.7, dt); if (!s.level.drift.floating) s.up *= Math.exp(-6 * dt); const r = (f.rise = s.up * (0.62 + Math.sin(s.t * 0.4) * 0.07)); f.side = Math.sin(s.t * 0.27) * 0.12 * s.up; f.back = 0.05 + 0.16 * s.up; f.tip.setFromEuler(E.set(-0.18 * n + Math.sin(s.t * 0.33) * 0.10 * n, Math.sin(s.t * 0.21) * 0.25 * n, Math.sin(s.t * 0.29 + 1) * 0.16 * n)); f.bow = 0.1;
    const X = f.side, B = f.back, y = r; s.foot('L', X + 0.07, y + 0.075, B + 0.36 + 0.05 * n, -0.1 * n); s.foot('R', X - 0.09, y + 0.07 + 0.05 * n, B + 0.31 + 0.1 * n, -0.2 * n); s.FL.pole = P3.set(0.12, 1, 0.5); s.FR.pole = P4.set(-0.16, 1, 0.5); if (!s.talks || s.shy || s.u > 0.8 || s.u < 0.5) s.u = (s.u + dt / 15) % 1; const page = smooth(0.80, 0.86, s.u) * smooth(0.97, 0.91, s.u), by = y + 0.40, bz = B + 0.25; const lay = (s.lay = damp(s.lay || 0, s.lays ? 1 : 0, 2.6, dt)), h = lay * lay * (3 - 2 * lay); s.book.position.set(X, by, bz).lerp(LAY, h); s.book.position.y += Math.sin(h * PI) * 0.12; s.book.rotation.set(-0.72 * (1 - h), 0.5 * h, 0); f.doze = damp(f.doze || 0, s.shut || 0, 4, dt); f.point = s.finger ? 'L' : null;
    if (s.finger) { const o = s.level.cat.model.bones.head, t = f.local(o.localToWorld(H.set(0, -0.012, 0.085)), T).lerp(H.set(0.22, 0.40, 0.60), 1 - (s.touch || 0)), d = c.copy(t).sub(G.set(0.13, 0.5, 0.05)).normalize(); s.hand('L', G.copy(t).addScaledVector(d, -0.165), [d.x, d.y, d.z], [0, 1, 0.1], [0.95, 0.7, 0]); }
    else if (s.pet) { const o = s.level.cat.model.bones.neck, t = f.local(o.localToWorld(H.set(0, 0.055, -0.03 - 0.05 * Math.sin(s.t * 1.5))), T), d = c.copy(t).sub(G.set(0.13, 0.5, 0.05)).setY(-0.1).normalize(); f.bow = 0.42; s.hand('L', G.copy(t).addScaledVector(d, -0.085).setY(t.y + 0.035), [d.x, -0.35, d.z], [0.1, 0.95, 0.2], [0.22, 0.2, 0.3]); }
    else if (h > 0.6) s.hand('L', G.set(X + 0.12, y + 0.40, B + 0.21), [0.1, -0.35, 0.9], [0, 0.9, 0.35], [0.35, 0.3, 0.3]); else s.hand('L', G.set(X + 0.135, by - 0.045, bz - 0.055).lerp(H.set(0.34, 0.12, 0.3), smooth(0, 0.6, h)), [-0.15, 0.62, 0.75], [0.4, -0.62, 0.6], [0.3, 0.3, 0.3]);
    if (h > 0.05) { s.hand('R', G.set(X - 0.13, y + 0.38, B + 0.2), [-0.05, -0.35, 0.9], [0, 0.9, 0.35], [0.35, 0.3, 0.3]); if (!f.look) f.look = f.world(P2.set(0.4, 0.05, 0.5)); return; } mix(W.set(X - 0.135, by - 0.045, bz - 0.055), T.set(X + 0.02, by + 0.03, bz - 0.09), page, c); s.hand('R', c.clone(), [0.15 + page * 0.4, 0.62, 0.75], [-0.4, -0.62 + page * 0.5, 0.6], [0.3, 0.3, 0.3]); if (!f.look) f.look = f.world(P2.set(X, by, bz));
  },
  // The cook: he cuts onions on the counter with the four stools, and now and then he turns round and stirs the pot
  renzo(s, dt, n, f) {
    const { level } = s, H0 = s.home; if (!s.knife) { s.knife = s.thing('knife'); s.ladle = s.thing('ladle'); s.wood = s.thing('cutting', true); s.wood.position.copy(f.world(v(0, 1.018, 0.63))); s.wood.rotation.y = f.yaw; level.scene.add(s.wood); s.blade = s.thing('knife', true); /* the same knife, when it lies on the board */ s.blade.rotation.set(0, f.yaw + PI / 2, PI / 2, 'YXZ'); s.blade.visible = false; s.lies = s.wood.localToWorld(v(-0.02, 0.0088, -0.085)); level.scene.add(s.blade); s.stove = v(); const p = place([-2, 11.42, 0.62], 'commons'); s.stove.set(p.x, p.y, p.z).sub(T.set(0.10, 0, 0.18)); /* right in front of the big pot */ s.pot = new Pot(level); s.job = 'cut'; s.left = 26; s.go = 0; }
    s.left -= dt; const busy = s.talks || s.word > 0 || (s.gaze > 0 && s.near < 4), D = level.drift, still = n > 0.02 || D.phase === 'drift', next = still ? s.lid || 0 : s.talks ? 0 : D.phase === 'warn' ? 1 : s.job === 'cut' ? 0 : 1, want = s.pot.k > 0 ? 1 : next; if (!still) s.lid = want; /* before the engines rest he goes to the stove, and there he stays: the lid has to be held */ if (s.left < 0 && !busy) { s.job = s.job === 'cut' ? 'stir' : 'cut'; s.left = s.job === 'cut' ? 30 + Math.random() * 14 : 12; }
    // From one to the other it is a step and a half
    const to = want ? s.stove : H0.pos, yaw = want ? H0.yaw + PI : H0.yaw, d = Math.hypot(to.x - f.pos.x, to.z - f.pos.z); let way = 0; if (d > 0.02 && n < 0.05) { const step = Math.min(d, 0.62 * smooth(0, 0.35, d + 0.08) * dt); f.pos.x += ((to.x - f.pos.x) / d) * step; f.pos.z += ((to.z - f.pos.z) / d) * step; way = step; } const walk = d > 0.12 && n < 0.05; turns(s, f, wrapAngle((walk ? Math.atan2(to.x - f.pos.x, to.z - f.pos.z) + clamp(wrapAngle(yaw - Math.atan2(to.x - f.pos.x, to.z - f.pos.z)), -0.9, 0.9) * smooth(0.6, 0.15, d) : yaw) - f.yaw), dt, 2.2); if (walk) f.lead = 0; f.play(walk ? 'slow' : 'rest'); s.way = way; s.level.physics.move(s.wall, f.pos.x, f.pos.z); const there = d < 0.05 && Math.abs(wrapAngle(yaw - f.yaw)) < 0.3;
    f.rise = 0.10 * n + Math.sin(s.t * 0.55) * 0.014 * n; f.bow = there ? 0.10 : 0; const cut = there && !want, stir = there && want === 1, idle = busy || s.off; if (cut && !idle && n < 0.05 ? !f.held.R : false) f.hold('R', s.knife, v(0.0, -0.03, 0.075), turn(0.25, 0, 0)); const open = stir && next && D.phase === 'way' && n < 0.02; s.pot.update(open, dt, f); if (open && !f.held.R) f.hold('R', s.ladle, v(0, -0.03, 0.08).sub(v(0, 0.24, 0.068).applyQuaternion(turn(-0.5, 0.3, 0))), turn(-0.5, 0.3, 0)); if ((walk || n > 0.05 || (stir && !open && s.pot.k <= 0)) && f.held.R) f.drop('R'); if (s.blade.visible === (f.held.R?.mesh === s.knife)) { s.blade.visible = !s.blade.visible; s.blade.position.copy(s.lies); }
    if (cut && n < 0.05) { const w = s.t % 5.2, on = w < 3.6 && !idle ? 1 : 0; s.on = damp(s.on || 0, on, 6, dt); const c0 = Math.abs(Math.sin(s.t * 7.2)); s.hand('R', G.set(-0.12 + 0.02 * Math.sin(s.t * 0.9), 1.085 + s.on * c0 * 0.028 + (1 - s.on) * 0.005, 0.44), [0.42, -0.22 + s.on * c0 * 0.22, 0.9], [-0.35, 0.9, 0.2], [0.72, 0.5, 0]); s.hand('L', G.set(0.15, 1.07, 0.50), [-0.72, -0.3, 0.6], [0.4, 0.85, 0.35], [0.62, 0.5, 0.1]); if (!f.look) f.look = f.world(P2.set(0, 1.0, 0.62)); }
    else if (stir && !f.held.R) { f.bow = 0.36; f.rise *= 0.35; s.pot.knob(f, T); s.hand('R', G.set(T.x - 0.01, T.y + 0.005, T.z + 0.045), [0.12, -0.2, 1], [0, 1, 0.2], [0.42, 0.4, 0.3]); s.edge('L', 0.27, 0.90, 0.47); if (!f.look) f.look = f.world(P2.set(-0.1, 1.05, 0.72)); }
    else if (stir) { const w = s.t * 2.1; f.bow = 0.16; const in_ = s.pot.k === 1; s.pot.knob(f, T); s.hand('L', G.set(T.x + 0.01, T.y - 0.005, T.z + 0.035), [-0.12, -0.2, 1], [0, 1, 0.2], [0.42, 0.4, 0.3]); s.hand('R', in_ ? G.set(-0.06 + Math.cos(w) * 0.035, 1.28, 0.62 + Math.sin(w) * 0.035) : G.set(-0.24, 1.40, 0.46), [0.2, -0.15, 0.95], [0, 1, 0.15], [0.75, 0.6, 0]); if (!f.look) f.look = f.world(P2.set(0, 1.0, 0.72)); }
    else if (n > 0.05) { s.edge('L', 0.3, 1.0, 0.42); s.edge('R', -0.32, 1.0, 0.42); } else { s.let('L'); s.let('R'); } stand(s, n, f);
  },
  // The captain writes something down, looks out at the planet, and writes on. Her chair turns with her (captain.js says where to), and its foot stays as it stands
  captain(s, dt, n, f) {
    if (!s.book) { s.chair = s.thing('boss'); s.foot_ = s.thing('bossfoot'); s.book = s.thing('log'); f.group.add(s.chair, s.foot_, s.book); s.pen = f.pen(s.thing('pencil')); s.u = 0.3; s.lap = 1; }
    if (!s.under) { s.railed ||= 0; s.under = s.level.physics.colliders.filter((k) => Math.hypot(k.x - f.pos.x, k.z - f.pos.z) < 0.05 && k.b0 > s.floor - 0.1 && k.b0 < s.floor + 2); }
    if (s.naps) { s.gaze = Math.min(s.gaze, 0); s.awe = 0; f.look = null; } /* she has dropped off with her back to the window, see why.js */ if (s.sweep != null) { f.yaw = s.sweep; s.spin = 0; } else { const d = wrapAngle((s.naps ? PI : s.head || 0) - f.yaw); s.spin = damp(s.spin || 0, clamp(d * 1.8, -1.2, 1.2), 5, dt); f.yaw += Math.abs(s.spin * dt) > Math.abs(d) ? d : s.spin * dt; }
    const to = s.slide || 0, off = to - s.railed; if (off) { s.roll = damp(s.roll || 0, clamp(off * 2.5, -0.5, 0.5), 5, dt); s.railed = Math.abs(off) < 0.004 ? to : s.railed + s.roll * dt; f.pos.x = s.railed; for (const k of s.under) s.level.physics.move(k, f.pos.x, f.pos.z); } if (f.look === s.cat && !s.talks && !s.other && Math.cos(Math.atan2(s.cat.x - f.pos.x, s.cat.z - f.pos.z) - f.yaw) < 0) f.look = MIRROR.copy(s.cat).setZ(2 * PANE - s.cat.z); s.turns = s.sweep != null || s.counts || s.puts || Math.abs(s.spin) > 0.15; f.doze = damp(f.doze || 0, s.counts || s.naps ? 1 : 0, 4, dt); if (s.ahead) f.look = s.ahead;
    f.world(P2.set(0.2, 1.05, 0.47)); LAMPS.uBook.value.set(P2.x, P2.y, P2.z, 0.085); // the lamp on the arm of her chair shines on the book, and on her face
    s.foot_.rotation.y = -f.yaw; f.rise = 0.035 * n + Math.sin(s.t * 0.5) * 0.008 * n; const busy = s.gaze > 0 || s.word > 0 || s.turns || n > 0.1 || s.naps; if (!busy || s.u % 1 > 0.02) s.u = (s.u + dt / 19) % 1; const up = smooth(0.62, 0.66, s.u) * smooth(0.98, 0.94, s.u), write = busy ? 0 : 1 - up; s.on = damp(s.on || 0, write, 4, dt); s.nods = damp(s.nods || 0, s.naps ? 1 : 0, 1.6, dt); f.bow = (0.10 * s.on + (0.17 + 0.015 * Math.sin(s.t * 1.1)) * s.nods) * (1 - n); const y = 0.725 + f.rise, z = 0.30;
    s.book.position.set(0.02, y + 0.05 * n, z); s.book.rotation.set(-0.42 - 0.3 * n, 0.05, 0, 'YXZ'); s.hand('L', G.set(0.225, y - 0.015 + 0.05 * n, z - 0.03), [-0.62, 0.15, 0.75], [0.2, -0.85, 0.35], [0.4, 0.3, 0.3]);
    s.pen.visible = !s.puts && !s.naps; if (s.puts) { f.local(s.puts, T); s.hand('R', G.set(Math.max(-0.52, T.x + 0.02), Math.max(0.5, T.y + 0.09), T.z - 0.1), [-0.5, -0.35, 0.75], [0, 0.9, 0.35], [0.4, 0.3, 0.3]); } else if (n > 0.12 || s.sweep != null || s.naps) s.hand('R', G.set(-0.292, 0.725, 0.10), [-0.05, -0.12, 1], [0, 1, 0.1], [0.75, 0.6, 0.1]); else { const w = (s.t * 0.16) % 1, row = Math.floor(s.t * 0.16) % 4; T.set(-0.03 - 0.115 * w - 0.01, y + 0.030 - row * 0.008 + 0.02 * (1 - s.on), z + 0.055 - row * 0.021 + Math.sin(s.t * 13) * 0.0035 * s.on); s.fast = false; s.scribe(T.clone(), [0, 0.913, -0.408], [0.62, 0.32, 0.71]); }
    s.foot('L', 0.085, 0.235, 0.27, 0.05); s.foot('R', -0.085, 0.235, 0.27, 0.05); if (s.naps) f.look = f.world(P2.set(-0.05, y - 0.05, z - 0.04)); if (!f.look && !s.turns) f.look = up > 0.5 || n > 0.1 ? SKY : f.world(P2.set(-0.06, y, z));
  },
  // On watch: he types, reads what the screens say, and now and then he looks at the planet through his glasses. They are on a cord, so while the ship drifts they hang in the air in front of him
  watch(s, dt, n, f) {
    if (!s.glass) { s.glass = s.thing('spy'); f.group.add(s.glass); s.u = 0.2; s.eyeAt = v(); } if (s.afar) { s.gaze = Math.min(s.gaze, 0); s.awe = 0; f.look = null; s.u = 0.7; } /* only the planet, see why.js */ const busy = s.gaze > 0 || s.word > 0, U = s.u; if (!busy || (U > 0.50 && U < 0.90)) s.u = (U + dt / 23) % 1; f.rise = 0.05 * n + Math.sin(s.t * 0.55) * 0.012 * n; const up = smooth(0.52, 0.58, s.u) * smooth(0.88, 0.82, s.u) * (1 - n) * (busy ? 0 : 1); s.up = damp(s.up || 0, up, 3.2, dt); const k = s.up, type = s.u < 0.5 && !busy ? 1 : 0; s.on = damp(s.on || 0, type, 4, dt); f.bow = 0.17 * (1 - k) * (1 - n * 0.5);
    W.set(-0.36, 0.868 + 0.16 * n + Math.sin(s.t * 0.8) * 0.02 * n, 0.56); const e = f.mouth(T).add(G.set(0, 0.074, 0.075)); mix(W, e, k, s.glass.position); s.glass.rotation.set(0.35 * n * Math.sin(s.t * 0.4) + 0.02 * k, 0.5 * (1 - k) + n * Math.sin(s.t * 0.23), 0.3 * n * Math.sin(s.t * 0.5 + 1), 'YXZ');
    const p = s.glass.position, d = (i) => Math.sin(s.t * (7.3 + i) + i * 2) * Math.sin(s.t * 1.7 + i) * 0.012 * s.on; if (n > 0.25) { s.edge('L', 0.24, 0.78, 0.42); s.edge('R', -0.24, 0.78, 0.42); } else if (k > 0.03 || (up > 0 && !busy)) { s.hand('R', G.set(p.x - 0.082, p.y - 0.028, p.z - 0.075), [0.30, 0.42, 0.85], [-0.75, 0.62, 0.05], [0.62, 0.35, 0.1]); if (k > 0.3) s.hand('L', G.set(p.x + 0.082, p.y - 0.028, p.z - 0.075), [-0.30, 0.42, 0.85], [0.75, 0.62, 0.05], [0.62, 0.35, 0.1]); }
    else { s.hand('L', G.set(0.29, 0.862 + d(0), 0.40 + d(1)), [-0.25, -0.22, 0.95], [0, 0.97, 0.22], [0.45, 0.4, 0.3]); s.hand('R', G.set(0.10 - (s.u > 0.3 && s.u < 0.4 ? 0.32 : 0), 0.862 + d(2), 0.40 + d(3)), [0.15, -0.22, 0.95], [0, 0.97, 0.22], [0.45, 0.4, 0.3]); }
    s.foot('L', 0.11, 0.1 + 0.03 * n, 0.24, 0.1 * n); s.foot('R', -0.12, 0.1 + 0.05 * n, 0.21, 0.1 * n); if (s.ahead) f.look = s.ahead; if (!f.look) f.look = k > 0.2 ? f.world(P2.set(4.6, 1.2, 4.6)) : f.world(P2.set(s.u % 0.2 < 0.12 ? 0.25 : -0.25, s.u % 0.1 < 0.06 ? 0.96 : 0.82, 0.95));
  },
  // On the floor at the table with the model ship: sandpaper, planks, and a map (matti.js)
  matti: work,
  walk1: (s, dt, n, f) => stroll(s, dt, n, f), walk2: (s, dt, n, f) => stroll(s, dt, n, f),
};
/** Where the big window is. What is behind her she sees in it, as in a mirror */
const PANE = 11.4, MIRROR = v();
/** Where the planet is, seen from the captain's chair */
const SKY = v(0.71, DECK.bridge.y + 1.27, 11.9);
/** Where the book lies on the floor, beside the girl */
const LAY = v(0.45, 0.012, 0.335);
const P1 = v(-0.9, -0.55, -0.3), P2 = v(), P3 = v(), P4 = v();
/** Whoever stands: without weight the knees bend a little and the feet hang behind */
export function stand(s, n, f) { if (n < 0.03) { s.feet(false); return; } const y = f.rise * 0.8 + 0.02 + 0.1 * n, t = s.t * 0.7; s.foot('L', 0.11, y + Math.sin(t) * 0.02 * n, -0.10 * n, 0.45 * n); s.foot('R', -0.10, y + 0.05 * n + Math.sin(t + 1.5) * 0.02 * n, -0.17 * n, 0.55 * n); }

/** Walks between two places. Only one of the two is under way at a time, so they never meet in a doorway. Whoever finds the cat in the way stops for her */
function stroll(s, dt, n, f) {
  const { level, crew } = s, D = level.drift, R = ROUND[s.who]; if (!s.path) { const e = R.ends.map((k) => { const p = place(k.on, 'commons'); return { ...k, pos: v(p.x, 0, p.z), yaw: p.yaw }; }); s.path = new Way([e[0].pos, ...R.by.map((k) => polar(...k)), e[1].pos]); s.ends = e; s.s = s.who === 'walk1' ? 0 : s.path.length; s.goal = s.s; s.rest = s.who === 'walk1' ? 9 : 24; s.v = 0; s.face = 1; s.high = 0; s.pos = v(); f.yaw = s.ends[s.s ? 1 : 0].yaw; }
  const Wy = s.path, L = Wy.length, p = level.cat, E0 = s.ends, warn = D.phase === 'warn', way = D.phase === 'way'; let speed = 0;
  // Where to go next
  if (way && s.halt) { s.halt = false; s.goal = s.to ?? s.goal; } if (way && s.v < 0.02 && Math.abs(s.goal - s.s) < 0.02) { if (crew.walker === s) crew.walker = null; s.rest -= dt; if (s.rest < 0 && !crew.walker && !crew.hold && s.gaze < 0) { crew.walker = s; s.goal = s.s < L / 2 ? L : 0; s.rest = 15 + Math.random() * 12; s.wait = 0; } }
  if (warn && !s.halt) { s.halt = true; s.to = s.goal; if (Math.abs(s.goal - s.s) > 0.02) { const [r0, r1] = Wy.ring, spots = [0, L, clamp(s.s, r0, r1)]; s.goal = spots.reduce((x, y) => (Math.abs(y - s.s) < Math.abs(x - s.s) ? y : x)); } }
  const left = s.goal - s.s, dir = Math.sign(left), end = s.s < 0.05 ? E0[0] : s.s > L - 0.05 ? E0[1] : null, onRing = s.s >= Wy.ring[0] - 0.05 && s.s <= Wy.ring[1] + 0.05; Wy.at(s.s, s.pos);
  if (Math.abs(left) > 0.004 && !D.floating) {
    const ahead = Wy.at(clamp(s.s + dir * 0.35, 0, L), c); const w = Math.atan2(ahead.x - s.pos.x, ahead.z - s.pos.z), dx = p.pos.x - s.pos.x, dz = p.pos.z - s.pos.z, d = Math.hypot(dx, dz), inWay = d < 1.15 && Math.abs(p.pos.y - s.floor) < 1.2 && (dx * Math.sin(w) + dz * Math.cos(w)) / (d || 1) > 0.25; if (Math.abs(wrapAngle(w - f.yaw)) < 0.9) speed = Math.min(0.86, 0.2 + Math.abs(left) * 1.1); turns(s, f, wrapAngle(w - f.yaw), dt, 1.9); if (speed) f.lead = 0;
    if (s.awe > 0.35 || s.chats) speed = 0; if (inWay) { speed = 0; s.wait = (s.wait || 0) + dt; s.gaze = Math.max(s.gaze, 0.8); if (s.wait > 9) { s.wait = 0; s.goal = s.goal > s.s ? 0 : L; } } else if (s.v > 0.4) s.wait = 0;
  } else if (end && !D.floating) turns(s, f, wrapAngle(end.yaw - f.yaw), dt, 1.8); s.v = damp(s.v, speed, speed ? 3 : 7, dt); if (s.v < 0.01) s.v = 0; let step = Math.min(s.v * dt, Math.abs(left)); if (D.floating) step = 0; s.s += dir * step; s.way = step; Wy.at(s.s, s.pos); f.play(s.v > 0.12 ? 'walk' : end && !D.floating ? (s.who === 'walk1' ? 'look' : 'idle') : 'rest');
  // At a shelf: a hand on what is there. Without weight that hand holds on, and in the middle of the room it is the rail under the ceiling
  const hang = D.floating && onRing && !end; s.high = damp(s.high, hang && D.phase === 'drift' && D.left > 5 ? 1 : 0, D.phase === 'drift' ? 0.8 : 1.4, dt); if (way) s.high *= Math.exp(-5 * dt); if (end && s.v < 0.05) { const [x, y, z] = end.reach, e = x < 0 ? 'R' : 'L', h = end.hold ?? y; if (n > 0.05) { f.rise = 0.12 * n; s.edge(e, x * 1.7, h, z); s.edge(e === 'L' ? 'R' : 'L', -x * 2, h, z); } else if (s.rest > 3 && s.gaze < 0 && Math.abs(wrapAngle(end.yaw - f.yaw)) < 0.2 && s.rest % 9 < 5.5) s.hand(e, G.set(x, y + Math.sin(s.t * 0.8) * 0.03, z - 0.16), [0, 0.15, 1], [0.2, 0.9, -0.1], [0.2, 0.3, 0.3]); else { s.let('L'); s.let('R'); } }
  else if (s.high > 0.03) rail(s, dt, n, f); else { s.let('L'); s.let('R'); s.grip = null; }
  a.copy(s.pos); if (s.high > 0.01) { const w = Math.atan2(a.x, a.z), i = Math.round(w / STEP), r = RAIL.d / Math.cos(w - i * STEP) - 0.16; a.setLength(RING + (r - RING) * s.high); } f.pos.set(a.x, s.floor, a.z); if (!s.high && !end || s.high) f.rise = Math.max(f.rise, 0.10 * n + s.high * 0.62); level.physics.move(s.wall, f.pos.x, f.pos.z); s.wall.b0 = s.wall.b1 = s.floor + f.rise; s.wall.t0 = s.wall.t1 = s.floor + f.rise + f.S.tall; if (s.high > 0.02) { s.foot('L', 0.12, f.rise + 0.22, -0.30, 0.8); s.foot('R', -0.08, f.rise + 0.34, -0.38, 0.9); } else stand(s, n, f);
}
/** Along the rail under the ceiling, one hand after the other */
function rail(s, dt, n, f) {
  const g = (s.grip ||= { u: Math.atan2(s.pos.x, s.pos.z), dir: s.to > s.s ? 1 : -1, L: null, R: null, v: 0 }), at = (w, out) => { const i = Math.round(w / STEP), k = clamp(w - i * STEP, -0.2, 0.2), x = Math.tan(k) * RAIL.d; return out.set(Math.sin(i * STEP) * RAIL.d + Math.cos(i * STEP) * x, s.floor + RAIL.y, Math.cos(i * STEP) * RAIL.d - Math.sin(i * STEP) * x); }, W0 = s.path, d0 = Math.atan2(W0.at(W0.ring[0], a).x, a.z), d1 = Math.atan2(W0.at(W0.ring[1], a).x, a.z), sign = d1 > d0 ? 1 : -1, wd = g.dir * sign, p = s.level.cat; const w = Math.atan2(p.pos.x - f.pos.x, p.pos.z - f.pos.z), yaw = g.u + (wd * PI) / 2, blocked = f.pos.distanceTo(p.pos) < 1.4 && Math.cos(w - yaw) > 0.1;
  g.v = damp(g.v, s.level.drift.phase === 'drift' && s.level.drift.left > 8 && s.high > 0.85 && !blocked && s.gaze < 0 ? 0.36 : 0, 2, dt); const s1 = clamp(s.s + g.dir * g.v * dt, ...W0.ring); s.s = s1; W0.at(s.s, s.pos); g.u = Math.atan2(s.pos.x, s.pos.z); f.yaw = dampAngle(f.yaw, yaw, 1.6, dt); f.tip.setFromEuler(E.set(0.42 * s.high + Math.sin(s.t * 0.5) * 0.05, 0, Math.sin(s.t * 0.4) * 0.07)); f.free = Math.max(n, s.high) * smooth(0, 0.3, s.high);
  for (const e of ['L', 'R']) { const o = e === 'L' ? 0 : 1; if (g[e] == null) g[e] = g.u + wd * (o ? 0.075 : 0.02); else if ((g.u - g[e]) * wd > 0.03 && !(g.mv > 0)) { g[e] = g.u + wd * 0.1; g.mv = 0.35; } at(g[e], T); f.local(T, T); s.hand(e, T.clone().add(G.set(0, -0.055, -0.03)), [0, 0.9, 0.35], [0, 0.35, -0.9], [0.8, 0.8, 0], P5); } g.mv = (g.mv || 0) - dt;
}
const P5 = v(0, -0.6, -0.4), NOBODY = [];

/** She rubs against the legs of whoever has met her (entities/rub.js): those who stand, and the one on the sofa. Not at the tables, where nobody would see her, and never while somebody is in a scene, under way or without weight */
const legsOf = (s) => {
  const f = s.f, leg = (n, r) => { const k = f.joint(n + '_Calf', v()), o = f.joint(n + '_Foot', a); return { x: (k.x + o.x) / 2, y: s.floor, z: (k.z + o.z) / 2, r }; };
  return { legs: () => { if (s.deck !== deckAt(s.level.cat.pos.y + 0.3).key) return NOBODY; const L = leg('L', 0.08), R = leg('R', 0.08); if (f.sit == null) return [L, R]; return [{ x: (L.x + R.x) / 2, y: s.floor, z: (L.z + R.z) / 2, r: 0.12, side: f.yaw }]; },
    on: () => s.met && !s.chats && !s.away && !s.role && !s.talks && !s.way && !(s.v > 0) && !(s.turns > 0) && !s.float && s.level.drift.phase === 'way' && (f.sit == null || s.who === 'sofa'),
    like: () => { s.gaze = Math.max(s.gaze, 0.6); s.turns = 0; for (const k of ['rest', 'left']) if (s[k] != null) s[k] = Math.max(s[k], 3); /* nobody walks away meanwhile */ } };
};

export class Crew {
  constructor(level) { this.level = level; this.list = []; this.quiet = 0; this.faces = {}; this.walker = null; this.fr = new THREE.Frustum(); this.ball = new THREE.Sphere(); }
  async load() { const { level } = this, r = level.game.renderer, all = Object.keys(PLACE).filter((k) => LIVE.includes(PLACE[k].deck)); await Promise.all(all.map((w) => fetchFigure(w, r, !level.photo))); for (const w of all) this.list.push((this[w] = new Soul(this, w))); for (const s of this.list) { s.update(0.02); s.f.update(0.02, 0); } this.dark = new Dark(level.scene, this.list.length + 2); this.hair = new Hair(this); tuck(this.captain.f.S); gather(this.juno.f.S); }
  /** Somebody from a room that is only fetched later (hana.js): where they are, what their hands do and what they say */
  async join(who, P, does, words, late) { /* whoever calls this puts them on the list when everything of theirs is ready */ const { level } = this; PLACE[who] = P; DO[who] = does; LINES[who] = words; LATE[who] = late; await fetchFigure(who, level.game.renderer, !level.photo); const s = (this[who] = new Soul(this, who)); s.update(0.02); s.f.update(0.02, 0); s.f.group.visible = false; return s; }
  /** After everything else is there: their faces, for the frame in which one reads what they say */
  portraits() { this.faces = cameos(this.level, this.list); }
  /** Nobody talks while somebody else does, or while she is busy */
  get free() { const G = this.level.game; return this.quiet <= 0 && G.state === 'play' && !G.hud.open && !this.list.some((s) => s.word > 0) && !this.busy; }
  /** She sits with somebody, or plays: nobody else says anything then */
  get busy() { const h = this.level.cat.host; return !!h && h !== this.level.drift.paddler && !h.holds; }
  /** What this one says when she clicks: a list of [who, text]. First of all that there is a cat on board, then what they have on their mind, and after that whatever else there is, one at a time */
  lines(s) {
    const L = LINES[s.who], E = s.late || L /* after the light, see farewell.js */, float = this.level.drift.phase === 'drift'; if (!s.said && L.first) { const two = L.answer && this[L.answer[0]]; return [[s, L.first], ...(two && !two.away && !two.talks && two.near < 8 ? [[two, L.answer[1]]] : [])]; }
    if (s.minds?.length) return s.minds.shift(); if (s.last) { const l = s.last; s.last = s.late ? null : ''; return [[s, l]]; } const l = this.#others(s); if (!l?.length) return null; const k = float && E.float ? 'float' : 'more', n = ((s.nextLine ||= {})[k] = (s.nextLine[k] ?? -1) + 1); return [[s, l[n % l.length]]];
  }
  #others(s) { const L = LINES[s.who], E = s.late || L; return this.level.drift.phase === 'drift' && E.float ? E.float : s.late ? E.more : s.more || L.more; }
  /** Has this one anything to say? */
  says(s) { const L = LINES[s.who]; return !!((!s.said && L.first) || s.minds?.length || s.last || this.#others(s)?.length); }
  /** Something they want to tell her the next time she comes by: [[who, text], ...] */
  minds(s, list) { (s.minds ||= []).push(list.map(([k, t]) => [this[k] || k, t])); }
  /** Somebody in the commons thinks of the captain. This is how the next part of the story begins (arrival.js), so it is said out loud */
  #told(dt) {
    if (!this.captain || this.quiet > 3 || (this.ask = (this.ask || 0) - dt) > 0) return; this.ask = 0.5; const G = this.level.game; if (G.noted('told_crew') || G.noted('fare1') || G.noted('farewell') || G.state !== 'play' || G.hud.open || this.next || this.level.drift.floating || (this.level.cat.host && !this.level.cat.host.holds)) return;
    const on = this.list.filter((s) => s.deck === 'commons' && s.met && !s.P.quiet && !['juno', 'matti'].includes(s.who) && s.near < 7).sort((a, b) => a.near - b.near), [a, b] = on; if (!a || on.some((s) => s.word > 0)) return; G.note('bridge'); G.note('told_crew'); for (const s of [a, b]) if (s) s.gaze = 9; const t = a.say(b ? TOLD[0] : TOLD[3]), last = { who: a, text: TOLD[2] }; this.quiet = t + 16; this.next = { t: t + 1.6, ...(b ? { who: b, text: TOLD[1], then: last } : last) };
  }
  /** Somebody has seen what she has just done. They look, and tell her when she comes by. aloud: it belongs to something the two of them have just done together, so it is said at once */
  remark(who, text, aloud) { const s = this[who]; if (!aloud) { if (s && !s.away) { s.met = true; s.gaze = Math.max(s.gaze, 4); this.minds(s, [[who, text]]); } return; } if (!this.free || s.near > 9) return; s.met = true; s.said ||= 1; s.gaze = 5; this.quiet = s.say(text) + 6; }
  /** Nobody walks through between the cat and this place, until `hold` is taken away again. Whoever is on the way there turns round */
  part(at) { this.hold = true; const s = this.walker; if (!s?.path || s.goal === s.s) return; let n = 0, m = 1e9; s.path.P.forEach((p, i) => { const d = Math.hypot(p.x - at.x, p.z - at.z); if (d < m) { m = d; n = s.path.S[i]; } }); s.goal = s.s < n ? 0 : s.path.length; }
  /** The first one who sees the dog or the fox stares, and has something to say about it when she comes by */
  #pals(dt) {
    if ((this.peer = (this.peer || 0) - dt) > 0) return; this.peer = 0.5; const G = this.level.game; for (const k in PALS) {
      const b = G[k]; if (G.noted('cr_' + k) || !G.buddies.pack.includes(b) || !this.free) continue; const near = (at, max, not) => this.list.reduce((m, s) => { const d = s.f.pos.distanceTo(at); return d < m[1] && !s.away && s !== not && s.who !== 'juno' && !(k === 'robot' && s.who === 'bench') /* he knows */ && s.met && s.deck === deckAt(b.pos.y + 0.3).key ? [s, d] : m; }, [null, max])[0], s = Math.hypot(b.pos.x, b.pos.z) > 3.7 && near(b.pos, 5); if (!s) continue;
      G.note('cr_' + k); const two = near(s.f.pos, 6.5, s), T = this.grave ? PALS_LATE : PALS; for (const o of [s, two]) if (o) Object.assign(o, { pal: b, other: 5, gaze: 5, awe: 1 }); this.minds(s, [[s, T[k][0]], ...(two ? [[two, T[k][1]]] : [])]); return;
    }
  }
  update(dt) {
    this.#pals(dt); this.#told(dt); this.hair?.update(dt, 1 - this.level.drift.weight); const { level, list } = this, cam = level.game.camera, up = floorAt(cam.position.y); this.quiet -= dt; if (this.next && (this.next.t -= dt) <= 0) { const k = this.next; this.next = null; if (!level.game.hud.open && k.who.near < 8 && !this.busy) { const t = k.who.say(k.text); this.quiet = t + 6; if (k.then) this.next = { t: t + 1.6, ...k.then }; } } this.fr.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const B = level.cat.model.bones, seen3 = (this.cat3 ||= [v(), v(), v()]); if (B) ['head', 'chest', 'hips'].forEach((n, i) => seen3[i].setFromMatrixPosition(B[n].matrixWorld));
    this.dark.start(); for (const s of list) { if (!s.legs) (level.friends ||= []).push((s.legs = legsOf(s))); if (s.away) continue; const f = s.f, on = level.picture.from ? s.deck === level.picture.from : Math.abs(cam.position.y - s.floor - 1.5) < 4; if (s.deck !== up && !s.P.walks) { s.word = Math.max(0, s.word - dt); /* a sentence ends even if she has left in the middle of it, or the portal would wait for it */ f.group.visible = false; continue; } s.way = 0; s.update(dt); f.group.visible = on; const d = f.pos.distanceTo(cam.position); this.ball.center.copy(f.pos).setY(f.pos.y + f.rise + 0.9); this.ball.radius = 1.25; const seen = on && this.fr.intersectsSphere(this.ball); f.low(d > (level.photo ? 9 : 5)); s.skip = (s.skip || 0) + dt; s.gone = (s.gone || 0) + s.way; if (seen || (on && d < 3) || s.skip > 0.25) { f.update(Math.min(s.skip, 0.25), s.gone); s.skip = s.gone = 0; } if (on) { this.dark.add(s); f.veil(dt, cam.position, level.cat.host?.soul === s || level.cat.host?.cast?.includes(s) ? NOBODY : seen3); /* whoever she talks to is always there */ } }
    this.dark.end();
  }
}
