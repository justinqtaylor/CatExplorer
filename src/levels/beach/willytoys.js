import { clamp, damp, TAU, wrapAngle } from '../../core/util.js';
import { befriend, shins } from '../../entities/rub.js';
import { Toy } from '../toy.js';
import { V, flat } from './isle/base.js';
import { Chat, Stay, live, person, portrait } from './reeftoys.js';
import { Tipsy } from './tipsy.js';
import { BAR, LOW, TAKEN } from './town/willy.js';

// Willy's Place, see town/willy.js: the counter that goes all the way round, the stool that turns, and a lap that looks at the sea.

export const WILLY_ACTIVITY = { id: 'willy', name: 'Willy’s Place', hint: 'The little bar under the trees, on the shore south of the Brown House', cap: 12, again: true };
const tmp = new V(), HALF = Math.PI / 2;
/** Points for the first time, and the words alone after that. */
const pay = (toy, key, n, label, at) => { const G = toy.game; if (G.noted(key)) { G.hud.pop(0, label, at); return; } G.note(key); toy.earn(n, label, at); G.audio.gain(4); G.particles.sparkle(tmp.copy(at).setY(at.y + 0.3), 10); };

const KEEPER = { who: 'tender', tone: 'deep', old: 0.3, stout: 1, hair: { tint: [0.03, 0.024, 0.02], cut: 0.06, side: 0.02 }, hat: 'cap', hatColor: 0x2f6b48, top: { color: '#d9d4c2', print: '' }, bottom: { color: '#47494c', print: '' }, cut: 0.42, size: 1.14 };
const MAN = { who: 'barman', tone: 'brown', old: 0.2, stout: 0.9, hair: { tint: [0.05, 0.036, 0.026], cut: 0.08 }, top: { color: '#2f4a78', print: 'leaves' }, bottom: { color: '#b8a582', print: '' }, cut: 0.42, size: 1.12 };
const WOMAN = { who: 'barlady', woman: true, tone: 'brown', old: 0.2, stout: 0.9, hair: { tint: [0.035, 0.026, 0.022], cut: 1, fringe: 0.014, bun: 0.04 }, trim: '#f4ead8', top: { color: '#d0603f', print: 'flowers' }, rings: true, size: 1.07 };
const HAT = { who: 'lapman', tone: 'brown', old: 0.85, stout: 1, hair: { tint: [0.6, 0.59, 0.57], cut: 0.07, side: 0.025 }, hat: 'straw', hatColor: 0xe8cf9c, band: 0x3a5a86, top: { color: '#8fa9bf', print: '' }, bottom: { color: '#b5ac98', print: '' }, cut: 0.42, size: 1.13 };
const BOARDS = '<stop offset="0" stop-color="#7fb67c"/><stop offset=".6" stop-color="#6ca56a"/><stop offset=".61" stop-color="#5b3a26"/><stop offset="1" stop-color="#4c301f"/>', SEAVIEW = '<stop offset="0" stop-color="#a9d4ea"/><stop offset=".5" stop-color="#cfe8f0"/><stop offset=".51" stop-color="#2fa9bd"/><stop offset=".7" stop-color="#4fc3c9"/><stop offset=".71" stop-color="#eadfc4"/><stop offset="1" stop-color="#ddcfae"/>';
const KEEPER_PIC = portrait('wla', { sky: BOARDS, skin: ['#7a5038', '#653f2b', '#472a1b'], hair: '#14100d', shirt: '#d9d4c2', print: '#d9d4c2', hat: 'cap', band: '#2f6b48' }), HAT_PIC = portrait('wlb', { sky: SEAVIEW, skin: ['#9a6a4a', '#84573b', '#5f3b27'], hair: '#c9c6c0', shirt: '#8fa9bf', print: '#8fa9bf', hat: 'straw', band: '#3a5a86' });
const SAY = {
  hail: 'Hello, cat, sit wherever you like.', up: 'The counter goes all the way round, if you feel like a walk. Just mind the glasses.', round: ['All the way round, and you didn’t knock over a single glass.', 'Round again? You know the way by now.', 'You know, I’d only just wiped that.'],
  lap: ['Come up, there’s room for you.', 'From here you can see all the way to the horizon.', 'I come here for the shade, mostly, but the view is nice too.', 'All the chairs here face the water, and I like that.'], thanks: 'Come back whenever you like, because I’m usually in this chair.',
};
/** The number of the next line, never the same one twice in a row. */
const next = (list, was) => { let i; do i = (Math.random() * list.length) | 0; while (i === was && list.length > 1); return i; };

/** Everybody at the bar, and the way round on the counter. */
class Round extends Toy {
  constructor(level, S) {
    super(level, 'willy'); this.S = S; this.at = S.k.world(0, BAR.top, 0); const K = BAR.keeper, put = (look, x, z, ry, seat) => { S.k.cylinder(x, z, 0.19, seat + 0.78, seat - 0.06, 'nocam'); return person(level, S, look, x, z, ry, seat); };
    this.keeper = put(KEEPER, K.x, K.z, HALF, K.seat); this.folk = [this.keeper, ...BAR.guests.map(([x, z], i) => put(i ? MAN : WOMAN, x, z, -HALF + (i ? 0.14 : -0.14), BAR.stool))]; this.chat = new Chat(this.game, 'The man behind the counter', 104, KEEPER_PIC, this.keeper); this.sum = 0; this.off = 9; this.hold = 0; this.last = -1; this.q = new V();
    this.marks = [{ pos: S.k.world(BAR.mid, BAR.top + 0.1, 0.6), label: 'The counter' }];
  }
  markers() { return this.marks; }
  /** Where she is, seen from the middle of the bar. */
  #own(P) { const { at } = this.S, c = Math.cos(at.yaw), s = Math.sin(at.yaw), x = P.x - at.x, z = P.z - at.z; return this.q.set(x * c - z * s, P.y - at.y, x * s + z * c); }
  /** Cats do not walk off a counter by mistake: at the edge she stops, and at a corner too. Going on for a moment or jumping still takes her down. */
  #steady(dt, p) {
    const { at } = this.S, q = this.q, c = Math.cos(at.yaw), s = Math.sin(at.yaw), v = p.vel, w = { x: v.x * c - v.z * s, z: v.x * s + v.z * c }, far = BAR.out - 0.09, near = BAR.in + 0.06, side = Math.abs(q.x) > Math.abs(q.z) ? 'x' : 'z'; let edge = null;
    for (const k of ['x', 'z']) { const o = Math.sign(q[k]), d = Math.abs(q[k]), go = w[k] * o; if (d > far && go > 0) edge = [k, far * o]; else if (k === side && d < near && go < 0) edge = [k, near * o]; }
    if (!edge) { this.hold = Math.max(0, this.hold - dt * 2); return; } if ((this.hold += dt) > 0.7) return; const [k, to] = edge; q[k] = to; w[k] = 0; v.x = w.x * c + w.z * s; v.z = -w.x * s + w.z * c; p.pos.x = at.x + q.x * c + q.z * s; p.pos.z = at.z - q.x * s + q.z * c;
  }
  update(dt) {
    const p = this.cat, P = p.pos, G = this.game, d = flat(P, this.at); this.chat.gone(dt, d); for (const m of this.folk) { const dx = P.x - m.head.x, dz = P.z - m.head.z, a = m.g.group.rotation.y; m.see = d < 9 && dx * Math.sin(a) + dz * Math.cos(a) > -0.15 ? (m.eye ||= new V()).copy(P).setY(P.y + 0.36) : null; live(m, dt, d); }
    if (d > 14) { this.sum = 0; this.prev = undefined; return; } if (d < 6 && !this.hailed && !(this.level.quiet > 1.4) /* the name of the place first */ && G.state === 'play' && !p.host && !G.hud.open) { this.hailed = true; this.chat.call(SAY.hail); }
    const q = this.#own(P), m = Math.max(Math.abs(q.x), Math.abs(q.z)), on = !p.host && Math.abs(P.y - this.at.y) < 0.08 && m > BAR.in - 0.12 && m < BAR.out + 0.12; if (!on) { if ((this.off += dt) > (p.grounded ? 0.3 : 1.3)) { this.sum = 0; this.prev = undefined; } return; }
    this.off = 0; if (p.grounded) this.#steady(dt, p); const a = Math.atan2(q.x, q.z); if (this.prev !== undefined) this.sum += wrapAngle(a - this.prev); this.prev = a; if (!this.told && p.speed > 0.4) { this.told = true; this.chat.call(SAY.up); }
    if (Math.abs(this.sum) > TAU - 0.2) { this.sum = 0; const first = !G.noted('wil0'); pay(this, 'wil0', 5, 'Once round the counter', P); p.happy = 3; this.last = first ? 0 : next(SAY.round, this.last); this.chat.call(SAY.round[this.last]); }
  }
}

/** The stool that turns. Every click pushes it on. */
class TurnStool extends Stay {
  exit = 'Hop down';
  constructor(level, S) { const [x, z] = BAR.turning; super(level, 'willy', S, x, z, BAR.stool); this.spot = S.seat.pos.clone(); this.seat = S.seat.group; this.pace = 0; this.view = { yaw: S.at.yaw + 0.5, pitch: 0.16, dist: 2.5, look: this.spot.clone().setY(this.spot.y + 0.25) }; this.marks = [{ pos: this.spot.clone().setY(this.spot.y + 0.1), label: 'A stool that turns' }]; }
  markers() { return this.marks; }
  target(p) { return this.rest > 0 || !p.grounded || p.model.held || flat(p.pos, this.spot) > 1.3 || Math.abs(p.pos.y - this.spot.y) > 1 ? null : { pos: this.spot, label: 'Hop on the stool that turns', range: 2, act: () => { this.go(p, this.spot, p.yaw, 'sit'); this.pace = 0; this.turns = 0; this.paid = false; this.dir = Math.random() < 0.5 ? -1 : 1; } }; }
  /** The iron under the seat complains. */
  #squeak(k) { const f = 210 + Math.random() * 60; this.game.audio.voice({ pitch: [f, f * 1.5, f * 1.2], form1: [900, 1300, 1000], form2: [2300, 2700, 2400], t: 0.16, g: 0.02 + 0.03 * k }); }
  control(dt, p, input, mv) {
    const there = this.settle(p, dt), G = this.game; if (!there) return true; if (this.t > 0.6 && !this.told) { this.told = true; G.hud.hint('Click to turn it', 5); }
    if (this.t > 0.6 && input.hit('act')) { this.pace = clamp(this.pace + this.dir * 5.2, -13, 13); G.audio.hiss({ f0: 900, f1: 500, t: 0.18, g: 0.07, q: 1.1 }); this.#squeak(1); }
    const a = this.pace * dt; p.yaw = this.face = wrapAngle(this.face + a); this.turns += Math.abs(a) / TAU; if (this.turns > 3 && !this.paid) { this.paid = true; pay(this, 'wil1', 3, 'Round and round', tmp.copy(p.pos).setY(p.pos.y + 0.5).clone()); p.happy = 3; } return !this.leaving(input, mv);
  }
  /** The seat goes on turning for a while when she has left it. */
  update(dt) { this.rest -= dt; if (!this.pace) return; const s = this.seat.rotation, was = Math.floor(s.y / 2.1); s.y += this.pace * dt; if (Math.floor(s.y / 2.1) !== was && Math.abs(this.pace) < 5 && this.far < 12) this.#squeak(0.3); this.pace = damp(this.pace, 0, 0.55, dt); if (Math.abs(this.pace) < 0.12) this.pace = 0; }
}

/** The man in the straw hat, in the middle of the row. There is always room on his knees. */
export class SeaLap extends Stay {
  exit = 'Hop down';
  constructor(level, S) {
    const C = S.chairs[TAKEN]; super(level, 'willy', S, C.x, C.z, C.y + LOW); this.yaw = S.at.yaw + C.ry; const s = Math.sin(C.ry), c = Math.cos(C.ry); this.man = person(level, S, HAT, C.x, C.z, C.ry, C.y + LOW); S.k.cylinder(C.x - s * 0.04, C.z - c * 0.04, 0.17, C.y + LOW + 0.8, C.y + LOW, 'nocam'); this.spot = this.w(C.x + s * 0.27, C.y + LOW + 0.15, C.z + c * 0.27);
    this.chat = new Chat(this.game, 'The man in the straw hat', 98, HAT_PIC, this.man); this.pat = [new V(), new V()]; this.last = -1; befriend(this, shins(this.man.g, S.at.y + C.y), { known: () => this.game.noted('wil2') }); this.view = { yaw: this.yaw + Math.PI + 0.75, pitch: 0.2, dist: 2.6, look: this.spot.clone().setY(this.spot.y + 0.2) }; this.marks = [{ pos: this.man.head, label: 'Somebody with a lap' }];
  }
  markers() { return this.marks; }
  target(p) { return this.rest > 0 || !p.grounded || p.model.held || flat(p.pos, this.spot) > 1.4 || Math.abs(p.pos.y - this.spot.y) > 1 ? null : { pos: this.spot, label: 'Climb onto the lap', range: 2.2, act: () => { this.go(p, this.spot, this.yaw + HALF, 'loaf'); this.said = this.paid = this.bye = false; } }; }
  control(dt, p, input, mv) {
    const there = this.settle(p, dt); if (!there) return true; const t = this.t, G = this.game; p.happy = Math.max(p.happy, 1); p.pose = t < 6 ? 'loaf' : 'sleep'; p.model.purr = damp(p.model.purr || 0, t > 1.2 ? 1 : 0, 2, dt);
    if (t > 0.9 && !this.said) { this.said = true; this.last = G.noted('wil2') ? next(SAY.lap, this.last) : 0; this.chat.call(SAY.lap[this.last]); } if (t > 3.4 && !this.paid) { this.paid = true; pay(this, 'wil2', 4, 'A lap with a view of the sea', tmp.copy(p.pos).setY(p.pos.y + 0.4).clone()); G.particles.hearts(tmp.copy(p.pos).setY(p.pos.y + 0.5), 3); } if (t > 9 && !this.bye) { this.bye = true; this.chat.call(SAY.thanks); }
    const click = t > 0.9 && input.hit('act'); if (click && t < 5) G.hud.sayAll(); /* a click in the middle of his words only shows the rest of them */ return !(this.leaving(input, mv) || (click && t >= 5));
  }
  released(p) { super.released(p); p.model.purr = 0; }
  update(dt) {
    this.rest -= dt; const p = this.cat, m = this.man, d = this.far, on = p.host === this && this.t > 0.7; this.chat.gone(dt, d); const dx = p.pos.x - m.head.x, dz = p.pos.z - m.head.z; m.see = on || (d < 7 && dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw) > 0) ? (m.eye ||= new V()).copy(p.pos).setY(p.pos.y + 0.3) : null; m.mood = on ? 'pet' : 'sit';
    if (on) { const s = Math.sin(p.yaw), c = Math.cos(p.yaw); this.pat[0].set(p.pos.x + s * 0.12, p.pos.y + 0.27, p.pos.z + c * 0.12); this.pat[1].set(p.pos.x - s * 0.1, p.pos.y + 0.25, p.pos.z - c * 0.1); m.pat = this.pat; } else m.pat = null; live(m, dt, d);
  }
}

export function willyToys(level, S) { const round = new Round(level, S); return [new TurnStool(level, S), new SeaLap(level, S), new Tipsy(level, S, round.folk[2]), round]; }
