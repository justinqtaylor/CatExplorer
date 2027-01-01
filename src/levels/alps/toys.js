import * as THREE from 'three';
import { clamp, damp, lerp, noise2, rng, smooth, TAU } from '../../core/util.js';
import { STAR } from '../../core/particles.js';
import { Toy } from '../toy.js';
import { icicle, iceShard, iceMaterial } from './nature.js';
import { PLACES, POWDER, lakeAt, powderAt } from './layout.js';

const V = THREE.Vector3, tmp = new V(), tmp2 = new V(), rnd = (a, b) => a + (b - a) * Math.random(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** A puff of loose snow. */
export const puff = (P, pos, n, power = 1, wide = 0.5) => P.burst(n, pos, (i) => { const a = Math.random() * TAU, r = Math.random(), big = i % 3 === 0; return { x: pos.x + Math.cos(a) * r * wide, y: pos.y + Math.random() * 0.15, z: pos.z + Math.sin(a) * r * wide, vx: Math.cos(a) * r * 2.6 * power, vy: (0.7 + Math.random() * 3.2) * power, vz: Math.sin(a) * r * 2.6 * power, g: big ? -2.2 : -7, drag: big ? 2.2 : 0.8, life: big ? 1.3 : 0.9, size: big ? 0.2 : 0.045, grow: big ? 0.45 : 0, r: 1.02, gr: 1.05, b: 1.12, a: big ? 0.3 : 0.95 }; });

/** Bells on a beam, each with its own note. Ring them all while the first is still swinging and it counts as a tune. */
export class Bells extends Toy {
  constructor(level) { super(level, 'bells'); this.list = level.hut.bells.map((b) => ({ ...b, a: 0, v: 0, z: 0, w: 0, t: 99, cool: 0 })); this.since = 99; }
  markers() { return this.list.map((b) => ({ pos: b.pos, label: 'Bells' })); }
  target(p) { let best = null, bd = 1.35; for (const b of this.list) { if (b.pos.y - p.pos.y > 2 || p.pos.y - b.pos.y > 0.9) continue; const d = flat(p.pos, b.pos) + (b.t < 9 ? 0.4 : 0); if (d < bd) { bd = d; best = b; } } return best && { pos: best.pos, label: 'Bat the bell', range: 1.5, act: () => { p.yaw = Math.atan2(best.pos.x - p.pos.x, best.pos.z - p.pos.z); if (p.grounded && best.pos.y - p.pos.y > 0.75) p.lunge(best.pos); else { p.swat(); this.ring(best, 1); } } }; }
  ring(b, k) {
    if (b.cool > 0) return; b.cool = 0.4; const c = this.cat, s = Math.sin(this.level.hut.yaw), co = Math.cos(this.level.hut.yaw), dx = b.pos.x - c.pos.x, dz = b.pos.z - c.pos.z, l = Math.hypot(dx, dz) || 1; b.v += ((dx * s + dz * co) / l) * 5 * k; b.w += ((dx * co - dz * s) / l) * 4 * k; this.game.audio.cowbell(b.size, k); this.game.particles.sparkle(b.pos, 4, [2.2, 1.8, 0.9], 0.5);
    const fresh = b.t > 9; b.t = 0; const rung = this.list.filter((q) => q.t < 9).length; if (rung === this.list.length && !(this.tune > 0)) { this.tune = 12; this.earn(5, 'That was nearly a tune', b.pos); this.game.audio.gain(4); this.game.particles.sparkle(b.pos, 22); } else if (fresh) this.earn(2, ['Clonk', 'Ding', 'Ding-a-ling', 'Dong'][rung % 4], b.pos); this.level.urs.remark('bells');
  }
  update(dt) {
    const p = this.cat; this.tune -= dt; if (p.pos.distanceTo(this.level.hut.doorAt) > 25) return;
    for (const b of this.list) {
      b.t += dt; b.cool -= dt; b.v += (-b.a * 34 - b.v * 1.1) * dt; b.a += b.v * dt; b.w += (-b.z * 34 - b.w * 1.1) * dt; b.z += b.w * dt; b.group.rotation.x = b.a; b.group.rotation.z = b.z; if (p.host) continue;
      const d = p.front(tmp, 0.25).distanceTo(b.pos), up = Math.abs(p.pos.y + 0.3 - b.pos.y) < 0.6; if ((p.lunging || p.swatT > 0) && d < 0.62) this.ring(b, 1); else if (up && p.speed > 0.8 && d < 0.34) this.ring(b, 0.5);
    }
  }
}

/** A row of icicles under the eaves. They ring, they fall, they grow back after the next storm. */
export class Icicles extends Toy {
  constructor(level) {
    super(level, 'icicles'); const geo = [1, 2, 3, 4, 5].map((s) => icicle(s)), mat = (this.mat = iceMaterial(level.env)), R = rng(44); this.bits = []; this.shard = [1, 2, 3].map((s) => iceShard(s)); this.list = [];
    for (const e of level.hut.eaves) for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(geo[R.pick([0, 1, 2, 3, 4])], mat), len = i === 1 ? R.range(1.35, 2.0) : R.range(0.55, 1.25), off = (i - 1) * 0.17 + R.range(-0.03, 0.03), a = level.hut.yaw; m.position.set(e.x + Math.cos(a) * off, e.y + 0.02, e.z - Math.sin(a) * off); m.scale.set(len * 0.55 + 0.5, len, len * 0.55 + 0.5); m.rotation.y = R() * TAU; m.castShadow = true; level.scene.add(m); this.list.push({ m, len, home: m.position.clone(), tip: m.position.clone().setY(e.y - len * 0.42), state: 'up', grow: 1, v: 0, k: 1 - len / 2 }); }
    level.weather.when('clearing', () => { for (const c of this.list) if (c.state === 'gone') { c.state = 'grow'; c.grow = 0.02; c.m.visible = true; c.m.position.copy(c.home); c.m.rotation.x = 0; } });
  }
  #near(p, r) { let best = null, bd = r; for (const c of this.list) { if (c.state !== 'up') continue; const d = flat(p.pos, c.tip); if (d < bd && c.tip.y - p.pos.y < 2.5 && c.tip.y > p.pos.y - 0.4) { bd = d; best = c; } } return best; }
  markers() { return this.list.filter((c) => c.state === 'up').map((c) => ({ pos: c.tip, label: 'Icicles' })); }
  /** Not beside the door: in a storm there is one thing only that she wants there. */
  target(p) { const L = this.level; if (L.weather.amount > 0.5 || L.hut.inside(p.pos) > 0.3 || p.pos.distanceTo(L.hut.front ||= L.hut.world(0, 0.75, 2.62)) < 1.9) return null; const c = this.#near(p, 1.5); return c && { pos: c.tip, label: 'Bat the icicles', range: 1.5, pounce: true, sight: true, weight: 0.3 }; }
  hit(c) { c.state = 'fall'; c.v = -0.4; c.spin = rnd(-2, 2); this.game.audio.ice(c.k); this.game.particles.sparkle(c.tip, 6, [1.6, 2.1, 2.8], 0.5); }
  update(dt) {
    const p = this.cat, P = this.game.particles; if (flat(p.pos, PLACES.hut) > 40) return;
    if (!p.host && (p.lunging || p.swatT > 0 || (!p.grounded && p.vel.y > -3))) { p.front(tmp, 0.22); tmp.y = p.pos.y + 0.7; for (const c of this.list) if (c.state === 'up' && flat(tmp, c.tip) < 0.42 && tmp.y > c.tip.y - 0.12 && tmp.y < c.home.y + 0.2) this.hit(c); }
    for (const c of this.list) {
      if (c.state === 'grow') { c.grow = Math.min(1, c.grow + dt / 12); c.m.scale.set((c.len * 0.55 + 0.5) * c.grow, c.len * c.grow, (c.len * 0.55 + 0.5) * c.grow); if (c.grow === 1) c.state = 'up'; } if (c.state !== 'fall') continue;
      c.v -= 12 * dt; c.m.position.y += c.v * dt; c.m.rotation.x += c.spin * dt; const g = this.level.physics.ground(c.m.position.x, c.m.position.z, c.m.position.y).y; if (c.m.position.y - c.len * 0.45 > g) continue;
      c.state = 'gone'; c.m.visible = false; tmp.copy(c.m.position).setY(g + 0.05); this.game.audio.ice(c.k, true); P.sparkle(tmp, 12, [1.7, 2.2, 3], 0.9); puff(P, tmp, 8, 0.4, 0.2); for (let i = 0; i < 6; i++) this.#bit(tmp);
      this.n = (this.last > this.level.time - 2.5 ? this.n : 0) + 1; this.last = this.level.time; this.earn(this.n === 3 ? 2 : 1, this.n >= 3 ? `${this.n} in one go` : 'Tinkle, smash', tmp);
    }
    for (const b of this.bits) { if (b.t <= 0) continue; b.t -= dt; b.v.y -= 11 * dt; b.m.position.addScaledVector(b.v, dt); b.m.rotation.x += b.v.x * 6 * dt; b.m.rotation.z += b.v.z * 6 * dt; const g = this.level.physics.ground(b.m.position.x, b.m.position.z, b.m.position.y + 0.1).y + 0.015; if (b.m.position.y < g) { b.m.position.y = g; b.v.y *= -0.32; b.v.x *= 0.6; b.v.z *= 0.6; } b.m.scale.setScalar(b.s * smooth(0, 1, b.t)); b.m.visible = b.t > 0; }
  }
  #bit(at) { let b = this.bits.find((q) => q.t <= 0); if (!b) { if (this.bits.length > 60) return; b = { m: new THREE.Mesh(this.shard[this.bits.length % 3], this.mat), v: new V() }; b.m.castShadow = true; this.level.scene.add(b.m); this.bits.push(b); } b.t = rnd(3, 6); b.s = rnd(0.7, 1.5); b.m.position.copy(at); b.m.rotation.set(rnd(0, 6), rnd(0, 6), 0); b.v.set(rnd(-1.6, 1.6), rnd(1, 2.8), rnd(-1.6, 1.6)); }
}

/** Jump into a hollow full of loose snow and there is nothing left of the cat but ears and tail. */
export class Powder extends Toy {
  constructor(level) { super(level, 'powder'); this.spots = POWDER.map((q) => new V(q.x, level.heightAt(q.x, q.z) + 0.4, q.z)); }
  markers() { return this.spots.map((pos) => ({ pos, label: 'Deep powder' })); }
  update() { const p = this.cat, l = p.lastLanding; if (l && this.hop) { this.hop = false; return; } if (!l || l.col || p.host || l.drop < 0.8 || powderAt(p.pos.x, p.pos.z) < 0.5) return; this.drop = l.drop; this.dive(p); }
  dive(p) { this.t = 0; this.out = 0.9 + Math.min(0.9, this.drop * 0.14); this.top = this.level.terrain.heightAt(p.pos.x, p.pos.z); this.x = p.pos.x; this.z = p.pos.z; p.attach(this); const P = this.game.particles, at = tmp.set(this.x, this.top, this.z), k = clamp(this.drop / 5, 0.35, 1); puff(P, at, 40 + 60 * k, 0.75 + k * 0.6, 0.7); this.game.audio.whump(0.6 + k * 0.5); this.level.trail.dent(this.x, this.z, 0.62, 0.62, 0, 1); const n = Math.max(1, Math.round(this.drop * 1.6 - 0.5)); this.earn(Math.min(7, n), this.drop > 3.2 ? 'A perfect dive' : this.drop > 1.9 ? 'Whumpf, where is the cat?' : 'Flop', at); }
  control(dt, p) {
    this.t += dt; const t = this.t, u = smooth(0, 0.16, t), w = smooth(this.out - 0.3, this.out, t); p.pos.set(this.x + Math.sin(t * 21) * 0.02 * w, this.top - 0.12 - 0.44 * u + Math.sin(t * 9) * 0.02 + w * 0.08, this.z); p.pose = w > 0 ? 'stalk' : 'loaf'; p.wiggle = true; p.happy = 1;
    if (Math.random() < dt * 9) puff(this.game.particles, tmp.set(this.x, this.top, this.z), 2, 0.25, 0.3); if (t < this.out) return true;
    p.pos.y = this.top - 0.1; puff(this.game.particles, tmp.set(this.x, this.top, this.z), 26, 0.7, 0.4); this.game.audio.whump(0.35); this.game.audio.trill(); p.model.dusted = 1; this.hop = true; p.vel.set(Math.sin(p.yaw) * 3, 5.2, Math.cos(p.yaw) * 3); return false;
  }
}

/** Starts as a handful. Push it across fresh snow and it is soon bigger than the cat. */
export class Snowball extends Toy {
  constructor(level, mat) {
    super(level, 'snowball'); const g = new THREE.IcosahedronGeometry(1, 12), P = g.attributes.position; for (let i = 0; i < P.count; i++) { tmp.fromBufferAttribute(P, i).normalize(); const n = noise2(tmp.x * 2.6 + 9, tmp.y * 2.6 + tmp.z * 1.7 + 9) * 0.13 + noise2(tmp.x * 8 + 30, tmp.z * 8 + tmp.y * 5 + 30) * 0.05; tmp.multiplyScalar(0.9 + n); P.setXYZ(i, tmp.x, tmp.y, tmp.z); } g.computeVertexNormals();
    this.m = new THREE.Mesh(g, mat); this.m.castShadow = this.m.receiveShadow = true; level.scene.add(this.m); this.pos = new V(); this.v = new V(); this.col = level.physics.addCylinder({ x: 0, z: 0, r: 0.2, top: 0, bottom: 0, tag: 'nocam' }); this.q = new THREE.Quaternion(); this.axis = new V(); this.#fresh();
  }
  #fresh() { const h = PLACES.ball; this.r = 0.17; this.best = 0.2; this.pos.set(h.x, 0, h.z); this.pos.y = this.level.terrain.heightAt(h.x, h.z) + this.r * 0.8; this.v.set(0, 0, 0); this.m.visible = true; this.gone = 0; this.level.physics.move(this.col, h.x, h.z); this.col.on = true; }
  markers() { return this.gone > 0 ? [] : [{ pos: this.pos, label: 'Snowball' }]; }
  target(p) { return this.gone <= 0 && p.pos.distanceTo(this.pos) < this.r + 0.95 && p.surface !== this.col ? { pos: this.pos, label: 'Push the snowball', range: this.r + 0.95, act: () => { p.yaw = Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z); p.swat(); const k = 4.4 - this.r * 1.6; this.v.x += Math.sin(p.yaw) * k; this.v.z += Math.cos(p.yaw) * k; this.game.audio.whump(0.25); } } : null; }
  #burst(word) { const n = Math.round(this.r * 70), P = this.game.particles; puff(P, this.pos, 30 + n, 0.7 + this.r, this.r); this.game.audio.whump(0.5 + this.r * 0.6); this.level.trail.dent(this.pos.x, this.pos.z, this.r * 1.3, this.r * 1.3, 0, 0.8); if (flat(this.pos, this.cat.pos) < 26) { this.earn(Math.round(1 + this.r * 7), word, this.pos); this.game.rig.shake = 0.25; } this.m.visible = false; this.col.on = false; this.gone = 5; }
  update(dt) {
    const p = this.cat, L = this.level, T = L.terrain; if (this.gone > 0) { if ((this.gone -= dt) <= 0) this.#fresh(); return; } const far = flat(p.pos, this.pos); if (far > 70 && this.v.lengthSq() < 0.01) return;
    // The cat shoulders it along, or balances on top once it is big enough
    const riding = p.surface === this.col && p.grounded && !p.host, dx = this.pos.x - p.pos.x, dz = this.pos.z - p.pos.z, d = Math.hypot(dx, dz) || 1, gap = this.r + 0.27;
    if (!riding && !p.host && d < gap && p.pos.y < this.pos.y + this.r * 0.55 && p.pos.y > this.pos.y - this.r - 0.4) { const into = Math.max(0, (p.vel.x * dx + p.vel.z * dz) / d), push = into * 1.12 + 0.3; const now = (this.v.x * dx + this.v.z * dz) / d; if (now < push) { this.v.x += (dx / d) * (push - now); this.v.z += (dz / d) * (push - now); } const k = gap - d; this.pos.x += (dx / d) * k * 0.7; this.pos.z += (dz / d) * k * 0.7; }
    T.normalAt(this.pos.x, this.pos.z, tmp2); const ice = lakeAt(this.pos.x, this.pos.z) > 0.5; this.v.x += tmp2.x * tmp2.y * 9.5 * dt; this.v.z += tmp2.z * tmp2.y * 9.5 * dt; const sp0 = Math.hypot(this.v.x, this.v.z), drag = Math.exp(-(ice ? 0.12 : 0.42 + 0.5 / (0.4 + sp0)) * dt); this.v.x *= drag; this.v.z *= drag; const sp = Math.min(13, Math.hypot(this.v.x, this.v.z)); if (sp0 > 13) { this.v.x *= 13 / sp0; this.v.z *= 13 / sp0; }
    const ox = this.pos.x, oz = this.pos.z; this.pos.x += this.v.x * dt; this.pos.z += this.v.z * dt; this.col.on = false; this.pos.y -= this.r; const hit = L.physics.resolve(this.pos, this.r * 0.9, this.r * 1.6, 0.3); this.pos.y += this.r; const mx = this.pos.x - ox, mz = this.pos.z - oz, moved = Math.hypot(mx, mz);
    if (hit) { if (sp > 3.4 && this.r > 0.3) { if (Math.round(this.r * 200) >= 190 && far < 26) this.game.award('snowball'); this.#burst(this.r > 0.75 ? `Smashed a ${Math.round(this.r * 200)} cm snowball` : 'Splat'); return; } this.v.multiplyScalar(0.5); }
    if (Math.hypot(this.pos.x, this.pos.z) > L.bound + 12) { this.#burst('Off down the mountain'); return; }
    // Rolling picks up snow
    if (!ice) this.r = Math.min(1.15, this.r + moved * 0.013 * (1.25 - this.r)); if (this.r > this.best + 0.11) { this.best = this.r; if (far < 14) this.earn(1, ['It is growing', 'Bigger', 'Bigger than the cat', 'Alarmingly big'][Math.min(3, Math.floor((this.r - 0.25) * 5))], this.pos); }
    const gy = T.heightAt(this.pos.x, this.pos.z) + this.r * 0.84; this.pos.y = Math.max(gy, damp(this.pos.y, gy, 14, dt)); this.col.on = this.r > 0.26; this.col.r = this.r * 0.72; this.col.t0 = this.pos.y + this.r * 0.88; this.col.b0 = this.pos.y - this.r; this.col.reach = this.r; L.physics.move(this.col, this.pos.x, this.pos.z);
    if (moved > 1e-5) { this.axis.set(mz, 0, -mx).normalize(); this.q.setFromAxisAngle(this.axis, moved / this.r); this.m.quaternion.premultiply(this.q); if (!ice) L.trail.dent(this.pos.x, this.pos.z, this.r * 0.62, Math.max(this.r * 0.62, moved), Math.atan2(mx, mz), 0.75); if (sp > 1 && Math.random() < dt * 14) this.game.audio.step('snow'); }
    if (riding) { p.pos.x += mx * 0.96; p.pos.z += mz * 0.96; p.pos.y = this.col.t0; if (sp > 0.7 && (this.ride = (this.ride || 0) + dt) > 1.6) { this.ride = 0; this.earn(2, 'Circus cat', p.pos); } if (p.speed > 0.4) { this.v.x -= p.vel.x * dt * 0.9; this.v.z -= p.vel.z * dt * 0.9; } } else this.ride = 0;
    this.m.position.copy(this.pos); this.m.scale.setScalar(this.r);
  }
}

/** Run, stop running, and see how far the lake takes you. */
export class Slide extends Toy {
  constructor(level) { super(level, 'slide'); const L = PLACES.lake; this.pos = new V(L.x, level.heightAt(L.x, L.z) + 0.3, L.z); this.d = 0; this.spin = 0; }
  markers() { return [{ pos: this.pos, label: 'Frozen lake' }]; }
  update(dt) {
    const p = this.cat, on = !p.host && p.grounded && !p.surface && p.grip < 0.5, slid = on && p.sliding && p.speed > 1.1; if (on && !this.told) { this.told = true; this.game.hud.hint('Ice! Run, then let go of the keys', 4); }
    if (slid) {
      if (!this.d) this.spin = (Math.random() < 0.5 ? -1 : 1) * p.speed * 0.32; this.d += p.speed * dt; p.yaw += this.spin * dt; this.spin = damp(this.spin, 0, 0.35, dt); this.level.trail.dent(p.pos.x, p.pos.z, 0.13, 0.2, Math.atan2(p.vel.x, p.vel.z), 0.55);
      if (Math.random() < dt * p.speed * 5) this.game.particles.emit({ x: p.pos.x + rnd(-0.2, 0.2), y: p.pos.y + 0.04, z: p.pos.z + rnd(-0.2, 0.2), vx: p.vel.x * 0.4 + rnd(-0.5, 0.5), vy: rnd(0.3, 0.9), vz: p.vel.z * 0.4 + rnd(-0.5, 0.5), g: -5, life: 0.5, size: 0.035, r: 1.1, gr: 1.15, b: 1.25, a: 0.8 }); if ((this.s = (this.s || 0) - dt) < 0) { this.s = 0.09; this.game.audio.hiss({ f0: 3200, f1: 2700, t: 0.13, g: 0.012 * Math.min(6, p.speed), q: 1.4 }); }
    } else if (this.d) { const d = this.d; this.d = 0; if (d > 3.5) this.earn(Math.min(5, Math.round(d / 2.6)), `Slid ${Math.round(d)} metres${d > 12 ? ', with dignity' : ''}`, p.pos); }
  }
}

/** The first paws on a white field. Counts in patches; every storm wipes the page clean. */
export class Tracks extends Toy {
  constructor(level) { super(level, 'tracks'); this.seen = new Set(); this.n = 0; level.weather.when('clearing', () => { this.seen.clear(); this.n = 0; }); }
  update() { const p = this.cat; if (p.host || !p.grounded || p.surface || this.level.weather.amount > 0.6 || this.level.terrain.coverAt(p.pos.x, p.pos.z, 1) > 0.3 || p.grip < 0.5) return; const k = Math.floor(p.pos.x / 3.5) + ',' + Math.floor(p.pos.z / 3.5); if (this.seen.has(k)) return; this.seen.add(k); if (++this.n % 10 === 0) this.earn(1, ['Paw prints in new snow', 'First tracks'][(this.n / 10) % 2], p.pos); }
}

/** Every spruce is holding a load of snow and waiting for somebody small to bump into it. */
export class Shake extends Toy {
  constructor(level) { super(level, 'trees'); this.list = level.lowTrees.map((t) => ({ ...t, t: 0, full: true })); level.weather.when('clearing', () => this.list.forEach((t) => { t.full = true; })); this.fall = []; }
  #near(p, r) { let b = null, bd = r; for (const t of this.list) { const d = flat(p.pos, t) - t.r; if (d < bd) { bd = d; b = t; } } return b; }
  markers() { return this.list.filter((t) => t.full).map((t) => ({ pos: tmp.set(t.x, t.y + 0.6, t.z).clone(), label: 'Loaded spruce' })); }
  target(p) { const t = p.surface ? null : this.#near(p, 0.75); return t && t.full ? { pos: tmp2.set(t.x, p.pos.y + 0.4, t.z), label: 'Rub against the tree', range: 1.2, weight: 0.4, act: () => this.shake(t, p) } : null; }
  shake(t, p) { t.full = false; p.yaw = Math.atan2(t.x - p.pos.x, t.z - p.pos.z); p.swat(); this.game.audio.rustle(0.2); this.fall.push({ t, wait: 0.35, p }); }
  update(dt) {
    const P = this.game.particles; for (const f of this.fall) {
      f.wait -= dt; if (!f.done && f.wait < 0) { f.done = true; const c = f.p.pos, at = tmp.set(c.x, c.y + 2.6, c.z); P.burst(90, at, () => { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * 1.1; return { x: c.x + Math.cos(a) * r, y: c.y + rnd(1.6, 3.4), z: c.z + Math.sin(a) * r, vx: rnd(-0.2, 0.2), vy: rnd(-1.5, 0), vz: rnd(-0.2, 0.2), g: -8, life: rnd(0.6, 1), size: Math.random() < 0.3 ? 0.22 : 0.07, r: 1.02, gr: 1.05, b: 1.12, a: 0.85 }; }); f.wait = 0.5; }
      else if (f.done && !f.hit && f.wait < 0) { f.hit = true; puff(P, tmp.copy(f.p.pos).setY(f.p.pos.y + 0.3), 34, 0.6, 0.5); this.game.audio.whump(0.8); this.level.later(0.5, () => this.game.audio.meow()); f.p.model.dusted = 1; f.p.swatT = 0; this.earn(3, 'Entirely deserved', f.p.pos); }
    } this.fall = this.fall.filter((f) => !f.hit);
  }
}

/** Heavy, and hung so that it falls shut again. The first push is a discovery; after that the cat just leans on it. */
export class Door extends Toy {
  constructor(level) { super(level, 'door'); const k = level.hut; this.k = k; this.pos = k.world(0, 0.75, 2.62); this.a = 0; this.v = 0; this.hold = 0; this.known = false; this.bell = k.doorBell; this.b = 0; this.bv = 0; }
  markers() { return this.known ? [] : [{ pos: this.pos, label: 'A door, with somebody behind it' }]; }
  target(p) { return !this.known && p.pos.distanceTo(this.pos) < 1.7 ? { pos: this.pos, label: 'Push the door', range: 1.7, weight: -0.6, act: () => { p.yaw = Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z); p.swat(); this.push(); } } : null; }
  push() { if (!this.known) { this.known = true; this.game.audio.thud(); this.earn(4, 'Closed doors are for other animals', this.pos); this.wait = 0.35; } this.hold = 4; }
  /** Urs, or the wind, pulls the bell cord. */
  ring(k = 1) { this.bv += 5 * k; }
  update(dt) {
    const p = this.cat, q = this.level.local(this.k, p.pos), z = q.z - 2.53, near = Math.abs(q.x) < 0.75 && Math.abs(z) < 0.95 && q.y < 1.6, going = -Math.sign(z) * (p.vel.x * Math.sin(this.k.yaw) + p.vel.z * Math.cos(this.k.yaw));
    if (near && !p.host && (this.known ? going > 0.5 || Math.abs(z) < 0.4 : p.lunging || going > 6)) this.push(); if (this.known && !this.told && !p.host && this.hold < 0 && Math.abs(q.x) < 1.2 && z > 0.4 && z < 1.6 && q.y < 1.6 && p.speed < 0.4 && (this.stood = (this.stood || 0) + dt) > 0.9) { this.told = true; this.game.hud.hint('Just walk against the door and it opens', 4); } this.hold -= dt; this.wait = (this.wait || 0) - dt; const open = this.hold > 0 && this.wait <= 0; if (open && this.a > -0.1 && !this.moving) { this.moving = true; this.game.audio.creak(); }
    this.a = damp(this.a, open ? -1.85 : 0, open ? 4.2 : 2.6, dt); if (!open && this.moving && this.a > -0.06) { this.moving = false; if (p.pos.distanceTo(this.pos) < 25) this.game.audio.thud(); } this.k.leaf.rotation.y = this.a; this.k.doorCol.on = this.a > -0.5; if (this.bell) { this.bv += (-this.b * 40 - this.bv * 1.3) * dt; this.b += this.bv * dt; (this.bell.group || this.bell).rotation.x = this.b; }
  }
}
