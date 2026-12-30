import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, damp, dampAngle, lerp, noise2, rng, smooth, TAU } from '../../../core/util.js';
import { detail } from '../../../world/materials.js';
import { scatter } from '../../../world/plants.js';
import { FAR, ground, Thing } from './thing.js';

// Turf that has been cut and put up in little stacks to dry, left of the path beyond the gate, and the big stack behind them. The little ones fall over when she runs into them, the big one is dry and warm to lie on.

const V = THREE.Vector3, Q = THREE.Quaternion, UP = new V(0, 1, 0), X = new V(1, 0, 0), tmp = new V(), a = new V(), n = new V(), q1 = new Q(), q2 = new Q(), one = new V(1, 1, 1), m4 = new THREE.Matrix4(), rnd = (lo, hi) => lo + (hi - lo) * Math.random();
/** The middle of the strip and which way it runs, the same way as the path. ROWS and BIG are how far they are from the middle, across. */
const AT = [110.5, -31.5], ALONG = [0.838, -0.546], ROWS = [-2.3, -0.8, 0.7], EACH = 5, GAP = 1.4, BIG = 2.9;
/** One sod: how long, thick and wide */
const L = 0.34, T = 0.094, W = 0.112;
/** The big stack: half as long and half as wide as at the bottom, half as wide at the top, how many layers */
const LONG = 1.6, FOOT = 0.62, HEAD = 0.42, LAYERS = 9;

export class Turf extends Thing {
  exit = 'Get up';
  constructor(level) {
    super(level, 'turf', ...AT); const { M, scene, physics } = level, H = level.heightAt, G = rng(515), [ux, uz] = ALONG, at = (s, o) => [AT[0] + ux * s + uz * o, AT[1] + uz * s - ux * o];
    ground(level, ...AT, 9, (x, z, was) => { const dx = x - AT[0], dz = z - AT[1], s = Math.abs(dx * ux + dz * uz) / 4.9, o = Math.abs(dx * uz - dz * ux - 0.3) / 4.1, k = smooth(1.12, 0.8, Math.max(s, o) + (noise2(x * 0.5 + 9, z * 0.5) - 0.5) * 0.35); was[0] *= lerp(1, 0.2, k); was[1] = Math.max(was[1], k * 0.62); was[2] = Math.max(was[2], k * 0.3); });
    const geo = sod(), mat = detail(new THREE.MeshStandardMaterial({ roughness: 1 }), { scale: 4.6, amount: 0.95, relief: 8, rough: 0 }), tint = (dry) => new THREE.Color(0x2a2018).lerp(new THREE.Color(0x6b5949), clamp(dry + G.range(-0.22, 0.22))), yaw = Math.atan2(-uz, ux);

    // The big one: laid like bricks round a dark middle, a bit narrower with every layer, and a row across on top
    const [bx, bz] = at(0, BIG), low = Math.min(...[-1.5, 0, 1.5].flatMap((s) => [BIG - 0.5, BIG + 0.5].map((o) => H(...at(s, o))))) - 0.02, list = [], put = (s, y, o, turn, dry, more) => { const [x, z] = at(s, BIG + o); list.push({ x, z, y: low + y, s: 1, ry: yaw + turn + G.range(-0.07, 0.07), rx: G() < 0.5 ? Math.PI : 0, rz: G.range(-0.04, 0.04), color: tint(dry), ...more }); }; this.top = low + LAYERS * T + 0.06;
    for (let k = 0; k < LAYERS; k++) { const w = lerp(FOOT, HEAD, k / (LAYERS - 1)), l = LONG - (FOOT - w) * 0.8, y = (k + 0.5) * T, dry = 0.25 + (k / LAYERS) * 0.4, fat = { sy: 1.1, sz: 1.24 }; for (const e of [-1, 1]) { for (let i = 0, m = Math.floor((l * 2 - L * 2) / (L + 0.004)), d = (l * 2 - L * 2) / m; i < m; i++) { const s = -l + L + (i + 0.5) * d + (k % 2 ? 0.08 : -0.08); if (G() < 0.25) for (const h of [-0.085, 0.075]) put(s + h, y, e * (w - L / 2 + 0.01), Math.PI / 2, dry, fat); else put(s, y, e * (w - W * 0.6 + G.range(-0.012, 0.014)), 0, dry, fat); } for (let i = 0, m = Math.floor((w * 2) / 0.136), d = (w * 2) / m; i < m; i++) put(e * (l - L / 2 + G.range(-0.015, 0.02)), y, -w + (i + 0.5) * d, 0, dry, fat); } }
    for (let k = 0; k < LAYERS; k += 3) { const w = lerp(FOOT, HEAD, (k + 2) / (LAYERS - 1)) - 0.065; list.push({ x: bx, y: low + (k + 1.5) * T, z: bz, s: 1, ry: yaw, sx: ((LONG - FOOT + w) * 2) / L, sy: 3.3, sz: (w * 2) / W, color: 0x2c2119 }); } for (let s = -LONG + 0.2; s < LONG - 0.15; s += W + 0.016) for (const e of [-1, 1]) put(s, LAYERS * T + 0.03 + G.range(-0.008, 0.012), e * 0.166, Math.PI / 2 + G.range(-0.06, 0.06), 0.85, { rz: e * G.range(0.05, 0.16), sz: 1.15 });
    // and some that are still lying where they have been cut
    for (let i = 0; i < 26; i++) { const s = G.range(-4.6, 4.6), o = G() < 0.5 ? G.range(-3.9, -3.1) : G.range(1.5, 1.9), [x, z] = at(s, o); list.push({ x, z, y: H(x, z) + T * 0.4, s: G.range(0.85, 1.05), ry: yaw + G.range(-0.5, 0.5), color: tint(0.25) }); }
    scene.add((this.big = scatter(geo, mat, list))); physics.addBox({ x: bx, z: bz, hx: LONG - 0.06, hz: (FOOT + HEAD) / 2, top: this.top, bottom: low - 0.5, yaw }); this.bed = new V(bx, this.top, bz); this.yaw = yaw + Math.PI / 2;

    // The little ones
    this.stacks = []; this.sods = []; for (const o of ROWS) for (let i = 0; i < EACH; i++) { const [x, z] = at((i - (EACH - 1) / 2) * GAP + G.range(-0.2, 0.2) + (o === ROWS[1] ? 0.45 : 0), o + G.range(-0.16, 0.16)), y = H(x, z) - 0.01, s = { x, z, y, up: true, t: 0, sods: [] }; for (const [p, q] of (G() < 0.5 ? crossed : leaning)(G, G() * TAU)) { p.add(tmp.set(x, y, z)); const b = { home: p, rest: q, p: p.clone(), q: q.clone(), v: new V(), w: new V(), still: true, i: this.sods.length, color: tint(0.55), s }; s.sods.push(b); this.sods.push(b); } s.col = physics.addCylinder({ x, z, r: 0.18, top: y + 0.42, bottom: y - 0.3, tag: 'nocam' }); this.stacks.push(s); }
    this.mesh = new THREE.InstancedMesh(geo, mat, this.sods.length); for (const b of this.sods) { this.#show(b); this.mesh.setColorAt(b.i, b.color); } this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.boundingSphere = new THREE.Sphere(new V(AT[0], H(...AT), AT[1]), 8); this.mesh.userData.noWall = true; scene.add(this.mesh); this.felled = 0; this.knock = 0; this.rest = 0;
  }
  #show(b) { this.mesh.setMatrixAt(b.i, m4.compose(b.p, b.q, one)); this.mesh.instanceMatrix.needsUpdate = true; }
  markers() { const s = this.stacks[7]; return [{ pos: new V(s.x, s.y + 0.6, s.z), label: 'Stacks of turf' }]; }

  // ---- The big stack
  target(p) { if (p.host || !p.grounded || this.rest > 0 || this.off > 9) return null; const dx = p.pos.x - this.bed.x, dz = p.pos.z - this.bed.z, [ux, uz] = ALONG, s = dx * ux + dz * uz, o = dx * uz - dz * ux; if (Math.hypot(s - clamp(s, -1.2, 1.2), o) > 2.1) return null; return { pos: this.#spot(s, new V()), label: 'Lie down on the turf', range: 2.6, weight: 0.1, act: () => this.#lie(p, s) }; }
  /** On top of it, `s` from its middle. */
  #spot(s, out) { const k = clamp(s, -0.95, 0.95); return out.set(this.bed.x + ALONG[0] * k, this.bed.y, this.bed.z + ALONG[1] * k); }
  #lie(p, s) { this.from = p.pos.clone(); this.to = this.#spot(s, new V()); this.t = 0; this.way = Math.cos(p.yaw - this.yaw) >= 0 ? this.yaw : this.yaw + Math.PI; this.jump = this.to.y - p.pos.y > 0.2; p.attach(this); if (this.jump) this.game.audio.jump(); }
  control(dt, p, input, mv) {
    const was = this.t, t = (this.t += dt), u = smooth(0, 0.45, t); p.pos.lerpVectors(this.from, this.to, u); if (this.jump) p.pos.y += Math.sin(u * Math.PI) * 0.4; p.yaw = dampAngle(p.yaw, this.way, t < 0.45 ? 5 : 8, dt); p.pose = t < 0.45 ? (this.jump ? 'rise' : 'walk') : t < 1 ? 'stand' : t < 2.6 ? 'loaf' : 'sleep'; p.hostSpeed = t < 0.45 && !this.jump ? 0.8 : 0; p.happy = 1; this.stands = t > 0.45; p.model.purr = damp(p.model.purr || 0, t > 1.6 ? 1 : 0, 2, dt);
    if (was < 0.45 && t >= 0.45) this.#sound(0.7, p.pos); if (was < 2.4 && t >= 2.4 && !this.lain) { this.lain = true; this.pay(1, 'Warm and dry', p.pos); }
    if (t > 0.6 && (mv.mag > 0.4 || input.hit('jump') || input.hit('act'))) { const w = mv.mag > 0.4 ? Math.atan2(mv.x, mv.z) : p.yaw; p.yaw = w; p.vel.set(Math.sin(w) * 2, 2.4, Math.cos(w) * 2); return false; } return true;
  }
  released(p) { p.model.purr = 0; this.rest = 0.6; this.stands = false; }

  // ---- The little ones
  #sound(k, at) { if (this.knock > 0) return; this.knock = 0.07; const A = this.game.audio; A.from(at, () => { A.tone({ f: rnd(150, 210), f1: 85, t: 0.07, g: 0.07 * k, type: 'triangle' }); A.hiss({ f0: rnd(500, 800), f1: 260, t: 0.09, g: 0.09 * k, type: 'lowpass' }); }); }
  /** All of it goes the way she was going, what lay on top the farthest. */
  #topple(s, dx, dz, v) {
    s.up = false; s.col.on = false; s.t = this.level.time; this.last = s.t; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; for (const b of s.sods) { const h = clamp((b.p.y - s.y) / 0.42), k = v * (0.16 + 0.5 * h) * rnd(0.7, 1.2), side = rnd(-0.7, 0.7) + ((b.p.x - s.x) * dz - (b.p.z - s.z) * dx) * -5; b.v.set(dx * k + dz * side, rnd(0.3, 1.5) * (0.35 + h) + v * 0.1, dz * k - dx * side); b.w.set(dz * k * 3 + rnd(-3, 3), rnd(-4, 4), -dx * k * 3 + rnd(-3, 3)); b.still = false; b.lie = null; b.t = 0; }
    this.knock = 0; tmp.set(s.x, s.y + 0.25, s.z); this.#sound(1.4, tmp); this.game.particles.dust(tmp, 9, [0.24, 0.17, 0.12]); this.felled++; if (this.felled === 1) this.pay(2, 'Down it goes', tmp.clone().setY(s.y + 0.6)); this.busy = true;
  }
  /** How it lies in the end: long side level, one of the four faces down, as steep as the ground there. */
  #flat(b) { a.copy(X).applyQuaternion(b.q); n.copy(a).setY(0); if (n.lengthSq() < 0.02) n.set(rnd(-1, 1), 0, rnd(-1, 1)); q1.setFromUnitVectors(a, n.normalize()); const q = q1.multiply(b.q), c = a.copy(UP).applyQuaternion(q).y, s = a.set(0, 0, 1).applyQuaternion(q).y, r = Math.atan2(s, c), k = Math.PI / 2; q.multiply(q2.setFromAxisAngle(X, r - Math.round(r / k) * k)); this.level.terrain.normalAt(b.p.x, b.p.z, n); return q2.setFromUnitVectors(UP, n).multiply(q).clone(); }
  #move(b, dt) {
    const H = this.level.heightAt, p = b.p, v = b.v, o = b.s.sods; b.t += dt; v.y -= 13 * dt; p.addScaledVector(v, dt); const w = b.w.length(); if (w > 0.01) b.q.premultiply(q1.setFromAxisAngle(tmp.copy(b.w).divideScalar(w), w * dt)).normalize(); const high = reach(b.q); let floor = H(p.x, p.z) - 0.008;
    // One can come to lie on another, and next to it they make room
    for (const c of o) { if (c === b) continue; const dx = p.x - c.p.x, dz = p.z - c.p.z; if (Math.abs(dx) > 0.3 || Math.abs(dz) > 0.3) continue; a.copy(X).applyQuaternion(c.q); if (Math.abs(a.y) > 0.4) continue; const l = Math.hypot(a.x, a.z), s = (dx * a.x + dz * a.z) / l, e = (dx * a.z - dz * a.x) / l; if (Math.abs(s) > L / 2 + 0.03 || Math.abs(e) > W) continue; if (p.y > c.p.y + 0.04) { if (Math.abs(e) < W * 0.75) floor = Math.max(floor, c.p.y + T / 2 - 0.004); } else { const k = Math.sign(e || 1) * (W + 0.004 - Math.abs(e)) * Math.min(1, 9 * dt); p.x += (a.z / l) * k; p.z -= (a.x / l) * k; } }
    if (p.y - high > floor + 0.004) { b.lie = null; return; } const hit = -v.y; p.y = Math.max(p.y, lerp(p.y, floor + high, Math.min(1, 30 * dt))); if (hit > 0.9 && b.t > 0.08) this.#sound(clamp(hit / 4, 0.25, 0.9), p); v.y = hit > 0.9 ? hit * 0.24 : 0; const k = Math.exp(-(hit > 0.9 ? 14 : 6.5) * dt); v.x *= k; v.z *= k; b.w.multiplyScalar(Math.exp(-13 * dt)); b.lie ||= this.#flat(b); b.q.slerp(b.lie, 1 - Math.exp(-11 * dt)); if ((v.lengthSq() < 0.004 && b.q.angleTo(b.lie) < 0.02) || b.t > 4) { b.still = true; p.y = floor + reach(b.q); }
  }

  update(dt) {
    if (this.rest > 0) this.rest -= dt; if (this.knock > 0) this.knock -= dt; const off = this.off; if (off > FAR) return; const p = this.cat, P = (p.host?.rider || p).pos; // the feet of whoever runs there, hers or those of the donkeycorn
    if (off < 9 && p.host !== this) for (const s of this.stacks) {
      const dx = s.x - P.x, dz = s.z - P.z, d = Math.hypot(dx, dz), dy = P.y - s.y, r = (p.host ? 0.6 : 0.42) + p.speed * 0.022; if (d > r + 0.7 || dy > 0.75 || dy < -0.5) continue;
      if (s.up) { const go = p.host ? 2 : (p.vel.x * dx + p.vel.z * dz) / (d || 1), on = p.surface === s.col; if (on || (d < r && go > 0.9)) this.#topple(s, on || p.host ? Math.sin(p.yaw) : p.vel.x + dx * 0.8, on || p.host ? Math.cos(p.yaw) : p.vel.z + dz * 0.8, on ? 1.5 : p.host ? 5 : clamp(p.speed, 1.6, 6.5)); else if (p.swatT > 0.02 && d < 0.85 && (dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw)) / (d || 1) > 0.6) this.#topple(s, dx, dz, 2.6); }
    }
    // Those that lie in her way are pushed aside by her feet
    if (off < 10 && p.speed > 0.4 && p.grounded && this.felled) for (const b of this.sods) { if (b.s.up || !b.still) continue; const dx = b.p.x - P.x, dz = b.p.z - P.z, d = Math.hypot(dx, dz); if (d > 0.27 || Math.abs(b.p.y - P.y) > 0.3) continue; const k = (0.5 + p.speed * 0.3) / (d || 0.1); b.v.set(dx * k + p.vel.x * 0.25, 0.5, dz * k + p.vel.z * 0.25); b.w.set(rnd(-2, 2), rnd(-5, 5), rnd(-2, 2)); b.still = false; b.lie = null; b.t = 0; this.busy = true; this.#sound(0.35, b.p); }
    if (this.busy) { this.busy = false; const h = Math.min(dt, 0.034); for (const b of this.sods) if (!b.still) { this.#move(b, h); this.#show(b); this.busy = true; } }
    // Somebody has put them up again by the time she comes back
    if (this.last && off > 27 && this.level.time - this.last > 20) { this.last = 0; this.felled = Math.max(1, this.felled); for (const s of this.stacks) if (!s.up) { s.up = s.col.on = true; for (const b of s.sods) { b.p.copy(b.home); b.q.copy(b.rest); b.still = true; this.#show(b); } } }
  }
}

/** How far it reaches down from its middle, the way it is turned now. */
function reach(q) { const { x, y, z, w } = q; return 0.5 * (L * Math.abs(2 * (x * y + w * z)) + T * Math.abs(1 - 2 * (x * x + z * z)) + W * Math.abs(2 * (y * z - w * x))); }
const turned = (yaw, tilt = 0) => new Q().setFromEuler(new THREE.Euler(tilt, yaw, 0, 'YXZ'));
/** Two and two, one pair across the other, one on top and one leaning on the side. */
function crossed(G, turn) {
  const l = [], c = Math.cos(turn), s = Math.sin(turn), at = (x, y, z) => new V(x * c + z * s, y, -x * s + z * c); for (let k = 0; k < 4; k++) for (const e of [-1, 1]) { const o = e * (0.088 - k * 0.004) + G.range(-0.01, 0.01), d = G.range(-0.02, 0.02); l.push([k % 2 ? at(o, (k + 0.5) * T, d) : at(d, (k + 0.5) * T, o), turned(turn + (k % 2) * (Math.PI / 2) + G.range(-0.12, 0.12))]); }
  l.push([at(0, 4.5 * T, 0), turned(turn + G.range(0.3, 1.2))]); const f = turn + G.pick([0, Math.PI]), up = new V(-Math.sin(0.42) * Math.cos(f), Math.cos(0.42), Math.sin(0.42) * Math.sin(f)); l.push([new V(Math.cos(f) * 0.265, 0.165, -Math.sin(f) * 0.265), new Q().setFromUnitVectors(X, up)]); return l;
}
/** Five on end, leaning together, and two on top. */
function leaning(G, turn) {
  const l = []; for (let i = 0; i < 5; i++) { const f = turn + (i / 5) * TAU + G.range(-0.2, 0.2), t = G.range(0.3, 0.44), up = new V(-Math.sin(t) * Math.cos(f), Math.cos(t), -Math.sin(t) * Math.sin(f)), q = new Q().setFromUnitVectors(X, up).multiply(new Q().setFromAxisAngle(X, G.range(-0.35, 0.35) - f)); l.push([new V(Math.cos(f) * 0.142, reach(q) - 0.012, Math.sin(f) * 0.142), q]); }
  l.push([new V(0.01, 0.385, 0.012), turned(turn + 0.4, 0.05)], [new V(-0.01, 0.385 + T, 0), turned(turn + 1.5, -0.04)]); return l;
}
/** One sod, cut with a spade and dried: straight sides, worn edges, bent and cracked a little. */
function sod() {
  const S = 4, P = [], I = [], c = 0.33, face = [[0.5, -c], [0.5, c], [c, 0.5], [-c, 0.5], [-0.5, c], [-0.5, -c], [-c, -0.5], [c, -0.5]], R = face.length, push = (x, y, z) => P.push(x, y, z) / 3 - 1, rows = Array.from({ length: S + 1 }, (_, i) => { const u = i / S, e = i % S ? 1 : 0.9, bend = 0.012 * Math.sin(u * 3.1) - 0.006; return face.map(([z, y], j) => { const k = e * (1 + (noise2(u * 4 + j * 2.3 + 7, j * 1.7 + 3) - 0.5) * 0.24); return [(u - 0.5) * L + (noise2(j * 1.9 + 4, u * 9) - 0.5) * 0.03, y * k * T + bend, z * k * W]; }); });
  const id = rows.map((l) => l.map((p) => push(...p))); for (let i = 0; i < S; i++) for (let j = 0; j < R; j++) { const k = (j + 1) % R; I.push(id[i][j], id[i + 1][j], id[i][k], id[i][k], id[i + 1][j], id[i + 1][k]); }
  for (const i of [0, S]) { const m = push((i ? 0.5 : -0.5) * L * 1.01, 0, 0); for (let j = 0; j < R; j++) { const k = (j + 1) % R; i ? I.push(m, id[i][k], id[i][j]) : I.push(m, id[i][j], id[i][k]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return toCreasedNormals(g, 0.55);
}
