import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, noise2, smooth, TAU, wrapAngle } from '../../core/util.js';
import { Toy } from '../toy.js';
import { Drink } from './quests/well.js';
import { EDGE, POOL, TOP, WATER, off } from './town/pool.js';

// What there is to do at the pool behind Pirates Hideaway, see town/pool.js: drinking at the edge, an air mattress that carries her across, and a beach ball.
// x, z are counted from the middle of the pool. `off` says how far something is from the line of the water, less than 0 is in it.

const V = THREE.Vector3, tmp = new V(), tmp2 = new V(), HALF = Math.PI / 2, RIM = TOP - WATER, rnd = (a, b) => a + Math.random() * (b - a);
export const POOL_ACTIVITY = { id: 'pool', name: 'The pool', hint: 'In the garden behind Pirates Hideaway. An air mattress and a ball float on it', cap: 20, again: true };
/** Points as long as there are any left. After that the words alone. `key`: more for the first time. */
const pay = (toy, key, first, later, label, at) => { const G = toy.game, a = toy.activity, n = G.noted(key) ? later : first, k = Math.min(n, a.cap - a.got); G.note(key); if (k > 0) G.fulfill(toy.id, k, label, at); else G.hud.pop(0, label, at); G.audio.gain(k > 3 ? 4 : 1); };
/** The way out of the water at x, z. */
const out = (x, z, o) => { const e = 0.03, a = off(x + e, z) - off(x - e, z), b = off(x, z + e) - off(x, z - e), l = Math.hypot(a, b) || 1; return o.set(a / l, 0, b / l); };
const nearest = (x, z) => { let best = EDGE[0], bd = 1e9; for (const e of EDGE) { const d = (e.x - x) ** 2 + (e.z - z) ** 2; if (d < bd) { bd = d; best = e; } } return best; };

// ---------------------------------------------------------------- a drink

/** The same as at the wells, but there is no rim to put her paws on. Wherever she faces the water there is a place to drink. */
class PoolDrink extends Drink {
  constructor(level, pool) { super(level, 'pool'); this.pool = pool; this.spots = new Map(); }
  get wells() {
    const p = this.cat, x = p.pos.x - POOL.x, z = p.pos.z - POOL.z; if (Math.abs(x) > 8 || Math.abs(z) > 8 || p.pos.y > this.pool.y + 0.4) return []; const d = off(x, z); if (d < -0.05 || d > 0.75) return []; const e = nearest(x, z); if (Math.sin(p.yaw) * e.nx + Math.cos(p.yaw) * e.nz > -0.35) return [];
    let w = this.spots.get(e); if (!w) { const P = this.pool, X = POOL.x + e.x - e.nx, Z = POOL.z + e.z - e.nz; this.spots.set(e, (w = { x: X, z: Z, r: 1, y: P.y, low: RIM, floor: P.y + RIM, pose: 'sip', stand: 0.27, weight: 0.9, say: 'A drink from the pool', gaps: [Math.atan2(e.nx, e.nz)], seed: 'pool', ring: (a, b, s) => P.ring(a, b, s * 0.5), head() {} })); } return [w];
  }
  markers() { return []; }
  update(dt) { this.rest -= dt; }
}

// ---------------------------------------------------------------- the air mattress

/** Half as long and wide as it is, counted to the middle line of the bulge at its edge. */
const LONG = 0.88, WIDE = 0.35, THICK = 0.062, AXIS = LONG - WIDE, TUBES = 5, LIE = 0.045, NEAR = 1.95, ACROSS = 4.6;
function mattress() {
  const nx = 60, nz = 72, P = [], C = [], I = [], red = new THREE.Color(0xd5533c), pale = new THREE.Color(0xf3efe4), pillow = -0.60; for (const side of [1, -1]) {
    const base = P.length / 3; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      // The lines run along the seams, and at the round corners they end at the outline
      const t = Math.sin((j / nz - 0.5) * Math.PI), r = 0.20, z = t * LONG, end = Math.max(0, Math.abs(z) - (LONG - r)), w = WIDE - r + Math.sqrt(Math.max(0, r * r - end * end)), x = clamp((i / nx) * 2 - 1, -w / WIDE, w / WIDE) * WIDE, tube = ((x / WIDE + 1) / 2) * TUBES, f = Math.abs((tube % 1) * 2 - 1), rim = clamp(Math.min(w - Math.abs(x), LONG - Math.abs(z)) / 0.075), roll = Math.sqrt(1 - (1 - rim) ** 2);
      const head = z < pillow, q = head ? 0.72 + 0.56 * Math.sqrt(Math.max(0, 1 - ((z + 0.75) / 0.155) ** 2)) : 0.42 + 0.58 * Math.sqrt(Math.max(0, 1 - f ** 2.6)), dent = 0.45 + 0.55 * smooth(0, 0.05, Math.abs(z - pillow)), crease = 1 - 0.07 * noise2(x * 34, z * 9); P.push(x, side * THICK * q * roll * dent * crease, z);
      const c = !head && Math.floor(clamp(tube, 0, TUBES - 0.01)) % 2 ? pale : red; C.push(c.r, c.g, c.b);
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = base + j * (nx + 1) + i, b = a + nx + 1; if (side > 0) I.push(a, b, a + 1, a + 1, b, b + 1); else I.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
class Mattress extends Toy {
  constructor(level, pool) {
    super(level, 'pool'); this.pool = pool; this.x = 2.6; this.z = -1.2; this.a = 0.3; this.vx = this.vz = this.w = 0; this.y = LIE; this.vy = 0; this.tip = this.tv = this.lean = this.lv = 0; this.rest = 0; this.dry = new V(); this.pos = new V(); this.from = new V(); this.to = new V(); this.cu = this.cv = 0; this.state = null; this.way = 1;
    this.g = new THREE.Group(); this.g.rotation.order = 'YXZ'; const m = new THREE.Mesh(mattress(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, envMap: level.env, envMapIntensity: 0.9 })); m.castShadow = m.receiveShadow = true; this.g.add(m); level.scene.add(this.g); this.#show();
  }
  get exit() { return this.near ? 'Hop to the edge' : 'Hop into the water'; }
  #show() { this.pos.set(POOL.x + this.x, this.pool.y + this.y + THICK, POOL.z + this.z); this.g.position.set(this.pos.x, this.pos.y - THICK, this.pos.z); this.g.rotation.set(this.tip, this.a, this.lean); }
  /** A place on it, along and across, in the world. */
  #at(u, v, o) { const s = Math.sin(this.a), c = Math.cos(this.a); return o.set(this.pos.x + s * u + c * v, this.pos.y - 0.012 - Math.sin(this.tip) * u + Math.sin(this.lean) * v, this.pos.z + c * u - s * v); }
  /** Where p is on it: x across, z along. */
  #local(p, o) { const x = p.x - this.pos.x, z = p.z - this.pos.z, s = Math.sin(this.a), c = Math.cos(this.a); return o.set(x * c - z * s, 0, x * s + z * c); }
  markers() { return this.cat.host === this ? [] : [{ pos: this.pos, label: 'An air mattress' }]; }
  /** How far her middle is from its middle line. */
  #far(p) { const l = this.#local(p, tmp2); return Math.hypot(l.x, Math.max(0, Math.abs(l.z) - AXIS)); }
  target(p) { if (p.host || !p.grounded || this.rest > 0) return null; const x = p.pos.x - POOL.x, z = p.pos.z - POOL.z; if (Math.abs(x) > 9 || Math.abs(z) > 9 || Math.abs(p.pos.y - this.pos.y) > 0.6 || off(x, z) < -0.05) return null; const d = this.#far(p.pos); const l = this.#local(p.pos, tmp2); return d < NEAR ? { pos: this.#at(clamp(l.z, -LONG, LONG), clamp(l.x, -WIDE, WIDE), new V()), label: 'Jump onto the air mattress', range: 3, weight: -0.4, act: () => { this.#board(p); this.state = 'leap'; this.t = 0; this.from.copy(p.pos); this.game.audio.jump(); } } : null; }
  #board(p) { this.start = this.dry.clone(); p.attach(this); this.still = 0; this.beat = 0; this.lap = 0; }
  /** She has come down on it. vx, vz: how fast. It dips, turns and glides on with her. */
  #land(p, vx, vz) {
    const l = this.#local(p.pos, tmp2); this.cu = clamp(l.z, -0.6, 0.6); this.cv = clamp(l.x, -0.17, 0.17); this.state = 'ride'; this.t = 0; const s = Math.hypot(vx, vz), k = Math.min(0.42, 2.3 / Math.max(s, 0.1)), rx = p.pos.x - this.pos.x, rz = p.pos.z - this.pos.z; this.vx += vx * k; this.vz += vz * k; this.w = clamp(this.w + (rz * vx - rx * vz) * 0.35, -1.1, 1.1); this.vy -= 0.42; this.tv += this.cu * 0.9; this.lv -= this.cv * 2.2;
    const A = this.game.audio, G = this.game; A.land(0.35); A.hiss({ f0: 700, f1: 320, t: 0.2, g: 0.13 }); A.tone({ f: 150, f1: 95, t: 0.14, g: 0.12, type: 'triangle' }); this.pool.ring(this.pos.x, this.pos.z, 0.22); G.particles.splash(tmp.copy(this.pos).setY(this.pool.y + 0.03), 8); if (!this.told) { this.told = true; G.hud.hint('Steer as you like: she paddles with one paw', 4); }
  }
  /** One stroke with a paw. */
  #paddle(p, x, z) { p.swat(); this.beat = 0.52; this.stroke = 0.1; this.sx = x; this.sz = z; }
  /** The place on the stones that she can reach from here: near her, and rather where she looks or is told to go. */
  #reach(p, x, z) { let best = null, bs = 1e9; const ph = this.level.physics, X = p.pos.x - POOL.x, Z = p.pos.z - POOL.z; for (let i = 0; i < EDGE.length; i += 2) { const e = EDGE[i], a = e.x + e.nx * 0.5, b = e.z + e.nz * 0.5, d = Math.hypot(a - X, b - Z); if (d > 2.1) continue; const s = d + 0.5 * (1 - ((a - X) * x + (b - Z) * z) / d); if (s < bs && !ph.solid(POOL.x + a, this.pool.y + 0.42, POOL.z + b, 0.2)) { bs = s; best = [a, b]; } } return best; }
  control(dt, p, input, mv) {
    const t = (this.t += dt), G = this.game; p.speed = 0; p.hostSpeed = 0; p.grounded = true;
    if (this.state === 'leap') { const u = clamp(t / 0.46), l = this.#local(this.from, tmp2); this.#at(clamp(l.z, -0.35, 0.35), 0, tmp); const dx = tmp.x - p.pos.x, dz = tmp.z - p.pos.z; if (Math.hypot(dx, dz) > 0.1) p.yaw = dampAngle(p.yaw, Math.atan2(dx, dz), 14, dt); p.pos.set(lerp(this.from.x, tmp.x, u), lerp(this.from.y, tmp.y, u) + Math.sin(u * Math.PI) * 0.34, lerp(this.from.z, tmp.z, u)); p.pose = u < 0.5 ? 'rise' : 'fall'; if (u >= 1) { const x = tmp.x - this.from.x, z = tmp.z - this.from.z, d = Math.hypot(x, z) || 1; this.#land(p, (x / d) * 3, (z / d) * 3); } return true; }
    if (this.state === 'hop') { const u = clamp(t / 0.44); p.yaw = dampAngle(p.yaw, Math.atan2(this.to.x - this.from.x, this.to.z - this.from.z), 14, dt); p.pos.lerpVectors(this.from, this.to, u); p.pos.y += Math.sin(u * Math.PI) * 0.3; p.pose = u < 0.5 ? 'rise' : 'fall'; if (u < 1) return true; p.vel.set(0, -1, 0); G.audio.land(0.3); this.#ashore(p); return false; }
    // On it. Whichever way she is told to go, she paddles that way, and it comes round until it lies along
    const go = mv.mag > 0.35, l = Math.hypot(mv.x, mv.z) || 1; this.beat -= dt; if (go) { this.gx = mv.x / l; this.gz = mv.z / l; const h = Math.atan2(this.gx, this.gz); p.yaw = dampAngle(p.yaw, h, 6, dt); let d = wrapAngle(h - this.a); if (Math.abs(d) > HALF) d = wrapAngle(d + Math.PI); this.w += clamp(d, -0.7, 0.7) * 1.5 * dt; this.still = 0; } else { p.yaw += this.w * dt; this.still += dt; }
    if (t > 0.35 && this.beat <= 0 && (go || input.hit('act'))) this.#paddle(p, Math.sin(p.yaw), Math.cos(p.yaw)); if (this.stroke && (this.stroke -= dt) <= 0) { this.stroke = 0; const k = 0.34; this.vx += this.sx * k; this.vz += this.sz * k; const s = Math.hypot(this.vx, this.vz); if (s > 1) { this.vx /= s; this.vz /= s; } this.still = 0; tmp.set(p.pos.x + this.sx * 0.5, this.pool.y + 0.03, p.pos.z + this.sz * 0.5); this.pool.ring(tmp.x, tmp.z, 0.12); G.particles.splash(tmp, 5); G.audio.hiss({ f0: 900, f1: 2200, t: 0.13, g: 0.07, q: 0.6 }); }
    const ahead = Math.cos(wrapAngle(p.yaw - this.a)); this.cu = damp(this.cu, go || this.still < 1.5 ? ahead * 0.34 : ahead * 0.1, 2.2, dt); this.cv = damp(this.cv, 0, 1.6, dt); this.#at(this.cu, this.cv, p.pos); p.pose = this.still > 9 ? 'loaf' : this.still > 3.2 ? 'sit' : 'stand'; p.happy = Math.max(p.happy, 0.2);
    const fx = go ? this.gx : Math.sin(p.yaw), fz = go ? this.gz : Math.cos(p.yaw); this.near = this.#reach(p, fx, fz); if (t > 0.3 && input.hit('jump')) {
      this.from.copy(p.pos); this.vy -= 0.3; if (this.near) { this.to.set(POOL.x + this.near[0], this.pool.y + RIM, POOL.z + this.near[1]); const x = this.to.x - p.pos.x, z = this.to.z - p.pos.z, d = Math.hypot(x, z) || 1; this.vx -= (x / d) * 0.5; this.vz -= (z / d) * 0.5; this.state = 'hop'; this.t = 0; G.audio.jump(); return true; }
      p.vel.set(fx * 3.6, 4.4, fz * 3.6); this.vx -= fx * 0.6; this.vz -= fz * 0.6; G.audio.jump(); return false;
    } return true;
  }
  /** Whoever goes with her runs round the pool meanwhile, on the stones, and waits at the edge that is nearest to her. */
  #escort() {
    const c = this.cat, N = EDGE.length, on = () => c.host === this || c.host === this.pool; (this.game.buddies?.pack || []).forEach((b, k) => {
      if (b.job || !b.group.visible || Math.abs(b.pos.y - this.pool.y) > 0.5 || off(b.pos.x - POOL.x, b.pos.z - POOL.z) > 4) return; const how = { speed: 0, look: new V() }, goal = new V(), wide = 0.62 + k * 0.5; let lost = 0, turn = 0; b.send((dt) => {
        const swim = on(), near = Math.hypot(b.pos.x - c.pos.x, b.pos.z - c.pos.z); if (lost > 3 || (!swim && (near < 1.4 || off(c.pos.x - POOL.x, c.pos.z - POOL.z) > 4))) return null; const i = EDGE.indexOf(nearest(b.pos.x - POOL.x, b.pos.z - POOL.z)), j = EDGE.indexOf(nearest(c.pos.x - POOL.x, c.pos.z - POOL.z)); let d = (((j - i) % N) + N) % N; if (d > N / 2) d -= N; if (Math.abs(d) < N * 0.4) turn = 0; else if (turn && Math.sign(d) !== turn) d += turn * N; else turn = Math.sign(d);
        const e = EDGE[(((i + clamp(d, -5, 5)) % N) + N) % N]; if (!swim && Math.abs(d) < 5) goal.copy(c.pos); else goal.set(POOL.x + e.x + e.nx * wide, b.pos.y, POOL.z + e.z + e.nz * wide); const l = Math.hypot(goal.x - b.pos.x, goal.z - b.pos.z), v = Math.abs(d) < 5 ? clamp(l * 2.4, 0, 4.4) : 4.4; how.speed = damp(how.speed, l < 0.1 ? 0 : v, 8, dt); how.look.set(c.pos.x, c.pos.y + 0.38, c.pos.z);
        if (l > 0.06) lost = b.walk(goal, how.speed, dt, true) || how.speed < 0.6 ? 0 : lost + dt; else b.yaw = dampAngle(b.yaw, Math.atan2(c.pos.x - b.pos.x, c.pos.z - b.pos.z), 4, dt); return how;
      });
    });
  }
  /** In the air on her way to somewhere close beside it: she comes down on it. */
  #aim(p, dt) {
    const h = p.pos.y - this.pos.y, v = p.vel, g = 24; if (v.y > 4 || h < 0) return; const t = (v.y + Math.sqrt(v.y * v.y + 2 * g * h)) / g; if (t < 0.03) return; const l = this.#local(tmp.set(p.pos.x + v.x * t, 0, p.pos.z + v.z * t), tmp2), a = l.x - clamp(l.x, -0.1, 0.1), b = l.z - clamp(l.z, -0.5, 0.5), e = Math.hypot(a, b); if (e < 0.02 || e > 1.2) return;
    const s = Math.sin(this.a), c = Math.cos(this.a), k = Math.min(1, dt * 9) / t; v.x -= (s * b + c * a) * k; v.z -= (c * b - s * a) * k;
  }
  /** Dry on the stones. Was it the other side? */
  #ashore(p) { if (Math.hypot(p.pos.x - this.start.x, p.pos.z - this.start.z) < ACROSS) return; pay(this, 'poolraft', 8, 0, 'Across the pool, and dry', p.pos); this.game.particles.sparkle(tmp.copy(p.pos).setY(p.pos.y + 0.4), 14); p.happy = 3; }
  released(p) { this.state = null; this.rest = 0.9; this.stroke = 0; p.hostSpeed = 0; }
  /** The water moves slowly along the edge and takes it along, so that it is never out of reach for long. */
  #drift(dt, riding) {
    const o = out(this.x, this.z, tmp), f = off(this.x, this.z), T = this.level.time, way = Math.sin(T * 0.017) > -0.2 ? 1 : -1, near = clamp((f + 0.86) * 0.3, -0.11, 0.11), k = riding ? 0 : 1, cx = (-o.x * near - o.z * 0.07 * way) * k + Math.sin(T * 0.31) * 0.012, cz = (-o.z * near + o.x * 0.07 * way) * k + Math.cos(T * 0.23) * 0.012, e = Math.exp(-(riding ? 0.42 : 0.5) * dt); this.vx = cx + (this.vx - cx) * e; this.vz = cz + (this.vz - cz) * e; this.w *= Math.exp(-0.75 * dt); if (!riding) this.w += Math.sin(2 * (Math.atan2(-o.z, o.x) - this.a)) * 0.05 * dt;
  }
  /** Along the wall. It is too wide for the narrow place, so it stays in the deep part: seven round pieces along its middle line, none of which may touch the stones. */
  #walls() {
    for (let n = 0; n < 4; n++) { let worst = 0.001, wu = 0; const s = Math.sin(this.a), c = Math.cos(this.a); for (let i = -3; i <= 3; i++) { const u = (i / 3) * AXIS, d = off(this.x + s * u, this.z + c * u) + WIDE + 0.10; if (d > worst) { worst = d; wu = u; } } if (!wu && worst <= 0.001) return;
      const o = out(this.x + s * wu, this.z + c * wu, tmp), rx = s * wu + o.x * WIDE, rz = c * wu + o.z * WIDE, q = rz * o.x - rx * o.z, vn = this.vx * o.x + this.vz * o.z + this.w * q, m = 1 / (1 + (q * q) / 0.3); if (vn > 0) { const j = -1.25 * vn * m; this.vx += j * o.x; this.vz += j * o.z; this.w += (j * q) / 0.3; if (vn > 0.25 && !(this.bump > 0)) { this.bump = 0.5; this.game.audio.tone({ f: 130, f1: 85, t: 0.12, g: Math.min(0.16, vn * 0.12), type: 'triangle' }); this.pool.ring(this.pos.x + rx, this.pos.z + rz, 0.12); this.vy -= vn * 0.08; } } const k = -worst * m; this.x += k * o.x; this.z += k * o.z; this.a += (k * q) / 0.3; }
  }
  update(dt) {
    const p = this.cat, d = Math.hypot(p.pos.x - POOL.x, p.pos.z - POOL.z); this.g.visible = d < 170; if (d > 70) return; const riding = p.host === this && this.state === 'ride'; this.rest -= dt; this.bump = (this.bump || 0) - dt;
    this.#drift(dt, riding); this.x += this.vx * dt; this.z += this.vz * dt; this.a += this.w * dt; this.#walls();
    for (let n = 0, h = Math.min(dt, 0.05) / 2; n < 2; n++) { const to = LIE - (riding ? 0.026 : 0) + Math.sin(this.level.time * 1.3) * 0.0025, a = riding ? this.cu * 0.085 : Math.sin(this.level.time * 0.9) * 0.006, b = riding ? -this.cv * 0.3 : Math.sin(this.level.time * 1.1 + 2) * 0.008; this.vy += ((to - this.y) * 70 - this.vy * 4.5) * h; this.y += this.vy * h; this.tv += ((a - this.tip) * 55 - this.tv * 4) * h; this.tip += this.tv * h; this.lv += ((b - this.lean) * 55 - this.lv * 4) * h; this.lean += this.lv * h; } this.#show();
    if ((p.host === this || p.host === this.pool) && (this.look = (this.look || 0) - dt) < 0) { this.look = 0.4; this.#escort(); }
    if (p.host === this.pool) { /* swimming, she pushes it aside */ const l = this.#local(p.pos, tmp2), u = clamp(l.z, -AXIS, AXIS), s = Math.sin(this.a), c = Math.cos(this.a), ex = this.pos.x + s * u - p.pos.x, ez = this.pos.z + c * u - p.pos.z, e = Math.hypot(ex, ez) || 1, gap = WIDE + 0.24 - e; if (gap > 0 && off(p.pos.x - POOL.x, p.pos.z - POOL.z) < 0) { this.vx += (ex / e) * gap * 14 * dt; this.vz += (ez / e) * gap * 14 * dt; this.x += (ex / e) * gap * 6 * dt; this.z += (ez / e) * gap * 6 * dt; } }
    if (d > 16 || p.host) return; const x = p.pos.x - POOL.x, z = p.pos.z - POOL.z, f = off(x, z); if (p.grounded && f > -0.02) this.dry.copy(p.pos);
    // She has jumped, or simply walks on from the edge
    if (this.rest > 0 || this.game.state !== 'play') return; if (!p.grounded && d < 9) this.#aim(p, dt); const l = this.#local(p.pos, tmp2), wide = p.grounded ? 0.28 : 0.3; if (f < -0.02 && Math.abs(l.x) < WIDE + wide && Math.abs(l.z) < LONG + wide && (p.grounded || (p.vel.y <= 0 && p.pos.y < this.pos.y + 0.06)) && p.pos.y > this.pool.y - 0.5) { const { x: vx, z: vz } = p.vel; this.#board(p); this.#land(p, vx, vz); }
  }
}

// ---------------------------------------------------------------- the ball

const R = 0.17, FLOAT = R - 0.018, OVER = 4.4, PANELS = [0xd8432f, 0xf3efe4, 0x2f6fb0, 0xf3efe4, 0xeab632, 0xf3efe4];
function beachBall(level) {
  const g = new THREE.SphereGeometry(R, 48, 32).toNonIndexed(), P = g.attributes.position, C = [], c = new THREE.Color(); for (let i = 0; i < P.count; i += 3) { let x = 0, y = 0, z = 0; for (let j = 0; j < 3; j++) { x += P.getX(i + j); y += P.getY(i + j); z += P.getZ(i + j); } const a = (Math.atan2(z, x) / TAU + 1) % 1; c.set(Math.abs(y / 3) > R * 0.955 ? 0xf3efe4 : PANELS[Math.floor(a * 6) % 6]); for (let j = 0; j < 3; j++) C.push(c.r, c.g, c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, envMap: level.env, envMapIntensity: 0.9 })); m.castShadow = m.receiveShadow = true; level.scene.add(m); return m;
}
class Ball extends Toy {
  constructor(level, pool, raft) { super(level, 'pool'); this.pool = pool; this.raft = raft; this.m = beachBall(level); this.q = new THREE.Quaternion(); this.ax = new V(1, 0, 0); this.pos = new V(); this.v = new V(); this.foot = new V(); this.spin = 0; this.wait = 0; this.#reset(); }
  #reset() { this.pos.set(POOL.x - 1.2, this.pool.y + FLOAT, POOL.z - 3.6); this.v.set(0, 0, 0); this.wet = true; this.hit = null; }
  markers() { return [{ pos: this.pos, label: 'A beach ball' }]; }
  target(p) { if (p.host || this.wait > 0 || !p.grounded) return null; const d = Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z); return d < 1.15 && Math.abs(p.pos.y - this.pos.y) < 0.7 ? { pos: this.pos, label: 'Bat the ball', range: 1.5, weight: -0.5, act: () => { p.yaw = Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z); p.swat(); this.wait = 0.1; this.run = p.speed; } } : null; }
  #bat(p) {
    const dx = this.pos.x - p.pos.x, dz = this.pos.z - p.pos.z, l = Math.hypot(dx, dz) || 1, a = Math.atan2(dx / l, dz / l) + rnd(-0.06, 0.06), s = 4.5 + Math.min(1.6, this.run * 0.25); this.v.set(Math.sin(a) * s, 2.8, Math.cos(a) * s); this.pos.y += 0.02; this.wet = false; this.hit = { x: this.pos.x, z: this.pos.z, t: 0 }; this.#pock(1); if (this.game.particles && off(this.pos.x - POOL.x, this.pos.z - POOL.z) < 0) { this.game.particles.splash(tmp.copy(this.pos).setY(this.pool.y + 0.03), 5); this.pool.ring(this.pos.x, this.pos.z, 0.12); }
  }
  #pock(k) { if (k < 0.08) return; const d = clamp(1.2 - this.cat.pos.distanceTo(this.pos) / 16) * Math.min(1, k); if (d < 0.02) return; const A = this.game.audio; A.tone({ f: 230, f1: 150, t: 0.13, g: 0.2 * d, type: 'triangle' }); A.hiss({ f0: 900, f1: 400, t: 0.05, g: 0.06 * d }); }
  /** It has got to the far side, over the water. */
  #across() { const h = this.hit; if (!h || Math.hypot(this.pos.x - h.x, this.pos.z - h.z) < OVER) return; this.hit = null; pay(this, 'poolball', 6, 1, 'Across the pool', this.pos); this.game.particles.sparkle(this.pos, 10); this.cat.happy = 2; }
  #step(h) {
    const P = this.pos, v = this.v, x = P.x - POOL.x, z = P.z - POOL.z, f = off(x, z), Y = this.pool.y, ph = this.level.physics; v.y -= 9.8 * h; const s = v.length(), air = Math.exp(-(this.wet ? 0.06 : 0.3) * s * h); v.multiplyScalar(air);
    if (f < 0.02 && P.y < Y + RIM + R * 0.9) {
      // On the water: it floats, glides on, and the edge sends it back
      if (P.y < Y + FLOAT + 0.004) { if (!this.wet) { this.wet = true; if (v.y < -0.8) { this.pool.ring(P.x, P.z, 0.14); this.#pock(-v.y * 0.15); this.game.audio.hiss({ f0: 1000, f1: 2400, t: 0.12, g: 0.05, q: 0.6 }); } } if (v.y < -1.1) v.y *= -0.34; else { v.y = 0; } P.y = Math.max(P.y, Y + FLOAT - 0.004); const o = out(x, z, tmp), k = Math.exp(-0.24 * h), T = this.level.time, near = clamp((f + 0.3) * 0.3, -0.13, 0.13), way = Math.sin(T * 0.013 + 1) > 0 ? 1 : -1, cx = -o.x * near - o.z * 0.06 * way, cz = -o.z * near + o.x * 0.06 * way; v.x = cx + (v.x - cx) * k; v.z = cz + (v.z - cz) * k; }
      const gap = f + R * 0.95; if (gap > 0 && P.y < Y + RIM + R * 0.55) { const o = out(x, z, tmp), vn = v.x * o.x + v.z * o.z; P.x -= o.x * gap; P.z -= o.z * gap; if (vn > 0) { v.x -= o.x * vn * 1.55; v.z -= o.z * vn * 1.55; this.#pock(vn * 0.4); if (vn > 0.2) this.pool.ring(P.x, P.z, 0.08); } this.#across(); }
    } else {
      this.wet = false; const q = this.foot.set(P.x, P.y - R, P.z), a = q.x, b = q.z; if (f > 0.1 && ph.resolve(q, R * 0.95, R * 1.7, 0.06)) { const nx = q.x - a, nz = q.z - b, l = Math.hypot(nx, nz); if (l > 1e-5 && l < 0.4) { P.x = q.x; P.z = q.z; const vn = (v.x * nx + v.z * nz) / l; if (vn < 0) { v.x -= (nx / l) * vn * 1.6; v.z -= (nz / l) * vn * 1.6; this.#pock(-vn * 0.35); } } }
      const g = f < -0.03 ? { y: -1e9 } : f < 0.33 ? { y: Y + RIM } : ph.ground(P.x, P.z, P.y - R + 0.12); if (P.y - R <= g.y) { P.y = g.y + R; if (v.y < -0.7) { this.#pock(-v.y * 0.2); v.y *= -0.62; } else v.y = 0; if (f < 1.5) this.#across(); const k = Math.exp(-(f < 1.6 ? 0.75 : 1.9) * h); v.x *= k; v.z *= k; if (v.y === 0 && Math.hypot(v.x, v.z) < 0.06) v.x = v.z = 0; }
    }
    P.addScaledVector(v, h); const c = Math.hypot(v.x, v.z); if (c > 0.02) this.ax.set(v.z / c, 0, -v.x / c); this.spin = damp(this.spin, (c / R) * (this.wet ? 0.35 : 1), this.wet ? 1.5 : 6, h); if (this.spin > 0.01) this.m.quaternion.premultiply(this.q.setFromAxisAngle(this.ax, this.spin * h));
  }
  update(dt) {
    const p = this.cat, d = Math.hypot(p.pos.x - POOL.x, p.pos.z - POOL.z); this.m.visible = d < 130; if (d > 60) { if (!this.wet) this.#reset(); return; } if (this.wait > 0 && (this.wait -= dt) <= 0) this.#bat(p); if (this.hit && (this.hit.t += dt) > 12) this.hit = null;
    const n = Math.max(1, Math.ceil(dt / 0.012)); for (let i = 0; i < n; i++) this.#step(dt / n);
    // Against the mattress, and against her when she runs into it on the stones
    const M = this.raft, s = Math.sin(M.a), c = Math.cos(M.a), rx = this.pos.x - M.pos.x, rz = this.pos.z - M.pos.z, u = clamp(rx * s + rz * c, -AXIS, AXIS), ex = rx - s * u, ez = rz - c * u, e = Math.hypot(ex, ez) || 1, gap = WIDE + R * 0.9 - e; if (gap > 0) { if (this.pos.y > M.pos.y + R * 0.6) { if (this.pos.y - R < M.pos.y && this.v.y < 0) { this.pos.y = M.pos.y + R; this.v.y *= -0.55; this.#pock(0.4); } } else { this.pos.x += (ex / e) * gap * 0.7; this.pos.z += (ez / e) * gap * 0.7; M.vx -= (ex / e) * gap * 0.3; M.vz -= (ez / e) * gap * 0.3; const vn = ((this.v.x - M.vx) * ex + (this.v.z - M.vz) * ez) / e; if (vn < 0) { this.v.x -= (ex / e) * vn * 1.4; this.v.z -= (ez / e) * vn * 1.4; } } }
    if ((!p.host || p.host === this.pool) && !(this.wait > 0)) { const x = this.pos.x - p.pos.x, z = this.pos.z - p.pos.z, q = Math.hypot(x, z) || 1; if (q < R + 0.24 && Math.abs(this.pos.y - p.pos.y - R) < 0.45 && (!this.wet || p.host)) { const k = R + 0.24 - q; this.pos.x += (x / q) * k; this.pos.z += (z / q) * k; const into = (p.vel.x * x + p.vel.z * z) / q; if (into > 0.3 && this.v.x * x + this.v.z * z < into * q) { this.v.x = (x / q) * into * 1.15; this.v.z = (z / q) * into * 1.15; this.v.y = Math.max(this.v.y, Math.min(1.8, into * 0.35)); this.#pock(into * 0.12); } } }
    // Lost in the bushes or on the lane: somebody will have thrown it back in while she is away
    if (!this.wet && Math.hypot(this.pos.x - POOL.x, this.pos.z - POOL.z) > 9.5 && p.pos.distanceTo(this.pos) > 16) this.#reset(); this.m.position.copy(this.pos);
  }
}

export const poolToys = (level, pool) => { const raft = new Mattress(level, pool); return [raft, new Ball(level, pool, raft), new PoolDrink(level, pool)]; };
