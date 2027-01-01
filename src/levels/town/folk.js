import * as THREE from 'three';
import { clamp, damp, dampAngle, rng } from '../../core/util.js';
import { along, chains } from './street.js';
import { ASIDE, LEASHED } from './dogs.js';
import { Closet } from './closet.js';
import { deckAt, pierAt, WALK } from './wharf.js';
import { cloth, Crowd, depth, fetchFolk, Person, wear } from './wear.js';

// The people on Commercial Street on a day in summer: couples hand in hand, friends, families from out of town, and people who live here until September. In this town they walk in the middle of the road.
// Each party keeps to a lane, a line along the street that leads around poles, benches and terraces. They are always the same parties, and they are always where the cat is: who walks out of sight at one end comes back at the other.

const V3 = THREE.Vector3, V = new V3(), HALF = 7, STEP = 0.5, SIDE = 0.25, NO = (2 * HALF) / SIDE + 1, WIN = 78;

/** What there is in the closets here: [figure, clothes] by name */
const DENIM = '#5d7fa6', PALE = '#9db4c9', KHAKI = '#c9b48c', WHITE = '#ece6d8', CANVAS = '#e9e4d8';
const WHO = {
  // Men
  dad: ['m1', { top: '#c8d2da', print: 'ptown', hat: '#2f4a72', band: '#2f4a72', shoe: '#e4e0d6' }], dad2: ['m1', { top: '#7f9f86', print: 'lobster', hat: '#b9a880', band: '#8c4a3a', legs: '#6f7f8f', shoe: '#8a8f94' }], dad3: ['m8', { top: '#e8e4da', print: 'lobster', legs: KHAKI, shoe: '#9a9ea2' }],
  curls: ['m2', { top: '#23262c', print: 'stripes', legs: '#b8a07a', shoe: CANVAS }], curls2: ['m2', { cloth: 'patches', legs: WHITE, shoe: '#c25a43' }], curls3: ['m2', { cloth: 'rainbow', legs: DENIM, shoe: '#e6b73c' }],
  beard: ['m3', { cloth: 'hibiscus', legs: WHITE, shoe: CANVAS }], beard2: ['m3', { cloth: 'lemons', legs: '#d98598', shoe: CANVAS }], beard3: ['m3', { cloth: 'wave', legs: '#e6dbc2', shoe: '#7a4a32' }],
  bucket: ['m4', { cloth: 'indigo', hat: '#e2b13c', legs: '#d8cdb2', shoe: '#4a6a7a' }], bucket2: ['m4', { top: '#f0ece0', print: 'love', hat: '#7a9a6a', legs: '#6a5a72', shoe: CANVAS }],
  red: ['m5', { cloth: 'oranges', legs: '#4f7f86', shoe: CANVAS }], red2: ['m5', { cloth: 'breton', legs: '#c8553f', shoe: '#e8e2d4' }], red3: ['m5', { top: '#d9a62e', legs: PALE, shoe: '#5a4a3a' }],
  tank: ['m6', { top: '#e0694a', legs: WHITE, shoe: CANVAS }], tank2: ['m6', { top: '#f1ede2', legs: '#d9b23c', shoe: '#2f6f7f' }], tank3: ['m6', { top: '#6f4a86', legs: PALE, shoe: CANVAS }],
  sixty: ['m7', { cloth: 'palms', hat: '#e2cfa0', band: '#27405e', legs: KHAKI, shoe: '#8a5a3a' }], sixty2: ['m7', { cloth: 'shells', hat: '#efe4c8', band: '#a83a34', legs: WHITE, shoe: '#4a6a8a' }], sixty3: ['m7', { cloth: 'dots', hat: '#cdb27a', band: '#2a2a2a', legs: '#7a8a5a', shoe: CANVAS }],
  blond: ['m8', { top: '#f3a9a0', legs: '#f0ece2', shoe: CANVAS }], blond2: ['m8', { top: '#3f8f86', print: 'loveW', legs: '#e8a03c', shoe: '#e8e4da' }], blond3: ['m8', { cloth: 'indigo', hair: '#d56a9a', legs: DENIM, shoe: '#22252a' }],
  cap: ['m9', { top: '#f0c33f', hat: '#c9405f', band: '#c9405f', legs: '#3f7fa0', shoe: CANVAS }], cap2: ['m9', { top: '#26282e', hat: '#e9e2d0', band: '#2f7a6a', legs: '#e58a6f', shoe: '#e6e2d8' }],
  // Women
  mom: ['w1', { cloth: 'gingham', legs: PALE, shoe: CANVAS }], mom2: ['w1', { top: '#8fb4c4', legs: WHITE, shoe: '#b98a5a' }], teal: ['w1', { cloth: 'wave', hair: '#4fa3a8', legs: '#33405a', shoe: '#e0b03c' }],
  bob: ['w2', { cloth: 'dots', legs: '#7f2f45', shoe: '#b5522f' }], bob2: ['w2', { cloth: 'hibiscus', legs: WHITE, shoe: '#8a5a3a' }], bob3: ['w2', { top: '#e7e0d0', legs: '#5a7a52', shoe: '#5a3a2a' }],
  pink: ['w3', { top: '#2f5552', print: 'loveW', hat: '#e08fa4', legs: PALE, shoe: CANVAS }], pink2: ['w3', { cloth: 'patches', hat: '#efe6cf', legs: '#8a4a3a', shoe: '#e4c04a' }], mom3: ['w3', { top: '#e9e5da', print: 'ptown', hat: '#8fa6b8', legs: DENIM, shoe: '#cfd2d4' }],
  fringe: ['w4', { cloth: 'rainbow', legs: DENIM, shoe: CANVAS }], fringe2: ['w4', { top: '#d8583f', print: 'smallW', legs: '#e8e0cc', shoe: '#2c4a6a' }],
  silver: ['w5', { cloth: 'breton', hair: '#d6d6d4', legs: DENIM, shoe: '#c04a3c' }], silver2: ['w5', { cloth: 'palms', hair: '#c4c6c8', legs: WHITE, shoe: '#a8845a' }],
  straw: ['w6', { top: '#f2eee4', print: 'heart', hat: '#e6d3a6', band: '#7a3f6e', legs: '#c9a24a', shoe: CANVAS }], straw2: ['w6', { cloth: 'oranges', hat: '#dcc48e', band: '#2f6a5a', legs: '#f0eadc', shoe: '#7a5236' }],
  plum: ['w7', { top: '#bccf8f', hair: '#7a3560', legs: '#454a6a', shoe: CANVAS }], plum2: ['w7', { cloth: 'indigo', hair: '#b8443a', legs: WHITE, shoe: '#2a2a2e' }],
  afro: ['w8', { cloth: 'lemons', legs: WHITE, shoe: '#9a5a34' }], afro2: ['w8', { cloth: 'shells', legs: '#d9a43a', shoe: '#7a3f2a' }], bun: ['w9', { cloth: 'wave', legs: '#e8dcc0', shoe: CANVAS }], bun2: ['w9', { top: '#ef8f6a', legs: DENIM, shoe: '#e9d9a0' }],
  // Children
  boy: ['k1', { top: '#e9e4d4', print: 'sun', hat: '#2f6a9a', band: '#2f6a9a', legs: '#5a7a52', shoe: '#c04a3c' }], boy2: ['k1', { cloth: 'rainbow', hat: '#d8a83a', band: '#8a3a34', legs: '#34507a', shoe: '#e4e0d6' }], kid: ['k2', { top: '#d8a62e', print: 'anchor', legs: '#3a5a7a', shoe: '#e4e0d6' }], kid2: ['k2', { cloth: 'breton', legs: '#b0533f', shoe: '#3a4a5a' }], girl: ['k3', { cloth: 'dots', legs: PALE, shoe: '#c8506a' }], girl2: ['k3', { cloth: 'lemons', legs: '#e6e0d0', shoe: '#5a8ab0' }],
};
/** Who goes with whom, and how: hands: two hand in hand. pair: side by side. family: two grown-ups, the first child at somebody's hand. three: friends. one: alone. The number: how soon they stay at home on a slow machine */
const PARTIES = [
  ['hands', 'beard sixty', 1], ['hands', 'pink bun', 1], ['family', 'dad mom boy', 1], ['one', 'curls', 1], ['hands', 'tank blond', 1], ['pair', 'silver straw', 1], ['one', 'teal', 1], ['hands', 'fringe plum', 1], ['family', 'dad3 mom2 girl kid2', 1], ['three', 'cap bucket red', 1],
  ['hands', 'curls2 red2', 2], ['one', 'sixty2', 2], ['hands', 'silver2 afro', 2], ['family', 'pink2 bob3 kid', 2], ['pair', 'beard2 cap2', 2], ['hands', 'dad2 mom3', 2], ['one', 'blond3', 2], ['three', 'bob fringe2 afro2', 2], ['hands', 'bucket2 tank2', 2],
  ['hands', 'sixty3 beard3', 3], ['one', 'plum2', 3], ['hands', 'straw2 teal', 3], ['family', 'blond2 curls3 girl2', 3], ['pair', 'bun2 bob2', 3], ['one', 'tank3', 3], ['hands', 'red3 blond', 3], ['family', 'dad mom3 boy2 girl', 3], ['one', 'silver', 3], ['hands', 'pink fringe', 3], ['one', 'bucket', 3],
  // Out on the pier
  ['family', 'dad2 pink2 boy girl2', 1, 'pier'], ['hands', 'cap red', 1, 'pier'], ['hands', 'silver2 straw2', 1, 'pier'], ['one', 'tank3', 1, 'pier'], ['pair', 'mom2 bob', 2, 'pier'], ['hands', 'afro2 teal', 2, 'pier'], ['three', 'blond3 fringe2 curls', 2, 'pier'], ['family', 'dad3 mom kid2', 2, 'pier'], ['one', 'sixty3', 2, 'pier'], ['hands', 'beard3 tank', 3, 'pier'], ['hands', 'plum bun2', 3, 'pier'], ['pair', 'sixty silver', 3, 'pier'], ['one', 'straw', 3, 'pier'], ['hands', 'curls3 bucket2', 3, 'pier'],
  // Quieter: Bradford Street, and Commercial Street beyond the middle of town
  ['hands', 'sixty beard2', 1, 'bradford'], ['one', 'bob3', 1, 'bradford'], ['pair', 'mom2 silver2', 1, 'bradford'], ['one', 'red2', 1, 'bradford'], ['family', 'dad2 mom kid', 2, 'bradford'], ['hands', 'afro bun2', 2, 'bradford'], ['one', 'curls3', 2, 'bradford'], ['hands', 'blond tank3', 3, 'bradford'], ['one', 'straw2', 3, 'bradford'],
  ['hands', 'straw bob2', 1, 'west'], ['one', 'sixty3', 1, 'west'], ['family', 'dad pink girl', 1, 'west'], ['hands', 'cap2 bucket2', 2, 'west'], ['pair', 'plum2 fringe2', 2, 'west'], ['one', 'silver', 2, 'west'], ['hands', 'curls beard3', 3, 'west'], ['one', 'afro2', 3, 'west'],
  ['hands', 'silver2 bun', 1, 'east'], ['one', 'tank', 1, 'east'], ['pair', 'sixty2 mom3', 1, 'east'], ['family', 'dad3 fringe boy2', 2, 'east'], ['hands', 'red curls2', 2, 'east'], ['one', 'plum', 3, 'east'],
];
/** Behind the counters on the pier, and in front of them: [stand, who, rank] and [stand, u along the front, who, rank] */
const SELL = [['signs', 'sixty2', 1], ['shirts', 'teal', 1], ['prints', 'silver', 1], ['glass', 'plum2', 1], ['shells', 'bucket2', 1], ['tickets', 'cap2', 1], ['tickets', 'bob3', 1], ['hats', 'red3', 2]], BUY = [['shirts', 0.5, 'dad mom3', 1], ['glass', -0.6, 'fringe2 afro', 1], ['prints', 0.9, 'beard2', 2], ['tickets', 1.2, 'blond2 tank2', 1], ['tickets', -1.1, 'dad3 mom2', 2], ['signs', 0.4, 'beard3', 2], ['shells', 0.7, 'pink2 girl2', 2]];
/** Where each walks beside the first of the party: to the left, and ahead */
const PLACE = { hands: [[0, 0], [0.5, 0]], pair: [[0, 0], [0.66, -0.06]], family: [[0, 0], [0.92, 0.02], [0.46, 0.1], [-0.55, 0.45]], three: [[0, 0], [0.64, -0.1], [-0.62, 0.08]], one: [[0, 0]] };

/** The middle of a street as a line, one point for each `step` meters: Bradford Street, and what there is of Commercial Street on both sides of the middle of town */
function outer(level, step) {
  const cut = (line, keep) => { const out = []; let part = null; for (let i = 1; i < line.length; i++) { const [a, b] = line[i - 1], [c, d] = line[i], l = Math.hypot(c - a, d - b); for (let t = 0; t < l; t += 1) { const x = a + ((c - a) * t) / l, z = b + ((d - b) * t) / l; if (keep(x, z)) { if (!part) out.push((part = [])); part.push([x, z]); } else part = null; } } return out.filter((p) => p.length > 60); };
  const r = level.town.rect || [-440, -440, 880, 1020], inside = (x, z) => x > r[0] + 25 && z > r[1] + 25 && x < r[0] + r[2] - 25 && z < r[1] + r[3] - 25, mid = []; for (let i = 0; i <= 28; i += 0.5) { const q = along(i); mid.push([q.x, q.z]); } const main = (x, z) => mid.some(([a, b]) => Math.hypot(x - a, z - b) < 9), long = (name, keep) => chains(level.town, name).flatMap((l) => cut(l, keep)).sort((a, b) => b.length - a.length);
  const [brad] = long('B', inside), rest = long('C', (x, z) => inside(x, z) && !main(x, z)), made = {}; for (const [name, p] of [['bradford', brad], ['west', rest.find((q) => q[0][0] < 0)], ['east', rest.find((q) => q[0][0] > 0)]]) { if (!p) continue; const line = (m) => { const i = clamp(Math.floor(m), 0, p.length - 2), a = p[i], b = p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, t = clamp(m - i); return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, d: [(b[0] - a[0]) / l, (b[1] - a[1]) / l] }; }; made[name] = new Lanes(level, line, p.length - 1, step); } return made;
}
/** How far beside the middle they like to walk, where it is not a street for walking */
const ASIDES = { bradford: [3.9, 4.4, 3.6], west: [3.1, 1.4, 3.6, 2.4], east: [3.1, 1.4, 3.6, 2.4] };

/** Lanes along the street */
class Lanes {
  constructor(level, line = along, count = 28, step = 0.02, H = level.heightAt) {
    const T = (this.T = []); let last = line(0), s = 0; for (let i = 0; i <= count; i += step) { const q = line(i), d = Math.hypot(q.x - last.x, q.z - last.z); s += d; last = q; T.push([s, q.x, q.z, q.d[0], q.d[1]]); } this.len = s; const n = (this.n = Math.floor(s / STEP)), S = (this.S = []); for (let k = 0, i = 0; k <= n; k++) { while (T[i + 1] && T[i + 1][0] < k * STEP) i++; const a = T[Math.max(0, i - 60)], b = T[Math.min(T.length - 1, i + 60)], l = Math.hypot(b[1] - a[1], b[2] - a[2]); S.push([T[i][1], T[i][2], (b[1] - a[1]) / l, (b[2] - a[2]) / l]); }
    // How much room there is on both sides of the middle of the road
    this.H = H; const near = (this.near = new Float32Array((n + 1) * NO).fill(1.4)), grid = new Map(), key = (x, z) => Math.floor(x / 2) * 4096 + Math.floor(z / 2); this.y = new Float32Array((n + 1) * NO); for (let k = 0; k <= n; k++) for (let j = 0; j < NO; j++) { const [x, z] = this.at(k * STEP, -HALF + j * SIDE), q = key(x, z); (grid.get(q) || grid.set(q, []).get(q)).push([k * NO + j, x, z, (this.y[k * NO + j] = H(x, z, k * STEP, -HALF + j * SIDE))]); }
    for (const c of level.physics.colliders) { if (c.type === 'mound') continue; const R = c.reach + 1.4; for (let gx = Math.floor((c.x - R) / 2); gx <= Math.floor((c.x + R) / 2); gx++) for (let gz = Math.floor((c.z - R) / 2); gz <= Math.floor((c.z + R) / 2); gz++) for (const [i, x, z, y] of grid.get(gx * 4096 + gz) || []) { if (Math.max(c.t0, c.t1 ?? -99) < y + 0.2 || Math.min(c.b0, c.b1 ?? c.b0) > y + 1.8) continue; const dx = x - c.x, dz = z - c.z, d = c.type === 'cyl' ? Math.max(0, Math.hypot(dx, dz) - c.r) : Math.hypot(Math.max(0, Math.abs(dx * c.cos - dz * c.sin) - c.hx), Math.max(0, Math.abs(dx * c.sin + dz * c.cos) - c.hz)); if (d < near[i]) near[i] = d; } } this.done = new Map();
  }
  /** Meters along the street and to its side, + toward the harbor. out: x, z and the direction of the street */
  at(s, o) { const f = clamp(s / STEP, 0, this.n - 0.001), i = f | 0, t = f - i, a = this.S[i], b = this.S[i + 1], x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, dx = a[2] + (b[2] - a[2]) * t, dz = a[3] + (b[3] - a[3]) * t; return [x - dz * o, z + dx * o, dx, dz]; }
  room(s, o) { const k = clamp(Math.round(s / STEP), 0, this.n), j = clamp(Math.round((o + HALF) / SIDE), 0, NO - 1); return this.near[k * NO + j]; }
  /** Where somebody is, seen from the street; near: about there */
  of(x, z, near) { let best = 1e9, s = 0, o = 0; const a = near == null ? 0 : Math.max(0, Math.round(near / STEP) - 24), b = near == null ? this.n : Math.min(this.n, Math.round(near / STEP) + 24); for (let k = a; k <= b; k += near == null ? 4 : 1) { const q = this.S[k], dx = x - q[0], dz = z - q[1], d = dx * dx + dz * dz; if (d < best) { best = d; s = k * STEP + dx * q[2] + dz * q[3]; o = dz * q[2] - dx * q[3]; } } return [s, o]; }
  /** The line that stays closest to `want` meters beside the middle, with room for `wide` on both sides, and does not jump */
  lane(want, wide) {
    const key = want + '|' + wide; let L = this.done.get(key); if (L) return L; const { n, near } = this, cost = new Float32Array(NO), next = new Float32Array(NO), from = new Int8Array((n + 1) * NO), c = (k, j) => { const r = near[k * NO + j]; return Math.abs(-HALF + j * SIDE - want) * 0.25 + (r < wide ? 4 + (wide - r) * 30 : 0) + (r < wide + 0.3 ? 0.4 : 0); }; for (let j = 0; j < NO; j++) cost[j] = c(0, j);
    for (let k = 1; k <= n; k++) { for (let j = 0; j < NO; j++) { let b = cost[j], f = 0; for (const d of [-1, 1]) { const q = cost[j + d]; if (q != null && q + 0.9 < b) { b = q + 0.9; f = d; } } next[j] = b + c(k, j); from[k * NO + j] = f; } cost.set(next); }
    let j = cost.indexOf(Math.min(...cost)); L = new Float32Array(n + 1); for (let k = n; k >= 0; k--) { L[k] = -HALF + j * SIDE; j += from[k * NO + j]; } for (let r = 0; r < 3; r++) { const q = L.slice(); for (let k = 0; k <= n; k++) { let a = 0, m = 0; for (let e = -4; e <= 4; e++) { const v = q[k + e]; if (v != null) { a += v; m++; } } L[k] = a / m; } } this.done.set(key, L); return L;
  }
  on(L, s) { const f = clamp(s / STEP, 0, this.n - 0.001), i = f | 0; return L[i] + (L[i + 1] - L[i]) * (f - i); }
}

export async function loadFolk(level) { await fetchFolk(level.game.renderer, level.game.settings.quality === 'low'); }

export class Folk {
  constructor(level) {
    this.level = level; const n = PARTIES.reduce((k, p) => k + p[1].split(' ').length, 0); this.crowd = new Crowd(level, n + 104, cloth, (p, out) => out.set(0, 0, 0), depth); this.crowd.reachNear = 8; const front = [...level.drag.room(), ...level.jake.room()]; this.lanes = new Lanes(level); /* she can watch the two at the cafe and the man with the guitar in peace: everybody else walks around the place in front of them */ level.physics.drop(front); for (const c of front) c.on = false; this.pier = new Lanes(level, pierAt, 371, 0.3, (x, z, s, o) => deckAt(s, o)); this.outer = outer(level, 0.3); this.ways = [this.lanes, this.pier, ...Object.values(this.outer)]; this.parties = []; this.still = []; this.closet = new Closet(); const R = rng(41), ph = level.physics;
    PARTIES.forEach(([kind, names, rank, where], i) => {
      const dir = i % 2 ? 1 : -1, seats = PLACE[kind], who = names.split(' ').map((k, j) => { const [fig, w] = this.closet.next(WHO[k][0], k, WHO[k][1]), p = this.crowd.add(new Person(this.crowd, fig, wear(fig, w), fig[0] === 'k' ? R.range(0.8, 0.98) : R.range(0.965, 1.035))); [p.dx, p.dz] = seats[j]; p.rank = rank; p.party = i; p.play('rest', true); p.body = ph.addCylinder({ x: 0, z: 0, r: 0.16, top: 60, bottom: 0, tag: 'nocam' }); p.body.soft = true; return p; });
      const leashed = LEASHED.find((d) => d.who === names && d.where === (where || 'street')), xs = who.map((p) => p.dx); if (leashed) xs.push((who[1] || who[0]).dx + ASIDE); const mid = (Math.min(...xs) + Math.max(...xs)) / 2; who.forEach((p) => (p.dx -= mid)); const g = { kind, who, rank, leashed, dir, i, way: !where ? this.lanes : where === 'pier' ? this.pier : this.outer[where], wide: (Math.max(...xs) - Math.min(...xs)) / 2 + 0.26, want: dir * (ASIDES[where] || [1.1, 3.2, 2.0, 0.6, 4.4])[i % (ASIDES[where]?.length || 5)], s: 0, o: 0, v: 0, top: { hands: 0.82, pair: 0.95, family: 0.72, three: 0.92, one: 1.08 }[kind] * R.range(0.9, 1.1), t: R.range(14, 50), gait: ['walk', 'slow', 'walk'][i % 3], e: 0, stop: 0 }; g.L = g.way.lane(g.want, Math.round(g.wide * 4) / 4); g.at = R(); this.parties.push(g);
      if (kind === 'hands') this.#hands(who[0], who[1]); if (kind === 'family') this.#hands(who[2], who[1], true);
    });
    this.#stands(); this.set(level.game.settings.quality); this.place(true);
  }
  /** Those who stay where they are: at the stands on the pier */
  #stands() {
    const L = this.level, ph = L.physics, add = (name, x, y, z, yaw, rank, sells) => { const [fig, w] = this.closet.next(WHO[name][0], name, WHO[name][1]), p = this.crowd.add(new Person(this.crowd, fig, wear(fig, w), fig[0] === 'k' ? 0.9 : 0.97 + ((this.still.length * 37) % 7) * 0.01)); p.pos.set(x, y, z); p.yaw = p.home = yaw; p.rank = rank; p.sells = sells; p.play(sells ? 'rest' : 'wait', true); p.idle = 2 + ((this.still.length * 1.7) % 5); p.body = ph.addCylinder({ x, z, r: 0.17, top: y + 1.7 * p.tall, bottom: y, tag: 'nocam' }); p.body.soft = true; this.still.push(p); return p; }, seen = {};
    for (const [what, name, rank] of SELL) { const s = L.stands.find((q) => q.what === what), n = (seen[what] = (seen[what] || 0) + 1), u = what === 'tickets' ? (n === 1 ? 1.2 : -1.2) : s.L * 0.22, a = s.front.at(u, 0, -0.98), f = s.front.out; add(name, a[0], s.y + 0.03, a[2], Math.atan2(f[0], f[1]), rank, true).stand = s; }
    for (const [what, u, names, rank] of BUY) { const s = L.stands.find((q) => q.what === what), f = s.front.out; names.split(' ').forEach((name, i, all) => { const a = s.front.at(u + (i - (all.length - 1) / 2) * 0.68, 0, 0.82 + i * 0.05); add(name, a[0], WALK, a[2], Math.atan2(-f[0], -f[1]) + (all.length > 1 ? (i ? -1 : 1) * 0.22 * -1 : 0.1), rank, false).stand = s; }); }
  }
  /** They look over the goods, talk, and turn to a cat that comes by */
  #wait(dt, cat, G) {
    const here = this.pier.here !== false; for (const p of this.still) {
      const on = p.want && here; if (p.on !== on) { p.on = on; p.body.on = on; } if (!on) continue; const d = Math.hypot(p.pos.x - cat.pos.x, p.pos.z - cat.pos.z); if (d > 60 && !p.fresh) continue; if ((p.idle -= dt) < 0) { p.idle = 4 + Math.random() * 6; p.play((p.sells ? ['rest', 'rest', 'look', 'chat'] : ['wait', 'look', 'rest', 'chat'])[Math.floor(Math.random() * 4)]); } if ((p.chat = (p.chat ?? Math.random() * 8) - dt) < 0) { p.chat = 5 + Math.random() * 9; p.say = 1.5 + Math.random() * 2.5; } if (p.say > 0) p.say -= dt; p.talk = p.say > 0 ? 1 : 0; const other = this.still.find((q) => q !== p && q.on && q.stand === p.stand && (p.say > 0 ? q.sells !== p.sells : q.say > 0));
      p.look = d < 3 && G.state === 'play' ? (p.eye_ ||= new V3()).copy(cat.pos).setY(cat.pos.y + 0.2) : other?.fresh ? other.lips((p.eye2 ||= new V3())) : null; p.tick(dt, 0);
    }
  }
  /** b walks at the left of a, and their hands meet between them */
  #hands(a, b, child) { const g = (b.dx - a.dx) / 2, y = child ? 0.9 * a.fig.H[4] * a.tall : 0.8, put = (p, s, d) => ({ at: new V3(s * d, y / p.tall, 0.05), z: child && p === a ? new V3(s * 0.4, 0.75, 0.1) : new V3(s * 0.12, -1, 0.14), y: new V3(s, 0.1, 0), out: 1 }); a.arms = { L: put(a, 1, g) }; b.arms = { ...b.arms, R: put(b, -1, g) }; }
  /** Fewer people on a slow machine */
  set(q) { const top = { high: 3, medium: 2, low: 1 }[q] ?? 3; for (const g of this.parties) { g.on = g.rank <= top; this.#show(g); } for (const p of this.still) p.want = p.rank <= top; }
  /** Only those who belong where she is */
  #show(g) { const on = g.on && g.way.here !== false; for (const p of g.who) if (p.on !== on) { p.on = on; p.body.on = on; } }
  /** Spreads them over the street around the cat */
  place() { for (const L of this.ways) this.#again(L, this.#cat(L)[0], 0); }
  #cat(L) { const p = this.level.game.player?.pos || this.level.spawn; return L.of(p.x, p.z); }
  /** Puts everybody of a party where they belong. Returns nothing; each knows how far it came */
  #stand(g, dt, now) {
    const [x, z, dx, dz] = g.way.at(g.s, g.o), pier = g.way === this.pier, H = this.level.heightAt, Y = (px, pz) => { if (!pier) return H(px, pz); const ex = px - x, ez = pz - z; return deckAt(g.s + ex * dx + ez * dz, g.o + ez * dx - ex * dz); }; if (now) { g.x = x; g.z = z; g.yaw = Math.atan2(dx * g.dir, dz * g.dir); } const mx = x - g.x, mz = z - g.z; g.x = x; g.z = z; const want = g.stop > 0 && g.face != null ? g.face : Math.hypot(mx, mz) > 1e-4 ? Math.atan2(mx, mz) : g.yaw; g.yaw = now ? g.yaw : dampAngle(g.yaw, want, 3, dt); const c = Math.cos(g.yaw), s = Math.sin(g.yaw), ph = this.level.physics;
    for (const p of g.who) { const px = x + p.dx * c + p.dz * s, pz = z - p.dx * s + p.dz * c; p.way = now ? 0 : Math.hypot(px - p.pos.x, pz - p.pos.z); { const y = Y(px, pz); p.pos.set(px, now || !pier ? y : damp(p.pos.y, y, 9, dt), pz); } p.yaw = g.yaw + (g.stop > 0 ? (p.turn || 0) * clamp(g.stop) : 0); if (p.on) { ph.move(p.body, px, pz); p.body.t0 = p.pos.y + 1.7 * p.tall; p.body.b0 = p.pos.y; if (p.body.t1 != null) { p.body.t1 = p.body.t0; p.body.b1 = p.body.b0; } } }
  }
  #walk(g, dt, cs, co, cat, cam) {
    const L = g.way; let top = g.top, push = 0; const d0 = (g.s - cs) * g.dir;
    // Out of sight behind the cat's back, and in again far ahead
    if (d0 > WIN || g.s < 1 || g.s > L.len - 1) { const a = clamp(cs - g.dir * (WIN - Math.random() * 6), 2, L.len - 2), away = Math.abs(a - cs); if (d0 > WIN || away > 45) { if (away < 45) { g.dir = -g.dir; g.want = -g.want; g.L = L.lane(g.want, Math.round(g.wide * 4) / 4); g.s = clamp(cs - g.dir * WIN, 2, L.len - 2); } else g.s = a; g.o = L.on(g.L, g.s); g.e = 0; this.#stand(g, dt, true); return; } g.dir = -g.dir; g.want = -g.want; g.L = L.lane(g.want, Math.round(g.wide * 4) / 4); g.s = clamp(g.s, 1.2, L.len - 1.2); }
    if (g.stop > 0) { g.stop -= dt; top = 0; if (g.stop <= 0) { g.t = 25 + Math.random() * 50; g.face = null; } }
    else if ((g.t -= dt) < 0) { if (Math.abs(g.o) > 2.6 && L.room(g.s, g.o + Math.sign(g.o) * 0.8) < 1.35) { g.stop = 6 + Math.random() * 9; const [, , dx, dz] = L.at(g.s, 0), k = Math.sign(g.o); g.face = Math.atan2(-dz * k, dx * k); for (const p of g.who) p.turn = clamp(-p.dx * 0.5, -0.5, 0.5) * 1.2; } else g.t = 2; }
    // Others on the same line: behind them slower, toward them to the right
    for (const q of this.parties) { if (q === g || !q.on || q.way !== g.way) continue; const ds = (q.s - g.s) * g.dir; if (ds < -0.5 || ds > 4.5) continue; const lat = q.o - g.o, need = g.wide + q.wide + 0.12; if (Math.abs(lat) > need) continue; const k = 1 - Math.max(0, ds) / 4.5; if (q.dir === g.dir && q.stop <= 0) { if (ds < 1.7 && (ds > 0.15 || q.i < g.i)) top = Math.min(top, q.v * 0.9); } else push += (lat > 0.05 || (Math.abs(lat) <= 0.05 && g.dir > 0) ? -1 : 1) * k * (need - Math.abs(lat)) * 1.7; }
    // A pedicab comes along, or wants to get by from behind: to the side with the room
    if (this.cabs && g.way === this.lanes) for (const c of this.cabs) { const a = (g.s - c.s) * c.dir, lat = c.o - g.o, need = g.wide + 0.95; if (a < -1.2 || a > 4 + c.v * 2.6 || Math.abs(lat) > need) continue; const side = Math.abs(lat) > 0.3 ? -Math.sign(lat) : g.evade || (g.evade = L.room(g.s, g.o + 1.5) > L.room(g.s, g.o - 1.5) ? 1 : -1); push += side * (need - Math.abs(lat)) * 2.4; if (c.wants && a < 4 && g.stop <= 0) top = Math.max(top, 0.55); if (c.dir !== g.dir && a > 0 && a < 4.5 && Math.abs(lat) < g.wide + 0.5) top *= 0.5; }
    // And the cat has the right of way
    const ds = (cs - g.s) * g.dir, lat = co - g.o; if (ds > -0.4 && ds < 2.6 && Math.abs(lat) < g.wide + 0.55 && cat.pos.y < (g.who[0].pos.y || 0) + 1.6) { push += (lat > 0 ? -1 : 1) * (1 - Math.max(0, ds) / 2.6) * (g.wide + 0.6 - Math.abs(lat)) * 2; if (Math.abs(lat) < g.wide + 0.24) top *= clamp((ds - 0.6) / 0.9); }
    g.e = damp(g.e, clamp(push, -2.2, 2.2), 1.6, dt); let to = clamp(L.on(g.L, g.s) + g.e, -HALF + 0.3, HALF - 0.3); if (L.room(g.s + g.dir * 0.6, to) < g.wide - 0.05) { const base = L.on(g.L, g.s); to = L.room(g.s, to) > L.room(g.s, base) ? to : base; }
    g.v = damp(g.v, top, 2.4, dt); if (g.v < 0.05 && top < 0.05) g.v = 0; const side = clamp((to - g.o) * 1.4, -0.45, 0.45) * clamp(g.v / 0.5); g.o += side * dt; g.s += g.dir * g.v * dt; this.#stand(g, dt);
  }
  update(dt) {
    dt = Math.min(dt, 0.05); const cat = this.level.game.player, G = this.level.game, jump = Math.hypot(cat.pos.x - (this.cx ?? 1e9), cat.pos.z - (this.cz ?? 1e9)) > 8; this.cx = cat.pos.x; this.cz = cat.pos.z; this.#free(dt, cat);
    for (const L of this.ways) {
      const q = jump || L.catS == null || L.slow > 0.5 ? L.of(cat.pos.x, cat.pos.z) : L.of(cat.pos.x, cat.pos.z, L.catS), a = L.at(q[0], 0), off = Math.hypot(a[0] - cat.pos.x, a[1] - cat.pos.z); L.slow = L.slow > 0.5 ? 0 : (L.slow || 0) + dt; const far = L.catS == null || Math.abs(q[0] - L.catS) > 40; L.catS = q[0]; L.catO = q[1]; const here = off < (L.here === false ? 95 : 110); if (far || (here && L.here === false)) this.#again(L, q[0]); if (here !== (L.here ?? true) || L.here == null) { L.here = here; for (const g of this.parties) if (g.way === L) this.#show(g); }
    }
    this.#wait(dt, cat, G);
    for (const g of this.parties) {
      if (!g.on || g.way.here === false) continue; this.#walk(g, dt, g.way.catS, g.way.catO, cat); const d = Math.hypot(g.x - cat.pos.x, g.z - cat.pos.z); if (d > 60 && !g.who[0].fresh) continue;
      g.who.forEach((p, j) => {
        const goes = g.v > 0.12, c = p.now; if (goes) { if (c !== g.gait) p.play(g.gait, false, g.who[0].tb); } else if (c === g.gait || (p.idle = (p.idle ?? 3) - dt) < 0) { p.play(['rest', 'look', 'wait', 'chat'][Math.floor(Math.random() * 4)]); p.idle = 5 + Math.random() * 6; }
        // They talk to each other, and they notice a cat
        if ((p.chat = (p.chat ?? Math.random() * 9) - dt) < 0) { p.chat = 3 + Math.random() * 9; p.say = g.who.length > 1 && !g.who.some((o) => o.say > 0) && Math.random() < 0.6 ? 1.5 + Math.random() * 3 : 0; } if (p.say > 0) p.say -= dt; p.talk = p.say > 0 ? 1 : 0; const e = Math.hypot(p.pos.x - cat.pos.x, p.pos.z - cat.pos.z), o = g.who.find((q) => q !== p && q.say > 0) || (p.say > 0 ? g.who[(j + 1) % g.who.length] : null); p.look = e < 3.2 && G.state === 'play' ? (p.eye_ ||= new V3()).copy(cat.pos).setY(cat.pos.y + 0.2) : o && o !== p && o.fresh ? o.lips((p.eye2 ||= new V3())) : null; p.tick(dt, p.way || 0);
      });
    }
  }
  /** She came from far away: they are there already */
  #again(L, s, shift = Math.random()) { const a = Math.max(2, s - WIN), b = Math.min(L.len - 2, s + WIN); this.parties.forEach((g, i) => { if (g.way !== L) return; g.s = a + ((i * 0.618 + shift) % 1) * (b - a); if (Math.abs(g.s - s) < 3) g.s += 5 * Math.sign(g.s - s || 1); g.o = L.on(g.L, g.s); g.e = 0; g.stop = 0; this.#stand(g, 1, true); }); }
  /** She must never be shut in: whoever holds her up while she wants to go somewhere lets her through */
  #free(dt, c) { const mv = this.level.game.input.move, went = Math.hypot(c.pos.x - (this.px ?? c.pos.x), c.pos.z - (this.pz ?? c.pos.z)) / dt; this.px = c.pos.x; this.pz = c.pos.z; if (mv && Math.hypot(mv.x, mv.y) > 0.4 && !c.host && went < 0.5) this.jam = (this.jam || 0) + dt; else this.jam = Math.max(0, (this.jam || 0) - dt * 2); const open = this.jam > 0.5; for (const p of this.crowd.list) if (p.on) { const d = Math.hypot(p.pos.x - c.pos.x, p.pos.z - c.pos.z); if (open && d < 0.75) p.body.on = false; else if (!p.body.on && d > 0.5) p.body.on = true; } }
  /** Right before each picture, when the camera stands */
  see(cam) { const t = this.level.time, dt = Math.min(0.1, Math.max(0, t - (this.seen ?? t))); this.seen = t; this.crowd.update(dt, cam); }
}
