import * as THREE from 'three';
import { clamp, damp, lerp, smooth, wrapAngle } from '../../core/util.js';
import { Toy } from '../toy.js';
import { lit, world } from './air.js';
import { Frame, R, apart, heightTo } from './ball.js';
import { RIM, TOWERS, heap } from './basins.js';
import { RoundPhysics } from './physics.js';
import { Small, leg, legOf, smallOnes } from './small.js';
import { wildFind } from './waders.js';

// The diggers of the dry plain. All of them live in one burrow with many ways down, between the mud towers. In the sun they hold their tails over themselves like a sunshade. When somebody comes running one of them whistles, and they're gone.
// Whoever sits still sees their heads come up again, one after the other. Then one of them shows her something it has in its mouth, and is gone as soon as she comes near, and up again somewhere else. In the end it brings it to her. It only lends it.

const V = THREE.Vector3, Q = THREE.Quaternion, Y = new V(0, 1, 0), BACK = [new V(0.5, -0.3, -1), new V(-0.5, -0.3, -1)], KNEE = [new V(0.42, 0.25, 1), new V(-0.42, 0.25, 1)], v = new V(), w = new V(), u = new V(), n = new V(), eye = new V(), q0 = new Q(), q1 = new Q(), q2 = new Q(), q3 = new Q(), qi = new Q(), e0 = new THREE.Euler(), TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a), frac = (x) => x - Math.floor(x), EARTH = [0.46, 0.27, 0.16];
/** How far the joint of the body is in front of (minus: behind) the place where it stands, and how high its head is over that joint when it stands upright */
const MID = -0.0625, TALL = 0.157, CALM = { eat: 0, sniff: 0, up: 0, tall: 0, dig: 0, press: 0, flat: 0, shade: 0, put: 0, look: null };
/** After so many times it brings her what it has */
const ROUNDS = 4;

class Digger extends Small {
  constructor(shape, into, o) {
    super(shape, into, { ...o, grain: 1.6, layers: 4 }); const F = (this.flock = o.flock), T = F.level.things; this.young = !!o.young; this.ground = new RoundPhysics(this.f, { shut: [], near: (b) => T.near(b)?.filter((t) => t.kind.name !== 'burrow') /* its own ways down are nothing it bumps into */ }); this.hind = [legOf(this, 'bl'), legOf(this, 'br')]; this.fore = [legOf(this, 'fl'), legOf(this, 'fr')]; this.want = { ...CALM }; this.up = new V(0, 1, 0); this.to = new V(0, 1, 0); this.run = this.next = this.at = this.jump = this.way = null; this.deep = false; this.lift = this.liftTo = 0; this.ph = rnd(0, 1); this.off = [0, 0.5, 0.5, 0]; this.go = false;
    Object.assign(this, { H: 0.0725, pitch: 0, chest: 0, an: 0, ah: 0, T0: 0.1, T1: 0.05, ear: 0, free: 0, headY: 0.1, lookY: 0, lookX: 0, flick: rnd(1, 4), turn: [0, 0], turn0: 0, turn1: 0, sway: 0, tilt: 0 }); if (this.young) this.B.head.scale.setScalar(1.14);
  }
  detail(d, low) { const near = d < (low ? 2.6 : 6); this.near.visible = near; this.far.visible = !near; this.near.castShadow = this.far.castShadow = d < (low ? 8 : 36); if (this.hair) this.hair.visible = near && !low && d < 3.4; }
  /** How high it stands there: on the ground, or on the heap around a way down. */
  #high(x, z) { const y = this.ground.heightAt(x, z), h = this.way; if (!h) return y; const m = Math.hypot(x - h.x, z - h.z); return Math.max(y, h.y + heap(m, h.s)); }
  /** The way down that is nearest, and where it is for this one. */
  #near() { let best = null, bd = 1e9; for (const h of TOWERS.ways) { const m = h.d.distanceToSquared(this.d); if (m < bd) { bd = m; best = h; } } if (bd * R * R > 4) { this.way = null; return; } this.f.here(v.copy(best.d).setLength(R), w); this.way = { x: w.x, z: w.z, y: best.y, s: best.s, h: best }; }
  stand() { this.#near(); this.pos.y = this.#high(this.pos.x, this.pos.z); this.up.set(0, 1, 0); return this; }

  // ---- One moment ----
  update(dt) {
    this.t += dt; if (this.next && !this.jump) { this.run = this.next; this.next = null; this.want = { ...CALM }; } this.go = false; if (!this.run || this.run.next(dt).done) { this.run = this.deep || this.at ? this.under() : this.life(); this.run.next(dt); } if (this.deep) return; this.#move(dt); this.#pose(dt); this.lay();
  }
  #move(dt) {
    const p = this.pos; if (this.at) { const h = this.at, fast = this.liftTo < this.lift ? 16 : 8; this.lift = damp(this.lift, this.liftTo, fast, dt); this.f.here(v.copy(h.d).setLength(R), w); const k = this.size; p.x = w.x - Math.sin(this.yaw) * MID * k; p.z = w.z - Math.cos(this.yaw) * MID * k; this.f.roll(p); p.y = h.y + RIM * h.s + 0.022 - (TALL + 0.085) * k + (this.lift - 1) * (this.lift < 1 ? 0.15 : 0.075) * k; this.to.set(0, 1, 0); this.v = 0; }
    else if (this.jump) { const y = p.y; this.f.roll(p); p.y = y; this.to.set(0, 1, 0); this.v = 0; }
    else { if (!this.go) { this.v = damp(this.v, 0, 14, dt); this.bend = 0; } this.yaw += this.bend * dt; this.hit = false; if (this.v > 0.02) { p.x += Math.sin(this.yaw) * this.v * dt; p.z += Math.cos(this.yaw) * this.v * dt; this.hit = this.ground.resolve(p, 0.12, 0.35, 0.08); } this.#apart(p); this.f.roll(p); this.f.ball(p.x, 0, p.z, this.d).normalize(); this.#near(); p.y = damp(p.y, this.#high(p.x, p.z), 26, dt); const e = 0.11, x = p.x, z = p.z; this.to.set(this.#high(x - e, z) - this.#high(x + e, z), 2 * e, this.#high(x, z - e) - this.#high(x, z + e)).normalize(); }
    this.f.ball(p.x, 0, p.z, this.d).normalize();
  }
  /** Never into her: around her, or a step back. */
  #apart(p) { const F = this.flock; if (F.cat.host || F.far(this) > 1) return; this.f.here(v.copy(F.top).setLength(R), w); const x = p.x - w.x, z = p.z - w.z, d = Math.hypot(x, z) || 1, m = 0.26 + 0.14 * this.size; if (d >= m) return; const k = Math.min(m - d, 0.03) / d; p.x += (x - z * 0.7) * k; p.z += (z + x * 0.7) * k; }
  #pose(dt) {
    const k = this.size, W = this.want, B = this.B, J = this.jump, at = this.at, t = this.t, sp = this.v / k, go = smooth(0.03, 0.18, sp), run = smooth(0.8, 2, sp), up = Math.max(W.up, W.tall); let H, P, C, an, ah, T0, T1, ear, fast = 9;
    if (J) { H = 0.0725; P = J.pitch; C = 0; an = P * 0.5; ah = P * 0.75; T0 = lerp(P, 0.3, 0.4); T1 = T0 - 0.2; ear = -0.7; fast = 40; }
    else if (at) { H = 0.085; P = -1.42; C = 0.06; an = -0.75; ah = 0; T0 = -1.2; T1 = -1.3; ear = 0.05; fast = 16; }
    else {
      H = 0.0725 + 0.004 * go - 0.006 * W.eat + 0.002 * W.up + 0.026 * W.tall - 0.004 * W.sniff - 0.026 * W.flat - 0.010 * W.put; P = -0.04 + 0.12 * W.sniff - 0.72 * W.eat - 1.20 * W.up - 1.38 * W.tall + 0.24 * W.dig + 0.16 * W.press + 0.10 * W.put; C = 0.10 * W.sniff + 0.42 * W.eat - 0.04 * up + 0.16 * W.dig + 0.10 * W.press + 0.10 * W.put; an = -0.16 + 0.80 * W.sniff + 0.02 * W.eat - 0.62 * up + 0.62 * W.dig + W.press * (0.85 + 0.22 * Math.sin(t * 9)) + 0.18 * W.flat + 0.9 * W.put; ah = 0.02 + 0.86 * W.sniff + 0.36 * W.eat - 0.04 * up + 0.42 * W.dig + W.press * (1.15 + 0.25 * Math.sin(t * 9)) + 0.05 * W.flat + 0.8 * W.put;
      T0 = lerp(0.12 + 0.10 * up + 0.5 * run + 0.10 * W.dig, 1.30, W.shade); T1 = lerp(0.04 + 0.12 * run - 0.02 * up, 2.45 + P * 0.75, W.shade); ear = 0.02 - 0.5 * run - 0.25 * W.dig - 0.3 * W.press + 0.08 * up;
    }
    if (W.dig && !J) P += Math.sin(t * 27) * 0.03; const gal = this.ph * TAU; if (run > 0 && !J && !at) { H += run * 0.010 * Math.sin(gal + 0.6); P += run * 0.15 * Math.sin(gal - 0.5); C += run * 0.22 * Math.sin(gal + 2.4); fast = lerp(9, 30, run); }
    for (const [n0, to, f] of [['H', H, fast], ['pitch', P, fast], ['chest', C, fast], ['an', an, fast], ['ah', ah, fast], ['T0', T0, fast * 0.8], ['T1', T1, fast * 0.6], ['ear', ear, 12]]) this[n0] = damp(this[n0], to, f, dt); P = this.pitch; C = this.chest;
    this.up.lerp(this.to, 1 - Math.exp(-dt * 12)).normalize(); this.hull.position.copy(this.pos); this.hull.quaternion.setFromUnitVectors(Y, this.up).multiply(q0.setFromAxisAngle(Y, this.yaw)); qi.copy(this.hull.quaternion).invert();
    const breath = Math.sin(t * 6) * (1 - go) * (J ? 0 : 1); B.body.position.set(0, this.H + breath * 0.0006, this.rest.body.z); B.body.rotation.set(P, 0, 0); B.chest.rotation.set(C + breath * 0.012, 0, 0); q0.copy(B.body.quaternion); q2.copy(q0).multiply(B.chest.quaternion); const chestAt = n.copy(this.rest.chest).sub(this.rest.body).applyQuaternion(q0).add(B.body.position).clone();
    // Head: it stays level whatever the body does, and turns to what it looks at
    let ly = go < 0.5 && !W.sniff && !W.dig && !W.press && !J ? Math.sin(t * 0.5 + this.i * 2) * 0.4 + Math.sin(t * 1.3) * 0.15 : 0, lx = 0; if (W.look && !W.sniff && !W.put && !J) { this.f.here(W.look, w).sub(this.pos).applyQuaternion(qi).divideScalar(k); const a = Math.atan2(w.x, w.z); if (Math.abs(a) < 2.6) { ly = clamp(a, -1.5, 1.5); lx = clamp(-Math.atan2(w.y - this.headY, Math.max(0.10, Math.hypot(w.x, w.z) - 0.04)), -0.8, 0.8); } } this.lookY = damp(this.lookY, ly, 9, dt); this.lookX = damp(this.lookX, lx, 9, dt);
    const nib = W.eat > 0.5 ? Math.sin(t * 22) * 0.035 * smooth(-0.3, 0.3, Math.sin(t * 1.7)) : Math.sin(t * 17) * 0.010 * (1 - run); B.neck.rotation.set(this.an - P - C + this.lookX * 0.35, this.lookY * 0.35, 0, 'YXZ'); B.head.rotation.set(this.ah - this.an + this.lookX * 0.65 + nib, this.lookY * 0.65, this.tilt * 0.3, 'YXZ');
    q3.copy(q2).multiply(B.neck.quaternion); const headAt = u.copy(this.rest.neck).sub(this.rest.chest).applyQuaternion(q2).add(chestAt).add(v.copy(this.rest.head).sub(this.rest.neck).applyQuaternion(q3)).clone(); q3.multiply(B.head.quaternion); this.headY = headAt.y; const mouth = v.copy(this.tip).sub(this.rest.head).applyQuaternion(q3).add(headAt).clone();
    // Legs. A trot when it is slow, leaps with both hind legs together when it runs
    const L = lerp(0.115, 0.36, run), D = lerp(0.58, 0.34, run); this.ph = frac(this.ph + (sp / L) * dt); for (const [i, o] of [0, lerp(0.5, 0.07, run), lerp(0.5, 0.52, run), lerp(0, 0.60, run)].entries()) this.off[i] = damp(this.off[i], o, 8, dt);
    const step = (i) => { const f = frac(this.ph + this.off[i]), S = L * D; if (f < D) return [S * (0.5 - f / D) * go, 0, 0]; const s = (f - D) / (1 - D); return [S * (smooth(0, 1, s) - 0.5) * go, Math.sin(s * Math.PI) * lerp(0.016, 0.034, run) * go, Math.sin(s * Math.PI) * 0.6 * go]; };
    for (const [i, G] of this.hind.entries()) {
      const x = i ? -1 : 1; if (J || at) { q1.setFromEuler(e0.set(at ? 0.2 : 0.75 * J.tuck, 0, 0)); for (const [j, b] of G.B.entries()) b.quaternion.slerp(j ? q1.identity() : q1, 0.5); continue; }
      const [z, y, tip] = step(i), f = W.flat; w.set(G.foot.x + x * 0.010 * f, lerp(G.foot.y + y, 0.012, f), lerp(G.foot.z + z + 0.014 * up + 0.006 * W.eat, -0.150, f)); v.copy(G.hip).sub(this.rest.body).applyQuaternion(q0).add(B.body.position); q1.setFromEuler(e0.set(lerp(tip, Math.PI - 0.15, f), x * (0.12 - 0.25 * f), 0, 'YXZ')); leg(G, q0, v, w, q1, KNEE[i]);
    }
    const free = J ? 1 : at ? 1 - smooth(1.0, 1.5, this.lift) : up > 0.5 ? 1 : 0; this.free = damp(this.free, free, 12, dt); for (const [i, G] of this.fore.entries()) {
      const x = i ? -1 : 1, K = 1 - this.free; if (K > 0.02) {
        const [z, y, tip] = step(2 + i); v.copy(G.hip).sub(this.rest.chest).applyQuaternion(q2).add(chestAt); let lie = tip;
        if (at) { w.set(x * 0.034, (at.y + RIM * at.s - this.pos.y) / k + 0.016, MID + (0.150 * at.s) / k); lie = 0.25; } else if (W.eat > 0.5) { w.copy(mouth); w.x += x * 0.015; w.y -= 0.016; w.z -= 0.010; lie = -0.9; } else if (W.dig > 0.5) { const a = t * 27 + i * Math.PI, c = Math.sin(a); w.set(x * 0.026, 0.014 + 0.016 * Math.max(0, Math.cos(a)), G.foot.z + 0.022 + 0.032 * c); lie = 0.35 - 0.5 * c; } else w.set(G.foot.x, lerp(G.foot.y + y, 0.012, W.flat), G.foot.z + z + 0.034 * W.flat);
        q1.setFromEuler(e0.set(lie, x * (W.dig ? -0.15 : 0.08), 0, 'YXZ')); leg(G, q2, v, w, q1, BACK[i]);
      }
      if (K < 0.98) { const f = this.free, hang = J ? 1.15 : clamp(-P - C - 0.12, 0, 1.4); q1.setFromEuler(e0.set(hang, 0, x * 0.10)); G.B[0].quaternion.slerp(q1, f); q1.setFromEuler(e0.set(J ? 0.2 : 0.30 + 0.06 * Math.sin(t * 2.1), 0, 0)); G.B[1].quaternion.slerp(q1, f); q1.setFromEuler(e0.set(J ? 0.3 : 0.65, 0, 0)); G.B[2].quaternion.slerp(q1, f); }
    }
    this.sway = damp(this.sway, W.shade ? Math.sin(t * 1.1) * 0.10 : run * Math.sin(gal) * 0.12 + Math.sin(t * 0.8) * 0.14 * (1 - go), 6, dt); const twitch = this.whistling > 0 ? Math.sin(t * 40) * 0.25 : 0; B.tail.rotation.set(this.T0 - P + twitch, this.sway * 0.6, 0, 'YXZ'); B.tail2.rotation.set(this.T1 - this.T0 + twitch * 0.5, this.sway, 0, 'YXZ'); if (this.whistling > 0) this.whistling -= dt;
    if ((this.flick -= dt) < 0) { this.flick = rnd(0.7, 3); this.turn[Math.random() < 0.5 ? 0 : 1] = Math.random() < 0.4 ? 0 : rnd(-0.5, 0.6); } for (const [i, name] of ['el', 'er'].entries()) { const x = i ? -1 : 1, j = 'turn' + i; this[j] = damp(this[j], this.turn[i] * (1 - run), 11, dt); B[name].rotation.set(this.ear, x * this[j], x * 0.05, 'YXZ'); } this.blink(dt, W.flat * 0.75 + W.press);
  }

  // ---- Getting about ----
  /** Which way it is to a place on the ball, and how far. */
  #to(b) { this.f.here(v.copy(b).setLength(R), w); const x = w.x - this.pos.x, z = w.z - this.pos.z; return [Math.atan2(x, z), Math.hypot(x, z)]; }
  *wait(s, o = {}, till) { Object.assign(this.want, o); for (let t = 0; t < s && !till?.(); t += yield); for (const k in o) this.want[k] = CALM[k]; }
  *walk(place, speed, near = 0.12, most = 14) {
    let veer = 0, dt = 0, back = 0; for (const t0 = this.t; this.t - t0 < most; ) { const [a, d] = this.#to(place()); if (d < near) return true; if (this.hit) { back ||= Math.random() < 0.5 ? 1 : -1; veer = back * 1.25; } else { veer = damp(veer, 0, 2.2, dt); if (Math.abs(veer) < 0.1) back = 0; } const e = wrapAngle(a + veer - this.yaw); this.go = true; this.bend = clamp(e * 9, -8, 8); this.v = damp(this.v, speed * (Math.abs(e) > 1.2 ? 0.3 : 1) * clamp(d / 0.5 + (speed > 1 ? 0.5 : 0), 0.4, 1), speed > 1 ? 8 : 6, dt); dt = yield; } return false;
  }
  /** Turns on the spot, with small steps. */
  *turnTo(yaw) { for (let t = 0; t < 1.5; ) { const e = wrapAngle((typeof yaw === 'function' ? yaw() : yaw) - this.yaw); if (Math.abs(e) < 0.12) break; this.go = true; this.bend = clamp(e * 7, -4.5, 4.5); this.v = 0.10; t += yield; } }
  /** Down into the burrow, head first. */
  *dive(h) {
    const p = this.pos, k = this.size, [yaw, d0] = this.#to(h.d), y0 = p.y - h.y, sn = Math.sin(yaw), cs = Math.cos(yaw), cx = p.x + sn * d0, cz = p.z + cs * d0, j0 = d0 - MID * k, rim = RIM * h.s, T = 0.30, from = this.yaw; this.jump = { pitch: this.pitch, tuck: 0 };
    for (let t = 0; t < T; t += yield) { const s = t / T, m = lerp(j0, 0, smooth(0, 0.70, s)), P = lerp(-0.45 * smooth(0, 0.15, s), 1.42, smooth(0.28, 0.72, s)), hi = s < 0.45 ? lerp(y0 + 0.0725 * k, rim + 0.13 * k, Math.sin((s / 0.45) * Math.PI / 2)) : lerp(rim + 0.13 * k, -0.30 * k, ((s - 0.45) / 0.55) ** 1.6); this.yaw = from + wrapAngle(yaw - from) * smooth(0, 0.3, s); this.jump.pitch = P; this.jump.tuck = smooth(0.1, 0.5, s); /* where its joint is, and from that where it stands */ p.x = cx - sn * (m + MID * k); p.z = cz - cs * (m + MID * k); p.y = h.y + hi - 0.0725 * k; }
    this.jump = null; this.at = null; this.deep = true; this.group.visible = false; this.flock.gone(this, h);
  }
  /** Out over the rim, toward `yaw`. */
  *out(yaw) {
    const p = this.pos, k = this.size, h = this.at, rim = RIM * h.s, j1 = 0.40 + 0.05 * k, [a0, m0] = this.#to(h.d), cx = p.x + Math.sin(a0) * m0, cz = p.z + Math.cos(a0) * m0, from = this.yaw, a = p.y - h.y + 0.085 * k, T = 0.36, sn = Math.sin(yaw), cs = Math.cos(yaw); this.at = null; this.jump = { pitch: this.pitch, tuck: 0 }; h.who = null;
    for (let t = 0; t < T; t += yield) { const s = t / T, m = j1 * smooth(0.10, 1, s), end = Math.max(0, heap(j1, h.s)), hi = s < 0.5 ? lerp(a, rim + 0.12 * k, Math.sin((s / 0.5) * Math.PI / 2)) : lerp(rim + 0.12 * k, end + 0.0725 * k, ((s - 0.5) / 0.5) ** 1.5); this.yaw = from + wrapAngle(yaw - from) * smooth(0, 0.4, s); this.jump.pitch = lerp(-1.42, 0.12, smooth(0.12, 0.8, s)); this.jump.tuck = smooth(0, 0.4, s) * smooth(1, 0.6, s); p.x = cx + sn * (m - MID * k); p.z = cz + cs * (m - MID * k); p.y = h.y + hi - 0.0725 * k; }
    this.jump = null; this.deep = false; this.#near();
  }
  /** Comes up in one of the ways, only its head at first. */
  rise(h, yaw) { this.deep = false; this.at = h; h.who = this; this.lift = -0.7; this.liftTo = 1; this.yaw = yaw; this.pitch = -1.42; this.H = 0.085; this.an = -0.75; this.ah = 0; this.chest = 0.06; this.free = 1; this.v = 0; this.f.put(h.d); this.pos.set(0, h.y, 0); this.d.copy(h.d); this.up.set(0, 1, 0); this.group.visible = true; }
  *sink() { this.liftTo = -0.8; for (let t = 0; t < 1 && this.lift > -0.6; t += yield); if (this.at) this.at.who = null; this.at = null; this.deep = true; this.group.visible = false; }

  // ---- What it does all day ----
  /** Its back to the sun, and then the tail up. */
  *sunny() { this.f.hereWay(world.uSunB.value, w); yield* this.turnTo(Math.atan2(-w.x, -w.z)); }
  *life() {
    const F = this.flock, any = (h, m) => { const a = rnd(0, TAU), r = rnd(0.7, m) / R; return new V(Math.sin(a) * r, 1, Math.cos(a) * r).applyQuaternion(q0.setFromUnitVectors(Y, h.d)).normalize(); };
    for (;;) {
      const h = (this.home ||= TOWERS.ways[this.i % TOWERS.ways.length]), [, d] = this.#to(h.d), r = Math.random(); if (F.trust && F.calm > 2 && F.far(this) < 9 && !this.met && Math.random() < 0.6) { yield* this.greet(); continue; } if (d > 5) { yield* this.walk(() => h.d, 0.6, 1.6); continue; }
      if (r < 0.34) { for (let i = 0, m = 1 + Math.random() * 3; i < m; i++) { const to = any(h, 3); yield* this.walk(() => to, 0.42, 0.15, 6); yield* this.wait(rnd(0.8, 2), { sniff: 1 }); } if (Math.random() < 0.7) { yield* this.sunny(); yield* this.wait(rnd(2.5, 5), { eat: 1, shade: 1 }); } }
      else if (r < 0.50) yield* this.wait(rnd(2, 5), { up: 1 }); else if (r < 0.60) yield* this.wait(rnd(2, 4), { tall: 1 }); else if (r < 0.78) yield* this.dig(); else if (r < 0.90) { yield* this.sunny(); yield* this.wait(rnd(4, 9), { flat: 1, shade: Math.random() < 0.5 ? 1 : 0 }); }
      else { this.home = TOWERS.ways[Math.floor(Math.random() * TOWERS.ways.length)]; const to = any(this.home, 1.6); yield* this.walk(() => to, 1.5, 0.3, 9); }
    }
  }
  /** Digs with both hands, and the earth flies out between its legs. Then it presses it down with its brow. */
  *dig() { const h = this.home, F = this.flock; yield* this.walk(() => h.d, 0.42, 0.62, 5); for (let m = 0; m < 2 + Math.random() * 2; m++) { this.want.dig = 1; for (let t = 0, s = 0, T = rnd(1.2, 2.2); t < T; ) { const dt = yield; t += dt; if ((s -= dt) < 0) { s = 0.13; F.scratch(this); } } this.want.dig = 0; yield* this.wait(rnd(0.3, 0.9)); } yield* this.wait(rnd(1.2, 2), { press: 1 }); }
  /** Somebody is there. It sits up and looks. */
  *notice() { const F = this.flock; yield* this.turnTo(() => this.#to(F.top)[0]); yield* this.wait(rnd(2, 4), { tall: 1, look: F.eye }); }
  /** She isn't dangerous any more: over to her, a look from close by, and back to what it was doing. */
  *greet() { const F = this.flock; this.met = true; if (!(yield* this.walk(() => F.beside(this), 0.8, 0.14, 9))) return; yield* this.turnTo(() => this.#to(F.top)[0]); yield* this.wait(1.6, { sniff: 0.45 }); yield* this.wait(rnd(2, 4), { up: 1, look: F.eye }); F.chirp(this); }
  /** To the nearest way down, and gone. */
  *flee(wait = 0) { const F = this.flock; yield* this.wait(wait, { up: 1, look: F.eye }); for (let i = 0; i < 3; i++) { const h = F.refuge(this); if (yield* this.walk(() => h.d, 3.6, 0.62, 5)) { yield* this.dive(h); return; } } }
  /** One leap out of the way of her feet. */
  *aside() { const F = this.flock, [a] = this.#to(F.top), to = this.f.ball(this.pos.x - Math.sin(a) * 1.2, 0, this.pos.z - Math.cos(a) * 1.2, new V()).normalize(); yield* this.walk(() => to, 2.4, 0.2, 1); yield* this.wait(1, { up: 1, look: F.eye }); }

  // ---- In the burrow ----
  *under() {
    const F = this.flock; if (this.at) yield* this.sink(); for (;;) {
      if (F.player === this) { yield* this.play(); continue; } yield* this.wait(rnd(0.6, 2.2)); if (F.shy > 0 || F.player === this) continue; const h = F.way(this); if (!h) continue; this.rise(h, F.yawTo(this, h)); let t = 0; const T = rnd(1.8, 4); this.want.look = F.eye; if (Math.random() < 0.4) F.pop(this);
      while (t < T && !F.close(h)) { t += yield; if (t > 1) this.liftTo = F.player ? 1.8 : 1.5; } this.want.look = null; if (F.close(h)) { yield* this.sink(); continue; } if (F.easy(h) && F.player !== this) { this.home = h; yield* this.out(rnd(0, TAU)); return; } yield* this.sink();
    }
  }
  /** Now you see me: up with what it has in its mouth, and down again as soon as she is there. */
  *play() {
    const F = this.flock; this.hold(true); let last = null; while (F.player === this) {
      const h = F.stage(this, last); if (!h) { if (F.far(TOWERS) > 30) F.over(); yield* this.wait(0.5); continue; } last = h; this.rise(h, F.yawTo(this, h)); this.want.look = F.eye; F.chirp(this, 1.1); this.liftTo = 2.9; let t = 0, bob = 0;
      while (F.player === this) { const dt = yield; t += dt; bob += dt; if (F.far(h) < 1.30 && t > 0.25) break; this.liftTo = bob > 4 ? 1.2 : 2.9; if (bob > 4.25) { bob = 0; F.chirp(this, 1.1); } this.tilt = Math.sin(t * 1.4) * smooth(1.5, 2.5, t); if (t > 40 || F.far(h) > 20) F.over(); } this.tilt = 0;
      if (F.player !== this) break; if (++F.round >= ROUNDS) { yield* this.give(); return; } yield* this.sink(); F.giggle(this); yield* this.wait(rnd(0.35, 0.8));
    } this.want.look = null; if (this.at) yield* this.sink(); this.hold(false);
  }
  /** Out to her, and there it is. */
  *give() {
    const F = this.flock; F.trust = true; yield* this.wait(0.5, { look: F.eye }); yield* this.out(F.yawTo(this, this.at) + (F.far(this) < 1.25 ? (this.t % 1 < 0.5 ? 1.3 : -1.3) : 0)); /* not onto her paws */ yield* this.walk(() => F.front(), 0.75, 0.12, 6); yield* this.turnTo(() => this.#to(F.top)[0]); yield* this.wait(0.55, { put: 1 }); this.hold(false); F.lay(this); F.chirp(this, 1.2); { const [a] = this.#to(F.top), to = this.f.ball(this.pos.x - Math.sin(a) * 0.22, 0, this.pos.z - Math.cos(a) * 0.22, new V()).normalize(); yield* this.walk(() => to, 0.7, 0.10, 1.2); } yield* this.turnTo(() => this.#to(F.top)[0]); F.won(this); yield* this.wait(9, { up: 1, look: F.eye }, () => F.far(this) > 5);
    /* it was only lent */ if (F.lies && (yield* this.walk(() => F.stone.d, 1.6, 0.155 * this.size, 12))) { yield* this.wait(0.4, { put: 1 }); F.lies = false; this.hold(true); yield* this.wait(1.4, { up: 1, look: F.eye }); F.chirp(this, 1.2); } F.over(); const h = F.refuge(this); if (yield* this.walk(() => h.d, 1.8, 0.62, 9)) yield* this.dive(h); this.hold(false);
  }
  /** What it carries between its teeth. */
  hold(on) { const m = this.flock.stone.m; if (on) { this.B.head.add(m); m.position.copy(this.tip).sub(this.rest.head); m.quaternion.identity(); m.scale.setScalar(1 / this.size); m.visible = true; } else if (m.parent === this.B.head) m.visible = false; }
}

/** A pebble from far below, striped, and worn smooth by who knows how many mouths. */
function pebble() {
  const g = new THREE.IcosahedronGeometry(0.032, 3), P = g.attributes.position; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const k = 1 + 0.07 * Math.sin(v.x * 70 + 1) * Math.cos(v.z * 55); P.setXYZ(i, v.x * k * 1.22, v.y * k * 0.80, v.z * k); } g.computeVertexNormals();
  return new THREE.Mesh(g, lit(new THREE.MeshStandardMaterial({ roughness: 0.18 }), 'pebble', { color: '{ float n = texture2D(uNoise, vP.xz*6.).r + texture2D(uNoise, vP.yx*5.).r, y = vP.y*150. + vP.x*46. + n*3.4, s = smoothstep(-.35, .35, sin(y)); diffuseColor.rgb = mix(mix(vec3(.055,.150,.165), vec3(.030,.080,.105), n*.5), vec3(.62,.66,.58), s*(.75 + .25*sin(y*.37))); }' }));
}

export class Diggers extends Toy {
  constructor(level) { super(level, 'wild'); this.list = []; this.top = new V(0, 1, 0); this.eye = new V(); this.calm = this.shy = this.round = this.rest = 0; this.off = true; this.trust = this.lies = false; this.player = null; level.meadow.beds = [...level.meadow.beds, ...TOWERS.ways.map((h) => [h.d.clone().setLength(R + h.y), 0.62 * h.s])]; this.ready = this.#fetch(); }
  async #fetch() {
    const shapes = await smallOnes(), into = (this.group = new THREE.Group()), fine = !!this.level.photo; into.visible = false; this.level.globe.add(into); this.stone = { m: pebble(), d: new V(0, 1, 0), f: new Frame(), pos: new V(), v: new V() }; this.stone.m.visible = false; this.stone.m.castShadow = this.stone.m.receiveShadow = true; into.add(this.stone.m);
    for (const [i, o] of [{ size: 1.95 }, { size: 1.80 }, { size: 1.88 }, { size: 1.74 }, { size: 1.90 }, { size: 1.24, young: true }, { size: 1.16, young: true }].entries()) { const a = new Digger(shapes.digger, into, { ...o, fine, seed: i * 1.7, flock: this }); a.i = i; this.list.push(a); this.#home(a); }
  }
  #home(a) { const h = (a.home = TOWERS.ways[(a.i * 3) % TOWERS.ways.length]), s = a.i * 2.4, m = (0.9 + (a.i % 3) * 0.5) / R; if (a.at) a.at.who = null; a.at = a.jump = a.run = a.next = null; a.deep = false; a.want = { ...CALM }; a.hold(false); a.put(new V(Math.sin(s) * m, 1, Math.cos(s) * m).normalize().applyQuaternion(q0.setFromUnitVectors(Y, h.d)), rnd(0, TAU)); a.stand(); a.group.visible = true; }

  // ---- Where everybody is ----
  far(a) { return apart(a.d, this.top); }
  /** Which way she is from there, as this one calls it. */
  yawTo(a, h) { const f = a.f; if (!a.at) f.put(h.d); f.here(v.copy(this.top).setLength(R), w); f.here(u.copy(h.d).setLength(R), u); return Math.atan2(w.x - u.x, w.z - u.z); }
  /** Too close for a head to stay up. */
  close(h) { const m = this.far(h), G = this.game; if (m < (this.calm > 2 || this.trust ? 0.8 : 1.5)) return true; for (const b of [G.pup, G.kevin]) if (b?.group?.visible && b.pos && this.#from(b, h) < 0.9) return true; return !!this.cat.host && m < 5; }
  #from(b, h) { this.level.frame.here(v.copy(h.d).setLength(R), w); return Math.hypot(w.x - b.pos.x, w.z - b.pos.z); }
  /** Is it quiet enough to come all the way out? */
  easy(h) { return this.shy <= 0 && !this.player && (this.trust || this.far(h) > 9 || (this.calm > 5 && this.far(h) > 1.6)); }
  /** Somewhere to look out: rather where she can see it. */
  way() { const L = TOWERS.ways.filter((h) => !h.who && !this.close(h) && this.far(h) > 1.5); if (!L.length) return null; if (this.far(TOWERS) > 22) return L[Math.floor(Math.random() * L.length)]; return L.sort((p, q) => this.far(p) - this.far(q))[Math.floor(Math.random() * Math.min(5, L.length))]; }
  /** The next place to show itself: in front of her, a few steps away, and never twice the same. */
  stage(a, last) { let best = null, bs = 1e9; const cam = this.game.rig.yaw + Math.PI; for (const h of TOWERS.ways) { if (h.who || h === last) continue; const m = this.far(h); if (m < 2.4 || m > 15) continue; this.level.frame.here(v.copy(h.d).setLength(R), w); const e = Math.abs(wrapAngle(Math.atan2(w.x - this.cat.pos.x, w.z - this.cat.pos.z) - cam)), s = Math.abs(m - 4) + e * 1.6 + Math.random(); if (s < bs) { bs = s; best = h; } } return best; }
  /** The nearest way down that isn't on her side. */
  refuge(a) { let best = TOWERS.ways[0], bs = 1e9; for (const h of TOWERS.ways) { const s = apart(a.d, h.d) + (this.far(h) < 1.6 ? 8 : 0) + (this.far(h) < this.far(a) ? 1.5 : 0); if (s < bs) { bs = s; best = h; } } return best; }
  /** A place `m` meters from her, as near to that direction as there is one that isn't on a way down. */
  #free(yaw, m, out) { const p = this.cat; for (const o of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4]) { this.level.frame.ball(p.pos.x + Math.sin(yaw + o) * m, 0, p.pos.z + Math.cos(yaw + o) * m, out).normalize(); if (!TOWERS.ways.some((h) => apart(h.d, out) < 0.72 * h.s)) break; } return out; }
  /** Right before her paws. */
  front() { return this.#free(this.cat.yaw, 0.84, (this.spot ||= new V())); }
  /** How high something lies there. */
  high(d) { let y = heightTo(d.x, d.y, d.z); for (const h of TOWERS.ways) { const m = apart(h.d, d); if (m < 0.8) y = Math.max(y, h.y + heap(m, h.s)); } return y; }
  beside(a) { const p = this.cat, F = this.level.frame; F.here(v.copy(a.d).setLength(R), w); const s = wrapAngle(Math.atan2(w.x - p.pos.x, w.z - p.pos.z) - p.yaw), y = p.yaw + (s < 0 ? -1 : 1) * (0.6 + 0.35 * (a.i % 3)); return this.#free(y, 0.88, (a.place ||= new V())); }

  // ---- Sounds and dust ----
  #hear(a, make, most = 34) { if (this.far(a) > most) return; this.level.frame.here(v.copy(a.d).setLength(R + 0.2 + (a.pos?.y ?? a.y)), u); this.game.audio.from(u.clone(), make); }
  whistle(a) { a.whistling = 0.6; this.#hear(a, () => { for (const t of [0, 0.17, 0.34]) this.game.audio.tone({ f: 2150, f1: 2950, t: 0.11, g: 0.075, a: 0.006, delay: t, wet: 0.25 }); }, 60); }
  chirp(a, high = 1) { this.#hear(a, () => { const f = (a.young ? 1900 : 1450) * high; for (const [t, m] of [[0, 1], [0.10, 1.26]]) this.game.audio.tone({ f: f * m * 0.9, f1: f * m, t: 0.08, g: 0.055, a: 0.008, type: 'triangle', delay: t, wet: 0.2 }); }); }
  giggle(a) { this.#hear(a, () => { for (let i = 0; i < 4; i++) this.game.audio.tone({ f: 1500 - i * 110, f1: 1250 - i * 110, t: 0.05, g: 0.040, a: 0.005, type: 'triangle', delay: i * 0.075, wet: 0.35 }); }); }
  pop(a) { this.#hear(a, () => this.game.audio.tone({ f: 380, f1: 760, t: 0.05, g: 0.05, a: 0.004 }), 14); }
  gone(a, h) { h.who = null; this.#hear(h, () => this.game.audio.hiss({ f0: 900, f1: 250, t: 0.16, g: 0.09, q: 0.7 }), 20); this.#dust(h.d, h.y + RIM, 4); }
  #dust(d, y, k) { if (apart(d, this.top) > 22) return; this.level.frame.here(v.copy(d).setLength(R + y), w); this.game.particles.dust({ x: w.x, y: w.y, z: w.z }, k, EARTH); }
  scratch(a) { this.#hear(a, () => this.game.audio.hiss({ f0: 2600, f1: 1300, t: 0.07, g: 0.045, q: 0.9 }), 16); a.f.ball(a.pos.x - Math.sin(a.yaw) * 0.16 * a.size, 0, a.pos.z - Math.cos(a.yaw) * 0.16 * a.size, n).normalize(); this.#dust(n, a.pos.y + 0.05, 2); }

  // ---- With her ----
  /** She sits there, and somebody wants to play. */
  #begin() { const near = this.list.filter((a) => !a.young && this.far(a) < 25); if (!near.length) return; const a = near.find((b) => b.deep) || near[0]; this.player = a; this.round = 0; if (!a.deep && !a.at) a.next = a.flee(); /* first it has to get it */ }
  over() { this.player = null; this.rest = 25; }
  lay(a) { const s = this.stone, m = s.m; this.group.add(m); m.scale.setScalar(1); m.visible = true; a.f.ball(a.pos.x + Math.sin(a.yaw) * 0.155 * a.size, 0, a.pos.z + Math.cos(a.yaw) * 0.155 * a.size, s.d).normalize(); s.f.put(s.d); s.pos.set(0, 0, 0); s.v.set(0, 0, 0); this.lies = true; this.game.audio.tone({ f: 900, f1: 700, t: 0.04, g: 0.05 }); }
  won(a) { this.list.forEach((b, i) => { if (b !== a && this.far(b) < 25) setTimeout(() => this.chirp(b), 150 + i * 130); }); if (!this.game.noted('wild_dig')) { wildFind(this, 'dig', 5, 'Hide-and-seek', 'They like hide-and-seek. The pebble is only lent, but they\u2019ll play again'); this.game.fine?.(); } }
  /** A pebble that has been pushed rolls a little way. */
  #roll(dt) { const s = this.stone, p = this.cat, F = this.level.frame; if (!this.lies) return; F.here(v.copy(s.d).setLength(R), w); const x = w.x - p.pos.x, z = w.z - p.pos.z, d = Math.hypot(x, z); if (!p.host && d < 0.17 && p.speed > 0.4) { F.ballWay(x / d, 0, z / d, u); s.f.hereWay(u, s.v).multiplyScalar(0.5 + p.speed * 0.7); } const sp = s.v.length(); if (sp > 0.02) { s.pos.x += s.v.x * dt; s.pos.z += s.v.z * dt; s.f.roll(s.pos); s.f.ball(s.pos.x, 0, s.pos.z, s.d).normalize(); s.v.multiplyScalar(Math.max(0, 1 - (2.2 + 0.6 / sp) * dt)); s.m.rotateOnWorldAxis(u.set(s.v.z, 0, -s.v.x).normalize(), (sp * dt) / 0.03); } s.m.position.copy(s.d).setLength(R + this.high(s.d) + 0.024); }

  /** Who of them has a reason to run, and who whistles. */
  #watch(p, ride) {
    const G = this.game, run = ride ? ride.v : p.speed, out = this.list.filter((a) => !a.deep && !a.at && !a.jump); let alarm = null; for (const a of out) {
      const d = this.far(a); if (a.next || a.fled > 0) continue; if (ride && d < 5 + ride.v * 0.8 && ride.v > 0.8) { alarm = a; break; } if (a === this.player) { if (!this.trust && d < 1 && run > 2) a.next = a.flee(); continue; } if (this.trust) { if (d < 0.42 && run > 0.8) { a.fled = 1; a.next = a.aside(); } continue; }
      if (run > 3 && d < 3.5 + run * 0.55 && !this.player) { alarm = a; break; } if (d < 1.4 && run > 0.5) { a.fled = 3; a.next = a.flee(); continue; } if (!a.seen && d < 12) { a.seen = true; a.next = a.notice(); } let bud = 9; for (const b of [G.pup, G.kevin]) if (b?.group?.visible && b.pos) bud = Math.min(bud, this.#from(b, a)); if (bud < 1.6) { a.fled = 3; a.next = a.flee(); }
    }
    if (!alarm) return; const by = out.sort((a, b) => b.want.tall - a.want.tall)[0]; this.whistle(by); this.shy = 3; for (const a of out) { a.fled = 3; if (a !== this.player) a.next = a.flee(rnd(0.05, 0.35)); }
  }
  update(dt) {
    const L = this.level, p = this.cat, home = apart(L.top, TOWERS.d), low = L.things.low; if (!this.list.length || dt <= 0) return; if (L.cavern.in || home > 78) { if (!this.off) { this.off = true; this.group.visible = false; if (this.player) this.over(); this.trust = this.lies = false; for (const a of this.list) { this.#home(a); a.met = a.seen = false; } } return; } this.off = false; this.group.visible = true;
    const F = L.frame, cam = L.game.camera.position; dt = Math.min(dt, 0.05); this.top.copy(L.top); F.ball(p.pos.x, p.pos.y + 0.34, p.pos.z, this.eye); this.shy -= dt; this.rest -= dt; this.calm = !p.host && p.grounded && p.speed < 0.3 ? this.calm + dt : 0; for (const a of this.list) { if (a.fled > 0) a.fled -= dt; if (this.far(a) > 30) a.seen = a.met = false; }
    this.#watch(p, p.host && (L.herd.rider || L.corn?.rider)); if (!this.player && this.calm > 2.5 && this.rest <= 0 && this.shy <= 0 && !p.host && TOWERS.ways.some((h) => this.far(h) < 9)) this.#begin(); if (this.trust && home > 35 && !this.player) this.trust = false; this.#roll(dt);
    F.ball(cam.x, cam.y, cam.z, eye); for (const a of this.list) { const d = this.far(a); if (!a.deep) a.group.visible = d < (low ? 40 : 60); a.update(dt); if (a.group.visible) a.detail(eye.distanceTo(v.copy(a.d).multiplyScalar(R + a.pos.y)), low); }
  }
}
