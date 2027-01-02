import * as THREE from 'three';
import { clamp, lerp, noise2, rng, smooth, TAU } from '../../../core/util.js';
import { CATS } from '../../../core/chooser.js';
import { TownKit, boxGeo, rubble } from '../town/parts.js';
import { Spot, V, WIND, flat, lash, piece, plain } from '../isle/base.js';
import { coursePlan, flagCloth, numbers, slate } from './painted.js';
import { ALONG, BOARD, GATES, HALF, HERD, LENGTH, LOGS, ROUTE, beside } from './course.js';

// The long round: a race on a baby donkey, down the track behind the big salt pond, through the scrub where nobody lives, and back along the water. Two poles with flags are a gate, and the next one can be seen from the last. Three baby donkeys live at the start. One carries her, and the other two run against her: they know the way, they jump the rails, and they do not wait.

export const ROUND_ACTIVITY = { id: 'longround', name: 'The long round', hint: 'On a baby donkey, from the north corner of the big salt pond', cap: 14 };

const N = GATES.length, LAST = N - 1, HALFWAY = 7, POLE = 4.5, LONG = 2.7, PATIENCE = 240, tmp = new V(), HUE = [0xc4372a, 0xe3ab2b, 0x2f6ea8, 0xf0ece0], PLACE = ['first', 'second', 'third'];
/** The three who live at the start, and the best each of them has ever run, in seconds. It is on the slate from the beginning. */
const NAMES = ['Pepper', 'Ginger', 'Biscuit'], TIMES = [88, 95, 104];
/** The two who run against her: how fast, in metres a second, on which side of the way, and how far in front of her they would like to be. That changes all the time, so now one is ahead and now the other. */
const PACE = [[20.8, 1.5, (s) => 8 + 7 * Math.sin(s / 105 + 0.6)], [19.2, -1.5, (s) => 8 + 8 * Math.sin(s / 135 + 3.4)]];
const START = 'the north corner of the big salt pond, where the track begins', clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`, keep = (G) => (G.settings.best ||= {}), toward = (a, x, z) => Math.atan2(x - a.x, z - a.z);

/** A trunk the sea has brought: not quite straight, thinner toward the top, with a knot here and there. y0 and y1 cut a piece out of it, a little thicker, for a band of paint. */
function trunk(seed, h, r0, r1, y0 = 0, y1 = h, more = 0) {
  const g = new THREE.CylinderGeometry(1, 1, y1 - y0, 12, Math.max(2, Math.round((y1 - y0) / 0.26)), more > 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) + (y0 + y1) / 2, u = y / h, x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), r = (lerp(r0, r1, u) * (1 + 0.10 * noise2(a * 1.6 + seed, y * 1.7) + 0.05 * Math.sin(a * 5 + y * 0.8)) + more) * Math.hypot(x, z), [bx, bz] = lean(seed, h, y); p.setXYZ(i, Math.cos(a) * r + bx, y, Math.sin(a) * r + bz); }
  g.computeVertexNormals(); return g;
}
/** Where the middle of that trunk is at height y. */
const lean = (seed, h, y) => { const b = 0.09 * (y / h) ** 2; return [b * Math.sin(seed * 2.3) + 0.035 * Math.sin(y * 1.3 + seed), b * Math.cos(seed * 1.7) + 0.035 * Math.sin(y * 1.1 + seed * 3)]; };

/** A long flag, from the pole at x = 0 to its point. All of the same kind move alike, so there are three shapes and no more. */
class Flags {
  constructor() { this.kinds = [0, 1, 2].map((k) => { const g = new THREE.PlaneGeometry(1, 1, 22, 3).translate(0.5, 0, 0), o = g.attributes.position.array.slice(); g.boundingSphere = new THREE.Sphere(new V(LONG / 2, -0.2, 0), LONG * 0.62); return { g, o, k }; }); this.move(0); }
  /** gust: a baby donkey has just run past. */
  move(t, gust = 0) { for (const { g, o, k } of this.kinds) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = o[i * 3], v = o[i * 3 + 1], w = 0.8 + 0.2 * noise2(t * 0.35, k * 9), q = t * 6.5 - u * 7.5 + k * 2.1; p.setXYZ(i, u * LONG * (0.965 - 0.02 * Math.cos(q)), v * lerp(0.56, 0.05, u ** 1.15) - (0.42 - 0.26 * w) * u * u * 1.4 + 0.035 * Math.sin(q * 0.7 + 1) * u, (0.15 * Math.sin(q) + 0.05 * Math.sin(q * 2.3 + v * 3 + k)) * u ** 0.7 * (1 + gust * 0.6)); } p.needsUpdate = true; g.computeVertexNormals(); } }
}

/** A trunk across the way, as high as a cat's back, in two forks. low: the ground in the frame of k. */
function rail(k, { c, wood }, low, R, seed) {
  const e = HALF - 0.42, a = low(-e) + 0.47, b = low(e) + 0.47, t = trunk(seed, e * 2 + 0.5, 0.082, 0.062).translate(0, -e - 0.25, 0).rotateZ(-Math.PI / 2 + Math.atan2(b - a, 2 * e)); k.add(wood(0xb3a58a, 1), t, 0, (a + b) / 2 + 0.01, 0); for (const s of [-1, 1]) { const f = low(s * e), top = s < 0 ? a : b; for (const q of [-1, 1]) k.beam(c.weathered, [s * e - q * 0.02, f - 0.3, q * 0.17], [s * e + q * 0.02, top + 0.16, -q * 0.12], 0.055, 0.055); k.add(c.rope, lash(0.07, 0.008, 4), s * e, top - 0.05, 0); rubble(k, c.coral, R, 6, s * e, 0, 0.6, 0.6, f + 0.02, { min: 0.08, max: 0.2 }); }
  for (let q = 0; q < 6; q++) { const x = -e + ((q + 0.5) / 6) * 2 * e, m = lerp(a, b, (x + e) / (2 * e)); k.solid((2 * e) / 6 + 0.02, 0.14, x, 0, m + 0.075, m - 0.1, 0, 'nocam'); }
}
/** One that lies there without a gate. */
function log(level, g, i) { const H = level.heightAt, y = H(g.x, g.z), k = new TownKit(level.physics, { x: g.x, y, z: g.z, yaw: g.yaw }); rail(k, level.town.mats, (x) => { const p = k.world(x, 0, 0); return H(p.x, p.z) - y; }, rng(1300 + i * 17), 31 + i * 5); k.finish(level.scene); level.fade(k.group, 0, 300); return { ...g, y, s: ALONG[g.at] }; }

/** Two poles, stones round their feet, a band of paint, flags, and a number for whoever comes riding. */
function gate(level, g, i, flags, cloths, discs) {
  const H = level.heightAt, y = H(g.x, g.z), k = new TownKit(level.physics, { x: g.x, y, z: g.z, yaw: g.yaw }), { c, paint } = level.town.mats, R = rng(900 + i * 13), low = (x, z = 0) => { const p = k.world(x, 0, z); return H(p.x, p.z) - y; }, hue = i ? (i - 1) % 3 : 2, h = i ? POLE : POLE + 0.9;
  for (const s of [-1, 1]) {
    const x = s * HALF, f = low(x), seed = i * 2 + (s > 0 ? 1 : 0) + 0.4, y0 = f - 0.35; k.add(s > 0 ? c.weathered : c.grey, trunk(seed, h, 0.088, 0.05), x, y0, 0); for (const [a, b, col] of [[1.5, 2.0, HUE[3]], [2.0, 2.5, HUE[hue]]]) k.add(paint(col, 0.55), trunk(seed, h, 0.088, 0.05, a, b, 0.004), x, y0, 0); rubble(k, c.coral, R, 9, x, 0, 0.72, 0.72, f + 0.02, { min: 0.14, max: 0.30 }); k.cylinder(x, 0, 0.11, f + h - 0.4, f - 0.4, 'nocam');
    for (let n = 0; n < (i ? 1 : 2); n++) { const Y = h - 0.42 - n * 0.75, [a, b] = lean(seed, h, Y), m = piece(flags.kinds[(i + n + (s > 0 ? 1 : 0)) % 3].g, cloths[n ? 3 : hue], level.scene); m.position.copy(k.world(x + a, y0 + Y, b)); m.rotation.y = Math.atan2(-WIND.z, WIND.x) + s * 0.03; m.updateMatrixWorld(); level.fade(m, 0, 560); }
    const [a, b] = lean(seed, h, h - 0.42); k.add(c.rope, lash(0.05, 0.007, 5), x + a, y0 + h - 0.44, b);
  }
  // The number hangs on the right pole, a cat's leap above the ground, and looks at whoever is coming
  if (i) { const [a, b] = lean(i * 2 + 0.4, h, 2.05), x = a - HALF, Y = low(-HALF) + 1.7; k.add(c.board, new THREE.CylinderGeometry(0.29, 0.29, 0.022, 36).rotateX(Math.PI / 2), x, Y, b - 0.105); const d = new THREE.PlaneGeometry(0.56, 0.56), u = d.attributes.uv; for (let q = 0; q < 4; q++) u.setXY(q, ((i % 4) + u.getX(q)) / 4, 1 - (Math.floor(i / 4) + 1 - u.getY(q)) / 4); const m = new THREE.Mesh(d, discs); m.position.copy(k.world(x, Y, b - 0.118)); m.rotation.y = g.yaw + Math.PI; m.receiveShadow = true; level.scene.add(m); level.fade(m, 0, 190); }
  if (g.rail) rail(k, level.town.mats, low, R, i * 7); k.finish(level.scene); level.fade(k.group, 0, 460); return { ...g, y, s: ALONG[g.at] };
}

/** The blue ribbon: pleats all round, a button in the middle, and two tails. */
function rosette() {
  const g = new THREE.Group(), side = THREE.DoubleSide, blue = plain(0x1f55a8, 0.5, { side }), pale = plain(0xefe9d8, 0.6, { side }), ring = (r0, r1, n, z, mat) => { const P = [], I = []; for (let i = 0; i <= n * 2; i++) { const a = (i / (n * 2)) * TAU, up = i % 2 ? 0.007 : -0.003; P.push(Math.cos(a) * r0, Math.sin(a) * r0, z, Math.cos(a) * r1, Math.sin(a) * r1, z + up); if (i) I.push(i * 2 - 2, i * 2 - 1, i * 2 + 1, i * 2 - 2, i * 2 + 1, i * 2); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setIndex(I); const f = q.toNonIndexed(); f.computeVertexNormals(); piece(f, mat, g); };
  for (const s of [-1, 1]) { const t = new THREE.PlaneGeometry(0.036, 0.19, 2, 8).translate(0, -0.095, 0), p = t.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, 0.006 * Math.sin(y * 34 + s)); if (y < -0.185 && Math.abs(p.getX(i)) < 0.01) p.setY(i, y + 0.02); } t.computeVertexNormals(); piece(t, blue, g, s * 0.014, -0.03, 0.004).rotation.z = s * 0.16; }
  ring(0.03, 0.082, 26, 0.012, blue); ring(0.02, 0.055, 22, 0.018, pale); piece(new THREE.SphereGeometry(0.03, 24, 10, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.35), blue, g, 0, 0, 0.02); return g;
}

export class LongRound extends Spot {
  constructor(level) {
    super(level, 'longround', BOARD.x, BOARD.z); this.on = false; this.last = new V(); this.gust = 0; this.rivals = []; this.flags = new Flags(); const map = flagCloth(), cloths = HUE.map((h) => plain(h, 0.9, { side: THREE.DoubleSide, map })), discs = new THREE.MeshStandardMaterial({ map: numbers(N), transparent: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false });
    this.gates = GATES.map((g, i) => gate(level, g, i, this.flags, cloths, discs)); this.rails = [...this.gates.filter((g) => g.rail), ...LOGS.map((g, i) => log(level, g, i))].sort((a, b) => a.s - b.s); this.foals.list.filter((a) => HERD.some((h) => h[4] === a.mom.zone)).forEach((a, i) => (a.name = NAMES[i])); this.#board(level); this.#map(); this.#quest(); if (this.over) this.game.pockets.add('ribbon'); /* whoever has finished has it, even if the page was closed before the card came */
  }
  get begun() { return this.game.noted('lr_on'); } get over() { return this.game.noted('lr_done'); }
  get foals() { return this.level.town.folk.foals; }
  /** The three who live here. */
  get own() { return this.foals.list.filter((a) => a.name); }
  /** Who carries her, if it is somebody who may run here: { pos, up } */
  get rider() { return this.foals.rider || this.fast; }
  get fast() { return this.level.corn?.rider || null; }

  // ---- What stands there ----
  #board(level) {
    const { c } = level.town.mats, B = (this.plank = new TownKit(level.physics, { x: this.at.x, y: this.at.y, z: this.at.z, yaw: BOARD.yaw })); for (const s of [-1, 1]) { B.add(c.weathered, boxGeo(0.09, 2.0, 0.08, 1, true), s * 0.56, 0.7, -0.055, 0, 0, s * 0.012); B.cylinder(s * 0.56, -0.05, 0.08, 1.7, -0.3, 'nocam'); }
    for (let i = 0; i < 5; i++) B.add(i % 2 ? c.board : c.boardUp, boxGeo(1.44 + (i % 3) * 0.02, 0.176, 0.026, 1, true), (i % 2) * 0.012, 0.82 + i * 0.18, 0, 0, 0, (i - 2) * 0.002); for (const y of [0.33, 0.70]) B.add(c.grey, boxGeo(1.10, 0.035, 0.03, 1, true), 0, y, 0.004); for (const s of [-1, 1]) B.add(c.grey, boxGeo(0.035, 0.40, 0.03, 1, true), s * 0.55, 0.515, 0.004); B.add(c.black, boxGeo(1.08, 0.36, 0.012, 1, true), 0, 0.515, -0.004); B.solid(1.46, 0.11, 0, 0, 1.64, 0.3, 0, 'nocam'); B.finish(level.scene); level.fade(B.group, 0, 190); coursePlan(B.group, 1.4, 0.875, 0, 1.18, 0.0145, ROUTE, GATES); this.slate = slate(B.group, 1.06, 0.34, 0, 0.515, 0.0035); this.#chalk();
    this.ribbon = rosette(); this.ribbon.position.copy(B.world(0.645, 0.86, 0.024)); this.ribbon.rotation.y = BOARD.yaw; this.ribbon.visible = !this.over; level.scene.add(this.ribbon); level.fade(this.ribbon, 0, 70);
  }
  /** The best times of the three, and hers wherever it belongs. */
  #chalk() { const G = this.game, b = keep(G), me = CATS[G.who].name, all = NAMES.map((n, i) => [n, TIMES[i]]); if (b.round) all.push([me, b.round, true]); all.sort((a, c) => a[1] - c[1]); const L = all.map(([n, t, mine], i) => [`${i + 1}`, n, clock(t), mine]); if (b.roundCorn) L.push(['', `${me}, donkeycorn`, clock(b.roundCorn), true]); this.slate(L); }
  /** The round on both of her maps, as long as it matters, see minimap.js. */
  #map() { const on = this.on || (this.begun && !this.over); if (!!this.level.course === on) return; this.level.course = on ? ROUTE : null; const m = this.level.chart; if (m) m.at.x = 1e9; }

  #quest() {
    const L = this.level; L.log.add({ watch: true, id: 'b_round', act: 'longround', title: 'The long round', from: `A board at ${START}`, about: 'A race on a baby donkey: down the track, through the scrub in the middle of the island, and back along the pond. There are flags on both sides of every gate, and the gates have numbers. Two other baby donkeys run against you. Whoever comes back through the start gets the blue ribbon.', offer: () => this.heard && !this.begun, take: () => this.#begin(), begun: () => this.begun, done: () => this.over,
      list: () => [{ text: 'Ride through the start on a baby donkey', done: this.on || this.over }, { text: `Through the ${LAST} gates, one after the other`, done: this.over || (this.on && this.next > LAST) }, { text: 'Back through the start', done: this.over }],
      next: () => (this.on ? (!this.rider ? 'Get back on, the race is not over yet' : this.next > LAST ? 'Back through the start' : `Ride through gate ${this.next}`) : this.rider && !this.fast ? 'Ride through the start, toward the track, and the race begins by itself' : 'Get on a baby donkey. Three of them live right by the start'),
      marks: () => { const S = this.gates[0]; if (this.on && this.rider) { const g = this.gates[this.next % N]; return [{ x: g.x, z: g.z, y: g.y + 2.2, near: 3, label: this.next > LAST ? 'The start' : `Gate ${this.next}` }]; } const a = this.rider && !this.fast ? null : this.#foal(); return [a ? { x: a.pos.x, z: a.pos.z, near: 2, label: 'Baby donkey' } : { x: S.x, z: S.z, y: S.y + 2.2, near: 3, label: 'The start' }]; } });
  }
  /** The nearest baby donkey, if there is one close by, and else the nearest of those at the start. */
  #foal() { const p = this.cat.pos, by = (l) => [...l].sort((a, b) => flat(a.pos, p) - flat(b.pos, p))[0], near = by(this.foals.list.filter((a) => !a.led)); return near && flat(near.pos, p) < 60 ? near : by(this.own) || near; }
  #begin() { if (this.begun) return; this.game.note('lr_on'); this.level.log.moved('b_round'); this.#map(); }
  /** The list on Tab and the yarn lead to the nearest of these. Before the race that is the start and never one of the gates, because nothing begins there */
  markers() { return [{ pos: this.at.clone().setY(this.at.y + 1.2), label: 'A board' }, ...(this.on ? this.gates : this.gates.slice(0, 1)).map((g, i) => ({ pos: new V(g.x, g.y + 2.2, g.z), label: i ? `Gate ${i} of the long round` : 'The start of the long round' }))]; }
  target(p) { if (p.host || !p.grounded || flat(p.pos, this.at) > 2.8) return null; return { pos: new V(this.at.x, this.at.y + 1, this.at.z), label: 'Read the board', range: 3, act: () => this.#read() }; }
  #read() { const G = this.game, b = keep(G).round; this.heard = true; G.found({ icon: 'ribbon', title: 'The long round', text: `Through all ${LAST} gates and back here, on a baby donkey. The race begins when you ride through the start, toward the track, and two of the others run against you. Whoever finishes gets the blue ribbon. ${b ? `Your best time is ${clock(b)}.` : `The best time so far is ${clock(TIMES[0])}, by ${NAMES[0]}.`}`, then: () => { this.#begin(); if (!this.over) this.level.later(0.8, () => G.hud.hint('The three baby donkeys are right here by the start. Any of them will carry you', 6)); } }); }

  // ---- The other two ----
  /** They come to the line when she sits on somebody's back close by, one on each side of it. */
  #lineUp() { const S = this.gates[0], me = this.rider; this.rivals = this.own.filter((a) => a !== me && a !== this.foals.lost && flat(a.pos, S) < 70).slice(0, 2).map((a, i) => { const [v, lane, aim] = PACE[i], r = { a, v, lane, aim, i: 0, s: -4, held: 0, spot: beside(S, -4.6, lane * 1.6) }; a.led = (dt) => (this.on || this.off0 ? this.#run(r, dt) : this.#wait(r)); a.shore = a.path = null; return r; }); }
  #wait(r) { const a = r.a, S = this.gates[0], d = Math.hypot(a.pos.x - r.spot[0], a.pos.z - r.spot[1]); a.ears = 1; r.i = 0; r.s = -4; if (d > 0.7 && !(r.set && d < 1.6)) { r.set = false; return { want: d > 7 ? 7 : d > 2 ? 3.4 : 1.2, goal: toward(a.pos, ...r.spot) }; } r.set = true; return { want: 0, goal: S.yaw }; }
  /** Along the way and over the rails. They are a little faster when she is ahead and a little slower when she is behind, until the last piece along the pond: there everybody runs as fast as they can. */
  #run(r, dt) {
    const a = r.a, P = a.pos, M = ROUTE.length; this.#along(P, r); if (r.over || r.s > LENGTH - 2) { r.over = (r.over || 0) + dt; a.ears = 0.5; return r.over < 1.6 ? { want: 13, goal: this.gates[0].yaw + r.lane * 0.25 } : null; } const want = Math.max(0, r.s) + 5 + a.v * 0.42; let j = r.i; while (j < M && ALONG[j] < want) j++; const [x, z] = ROUTE[j % M], [u, w] = ROUTE[(j + 1) % M], l = Math.hypot(u - x, w - z) || 1, gap = this.s - r.s, slow = 1 - 0.025 * Math.min(4, this.beaten || 0); let k = r.held > 1.5 ? 0 : r.lane; if (gap > 0 && gap < 6 && Math.abs(this.side - r.side) < 0.9) k = this.side + (this.side > 0 ? -1.7 : 1.7); // round her, on the side where there is more room
    const end = smooth(LENGTH - 300, LENGTH - 200, r.s), v = r.v * slow * lerp(clamp(1 + (gap + r.aim(r.s)) / 70, 0.74, 1.15), 1, end); r.held = a.v < 2 && this.time > 2 ? r.held + dt : Math.max(0, r.held - dt); a.ears = -0.25; const log = this.rails.find((g) => g.s - r.s > -0.5 && g.s - r.s < 8), jump = log && log.s - r.s < Math.max(1.3, a.v * 0.33);
    if (r.ahead !== gap < 0) { if (r.ahead !== undefined && this.time > 8 && !(r.call > this.time)) { r.call = this.time + 14; this.level.town.folk.donkeys.bray(a, 1.62, 3, 30); } r.ahead = gap < 0; } return { want: v, goal: toward(P, x + ((w - z) / l) * k, z - ((u - x) / l) * k), jump };
  }
  /** Home to their mothers, as soon as she has given it up. */
  #home() { for (const r of this.rivals) if (r.a.led) { r.a.led = null; r.a.state = 'home'; r.a.home = 0; r.a.path = null; } this.rivals = []; }
  /** How far along the way somebody is, and how far to the left of its middle, looking on from the last place: puts i, s and side into o. */
  #along(P, o) { let best = o.i, d = 1e9; for (let j = o.i; j < Math.min(o.i + 26, ROUTE.length); j++) { const e = Math.hypot(ROUTE[j][0] - P.x, ROUTE[j][1] - P.z); if (e < d) { d = e; best = j; } } o.i = best; const n = best % ROUTE.length, [x, z] = ROUTE[n], [u, w] = ROUTE[(n + 1) % ROUTE.length], l = Math.hypot(u - x, w - z) || 1, a = P.x - x, b = P.z - z; o.s = ALONG[n] + (a * (u - x) + b * (w - z)) / l; o.side = (a * (w - z) - b * (u - x)) / l; }
  get place() { return this.rivals.filter((r) => r.over || r.s > this.s + 0.3).length; }

  // ---- The race ----
  #start(r) { const G = this.game, again = this.on; if (again) this.#home(); if (!this.rivals.length) this.#lineUp(); this.on = true; this.quick = r === this.fast; this.time = 0; this.next = 1; this.jumped = 0; this.off0 = 0; this.off = 0; this.lost = 0; this.missed = 0; this.i = 0; this.s = 0; this.splits = []; this.#begin(); this.#map(); this.#ask(); G.audio.gain(3); this.gust = 1; G.hud.hint(again ? 'Once more from the start' : 'And off they go, down the track to gate 1!', 4); }
  #stop(text) { const G = this.game; this.on = false; this.off0 = 0; G.hud.timer(null); this.#home(); this.#map(); this.#ask(); if (text) G.hud.hint(text, 7); }
  /** The log looks for the next mark now and not a moment later. */
  #ask() { this.level.log.t = 0; }
  #pass(r) {
    const G = this.game, i = this.next, g = this.gates[i % N], A = G.audio, own = keep(G)[this.quick ? 'splitsCorn' : 'splits']; this.splits.push(this.time); this.gust = 1; this.lost = 0; if (i > LAST) { this.#finish(r); return; } this.next++; this.#ask(); this.i = Math.max(this.i, g.at);
    const f = 392 * 2 ** ([0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21][i - 1] / 12); for (const [k, d] of [[1, 0], [1.5, 0.09]]) A.tone({ f: f * k, t: 0.55, g: 0.075, delay: d, wet: 1, type: 'triangle' }); G.particles.sparkle(tmp.set(r.pos.x, r.pos.y + 1.3, r.pos.z), 10, [2.4, 1.9, 0.8], 0.7);
    if (i === HALFWAY && !this.quick && !G.noted('lr_half')) { G.note('lr_half'); this.earn(3, 'Half of the long round', r.pos); } if (own?.[i - 1] && i % 3 === 0) { const d = this.time - own[i - 1]; G.hud.hint(Math.abs(d) < 0.5 ? 'Just as fast as your best time' : `${Math.abs(d).toFixed(0)} second${Math.abs(d) < 1.5 ? '' : 's'} ${d < 0 ? 'faster' : 'slower'} than your best time`, 3); }
  }
  #finish(r) {
    const G = this.game, B = keep(G), k = this.quick ? 'roundCorn' : 'round', t = this.time, old = B[k], best = !old || t < old, first = !this.quick && !this.over, me = CATS[G.who].name, n = this.rivals.length ? this.place : -1, won = n <= 0, others = this.rivals.map((q) => q.a.name), front = this.rivals.filter((q) => q.over || q.s > this.s + 0.3).map((q) => q.a.name); if (best) { B[k] = t; B[this.quick ? 'splitsCorn' : 'splits'] = this.splits; G.save(); }
    this.beaten = won ? 0 : (this.beaten || 0) + 1; this.#stop(); this.#chalk(); G.audio.gain(6); this.level.later(0.35, () => G.audio.gain(8)); this.cat.happy = 2; const at = new V(r.pos.x, r.pos.y + 1.4, r.pos.z); G.particles.sparkle(at, 40, [1.2, 1.8, 2.6], 1.2);
    G.hud.banner(n < 0 ? 'The long round' : `You came in ${PLACE[n]}`, clock(t), old && best ? `That is your best time. It was ${clock(old)} before` : old ? `Your best time is ${clock(old)}` : won && others.length ? `Ahead of ${others.join(' and ')}` : front.length ? `Behind ${front.join(' and ')}` : `${me} is on the slate now`, 5); if (this.quick) { if (!this.over) this.level.later(5, () => G.hud.hint('The blue ribbon is for a round on a baby donkey', 6)); return; }
    if (first) { G.pockets.add('ribbon'); G.note('lr_done'); this.level.log.ended?.('b_round'); this.earn(6, 'All the way round', at); this.#map(); } if (this.jumped >= this.rails.length && !G.noted('lr_rails')) { G.note('lr_rails'); this.earn(2, 'Every rail jumped', at); } if (won && !G.noted('lr_first')) { G.note('lr_first'); this.earn(3, 'First of three', at); }
    if (first) this.level.later(3.2, () => { this.ribbon.visible = false; G.found({ icon: 'ribbon', title: 'The blue ribbon', text: `It is yours. ${me} went all the way round in ${clock(t)}, and that is on the slate now. You can run again whenever you like, and the other two will come along.` }); });
  }
  /** Did it go through between last frame and this one? Returns 1 forward, -1 backward, 0 not at all. */
  #through(g, P) { const s = Math.sin(g.yaw), c = Math.cos(g.yaw), L = this.last, ax = L.x - g.x, az = L.z - g.z, bx = P.x - g.x, bz = P.z - g.z, a = ax * s + az * c, b = bx * s + bz * c; if (a < 0 === b < 0 || Math.abs(b - a) > 6) return 0; const t = a / (a - b), x = lerp(ax * c - az * s, bx * c - bz * s, t); return Math.abs(x) < HALF + 0.35 ? Math.sign(b - a) : 0; }

  update(dt) {
    const G = this.game, p = this.cat, r = this.rider, T = this.level.time, S = this.gates[0]; this.rest -= dt; this.gust = Math.max(0, this.gust - dt * 0.9); let near = 1e9, by = 0; this.gates.forEach((g, i) => { const d = flat(g, p.pos); if (d < near) { near = d; by = i; } }); if (near < 520) this.flags.move(T, smooth(0, 1, this.gust)); if (G.state !== 'play') return;
    if (!this.on && near < 16 && !this.begun) { if (by && !this.told) { this.told = this.heard = true; G.hud.hint(`These flags belong to a race for baby donkeys. It starts at ${START}`, 7); } if (!by && !this.greeted) { this.greeted = true; G.hud.hint(r ? 'A start with flags. Ride through it, toward the track, and the race begins' : 'A start with flags. The board beside it says what it is for', 6); } }
    if (!this.on) { const by0 = flat(p.pos, S); if (r && by0 < 34 && !this.rivals.length) this.#lineUp(); else if (this.rivals.length && (!r || by0 > 60)) this.#home(); /* she comes up to the line, and off they go beside her */ if (r && this.rivals.length) { this.i = 0; this.#along(r.pos, this); const v = r.v ?? 0, to = Math.abs(Math.sin((r.yaw - S.yaw) / 2)) < 0.5; if (to && v > 3 && this.s > -Math.max(5, v * 0.75) - 4 && this.s < 0.5 && Math.abs(this.side) < 6) this.off0 = 1.6; else this.off0 = Math.max(0, (this.off0 || 0) - dt); } }
    if (r) { if (this.had) { if (this.#through(S, r.pos) > 0 && !(this.on && this.next > LAST)) this.#start(r); else if (this.on && this.#through(this.gates[this.next % N], r.pos)) this.#pass(r); if (this.on && r.up) for (const g of this.rails) if (Math.abs(g.s - this.s) < 14 && !(r.v < 8) && this.#through(g, r.pos) > 0) this.jumped++; /* not when it had to stop in front of it */ } this.last.copy(r.pos); } this.had = !!r; if (!this.on) return;
    this.time += dt; if (r === this.fast) this.quick ||= !!r; if (r) { this.#along(r.pos, this); this.mount = r; }
    // Off its back: the clock goes on, and so do the others, and her own one waits for her
    if (!r) { this.off += dt; const m = this.mount; if (m?.state === 'stay') m.t = 40; if (this.off > 1.5 && !this.warned) { this.warned = true; this.#ask(); G.hud.hint('It waits here for you. The race goes on, get back on whenever you like', 5); } } else if (this.off) { this.off = 0; this.warned = false; this.#ask(); } if (this.off > PATIENCE) { this.#stop(`The race is over, but you can try again at ${START}`); return; }
    if ((this.look = (this.look || 0) - dt) < 0) { this.look = 0.5; let d = 1e9; for (const [x, z] of ROUTE) d = Math.min(d, Math.hypot(x - p.pos.x, z - p.pos.z)); if (d > 160) { this.#stop(`That is a long way from the flags, so the race is over. You can try again at ${START}`); return; } if (r && this.next <= LAST) this.#behind(r); }
    const n = this.rivals.length; G.hud.timer(clamp(1 - (this.next - 1) / N, 0.001, 1), clock(this.time), (this.next > LAST ? 'Back to the start' : `Gate ${this.next} of ${LAST}`) + (n ? `, ${PLACE[this.place]}` : ''));
  }
  /** She has ridden past a gate without going through. */
  #behind(r) { const g = this.gates[this.next], n = this.gates[(this.next + 1) % N], a = flat(r.pos, n), b = flat(g, n), s = (r.pos.x - g.x) * Math.sin(g.yaw) + (r.pos.z - g.z) * Math.cos(g.yaw); this.lost = s > 9 && a < b - 5 ? this.lost + 1 : 0; if (this.lost > 1 && this.missed !== this.next) { this.missed = this.next; this.game.hud.hint(`You have missed gate ${this.next}, and it is behind you`, 5); } }
}
