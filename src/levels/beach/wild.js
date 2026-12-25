import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, smooth, wrapAngle, TAU } from '../../core/util.js';
import { makeCrab, makeGull, makePiper, makeSeal } from '../../entities/shore.js';
import { Toy } from '../toy.js';
import { PLACES, SEA, outAt, shoreZ } from './layout.js';
import { flat, spray } from './toys.js';

// Things to play with that have opinions of their own: sandpipers, crabs, the gull with the chips, and somebody small in the cave.

const V = THREE.Vector3, tmp = new V(), tmp2 = new V(), rnd = (a, b) => a + (b - a) * Math.random(), any = (l) => l[Math.floor(Math.random() * l.length)];

/** A flock that lives exactly on the edge of the water: down after the wave, up in front of the next one, and never a wet foot. */
export class Pipers extends Toy {
  constructor(level) { super(level, 'pipers'); this.x = 17; this.dir = -1; this.state = 'feed'; this.t = 6; this.run = 0; this.tired = 0; this.list = Array.from({ length: 9 }, (_, i) => { const b = makePiper(); b.ox = (i % 5) * 0.75 - 1.5 + rnd(-0.25, 0.25); b.gap = 0.5 + (i % 3) * 0.55 + rnd(0, 0.3); b.pos = new V(this.x + b.ox, 0, shoreZ(this.x) - level.tide.edge + 1); b.yaw = rnd(0, TAU); b.v = 0; b.k = rnd(0, 9); b.peck = 0; level.scene.add(b.group); return b; }); this.mid = new V(); }
  get far() { return flat(this.cat.pos, this.mid); }
  markers() { return [{ pos: this.mid, label: 'Sandpipers' }]; }
  target(p) { if (this.state === 'fly') return null; let best = null, bd = 3.4; for (const b of this.list) { const d = p.pos.distanceTo(b.pos); if (d < bd) { bd = d; best = b; } } return best && { pos: best.pos, label: 'Pounce on a sandpiper', range: 3.4, pounce: true, weight: 0.3 }; }
  /** Off they go, over the water and down again somewhere else. */
  fly(why) {
    this.state = 'fly'; this.t = 0; const x = this.x, d = Math.sign(this.x - this.cat.pos.x) || 1; let to = x + d * rnd(24, 34); if (to > 44 || to < -34) to = x - d * rnd(26, 36); this.x = clamp(to, -34, 44); this.dir = Math.sign(this.x - x); this.list.forEach((b, i) => { b.from = b.pos.clone(); b.lag = i * 0.05 + rnd(0, 0.12); }); const A = this.game.audio; for (let i = 0; i < 7; i++) A.tone({ f: rnd(2700, 3300), f1: rnd(2100, 2500), t: 0.07, g: 0.03, delay: i * 0.07 + rnd(0, 0.04), wet: 1 }); A.rustle(0.12); if (why) this.earn(4, why, this.mid);
  }
  update(dt) {
    const L = this.level, T = L.tide, p = this.cat, near = this.list.reduce((m, b) => Math.min(m, flat(b.pos, p.pos)), 99); this.t += this.state === 'fly' ? dt : -dt; this.mid.set(0, 0, 0); for (const b of this.list) this.mid.addScaledVector(b.pos, 1 / this.list.length);
    if (this.state !== 'fly') {
      const fear = p.host ? 1.2 : p.stalking ? 1.1 : p.speed > 5.6 ? 4.4 : p.speed > 0.4 ? 3 : 1.6; if (near < 1.5 && (p.lunging || p.swatT > 0)) return this.fly('Up they all go!');
      if (this.state === 'feed') { if (near < fear) { this.state = 'run'; this.t = 1.6; this.dir = Math.sign(this.mid.x - p.pos.x) || 1; if (this.x > 40) this.dir = -1; if (this.x < -31) this.dir = 1; this.game.audio.peep(0.8); } else if (this.t < 0) { this.t = rnd(4, 9); this.dir = this.x > 38 ? -1 : this.x < -29 ? 1 : Math.random() < 0.5 ? -1 : 1; } this.x += this.dir * 0.22 * dt; }
      else {
        // Running ahead of the cat, all legs. Keep up with them and it counts
        this.x += this.dir * lerp(6.4, 4.2, smooth(0, 5, this.tired)) * dt; this.tired += dt; if (near < 4) this.t = Math.max(this.t, 0.8); if (near < 3.6 && p.speed > 3) { this.run += dt; if (this.run > 1.1) { this.run = 0; this.earn(2, any(['So many legs', 'Wait for me', 'Quick, quick, quick']), tmp.copy(p.pos)); } }
        if (this.tired > 5.5 || this.x > 45 || this.x < -36) this.fly(near < 4 ? 'Up they all go!' : null); else if (this.t < 0) { this.state = 'feed'; this.t = 5; this.tired = 0; }
      }
    } else if (this.t > 4.4) { this.state = 'feed'; this.t = rnd(4, 8); this.tired = 0; this.run = 0; }
    const far = this.far > 60, step = far ? 1 : 0; for (const b of this.list) {
      if (this.state === 'fly') {
        const u = clamp((this.t - b.lag) / 3.6), k = smooth(0, 1, u); if (u < 1) { const x = lerp(b.from.x, this.x + b.ox, k), u1 = T.front(this.x + b.ox) - b.gap, z = lerp(b.from.z, shoreZ(this.x + b.ox) - u1, k) - Math.sin(k * Math.PI) * 8; tmp.set(x - b.pos.x, 0, z - b.pos.z); if (tmp.lengthSq() > 1e-6) b.yaw = dampAngle(b.yaw, Math.atan2(tmp.x, tmp.z), 9, dt); const g = Math.max(L.heightAt(x, z), SEA + T.y); b.pos.set(x, lerp(lerp(b.from.y, g, k), g + 2.1 + Math.sin(b.k + this.t * 3) * 0.25, Math.sin(Math.min(1, u * 1.05) * Math.PI) ** 0.6), z); b.group.position.copy(b.pos); b.group.rotation.set(0, b.yaw, Math.sin(this.t * 2 + b.k) * 0.25, 'YXZ'); b.pose(dt, { v: 0, fly: smooth(0, 0.06, u) * smooth(1, 0.94, u) }); continue; }
      }
      // Each one keeps its own distance from the front of the wave
      const x = this.x + b.ox + Math.sin(L.time * 0.5 + b.k) * 0.3, front = T.front(x), u = outAt(b.pos.x, b.pos.z), want = front - b.gap, away = this.state === 'run' ? 1.6 : 0.25, dx = x - b.pos.x, du = want - u, need = Math.abs(du) > away * 0.6 || Math.abs(dx) > 0.5, sp = need ? Math.min(this.state === 'run' ? 7.5 : 3.6, Math.hypot(dx, du) * 3.2) : 0; b.v = damp(b.v, sp, 12, dt); if (need) b.yaw = dampAngle(b.yaw, Math.atan2(dx, -du), 14, dt); b.pos.x += Math.sin(b.yaw) * b.v * dt; b.pos.z += Math.cos(b.yaw) * b.v * dt;
      const g = L.heightAt(b.pos.x, b.pos.z); b.pos.y = Math.max(g, SEA + T.surf(b.pos.x, b.pos.z, g - SEA) - 0.05); b.peck -= dt; if (b.peck < -rnd(0.4, 2)) b.peck = rnd(0.3, 0.8); b.group.position.copy(b.pos); b.group.rotation.set(0, b.yaw, 0); if (!step) b.pose(dt, { v: b.v, peck: b.v < 0.35 && b.peck > 0 && this.state === 'feed' });
    }
    if (this.far < 14 && Math.random() < dt * 0.35) this.game.audio.peep(0.7);
  }
}

/** Crabs. They only go sideways, and they only pinch in front. */
export class Crabs extends Toy {
  constructor(level) {
    super(level, 'crabs'); this.told = 0; this.n = 0; const H = level.terrain.heightAt; this.list = [[-53, 6.5, 0], [27.6, 10.6, 1], [35.6, 5.5, 0], [-25.5, 6, 1], [-38.5, -17.5, 0], [-46.5, -16.5, 1], [-51.5, -25, 0], [9.5, -59, 1]].map(([x, z, k], i) => { const c = makeCrab(k); Object.assign(c, { home: new V(x, H(x, z), z), pos: new V(x, H(x, z), z), yaw: i * 1.7, state: 'rest', t: rnd(0.5, 3), v: 0, raise: 0, snip: 0, calm: 0, down: 0 }); level.scene.add(c.group); return c; });
  }
  /** Angle between where the crab looks and where the cat is. */
  #off(c) { const p = this.cat.pos; return wrapAngle(Math.atan2(p.x - c.pos.x, p.z - c.pos.z) - c.yaw); }
  markers() { return this.list.filter((c) => c.state !== 'gone').map((c) => ({ pos: c.pos, label: 'Crab' })); }
  target(p) { let best = null, bd = 2.7; for (const c of this.list) { if (c.state === 'gone' || c.state === 'tapped' || c.state === 'off') continue; const d = p.pos.distanceTo(c.pos); if (d < bd) { bd = d; best = c; } } return best && { pos: best.pos, label: Math.abs(this.#off(best)) > 1.15 ? 'Tap the crab' : 'Mind the claws', range: 2.7, pounce: true, weight: 0.2 }; }
  #pinch(c, p) {
    const a = Math.atan2(p.pos.x - c.pos.x, p.pos.z - c.pos.z); c.snip = 0.4; c.calm = 1.5; p.vel.set(Math.sin(a) * 4, 4.2, Math.cos(a) * 4); p.grounded = false; p.lunging = false; p.lungeAim = null; p.flung = true; p.peak = p.pos.y; p.swatT = 0; const A = this.game.audio; A.tone({ f: 1900, f1: 1300, t: 0.05, g: 0.12, type: 'square' }); A.tone({ f: 2300, f1: 1500, t: 0.05, g: 0.1, type: 'square', delay: 0.07 }); this.level.later(0.08, () => A.meow(1)); this.game.particles.sparkle(tmp.copy(c.pos).setY(c.pos.y + 0.2), 6, [2.2, 1.2, 0.5], 0.6);
    if (this.told++ < 2) this.game.hud.hint(this.told === 1 ? 'Ow. That end has claws' : 'It cannot pinch what is behind it', 3);
  }
  #tap(c) { c.state = 'tapped'; c.t = 1.5; c.v = 0; const A = this.game.audio; A.tone({ f: 420, f1: 300, t: 0.06, g: 0.14, type: 'triangle' }); this.game.particles.sparkle(tmp.copy(c.pos).setY(c.pos.y + 0.15), 14); this.earn(4, ['Tapped a crab', 'It did not see that coming', 'Crab, tapped'][this.n++ % 3], tmp); }
  update(dt) {
    const p = this.cat, L = this.level, ph = L.physics, T = L.tide;
    for (const c of this.list) {
      const d = flat(c.pos, p.pos), g = ph.ground(c.pos.x, c.pos.z, c.pos.y + 0.4).y; c.t -= dt; c.calm = Math.max(0, c.calm - dt); c.snip = Math.max(0, c.snip - dt);
      // Under water, or after a fright, it is in the sand up to its eyes and further
      const drowned = T.y + 0.05 > g - SEA; if (c.state === 'gone') { c.down = damp(c.down, 1, 5, dt); if (c.t < 0 && !drowned && d > 4) { c.state = 'rest'; c.t = rnd(1, 3); c.pos.copy(c.home); c.yaw = rnd(0, TAU); } c.group.visible = c.down < 0.97; if (c.group.visible) { c.group.position.set(c.pos.x, g - c.down * 0.17, c.pos.z); c.pose(dt, { v: 0, tuck: 1 }); } continue; }
      if (drowned) { c.state = 'gone'; c.t = 1; continue; } c.group.visible = d < 60; if (!c.group.visible) { c.down = 0; continue; } c.down = damp(c.down, 0, 4, dt); const off = this.#off(c), dy = Math.abs(p.pos.y - c.pos.y); let want = 0, raise = 0;
      if (c.state === 'tapped') { if (c.t < 0) { c.state = 'off'; c.t = 2; c.side = Math.sin(Math.atan2(p.pos.x - c.pos.x, p.pos.z - c.pos.z) - c.yaw) > 0 ? -1 : 1; } }
      else if (c.state === 'off') { want = c.side * 3.4; c.yaw += Math.sin(L.time * 9) * 1.2 * dt; if (Math.random() < dt * 20) spray(this.game.particles, tmp.copy(c.pos).setY(g + 0.02), 1, 0.4); if (c.t < 0) { c.state = 'gone'; c.t = 9; spray(this.game.particles, tmp.copy(c.pos).setY(g + 0.03), 12, 0.5); } }
      else {
        // It knows about the cat if she runs, or is in front of it. Not if she comes creeping from behind
        const aware = d < 2.6 && dy < 1 && !(Math.abs(off) > 1.5 && (p.stalking || p.speed < 0.3 || p.lunging)); if (aware && !p.host) c.guard = 1.6; else c.guard = (c.guard || 0) - dt;
        if (c.guard > 0) { const turn = clamp(off * 5, -2.1, 2.1); if (!(p.stalking && Math.abs(off) > 1.2)) c.yaw += turn * dt; raise = smooth(2.4, 1.3, d); want = Math.abs(off) < 0.6 ? Math.sin(L.time * 1.7 + c.home.x) * 0.75 : 0; }
        else if (c.t < 0) { if (c.state === 'walk') { c.state = 'rest'; c.t = rnd(1.5, 5); } else { c.state = 'walk'; c.t = rnd(0.5, 1.5); c.side = Math.random() < 0.5 ? -1 : 1; const hx = c.home.x - c.pos.x, hz = c.home.z - c.pos.z; if (Math.hypot(hx, hz) > 1.6) c.side = Math.sign(hx * Math.cos(c.yaw) - hz * Math.sin(c.yaw)) || 1; else c.yaw += rnd(-0.6, 0.6); } } else if (c.state === 'walk') want = c.side * 0.7;
        const hit = (p.lunging || p.swatT > 0) && dy < 0.6 && p.front(tmp, 0.2).setY(c.pos.y).distanceTo(c.pos) < 0.46;
        if (hit && Math.abs(off) > 1.05) this.#tap(c); else if (!p.host && !c.calm && dy < 0.45 && d < (hit ? 0.7 : 0.50) && Math.abs(off) <= 1.05) this.#pinch(c, p);
      }
      c.v = damp(c.v, want, 9, dt); if (Math.abs(c.v) > 0.01) { c.pos.x += Math.cos(c.yaw) * c.v * dt; c.pos.z -= Math.sin(c.yaw) * c.v * dt; if (ph.resolve(c.pos, 0.12, 0.12, 0.1)) c.side = -(c.side || 1); } c.pos.y = ph.ground(c.pos.x, c.pos.z, c.pos.y + 0.3).y; c.group.position.set(c.pos.x, c.pos.y - c.down * 0.17, c.pos.z); c.group.rotation.y = c.yaw; if (d < 30) c.pose(dt, { v: c.v, raise, snip: c.snip > 0 ? 1 : 0, tuck: c.state === 'tapped' ? 1 : 0 });
    }
  }
}

/** At the far end of the pier, a gull watches over a tray of chips. It looks at the sea, at the chips, and over its shoulder. */
export class Chips extends Toy {
  constructor(level) {
    super(level, 'chips'); const at = level.bench, g = (this.tray = new THREE.Group()), card = new THREE.MeshStandardMaterial({ color: 0xf5ead2, roughness: 0.9, side: THREE.DoubleSide }), red = new THREE.MeshStandardMaterial({ color: 0xd0402c, roughness: 0.9, side: THREE.DoubleSide }), fry = (this.fry = new THREE.MeshStandardMaterial({ color: 0xe9ae3c, roughness: 0.7 })), add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); q.castShadow = q.receiveShadow = true; g.add(q); return q; };
    this.at = at.clone().add(new V(0.45, 0, 0)); g.position.copy(this.at); g.rotation.y = 0.25; level.scene.add(g); add(new THREE.BoxGeometry(0.26, 0.006, 0.17), card, 0, 0.005, 0); for (const s of [-1, 1]) { add(new THREE.BoxGeometry(0.30, 0.075, 0.005), red, 0, 0.038, s * 0.10, s * 0.35); add(new THREE.BoxGeometry(0.005, 0.075, 0.20), card, s * 0.145, 0.038, 0, 0, 0, -s * 0.35); }
    this.geo = new THREE.BoxGeometry(0.013, 0.013, 0.105); this.fries = Array.from({ length: 26 }, (_, i) => add(this.geo, fry, rnd(-0.09, 0.09), 0.022 + (i / 26) * 0.052, rnd(-0.05, 0.05), rnd(-0.35, 0.35), rnd(0, TAU), 0)); this.gull = makeGull(); this.spot = at.clone().add(new V(-0.35, 0, 0)); this.gull.group.position.copy(this.spot); this.gull.group.scale.setScalar(1.12); this.yaw = Math.PI / 2; level.scene.add(this.gull.group); this.state = 'sea'; this.t = 3; this.n = 0; this.seen = 0; this.left = 26; this.shove = 0; this.pos = this.at.clone().setY(this.at.y + 0.1);
  }
  markers() { return [{ pos: this.pos, label: 'Chips' }]; }
  target(p) { return flat(p.pos, this.at) < 1.3 && Math.abs(p.pos.y - this.at.y) < 1 && this.state !== 'cross' && !this.eat ? { pos: this.pos, label: 'Steal a chip', range: 1.6, weight: -0.3, act: () => this.steal(p) } : null; }
  steal(p) {
    p.yaw = Math.atan2(this.at.x - p.pos.x, this.at.z - p.pos.z); p.model.startSwat(); this.eat = 1.9; const c = new THREE.Mesh(this.geo, this.fry); c.rotation.y = 0.4; if (!p.model.held) { p.model.carry(c); c.rotation.set(0, Math.PI / 2, 0); this.mine = c; } for (let i = 0; i < 2 && this.left > 6; i++) this.fries[--this.left].visible = false; this.earn(6, ['A chip!', 'Still warm', 'Salt, no vinegar', 'Worth it'][this.n++ % 4], this.pos); this.game.particles.sparkle(this.pos, 14); this.level.later(0.45, () => this.#cross(3.4));
  }
  #cross(t) { if (this.state !== 'cross') { this.game.audio.caw(); this.level.later(0.45, () => this.game.audio.caw()); } this.state = 'cross'; this.t = t; }
  update(dt) {
    const p = this.cat, G = this.gull, d = flat(p.pos, this.spot), dy = Math.abs(p.pos.y - this.spot.y), A = this.game.audio; this.t -= dt; this.shove -= dt; if (this.eat) { this.eat -= dt; if (this.mine && this.eat < 0.6) { if (p.model.held === this.mine) p.model.carry(null); this.mine = null; for (let i = 0; i < 3; i++) A.hiss({ f0: 2400 + i * 300, t: 0.05, g: 0.05, q: 2, delay: i * 0.13 }); p.happy = 2; } if (this.eat < 0) this.eat = 0; }
    if (d > 70) return; const to = wrapAngle(Math.atan2(p.pos.x - this.spot.x, p.pos.z - this.spot.z) - this.yaw); let yaw = 0, pitch = 0, cry = 0, wings = 0, dip = 0;
    if (this.state === 'cross') { yaw = clamp(to, -2, 2); wings = 1; dip = 0.35; cry = Math.sin(this.t * 7) > 0 ? 1 : 0.2; this.yaw = dampAngle(this.yaw, Math.PI / 2 + clamp(to, -1.2, 1.2) * 0.6, 4, dt); if (d < 1.25 && dy < 0.9 && this.shove < 0 && !p.host) { this.shove = 1.4; const a = Math.atan2(p.pos.x - this.spot.x, p.pos.z - this.spot.z); p.vel.set(Math.sin(a) * 3.6, 3.4, Math.cos(a) * 3.6); if (p.pos.z < this.spot.z) p.vel.z = Math.abs(p.vel.z); p.grounded = false; p.flung = true; p.lunging = false; p.peak = p.pos.y; A.rustle(0.4); A.caw(); } if (this.t < 0) { if (d < 2.4 && !p.stalking && !p.host) this.t = 1.2; else { this.state = 'sea'; this.t = rnd(3, 4); } } }
    else {
      this.yaw = dampAngle(this.yaw, Math.PI / 2, 3, dt); yaw = { sea: 1.45, chips: 0, back: -1.45 }[this.state]; pitch = { sea: 0, chips: 0.45, back: 0.05 }[this.state]; if (this.t < 0) { this.state = { sea: Math.random() < 0.35 ? 'chips' : 'back', chips: 'back', back: 'sea' }[this.state]; this.t = { sea: rnd(3.2, 4.8), chips: 1.2, back: rnd(1.7, 2.4) }[this.state]; if (this.state === 'back' && d < 12) A.tone({ f: 620, f1: 480, t: 0.09, g: 0.06, type: 'triangle' }); }
      // Does it see her? Only where the head points, and creeping helps a lot
      const see = Math.abs(wrapAngle(to - G.look)) < 0.85, r = p.stalking ? (p.speed < 0.2 ? 1.5 : 2.3) : p.speed > 0.4 ? 6.5 : 4; if (((see && d < r) || (d < 1.6 && p.speed > 3 && !p.lunging)) && dy < 1.6 && !this.eat && !p.host) { this.seen += dt * (d < 2 ? 3 : 1.6); if (this.seen > 0.4) { this.seen = 0; this.#cross(2.6); if (!this.told) { this.told = true; this.game.hud.hint('It saw you. It cannot look everywhere at once, though', 4); } } } else this.seen = Math.max(0, this.seen - dt);
    }
    G.group.rotation.y = this.yaw; G.pose(dt, { yaw, pitch, cry, wings, dip, fast: wings ? 16 : 7, turn: this.state === 'cross' ? 12 : 5 });
  }
}

/** A seal pup that sleeps in the cave until its mother comes back with the tide. It would like some company. */
export class SealPup extends Toy {
  constructor(level) { super(level, 'seal'); const { x, z } = PLACES.seal; this.pos = new V(x, level.terrain.heightAt(x, z) - 0.015, z); this.s = makeSeal(); this.yaw = -2.15; this.s.group.position.copy(this.pos); this.s.group.rotation.order = 'YXZ'; this.s.group.rotation.y = this.yaw; level.scene.add(this.s.group); level.physics.addCylinder({ x, z, r: 0.27, top: this.pos.y + 0.2, bottom: this.pos.y - 0.5, tag: 'nocam' }); this.met = false; this.t = 0; this.cry = 0; this.call = 5; }
  #voice(g = 1) { const k = rnd(0.94, 1.08); this.cry = 0.7; this.game.audio.voice({ pitch: [330 * k, 420 * k, 390 * k, 300 * k], form1: [650, 900, 780, 520], form2: [1500, 1400, 1250, 1000], t: 0.62, g: 0.2 * g, vib: 7 }); }
  markers() { return this.level.found.cave ? [{ pos: this.pos, label: 'Somebody small' }] : []; }
  target(p) { return flat(p.pos, this.pos) < 1.8 && Math.abs(p.pos.y - this.pos.y) < 1 ? { pos: tmp2.copy(this.pos).setY(this.pos.y + 0.2).clone(), label: this.met ? 'Lie down beside it' : 'Say hello', range: 2.1, act: () => { this.t = 0; this.n = 0; this.mode = this.met ? 'nap' : 'hello'; this.from = p.pos.clone(); p.attach(this); } } : null; }
  control(dt, p, input, mv) {
    const t = (this.t += dt), u = smooth(0, 0.7, t), hello = this.mode === 'hello', side = hello ? 0 : 0.46, ahead = hello ? 0.80 : 0.08; tmp.set(this.pos.x + Math.sin(this.yaw) * ahead + Math.cos(this.yaw) * side, 0, this.pos.z + Math.cos(this.yaw) * ahead - Math.sin(this.yaw) * side); tmp.y = this.level.terrain.heightAt(tmp.x, tmp.z); p.pos.lerpVectors(this.from, tmp, u); p.yaw = dampAngle(p.yaw, hello ? this.yaw + Math.PI : this.yaw + 0.2, 7, dt); p.grounded = true; p.happy = 1;
    if (hello) { p.pose = t < 0.7 ? 'walk' : 'stand'; p.hostSpeed = t < 0.7 ? 1.5 : 0; if (t > 1.1 && !this.met) { this.met = true; this.#voice(); this.game.particles.hearts(tmp2.copy(this.pos).setY(this.pos.y + 0.5), 5); this.earn(8, 'Nose to nose', this.pos); } if (t < 2.4) return true; p.vel.set(0, 0, 0); return false; }
    p.hostSpeed = t < 0.7 ? 1.5 : 0; p.pose = t < 0.7 ? 'walk' : t < 2 ? 'loaf' : 'sleep'; p.model.purr = damp(p.model.purr || 0, t > 1.4 ? 1 : 0, 2, dt); const n = Math.floor((t - 0.9) / 1.8); if (n > this.n) { this.n = n; this.earn(3, any(['Warm on one side', 'It snores', 'Good company']), p.pos); this.game.particles.hearts(tmp2.copy(p.pos).setY(p.pos.y + 0.45), 2); }
    if (t > 1.2 && (mv.mag > 0.4 || input.hit('jump') || input.hit('act'))) { const a = this.yaw + Math.PI / 2; p.vel.set(Math.sin(a) * 2, 2.6, Math.cos(a) * 2); return false; } return true;
  }
  released(p) { p.model.purr = 0; }
  update(dt) {
    const p = this.cat, d = flat(p.pos, this.pos), S = this.s; S.group.visible = d < 60; if (d > 40) return; this.cry = Math.max(0, this.cry - dt); const nap = p.host === this && this.mode === 'nap' && this.t > 2, near = d < (p.stalking ? 1.8 : 3.6), a = clamp(wrapAngle(Math.atan2(p.pos.x - this.pos.x, p.pos.z - this.pos.z) - this.yaw), -1.3, 1.3);
    if (this.met && d > 1.6 && d < 14 && (this.call -= dt) < 0) { this.call = rnd(7, 13); this.#voice(0.7); } S.pose(dt, { awake: nap ? 0 : near || this.cry > 0 ? 1 : 0, yaw: nap ? 0.25 : near ? a : 0, pitch: near && !nap ? -0.05 : 0, wag: this.met && near && !nap ? 0.8 : 0, cry: smooth(0, 0.2, this.cry), roll: 0 });
  }
}
