import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, smooth, wrapAngle } from '../../core/util.js';
import { makeBall, makeGlow, Strand } from '../../entities/thread.js';
import { Toy } from '../toy.js';
import { DEEP, floor } from './cavern.js';
import { CHAT } from './french.js';

// One behind the other. When she lets the glowing ball of yarn go (T, entities/thread.js) near the chicks in the penguins' hall, it does not lead anywhere: the five run after it and take the thread in their beaks, and then they follow her in a row, wherever she goes in the hall.
// If she goes down the ice, they come down behind her. At the bottom they chase the ball once around her, and Bernadette, who has come to see, says what she thinks of it. Note `sp_chicks`, the points are paid once.
// T once more, or out of the hall, and they let go. colony.js asks `colony.row` for every chick first; true means that it has been moved here.

const V = THREE.Vector3, TAU = Math.PI * 2, tmp = new V(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** How far behind her the first one goes, the distance between them, and how far behind the last one the ball rolls */
const FIRST = 0.8, GAP = 0.42, TAIL = 0.5, REST = [-54.9, -72.4], R = 0.09, NOTES = [0, 4, 7, 12, 16];
/** Points of the thread for each chick, from the beak along its side: to the side, up, forward. Standing, and on its belly */
const SIDE = [[[0.125, 0.23, 0.03], [0.1, 0.17, -0.1]], [[0.13, 0.13, 0.02], [0.09, 0.1, -0.2]]];

export default class Row extends Toy {
  constructor(level) {
    super(level, 'row'); const C = (this.c = level.colony); this.state = null; this.t = this.age = 0; this.way = []; this.len = 0; this.ball = new V(); this.pts = []; this.list = []; this.spin = () => (this.state ? this.#drop() : this.#begin()); this.move = (a, dt) => this.#chick(a, dt); this.met = new Set(); this.nest = C.who.bernadette.home; this.steps = [];
    this.group = new THREE.Group(); this.group.visible = false; this.m = makeBall(1.05); this.glow = makeGlow(0.7); this.strand = new Strand(this.group, 1.05, 130); this.m.scale.setScalar(R); this.group.add(this.m, this.glow); C.root.add(this.group);
  }

  /** The chicks that are near her, if there are enough of them. Then T is for them */
  get #near() {
    const p = this.cat, C = this.c; if (C.stage < 5 || !C.near || C.play || C.ride.on || p.host || !p.grounded || this.level.visits?.now || this.game.state !== 'play') return null; const l = C.chicks.filter((a) => flat(a, p.pos) < 5.5 && Math.abs(a.y - p.pos.y) < 1); return l.length > 2 ? l : null;
  }
  update(dt) {
    const L = this.level; if (this.state || this.#near) L.spin = this.spin; else if (L.spin === this.spin) L.spin = null; this.#back(dt); this.#step(this.cat.pos); if (!this.state) return; this.t += dt; this.age += dt; this.#play(dt, this.cat);
  }
  /** The camera goes back a little and up for as long, so that the row can be seen behind her. What the player sets by hand still counts */
  #back(dt) { const R = this.game.rig, on = this.state && this.state !== 'off', x = this.extra || 0; if (!R || (!on && !x)) return; const own = R.wantDist - x, e = damp(x, on ? Math.max(0, (this.cat.pos.y > DEEP + 0.6 ? 4.4 : 6.2) /* less room up there */ - own) : 0, on ? 1.6 : 1.2, dt); this.extra = !on && e < 0.01 ? 0 : e; R.wantDist = own + this.extra; if (on && R.idle > 0.6 && !this.cat.host) R.pitch = damp(R.pitch, Math.max(0.6, R.pitch), 1.6, dt); }

  /** Where she has been in the hall just now */
  #step(p) { const T = this.steps, e = T[T.length - 1], d = e ? Math.hypot(p.x - e[0], p.z - e[1]) : 9; if (!this.c.near || d > 1) T.length = 0; if (this.c.near && d > 0.1) { T.push([p.x, p.z]); if (T.length > 50) T.shift(); } }

  // ---- The way the ball takes, and after that the way she goes. A list of places with the distance from the far end; she is at the end of it
  #put(x, z) { const W = this.way, e = W[W.length - 1]; if (e) this.len += Math.hypot(x - e.x, z - e.z); W.push({ x, z, s: this.len }); }
  #at(s, out) { const W = this.way; let i = W.length - 1; while (i > 1 && W[i - 1].s > s) i--; const a = W[i - 1], b = W[i], u = clamp((s - a.s) / (b.s - a.s || 1)); return out.set(lerp(a.x, b.x, u), 0, lerp(a.z, b.z, u)); }
  /** From her toward the middle of the chicks and then around it, or around her if she stands among them. Null if there is no room */
  #route(list) {
    const p = this.cat.pos, M = { x: 0, z: 0 }, want = FIRST + GAP * 4 + TAIL + 0.35, C = this.c; for (const a of list) { M.x += a.x / list.length; M.z += a.z / list.length; }
    const free = (x, z, pad) => !this.level.physics.solid(x, floor(x, z) + 0.3, z, pad, true) && !C.adults.some((a) => Math.hypot(a.x - x, a.z - z) < 0.42), d0 = flat(M, p), dir = d0 > 0.3 ? Math.atan2(M.x - p.x, M.z - p.z) : this.cat.yaw;
    for (const [steep, pad] of [[0.075, 0.16], [0.14, 0.08]]) for (const r of [0.8, 0.65, 0.95]) for (const q of [1, -1]) for (const turn of [0.75, -0.75, 0.4, -0.4, 1.2, -1.2, 1.9, -1.9, 2.7]) { /* a little to one side, so that she does not hide it */
      const l = [[p.x, p.z]]; let x = p.x, z = p.z, h = dir + turn, y = floor(x, z), ok = true; const O = d0 > r + 0.7 ? M : { x: p.x + Math.sin(h + q * 0.9) * 0.55, z: p.z + Math.cos(h + q * 0.9) * 0.55 };
      for (let s = 0; s < want; s += 0.1) { const e = Math.hypot(x - O.x, z - O.z), to = Math.atan2(O.x - x, O.z - z), way = to - q * (Math.PI / 2) * smooth(r + 0.55, r - 0.15, e); h += clamp(wrapAngle(way - h), -0.3, 0.3); x += Math.sin(h) * 0.1; z += Math.cos(h) * 0.1; const f = floor(x, z); if (!free(x, z, pad) || Math.abs(f - y) > steep) { ok = false; break; } y = f; l.push([x, z]); }
      if (ok) return l;
    }
    const T = [...this.steps, [p.x, p.z]].reverse(), l = [T[0]]; let s = 0; for (let i = 1; i < T.length && s < want; i++) { s += Math.hypot(T[i][0] - T[i - 1][0], T[i][1] - T[i - 1][1]); l.push(T[i]); } return s < want ? null : l; // no room: the way she has just come
  }

  #begin() {
    const C = this.c, p = this.cat, A = this.game.audio, near = this.#near, r = near && this.#route(near); if (!r) { this.level.spin = null; this.game.thread?.cast(); return; }
    this.way.length = 0; this.len = 0; for (const [x, z] of r.reverse()) this.#put(x, z); [0, 7, 12, 19].forEach((s, i) => A.tone({ f: 392 * 2 ** (s / 12), t: 0.7, g: 0.045, delay: i * 0.08, wet: 1, type: 'triangle' })); if (C.line) C.next(), C.line && C.next();
    this.state = 'out'; this.t = this.age = 0; this.fade = 1; this.sound = 0; this.met.clear(); this.slid = C.slid; this.row = [...C.chicks].sort((a, b) => flat(a, p.pos) - flat(b, p.pos)); this.row.forEach((a, i) => { a.row = { i, k: 0, v: 0, s: 0, wait: 0.25 + i * 0.16, q: 0, lie: 0, twist: (i % 2 ? 1 : -1) * (3.4 + i * 0.5) }; a.state = 'slide'; a.doze = 0; a.goal = null; a.tilt = 0; a.pose = 'stand'; a.flap = 0.5; });
    C.row = this.move; this.level.later(0.2, () => A.squawk('pip pip', 960, 0.6)); this.group.visible = true; p.swat();
  }
  /** They let go of it */
  #drop() { if (this.state === 'off') return; this.#free(12); this.state = 'off'; this.t = 0; }
  #free(follow) { const C = this.c; for (const a of this.row || []) if (a.row) { a.row = null; a.state = undefined; a.tilt = 0; a.pose = 'stand'; a.follow = follow; a.goal = null; } if (C.row === this.move) C.row = null; C.ride.view.dist = 3.1; this.level.later(14, () => { if (!C.row) C.who.bernadette.home = this.nest; }); }

  #play(dt, p) {
    const C = this.c, s = this.state, t = this.t, A = this.game.audio, B = this.ball; if (s !== 'off' && this.level.cave.u < 0.93) { this.#drop(); return; } if (s === 'off') { if ((this.fade -= dt / 0.5) <= 0) { this.state = null; this.group.visible = false; return; } }
    if (s !== 'off') { C.gap = Math.max(C.gap, 2.5); C.run = Math.max(C.run, 1.5); } // no small talk for so long, and nobody else comes down the ice
    if (s === 'out' || s === 'lead') { // where she goes
      const e = this.way[this.way.length - 1], d = flat(e, p.pos); if (d > 2.5) { this.#drop(); return; } if (d > 0.06) this.#put(p.pos.x, p.pos.z); while (this.way.length > 8 && this.way[4].s < this.len - 14) this.way.shift();
      for (const a of C.adults) if (a.state !== 'slide' && flat(a, p.pos) < 3) { a.face0 = Math.max(a.face0, 0.4); if (s === 'lead' && !this.met.has(a) && a.talk <= 0) { this.met.add(a); a.flap = 0.9; A.squawk(this.met.size % 2 ? 'oh la la' : 'ah', a.base, 0.4); } }
    }
    if (s === 'out') { this.back = Math.min(FIRST + GAP * 4 + TAIL, t * 3.4); if (this.row.every((a) => a.row.k >= 1)) { this.state = 'lead'; this.t = 0; } }
    if (s === 'lead') {
      const ber = C.who.bernadette; ber.home = REST; if (flat(ber, { x: REST[0], z: REST[1] }) < 0.6) ber.face0 = Math.max(ber.face0, 0.4); C.ride.view.dist = 5.9; if (C.slid > this.slid && !C.ride.on) { this.state = 'down'; this.t = 0; this.stop = this.len; A.squawk('youpi', 1040, 0.6); }
    }
    if (s === 'down' && ((t > 0.5 && this.row.every((a) => a.row.v < 0.12)) || t > 5)) { this.state = 'ring'; this.t = 0; this.E = p.pos.clone(); this.E.y = floor(this.E.x, this.E.z); this.a0 = Math.atan2(B.x - this.E.x, B.z - this.E.z); this.r0 = flat(B, this.E); this.paid = false; for (const a of this.row) { a.row.from = a.yaw; a.flap = 1; } }
    if (s === 'ring') {
      if (!this.paid && t > 0.7) { this.paid = true; p.happy = Math.max(p.happy, 3); A.trill(); if (!this.game.noted('sp_chicks')) { this.game.note('sp_chicks'); this.game.treat(4, 'One behind the other', p.pos); } }
      if (t > 6.6) { this.game.particles.sparkle(B, 26, [2.4, 1.5, 0.5], 1); A.tone({ f: 784, t: 0.8, g: 0.04, wet: 1, type: 'triangle' }); this.#free(40); this.state = 'off'; this.t = 0; this.level.later(0.8, () => { const b = C.who.bernadette; if (!C.line && !C.play && C.near && !C.ride.on) { b.face0 = 5; C.speak(CHAT.row[0]); } }); }
    }
    this.#ball(dt); this.#thread(dt, p);
  }
  #ball(dt) {
    const B = this.ball, s = this.state, was = tmp.copy(B), x = B.x, z = B.z; if (s === 'out') this.#at(this.len - this.back, B);
    else if (s === 'lead' || s === 'down') { const l = this.row[4].row, k = this.#at(l.s - TAIL, was); B.x = damp(B.x, k.x, 14, dt); B.z = damp(B.z, k.z, 14, dt); }
    else if (s === 'ring') { const u = this.t, a = this.a0 + 1.75 * (u - 0.5 * (1 - Math.exp(-u * 2))), r = lerp(this.r0, 1.12, smooth(0, 1.2, u)); B.x = this.E.x + Math.sin(a) * r; B.z = this.E.z + Math.cos(a) * r; this.a = a; }
    B.y = floor(B.x, B.z) + R * 0.95; const v = Math.hypot(B.x - x, B.z - z); if (v > 1e-4 && v < 1) { tmp.set((B.z - z) / v, 0, -(B.x - x) / v); this.m.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(tmp, v / R)); }
    const k = Math.max(1e-4, this.fade * smooth(0, 0.2, this.age)); this.m.position.copy(B); this.m.scale.setScalar(R * k); this.glow.position.copy(B); this.glow.scale.setScalar(0.42 * k); this.glow.material.uniforms.uA.value = 0.6 * k;
  }

  // ---- One chick. Called by the colony in place of what it would do by itself
  #chick(a, dt) {
    const o = a.row, s = this.state; if (!o) return false; if (s === 'ring') return this.#chase(a, o, dt); const slot = this.len - FIRST - o.i * GAP, bow = a.poseT > 0 && a.pose === 'bow';
    if (!o.k) { // on its way to the thread
      this.#at(slot, tmp); const d = flat(a, tmp), go = this.t > o.wait && this.back > FIRST + o.i * GAP; a.v = 0; if (d < 0.07 && go) { this.#head(a, slot, dt, 9); if ((o.q += dt) > 0.12) { a.pose = 'bow'; a.poseT = 0.5; o.k = 0.01; o.s = slot; } return true; }
      if (!go) { a.yaw = dampAngle(a.yaw, Math.atan2(this.ball.x - a.x, this.ball.z - a.z), 7, dt); a.pose = 'stand'; return true; } a.yaw = dampAngle(a.yaw, Math.atan2(tmp.x - a.x, tmp.z - a.z), 9, dt); o.v = damp(o.v, Math.min(2.3, 0.35 + d * 3), 7, dt); const m = Math.min(d, o.v * dt); a.x += ((tmp.x - a.x) / (d || 1)) * m; a.z += ((tmp.z - a.z) / (d || 1)) * m; a.v = o.v; a.pose = d > 0.5 ? 'slide' : 'stand'; this.#apart(a); a.y = floor(a.x, a.z); return true;
    }
    if (o.k < 1) { o.k = Math.min(1, o.k + dt / 0.55); if (o.k > 0.4 && !o.got) { o.got = true; this.game.audio.squawk('pip', 820 * 2 ** (NOTES[o.i] / 12), 0.5); this.game.audio.tone({ f: 784 * 2 ** (NOTES[o.i] / 12), t: 0.5, g: 0.03, wet: 1, type: 'triangle' }); } if (bow && s === 'out') { a.v = 0; return true; } }
    const down = s === 'down', stop = down ? this.stop - FIRST - o.i * GAP : slot, front = o.i ? this.row[o.i - 1].row.s - GAP * 0.72 : 1e9; o.v = damp(o.v, clamp((stop - o.s) * (down ? 4.2 : 7), 0, 9), down ? 9 : 10 - o.i * 0.6, dt); o.s = Math.min(o.s + o.v * dt, Math.max(o.s, front), Math.max(o.s, stop)); this.#at(o.s, tmp); a.x = tmp.x; a.z = tmp.z; a.y = floor(a.x, a.z);
    o.lie = o.lie ? (o.v > (down ? 0.25 : 0.7) ? 1 : 0) : o.v > 1.75 ? 1 : 0; a.pose = o.lie ? 'slide' : 'stand'; a.v = o.lie ? 0 : o.v; this.#head(a, o.s, dt, 12, down ? o.twist * smooth(1.5, 0, stop - o.s) : 0); return true;
  }
  /** It looks along the row, and lies on the slope */
  #head(a, s, dt, k, twist = 0) { const f = this.#at(s + 0.16, tmp), x = f.x, z = f.z, b = this.#at(s - 0.14, tmp), w = Math.atan2(x - b.x, z - b.z); if (twist) a.yaw = w + twist; else a.yaw = dampAngle(a.yaw, w, k, dt); a.tilt = a.pose === 'slide' && !twist ? Math.atan2(floor(b.x, b.z) - floor(x, z), Math.hypot(x - b.x, z - b.z)) : 0; }
  /** Once around her, after the ball */
  #chase(a, o, dt) {
    const t = this.t - 0.5 - o.i * 0.12, E = this.E, q = (this.a ?? this.a0) - 0.62 - o.i * 0.42, r = 1.12 + (o.i % 2 ? 0.09 : -0.07), x = E.x + Math.sin(q) * r, z = E.z + Math.cos(q) * r, d = Math.hypot(x - a.x, z - a.z); a.tilt = 0; if (t < 0) { a.v = 0; a.pose = 'stand'; a.yaw = dampAngle(a.yaw, Math.atan2(this.ball.x - a.x, this.ball.z - a.z), 5, dt); return true; }
    o.v = damp(o.v, Math.min(2.9, 0.3 + d * 4.5), 7, dt); const m = Math.min(d, o.v * dt), u = d || 1; a.x += ((x - a.x) / u) * m; a.z += ((z - a.z) / u) * m; this.#apart(a); a.y = floor(a.x, a.z); a.yaw = dampAngle(a.yaw, d > 0.35 ? Math.atan2(x - a.x, z - a.z) : q + Math.PI / 2, 9, dt); a.pose = 'slide'; a.v = 0; return true;
  }
  #apart(a) { for (const b of this.row) { if (b === a) continue; const dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz) || 1e-3; if (d < 0.27) { const k = Math.min(0.27 - d, 0.02) / d; a.x += dx * k; a.z += dz * k; } } }

  // ---- The thread: out of her mouth, along her side, from beak to beak, and to the ball
  #thread(dt, p) {
    const P = this.pts, B = this.ball, s = this.state; let n = 0; const add = (x, y, z) => { (P[n] ||= new V()).set(x, Math.max(y, floor(x, z) + 0.02), z); return P[n++]; }, g = p.model.group, low = p.pose === 'belly' || p.pose === 'stalk' ? 0.6 : 1, loose = s === 'ring' || s === 'off' || s === 'down'; this.held = damp(this.held ?? 1, loose ? 0 : 1, 6, dt);
    if (s === 'ring' || s === 'off') { this.ends = Math.max(0, (this.ends ?? 1) - dt / 0.7); if (!this.ends) { this.strand.mesh.visible = false; return; } } else this.ends = 1;
    g.updateWorldMatrix(true, false); const h = p.model.bones.head; h.updateWorldMatrix(true, false); h.localToWorld(tmp.set(0, -0.012, 0.115)); add(tmp.x, tmp.y, tmp.z); for (const [x, y, z] of [[0.1, 0.3, 0.1], [0.115, 0.22, -0.08], [0.09, 0.15, -0.28]]) { g.localToWorld(tmp.set(x, y * low, z)); add(tmp.x, tmp.y, tmp.z); }
    const at = (i) => FIRST + i * GAP, mix = (o, b, x, y, z, k) => { const q = this.#at(this.len - Math.min(b, s === 'out' ? this.back : 99), tmp), f = floor(q.x, q.z) + 0.025; return add(lerp(q.x, x, k), lerp(f, y, k), lerp(q.z, z, k)); };
    for (const a of this.row) {
      const o = a.row; if (!o) continue; const k = smooth(0.25, 0.75, o.k), S = at(o.i), L = SIDE[a.pose === 'slide' ? 1 : 0], G = a.g.group; G.updateWorldMatrix(true, false); a.g.b.head.updateWorldMatrix(true, false); a.g.beakWorld(tmp); const bx = tmp.x, by = tmp.y - 0.008, bz = tmp.z, last = P[n - 1];
      if (k > 0) add((last.x + bx) / 2, lerp(last.y, Math.min(last.y, by) - 0.07, k), (last.z + bz) / 2); mix(o, S - 0.1, bx, by, bz, k); for (const [j, [x, y, z]] of L.entries()) { G.localToWorld(tmp.set(o.i % 2 ? -x : x, y, z)); const X = tmp.x, Y = tmp.y, Z = tmp.z; mix(o, S + 0.05 + j * 0.13, X, Y, Z, k); }
    }
    add(B.x, B.y, B.z); const l = this.list, M = 5; let c = 0, len = 0; for (let i = n - 2; i >= 0; i--) for (let j = 0; j < M; j++) { const u = 1 - j / M, a = P[Math.max(0, i - 1)], b = P[i], d = P[i + 1], e = P[Math.min(n - 1, i + 2)], f = (w) => { const q = u * u, r = q * u; return 0.5 * (2 * b[w] + (d[w] - a[w]) * u + (2 * a[w] - 5 * b[w] + 4 * d[w] - e[w]) * q + (3 * b[w] - a[w] - 3 * d[w] + e[w]) * r); }, q = (l[c] ||= { x: 0, y: 0, z: 0, s: 0 }), x = f('x'), y = f('y'), z = f('z'); if (c) len += Math.hypot(x - l[c - 1].x, y - l[c - 1].y, z - l[c - 1].z); q.x = x; q.y = y; q.z = z; q.s = len * 0.35; c++; }
    l.length = c; this.strand.draw(l, c + 9, this.age, this.fade * this.ends);
  }
}
