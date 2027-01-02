import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, rng, smooth, wrapAngle, TAU } from '../../core/util.js';
import { moundTop } from '../../core/physics.js';
import { STRAW, STAR, SOFT } from '../../core/particles.js';
import { makeMouse, makeRat, makeButterfly, makeSheep, makeBird, makeFish } from '../../entities/animals.js';
import { hayHeap } from './build.js';
import { PLACES, YARD_Y, riverX, riverW } from './layout.js';
import { Toy } from '../toy.js';

const V = THREE.Vector3, tmp = new V(), tmp2 = new V(), rnd = (a, b) => a + (b - a) * Math.random();
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class Mice extends Toy {
  constructor(level) {
    super(level, 'mice'); this.prize = 7; this.said = 'Caught a mouse (and let it go)'; this.noun = 'mouse'; const b = level.barn;
    this.settle(level, makeMouse, [b.world(2.6, 0, 1.6), b.world(-1.4, 0, -1.2), b.world(-4.6, 0, 2.2), new V(6, 0, -3), new V(-24, 0, 4), new V(19, 0, 12), new V(PLACES.haystacks[0][0] + 3, 0, PLACES.haystacks[0][1] + 1)], (i) => (i < 3 ? 6 : 11));
  }
  settle(level, make, homes, leash) { this.list = homes.map((h, i) => { const m = make(); m.home = h; m.pos = h.clone(); m.yaw = i; m.v = 0; m.state = 'nibble'; m.t = rnd(0, 3); m.tired = 0; m.leash = leash(i); level.scene.add(m.group); return m; }); }
  target(p) {
    let best = null, bd = 3.4;
    for (const m of this.list) { if (m.state === 'caught' || m.state === 'hidden') continue; const d = p.pos.distanceTo(m.pos); if (d < bd) { bd = d; best = m; } }
    return best && { pos: best.pos, label: `Pounce on the ${this.noun}`, range: 3.4, pounce: true, sight: true, weight: 0.7 };
  }
  markers() { return this.list.filter((m) => m.state !== 'hidden').map((m) => ({ pos: m.pos, label: this.noun === 'rat' ? 'Rat' : 'Mouse' })); }
  update(dt) {
    const c = this.cat, ph = this.level.physics;
    for (const m of this.list) {
      m.t -= dt; const d = flat(c.pos, m.pos), dy = Math.abs(c.pos.y - m.pos.y); let want = 0, turn = 9;
      if (m.state === 'caught') {
        m.group.rotation.z = damp(m.group.rotation.z, Math.PI, 14, dt); m.group.position.set(m.pos.x, m.pos.y + 0.13, m.pos.z);
        if (m.t < 0) { m.state = 'flee'; m.t = 3; m.tired = 0; m.immune = 5; this.game.audio.squeak(); } continue;
      }
      if (m.state === 'hidden') { if (m.t < 0 && d > 7) { m.state = 'nibble'; m.pos.copy(m.home); m.group.visible = true; } continue; }
      m.immune = Math.max(0, (m.immune || 0) - dt);
      // Stalking lets you get close, and a pounce from hiding is over before they notice. Running gives you away
      const fear = dy > 1.6 || (c.lunging && c.sneak) ? 0 : c.stalking ? 1.3 : c.speed > 6 ? 5 : c.speed > 0.4 ? 3.4 : 1.6;
      if (m.state !== 'flee' && d < fear) { m.state = 'flee'; m.t = rnd(1.6, 2.8); m.tired = 0; this.game.audio.squeak(); }
      if (m.state === 'flee') {
        m.tired += dt; const away = Math.atan2(m.pos.x - c.pos.x, m.pos.z - c.pos.z), hd = Math.hypot(m.pos.x - m.home.x, m.pos.z - m.home.z), home = Math.atan2(m.home.x - m.pos.x, m.home.z - m.pos.z);
        m.want = away + Math.sin(this.level.time * 5 + m.home.x) * 0.7; if (hd > m.leash) m.want = home + (wrapAngle(away - home) > 0 ? 0.7 : -0.7);
        want = lerp(6.2, 3.4, smooth(1.5, 6, m.tired)); if (m.t < 0) { if (m.immune > 0 && d > 3) { m.state = 'hidden'; m.t = 14; m.group.visible = false; continue; } if (d > 5) m.state = 'nibble'; else m.t = 0.5; }
      } else if (m.state === 'scurry') { want = 1.6; if (m.t < 0) { m.state = 'nibble'; m.t = rnd(1, 4); } }
      else if (m.t < 0) { m.state = 'scurry'; m.t = rnd(0.4, 1.4); m.want = Math.hypot(m.pos.x - m.home.x, m.pos.z - m.home.z) > 2.5 ? Math.atan2(m.home.x - m.pos.x, m.home.z - m.pos.z) : rnd(0, TAU); }
      m.v = damp(m.v, want, 10, dt); if (want) m.yaw = dampAngle(m.yaw, m.want, turn, dt);
      m.pos.x += Math.sin(m.yaw) * m.v * dt; m.pos.z += Math.cos(m.yaw) * m.v * dt;
      if (ph.resolve(m.pos, 0.09, 0.15, 0.1)) m.want = m.yaw + 1.9; m.pos.y = ph.ground(m.pos.x, m.pos.z, m.pos.y + 0.35).y;
      m.group.position.copy(m.pos); m.group.position.y += Math.abs(Math.sin(this.level.time * 22)) * 0.022 * Math.min(1, m.v); m.up = damp(m.up || 0, m.state === 'nibble' ? 1 : 0, 14, dt); m.group.position.y += 0.014 * m.group.scale.y * m.up; m.tail.rotation.x = 0.36 * m.up;
      const sx = Math.sin(m.yaw) * 0.07, sz = Math.cos(m.yaw) * 0.07, at = (k) => clamp(ph.ground(m.pos.x + sx * k, m.pos.z + sz * k, m.pos.y + 0.12).y - m.pos.y, -0.12, 0.12); m.lean = damp(m.lean || 0, Math.atan2(at(1) - at(-1), 0.14), 18, dt); m.group.rotation.set(m.up * (Math.sin(this.level.time * 13 + m.home.x) * 0.03 - 0.35) - m.lean, m.yaw, 0, 'YXZ'); m.tail.rotation.y = Math.sin(this.level.time * 16) * 0.25 * Math.min(1, m.v) + Math.sin(this.level.time * 2) * 0.1;
      if ((c.lunging || c.swatT > 0) && !m.immune && c.front(tmp).distanceTo(tmp2.copy(m.pos).setY(m.pos.y + 0.1)) < 0.62) {
        m.state = 'caught'; m.t = 1.3; m.v = 0; this.game.audio.squeak(); this.game.particles.sparkle(m.pos, 16); this.earn(this.prize, this.said, m.pos);
      }
    }
  }
}

/** The tower's tenants. Bolder than mice, quicker on the turn, and worth more. */
export class Rats extends Mice {
  constructor(level) { super(level); this.list.forEach((m) => level.scene.remove(m.group)); this.id = 'rats'; this.prize = 12; this.said = 'Caught a rat! (It will think twice)'; this.noun = 'rat'; const t = level.tower, F = 5.45; this.settle(level, makeRat, [t.world(1.1, 0.5, 1.0), t.world(-0.4, 0.5, -1.5), t.world(-1.5, 0.5, -0.4), t.world(0.4, F, 1.3), t.world(-1.2, F, -0.6)], () => 1.5); }
  target(p) { return this.level.towerOpen ? super.target(p) : null; }
  markers() { return this.level.towerOpen ? super.markers() : []; }
  update(dt) { const k = flat(this.cat.pos, this.list[0].home) < 40; for (const m of this.list) m.group.visible = k && m.state !== 'hidden'; if (k) super.update(dt); }
}

export class Rope extends Toy {
  exit = 'Let go';
  constructor(level) {
    super(level, 'rope'); this.top = level.barn.world(1.7, 4.26, 0); this.N = 15; this.L = 2.95 / (this.N - 1); this.p = []; this.q = [];
    for (let i = 0; i < this.N; i++) { const v = this.top.clone(); v.y -= i * this.L; v.x += i * 0.012; this.p.push(v); this.q.push(v.clone()); }
    const S = 7; this.S = S; const g = new THREE.BufferGeometry(); this.arr = new Float32Array(this.N * (S + 1) * 3); g.setAttribute('position', new THREE.BufferAttribute(this.arr, 3));
    const uv = [], ix = []; for (let i = 0; i < this.N; i++) for (let j = 0; j <= S; j++) uv.push(j / S * 0.4, i * 0.42); for (let i = 0; i < this.N - 1; i++) for (let j = 0; j < S; j++) { const a = i * (S + 1) + j, b = a + S + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    const mat = level.M.hayIn.clone(); mat.color.set(0xd8b888); this.mesh = new THREE.Mesh(g, mat); this.mesh.castShadow = true; this.mesh.frustumCulled = false; level.scene.add(this.mesh);
    this.knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.05, 0.026, 48, 7), mat); this.knot.castShadow = true; level.scene.add(this.knot);
    const fr = []; for (let i = 0; i < 26; i++) { const a = rnd(0, TAU), s = new THREE.CylinderGeometry(0.004, 0.003, 0.2, 4); s.translate(0, -0.1, 0); const m = new THREE.Mesh(s, mat); m.rotation.set(Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4); m.position.y = -0.03; this.knot.add(m); fr.push(m); }
    this.swing = 0; this.cool = 0; this.grip = this.N - 3; this.regrab = 0;
  }
  get end() { return this.p[this.N - 1]; }
  markers() { return [{ pos: this.p[8], label: 'Hanging rope' }]; }
  target(p) {
    if (this.regrab > 0) return null; const e = this.end, d = p.pos.distanceTo(e);
    if (!p.grounded && d < 1.25) return { pos: e, label: 'Grab the rope', range: 1.3, act: () => this.grab() };
    return d < 1.9 ? { pos: e, label: 'Bat the rope (or jump and grab it)', range: 1.9, act: () => { p.swat(); this.bat(); } } : null;
  }
  bat() { const c = this.cat, k = 0.16; for (let i = this.N - 6; i < this.N; i++) { const f = (i - this.N + 7) / 6; this.q[i].x -= Math.sin(c.yaw) * k * f; this.q[i].z -= Math.cos(c.yaw) * k * f; } this.game.audio.creak(); if (this.cool <= 0) { this.cool = 0.8; this.earn(2, 'Batted the rope', this.end); } }
  grab() { const c = this.cat, g = this.p[this.grip]; for (let i = 1; i < this.N; i++) { const f = i / this.N; this.q[i].x -= c.vel.x * 0.016 * f; this.q[i].z -= c.vel.z * 0.016 * f; } this.from = c.pos.clone(); this.blend = 0; c.attach(this); this.game.audio.creak(); this.earn(3, 'Hanging on!', g); this.game.hud.hint('Swing with W A S D. Press Space to leap off.', 4); this.swing = 0; }
  control(dt, p, input, mv) {
    const g = this.p[this.grip], vx = (g.x - this.q[this.grip].x) / Math.max(dt, 0.004), vz = (g.z - this.q[this.grip].z) / Math.max(dt, 0.004);
    for (let i = 5; i < this.N; i++) { this.q[i].x -= mv.x * mv.mag * dt * dt * 7.5; this.q[i].z -= mv.z * mv.mag * dt * dt * 7.5; }
    this.blend = Math.min(1, this.blend + dt * 7); tmp.set(g.x, g.y - 0.92, g.z); p.pos.lerpVectors(this.from, tmp, smooth(0, 1, this.blend)); p.pose = 'hang'; p.pos.x -= Math.sin(p.yaw) * 0.12; p.pos.z -= Math.cos(p.yaw) * 0.12;
    if (mv.mag > 0.1) p.yaw = dampAngle(p.yaw, Math.atan2(mv.x, mv.z), 2.5, dt);
    const sp = Math.hypot(vx, vz); this.swing += sp * dt; if (this.swing > 3.2) { this.swing = 0; this.game.audio.creak(); this.earn(2, 'Swinging!', g); }
    if (input.hit('jump')) { this.regrab = 0.7; p.vel.set(clamp(vx * 1.25, -7, 7), 5.4, clamp(vz * 1.25, -7, 7)); this.game.audio.jump(); return false; }
    if (input.hit('stalk')) { this.regrab = 0.7; p.vel.set(vx, 0, vz); return false; }
    return true;
  }
  update(dt) {
    this.cool -= dt; this.regrab -= dt; const h = Math.min(dt, 1 / 40), c = this.cat, held = c.host === this;
    for (let i = 1; i < this.N; i++) { const p = this.p[i], q = this.q[i], x = p.x, y = p.y, z = p.z, k = held ? 0.9985 : 0.994; p.x += (p.x - q.x) * k; p.y += (p.y - q.y) * k - 9.8 * h * h; p.z += (p.z - q.z) * k; q.set(x, y, z);
      if (!held) { const dx = p.x - c.pos.x, dz = p.z - c.pos.z, d = Math.hypot(dx, dz); if (d < 0.2 && p.y > c.pos.y && p.y < c.pos.y + 0.55) { p.x += (dx / (d || 1)) * (0.2 - d) * 0.5; p.z += (dz / (d || 1)) * (0.2 - d) * 0.5; } } }
    for (let it = 0; it < 14; it++) { this.p[0].copy(this.top); for (let i = 1; i < this.N; i++) { const a = this.p[i - 1], b = this.p[i]; tmp.subVectors(b, a); const l = tmp.length() || 1e-4, e = (l - this.L) / l; if (i === 1) b.addScaledVector(tmp, -e); else { const w = held && i - 1 === this.grip ? 0.15 : 0.5; a.addScaledVector(tmp, e * w); b.addScaledVector(tmp, -e * (1 - w)); } } } this.p[0].copy(this.top);
    const S = this.S, n1 = tmp, n2 = tmp2, dir = new V();
    for (let i = 0; i < this.N; i++) { dir.subVectors(this.p[Math.min(this.N - 1, i + 1)], this.p[Math.max(0, i - 1)]).normalize(); n1.set(0, 0, 1).cross(dir).normalize(); n2.crossVectors(dir, n1); for (let j = 0; j <= S; j++) { const a = (j / S) * TAU, r = 0.021, k = (i * (S + 1) + j) * 3; this.arr[k] = this.p[i].x + (n1.x * Math.cos(a) + n2.x * Math.sin(a)) * r; this.arr[k + 1] = this.p[i].y + (n1.y * Math.cos(a) + n2.y * Math.sin(a)) * r; this.arr[k + 2] = this.p[i].z + (n1.z * Math.cos(a) + n2.z * Math.sin(a)) * r; } }
    this.mesh.geometry.attributes.position.needsUpdate = true; this.mesh.geometry.computeVertexNormals(); this.knot.position.copy(this.end); this.knot.quaternion.setFromUnitVectors(new V(0, -1, 0), dir);
  }
}

export class Hay extends Toy {
  constructor(level) {
    super(level, 'hay'); const b = level.barn.world(4.1, 0, -1.9), M = level.M;
    this.heaps = [hayHeap(level, M, { x: b.x, z: b.z, r: 2.15, h: 1.25, y: YARD_Y, indoor: true }), ...PLACES.haystacks.map(([x, z], i) => hayHeap(level, M, { x, z, r: 1.9 - i * 0.15, h: 2.5 - i * 0.25, y: level.heightAt(x, z) - 0.15 }))];
    this.heaps.forEach((h) => { h.sq = 0; }); this.cool = 0; this.roll = 0;
  }
  markers() { return this.heaps.map((h) => ({ pos: tmp.set(h.x, h.y + h.h, h.z).clone(), label: 'Pile of hay' })); }
  on() { const c = this.cat; return this.heaps.find((h) => Math.hypot(c.pos.x - h.x, c.pos.z - h.z) < h.r * 0.95 && c.pos.y < h.y + h.h + 0.3 && c.pos.y > h.y - 0.3); }
  target(p) { const h = p.grounded && this.on(); return h ? { pos: p.pos, label: 'Romp in the hay', range: 1, weight: 1.2, act: () => this.romp(h) } : null; }
  romp(h) { if (this.cool > 0) return; this.cool = 0.5; h.sq = 1; const c = this.cat; c.swat(); c.model.squash = 0.8; c.happy = 2; this.game.audio.rustle(0.4); this.game.particles.straw(c.pos, 34, 0.8, 0.4); this.earn(2, 'Romped in the hay', c.pos); }
  update(dt) {
    const c = this.cat, L = c.lastLanding; this.cool -= dt;
    if (L) for (const h of this.heaps) if (L.col === h.col && L.v > 5) {
      h.sq = Math.min(1.6, L.v / 7); this.game.audio.rustle(0.6); this.game.particles.straw(c.pos, 60 + L.v * 6, 0.6 + L.v / 12, 0.5); c.happy = 2.5; c.model.squash = 1;
      if (this.cool <= 0) { this.cool = 0.8; L.drop > 2.4 ? this.earn(6, 'Leap of faith!', c.pos) : this.earn(3, 'Dived into the hay', c.pos); }
    }
    const on = c.grounded && this.on(); if (on && c.speed > 2 && Math.random() < dt * 14) { this.game.particles.straw(c.pos, 2, 0.4, 0.2); if (Math.random() < 0.3) this.game.audio.rustle(0.08); }
    for (const h of this.heaps) { h.sq = damp(h.sq, 0, 4, dt); const w = h.sq * Math.sin(h.sq * 9) * 0.09; h.mesh.scale.set(1 + w * 0.4, 1 - Math.abs(w) - h.sq * 0.05, 1 + w * 0.4); }
  }
}

export class Butterflies extends Toy {
  constructor(level) {
    super(level, 'butterflies'); this.list = []; const m = PLACES.meadow, f = PLACES.fairyTree;
    for (let i = 0; i < 13; i++) { const b = makeButterfly(i), [cx, cz, r] = i < 8 ? [m.x, m.z, 10] : i < 11 ? [f.x, f.z, 5] : [12, 9, 5]; Object.assign(b, { cx, cz, r, pos: new V(cx + rnd(-r, r), 0, cz + rnd(-r, r)), vel: new V(), ph: rnd(0, 9), state: 'fly', t: rnd(2, 8), goal: new V() }); b.pos.y = level.heightAt(b.pos.x, b.pos.z) + 1; this.#goal(b); level.scene.add(b.group); this.list.push(b); }
  }
  #goal(b) { const a = rnd(0, TAU), r = Math.sqrt(Math.random()) * b.r; b.goal.set(b.cx + Math.cos(a) * r, 0, b.cz + Math.sin(a) * r); b.goal.y = this.level.heightAt(b.goal.x, b.goal.z) + rnd(0.45, 1.5); }
  markers() { return this.list.map((b) => ({ pos: b.pos, label: 'Butterfly' })); }
  target(p) { let best = null, bd = 3.4; for (const b of this.list) if (b.state === 'fly') { const d = p.pos.distanceTo(b.pos); if (d < bd) { bd = d; best = b; } } return best && { pos: best.pos, label: 'Leap at the butterfly', range: 3.4, pounce: true }; }
  update(dt) {
    const c = this.cat, t = this.level.time;
    for (const b of this.list) {
      b.t -= dt;
      if (b.state === 'nose') { c.model.noseWorld(b.pos); b.group.position.copy(b.pos); b.group.position.y += 0.012; b.group.rotation.set(0, c.yaw + Math.PI, 0); b.flap(0.7 + Math.sin(t * 3) * 0.5); if (b.t < 0 || c.speed > 6) { b.state = 'fly'; b.shy = 5; b.vel.set(rnd(-1, 1), 2, rnd(-1, 1)); this.#goal(b); } continue; }
      b.shy = Math.max(0, (b.shy || 0) - dt); if (b.pos.distanceTo(b.goal) < 0.4 || b.t < 0) { this.#goal(b); b.t = rnd(2, 6); }
      const d = b.pos.distanceTo(c.pos); tmp.subVectors(b.goal, b.pos).normalize().multiplyScalar(1.5); if (d < 1.6 && c.speed > 2) tmp.add(tmp2.subVectors(b.pos, c.pos).setY(0.8).normalize().multiplyScalar(1.6));
      b.vel.lerp(tmp, 1 - Math.exp(-2.5 * dt)); b.pos.addScaledVector(b.vel, dt); const fl = Math.sin(t * 19 + b.ph); b.pos.y += fl * 0.5 * dt + Math.sin(t * 3 + b.ph) * 0.3 * dt; b.pos.y = Math.max(b.pos.y, this.level.heightAt(b.pos.x, b.pos.z) + 0.25);
      b.group.position.copy(b.pos); b.group.rotation.set(-0.25, dampAngle(b.group.rotation.y, Math.atan2(b.vel.x, b.vel.z), 5, dt), Math.sin(t * 2 + b.ph) * 0.2); b.flap(0.25 + fl * 0.95);
      if ((c.lunging || c.swatT > 0 || !c.grounded) && !b.shy && c.front(tmp, 0.25).distanceTo(b.pos) < 0.72 && !this.list.some((o) => o.state === 'nose')) { b.state = 'nose'; b.t = 3.2; c.happy = 3; this.game.particles.sparkle(b.pos, 20, [1.6, 1.4, 2.6]); this.earn(5, 'A butterfly landed on your nose', b.pos); this.game.audio.trill(); }
    }
  }
}

export class Yarn extends Toy {
  constructor(level) {
    super(level, 'yarn'); this.r = 0.17; this.home = level.cottage.world(2.4, 0.2, 5.0); this.pos = this.home.clone(); this.vel = new V(); this.roll = 0; this.idle = 0; this.cool = 0;
    const mat = new THREE.MeshStandardMaterial({ color: 0xc92f55, roughness: 1 }), g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.SphereGeometry(this.r * 0.95, 20, 14), new THREE.MeshStandardMaterial({ color: 0x8f1d3a, roughness: 1 })));
    const R = rng(5); for (let i = 0; i < 34; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(this.r * R.range(0.94, 0.99), 0.0085, 5, 30), mat); t.rotation.set(R() * TAU, R() * TAU, 0); g.add(t); } g.traverse((o) => { o.castShadow = true; }); this.ball = g; level.scene.add(g);
    this.M = 700; this.trail = []; this.tp = new Float32Array(this.M * 6); this.tg = new THREE.BufferGeometry(); this.tg.setAttribute('position', new THREE.BufferAttribute(this.tp, 3)); const n = new Float32Array(this.M * 6); for (let i = 1; i < n.length; i += 3) n[i] = 1; this.tg.setAttribute('normal', new THREE.BufferAttribute(n, 3));
    const ix = []; for (let i = 0; i < this.M - 1; i++) { const a = i * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } this.tg.setIndex(ix); this.tg.setDrawRange(0, 0); const line = new THREE.Mesh(this.tg, new THREE.MeshStandardMaterial({ color: 0xc92f55, roughness: 1, side: THREE.DoubleSide })); line.frustumCulled = false; line.receiveShadow = true; level.scene.add(line);
  }
  markers() { return [{ pos: this.pos, label: 'Ball of yarn' }]; }
  target(p) { const d = p.pos.distanceTo(this.pos); return d < 1.3 ? { pos: this.pos, label: 'Bat the yarn', range: 1.3, act: () => { p.swat(); const a = Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z); this.vel.set(Math.sin(a) * 7.5, 2.4, Math.cos(a) * 7.5); this.game.audio.thud(); } } : null; }
  update(dt) {
    const c = this.cat, ph = this.level.physics, p = this.pos, v = this.vel, d = flat(c.pos, p), R = this.r + 0.22;
    if (d < R && Math.abs(c.pos.y - p.y) < 0.5) { const nx = (p.x - c.pos.x) / (d || 1), nz = (p.z - c.pos.z) / (d || 1), push = Math.max(1.5, c.speed * 1.35); p.x = c.pos.x + nx * R; p.z = c.pos.z + nz * R; const along = v.x * nx + v.z * nz; if (along < push) { v.x += nx * (push - along); v.z += nz * (push - along); } if (c.speed > 5) v.y = Math.max(v.y, 1.4); }
    v.y -= 15 * dt; p.addScaledVector(v, dt); const ox = p.x, oz = p.z; if (ph.resolve(p, this.r, this.r * 2, 0.06)) { const nx = p.x - ox, nz = p.z - oz, l = Math.hypot(nx, nz) || 1, k = (v.x * nx + v.z * nz) / l; if (k < 0) { v.x -= (1.6 * k * nx) / l; v.z -= (1.6 * k * nz) / l; } }
    const g = ph.ground(p.x, p.z, p.y + 0.12, 0).y; let on = false; if (p.y - this.r <= g) { p.y = g + this.r; if (v.y < 0) v.y = v.y < -1.5 ? -v.y * 0.42 : 0; on = true; }
    if (on) { const e = 0.3, sx = (this.level.heightAt(p.x - e, p.z) - this.level.heightAt(p.x + e, p.z)) / (2 * e), sz = (this.level.heightAt(p.x, p.z - e) - this.level.heightAt(p.x, p.z + e)) / (2 * e); if (Math.hypot(sx, sz) > 0.1) { v.x += sx * 5 * dt; v.z += sz * 5 * dt; } const k = Math.exp(-0.75 * dt); v.x *= k; v.z *= k; }
    const sp = Math.hypot(v.x, v.z); if (sp > 0.02) { tmp.set(v.z / sp, 0, -v.x / sp); this.ball.rotateOnWorldAxis(tmp, (sp * dt) / this.r); }
    this.ball.position.copy(p); if (sp > 0.5 && d < 6) { this.roll += sp * dt; if (this.roll > 9) { this.roll = 0; this.earn(2, 'Chased the yarn', p); } }
    const L = this.trail[this.trail.length - 1]; if (!L || flat(L, p) > 0.2) { this.trail.push(new V(p.x + Math.sin(this.level.time * 7) * 0.02, g + 0.02, p.z)); if (this.trail.length > this.M) this.trail.shift(); this.#draw(); }
    this.idle = d > 14 && sp < 0.3 ? this.idle + dt : 0; if (p.y < -0.05 || this.idle > 30) { if (p.y < 0) this.game.audio.splash(); this.#reset(); }
  }
  #draw() { const T = this.trail, w = 0.009; for (let i = 0; i < T.length; i++) { const a = T[Math.max(0, i - 1)], b = T[Math.min(T.length - 1, i + 1)], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, k = i * 6; this.tp[k] = T[i].x - (dz / l) * w; this.tp[k + 1] = T[i].y; this.tp[k + 2] = T[i].z + (dx / l) * w; this.tp[k + 3] = T[i].x + (dz / l) * w; this.tp[k + 4] = T[i].y; this.tp[k + 5] = T[i].z - (dx / l) * w; } this.tg.attributes.position.needsUpdate = true; this.tg.setDrawRange(0, Math.max(0, T.length - 1) * 6); }
  #reset() { this.pos.copy(this.home); this.vel.set(0, 0, 0); this.trail.length = 0; this.idle = 0; this.tg.setDrawRange(0, 0); }
}

export class Sheep extends Toy {
  exit = 'Hop off';
  constructor(level) {
    super(level, 'sheep'); this.home = PLACES.sheep; this.list = []; level.flock = this;
    for (let i = 0; i < 8; i++) { const s = makeSheep(i === 3); Object.assign(s, { pos: new V(this.home.x + rnd(-13, 13), 0, this.home.z + rnd(-13, 13)), yaw: rnd(0, TAU), v: 0, want: 0, state: 'graze', t: rnd(2, 9) }); s.k = 1; level.scene.add(s.group); this.list.push(s); }
  }
  markers() { return this.list.map((s) => ({ pos: s.pos, label: 'Sheep' })); }
  control(dt, p, input, mv) {
    const s = this.rider; this.rideT += dt; s.v = damp(s.v, 4.6 + Math.sin(this.rideT * 1.7) * 1.2, 2, dt); if (mv.mag > 0.1) s.want = dampAngle(s.want, Math.atan2(mv.x, mv.z), 2, dt); else s.want += Math.sin(this.rideT * 1.3) * dt * 1.4;
    p.pos.set(s.pos.x, s.pos.y + 0.88 * s.k + Math.abs(Math.sin(s.phase * TAU)) * 0.05, s.pos.z); p.yaw = dampAngle(p.yaw, s.yaw, 12, dt); p.pose = 'stalk'; p.hostSpeed = 0; p.happy = 1;
    if (this.rideT - this.paid > 1.4) { this.paid = this.rideT; this.earn(3, 'Riding a sheep!', p.pos); }
    if (input.hit('jump') || this.rideT > 9) { if (this.rideT > 9) this.game.award('sheep'); s.state = 'flee'; s.t = 2.5; this.rider = null; this.rest = 1; p.vel.set(Math.sin(s.yaw) * 4, 6.5, Math.cos(s.yaw) * 4); this.game.audio.baa(); return false; }
    return true;
  }
  update(dt) {
    const c = this.cat, ph = this.level.physics; this.rest = Math.max(0, (this.rest || 0) - dt); if (this.game.input.hit('meow')) this.called = this.level.time;
    for (const s of this.list) {
      s.t -= dt; const d = flat(c.pos, s.pos); let v = 0;
      if (this.rider === s) v = s.v; else {
        if (d < 2.4 && c.speed > 6 && c.grounded && s.state !== 'flee') { s.state = 'flee'; s.t = rnd(1.5, 3); if (Math.random() < 0.6) this.game.audio.baa(); }
        if (this.herd?.step(s, dt)) v = s.go; /* Kevin is at work, see herd.js */ else if (s.state === 'flee') { v = 3.6; s.want = Math.atan2(s.pos.x - c.pos.x, s.pos.z - c.pos.z); if (s.t < 0) { s.state = 'graze'; s.t = rnd(2, 6); } }
        else if (s.state === 'walk') { v = 0.75; if (s.t < 0) { s.state = 'graze'; s.t = rnd(4, 12); } } else if (s.t < 0) { s.state = 'walk'; s.t = rnd(1.5, 4); s.want = rnd(0, TAU); if (d < 30 && Math.random() < 0.3) this.game.audio.baa(); }
        // Land on a woolly back to ride it
        if (!c.host && !c.grounded && c.vel.y < 0 && !this.rest && d < 0.5 * s.k + 0.12 && c.pos.y < s.pos.y + 1.1 * s.k && c.pos.y > s.pos.y + 0.55 * s.k) { this.rider = s; this.rideT = 0; this.paid = 0; s.want = s.yaw; c.attach(this); this.game.audio.baa(); this.game.hud.hint('Steer with W A S D. Press Space to hop off.', 4); this.earn(3, 'Giddy up!', s.pos); }
        else if (!c.host && d < 0.5 && c.pos.y < s.pos.y + 0.6 && d > 0) { c.pos.x += ((c.pos.x - s.pos.x) / d) * (0.5 - d); c.pos.z += ((c.pos.z - s.pos.z) / d) * (0.5 - d); }
      }
      const hd = Math.hypot(s.pos.x - this.home.x, s.pos.z - this.home.z); if (hd > 20) s.want = Math.atan2(this.home.x - s.pos.x, this.home.z - s.pos.z);
      for (const o of this.list) if (o !== s) { const q = flat(o.pos, s.pos); if (q < 0.95 && q > 0) { s.pos.x += ((s.pos.x - o.pos.x) / q) * (0.95 - q) * 0.5; s.pos.z += ((s.pos.z - o.pos.z) / q) * (0.95 - q) * 0.5; } }
      if (this.rider !== s) s.v = damp(s.v, v, 4, dt); if (s.v > 0.1) s.yaw = dampAngle(s.yaw, s.want, 3.2, dt); s.pos.x += Math.sin(s.yaw) * s.v * dt; s.pos.z += Math.cos(s.yaw) * s.v * dt; if (ph.resolve(s.pos, 0.4, 1, 0.3)) s.want += 2 * dt * 6; s.pos.y = this.level.heightAt(s.pos.x, s.pos.z);
      s.group.position.copy(s.pos); s.group.rotation.set(-Math.atan2(this.level.heightAt(s.pos.x + Math.sin(s.yaw) * 0.4, s.pos.z + Math.cos(s.yaw) * 0.4) - this.level.heightAt(s.pos.x - Math.sin(s.yaw) * 0.4, s.pos.z - Math.cos(s.yaw) * 0.4), 0.8), s.yaw, 0, 'YXZ'); s.animate(dt, s.v, s.state === 'graze' && this.rider !== s && (this.herd ? s.eats : d > 3));
    }
  }
  target(p) { if (p.host) return null; let best = null, bd = 2.6; for (const s of this.list) { const d = p.pos.distanceTo(s.pos); if (d < bd && d > 0.6) { bd = d; best = s; } } return best && !this.rest ? { pos: tmp2.set(best.pos.x, best.pos.y + 1.05 * best.k, best.pos.z).clone(), track: best, label: 'Leap onto the sheep', range: 2.6, pounce: true, weight: 0.6 } : null; }
}

export class Fish extends Toy {
  constructor(level) {
    super(level, 'fish'); this.list = level.stones.slice(1, 7).map((s, i) => { const f = makeFish(); Object.assign(f, { cx: s.x + 0.5, cz: s.z, a: rnd(0, TAU), dir: i % 2 ? 1 : -1, r: rnd(1.05, 1.35), state: 'swim', t: rnd(2, 7), pos: new V() }); level.scene.add(f.group); return f; }); this.cool = 0;
  }
  markers() { return this.list.slice(0, 3).map((f) => ({ pos: f.pos, label: 'Fish' })); }
  target(p) { if (p.pos.y > 1.6) return null; let best = null, bd = 1.55; for (const f of this.list) if (f.state !== 'gone') { const d = flat(p.pos, f.pos); if (d < bd) { bd = d; best = f; } } return best && { pos: best.pos, label: 'Swipe at the fish', range: 1.55, act: () => this.swipe(best) }; }
  swipe(f) { const p = this.cat; p.yaw = Math.atan2(f.pos.x - p.pos.x, f.pos.z - p.pos.z); p.swat(); if (this.cool > 0) return; this.cool = 0.7; tmp.set(f.pos.x, 0.05, f.pos.z); this.game.audio.splash(); this.game.particles.splash(tmp, 45); this.level.water.ripple(f.pos.x, f.pos.z, 1.6); f.state = 'leap'; f.t = 0; f.big = 1.5; f.hit = true; this.earn(5, 'Splashed a fish', tmp); }
  update(dt) {
    this.cool -= dt; const near = flat(this.cat.pos, this.level.stones[3]) < 40;
    for (const f of this.list) {
      if (f.state === 'gone') { f.t -= dt; f.group.visible = false; if (f.t < 0) { f.state = 'swim'; f.t = rnd(3, 8); f.group.visible = true; } continue; }
      const sp = f.hit ? 2 : 0.8; f.a += (f.dir * dt * sp) / f.r; const x = f.cx + Math.cos(f.a) * f.r, z = f.cz + Math.sin(f.a) * f.r; let y = -0.13, pitch = 0;
      if (f.state === 'leap') { f.t += dt; const u = f.t / 0.9; y = Math.sin(u * Math.PI) * 0.75 * (f.big || 1) - 0.15; pitch = -Math.cos(u * Math.PI) * 1.0; if (u >= 1) { this.level.water.ripple(x, z, 1); if (near) { this.game.particles.splash(tmp.set(x, 0.05, z), 16); if (flat(this.cat.pos, tmp) < 12) this.game.audio.splash(); } f.state = f.hit ? 'gone' : 'swim'; f.t = f.hit ? 6 : rnd(3, 9); f.hit = false; f.big = 1; } }
      else { f.t -= dt; if (f.t < 0) { f.state = 'leap'; f.t = 0; this.level.water.ripple(x, z, 0.8); } }
      f.pos.set(x, Math.max(y, 0), z); f.group.position.set(x, y, z); f.group.rotation.set(pitch, Math.atan2(-Math.sin(f.a) * f.dir, Math.cos(f.a) * f.dir), 0, 'YXZ'); f.bones.tail.rotation.y = Math.sin(this.level.time * 11 + f.cx) * 0.45;
    }
  }
}

export class Pots extends Toy {
  constructor(level) {
    super(level, 'pots'); const c = level.cottage; this.list = []; this.shards = [];
    const pts = [[0, 0], [0.085, 0], [0.12, 0.17], [0.135, 0.17], [0.135, 0.205], [0.115, 0.205], [0.1, 0.17], [0, 0.17]].map((p) => new THREE.Vector2(...p)), geo = new THREE.LatheGeometry(pts, 18), hues = [0xe0457b, 0xf3c623, 0xffffff, 0x7a56c8, 0xe8542f];
    for (let i = 0; i < 7; i++) {
      const w = i < 5 ? c.world(2.3 + i * 0.9, 0.91, 7.1) : c.world(i === 5 ? -3.4 : 3.5, 1.0, 2.9), g = new THREE.Group(), pot = new THREE.Mesh(geo, level.M.clay); g.add(pot);
      for (let k = 0; k < 9; k++) { const a = rnd(0, TAU), r = rnd(0, 0.09), h = rnd(0.1, 0.22), st = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.005, h, 4), level.green); st.position.set(Math.cos(a) * r, 0.17 + h / 2, Math.sin(a) * r); g.add(st); const f = new THREE.Mesh(level.petal, level.petalMats[hues.indexOf(hues[i % 5])] || level.petalMats[0]); f.position.set(Math.cos(a) * r, 0.17 + h, Math.sin(a) * r); f.rotation.set(rnd(-0.5, 0.5), a, rnd(-0.5, 0.5)); g.add(f); }
      g.traverse((o) => { o.castShadow = true; }); g.position.copy(w); level.scene.add(g); this.list.push({ g, pos: w, vel: new V(), spin: new V(), state: 'up', wob: 0 });
    }
    this.sg = new THREE.TetrahedronGeometry(0.05); this.sg.scale(1, 0.4, 1);
  }
  markers() { return this.list.filter((p) => p.state === 'up').map((p) => ({ pos: p.pos, label: 'Flowerpot' })); }
  target(p) { let best = null, bd = 1.2; for (const o of this.list) if (o.state === 'up') { const d = p.pos.distanceTo(o.pos); if (d < bd) { bd = d; best = o; } } return best && { pos: best.pos, label: 'Nudge the flowerpot', range: 1, act: () => this.push(best) }; }
  push(o) { const p = this.cat, a = Math.atan2(o.pos.x - p.pos.x, o.pos.z - p.pos.z); p.yaw = a; p.swat(); o.state = 'fall'; const n = this.level.cottage, s = Math.sin(n.yaw), c = Math.cos(n.yaw), side = Math.sin(a) * s + Math.cos(a) * c >= 0 ? 1 : -1; o.vel.set(s * side * 1.6 + Math.sin(a) * 0.4, 1.0, c * side * 1.6 + Math.cos(a) * 0.4); o.spin.set(rnd(3, 6) * side, 0, rnd(-2, 2)); this.game.audio.thud(); }
  update(dt) {
    const c = this.cat;
    for (const o of this.list) {
      if (o.state === 'up') { if (c.speed > 1 && c.pos.distanceTo(o.pos) < 0.33) this.push(o); continue; } if (o.state !== 'fall') continue;
      o.vel.y -= 14 * dt; o.pos.addScaledVector(o.vel, dt); o.g.position.copy(o.pos); o.g.rotation.x += o.spin.x * dt; o.g.rotation.z += o.spin.z * dt; const g = this.level.heightAt(o.pos.x, o.pos.z);
      if (o.pos.y < g + 0.06) { o.state = 'broken'; this.level.scene.remove(o.g); this.game.audio.smash(); this.game.particles.dust(o.pos, 14, [0.25, 0.16, 0.1]); for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(this.sg, this.level.M.clay); m.position.copy(o.pos).add(tmp.set(rnd(-0.1, 0.1), 0.05, rnd(-0.1, 0.1))); m.castShadow = true; this.level.scene.add(m); this.shards.push({ m, v: new V(rnd(-2, 2), rnd(1, 3), rnd(-2, 2)), t: 2 }); } this.earn(3, 'Oops, it just fell.', o.pos); }
    }
    for (const s of this.shards) if (s.t > 0) { s.t -= dt; s.v.y -= 14 * dt; s.m.position.addScaledVector(s.v, dt); s.m.rotation.x += s.v.x * dt * 5; s.m.rotation.z += s.v.z * dt * 5; const g = this.level.heightAt(s.m.position.x, s.m.position.z) + 0.025; if (s.m.position.y < g) { s.m.position.y = g; s.v.y *= -0.3; s.v.x *= 0.6; s.v.z *= 0.6; } }
  }
}

export class Scratch extends Toy {
  exit = 'Stop';
  constructor(level) { super(level, 'scratch'); const b = level.barn, f = PLACES.fairyTree; this.posts = [[b.world(-3, 0, 3.9), 0.12], [b.world(-3, 0, 0.9), 0.12], [new V(f.x, level.heightAt(f.x, f.z), f.z), 0.32], [new V(27, level.heightAt(27, 10.5), 10.5), 0.44], [new V(-25, level.heightAt(-25, 9.5), 9.5), 0.38]]; }
  markers() { return this.posts.map(([p]) => ({ pos: tmp.copy(p).setY(p.y + 0.6).clone(), label: 'Good for scratching' })); }
  target(p) { if (!p.grounded) return null; for (const [pos, r] of this.posts) { const d = flat(p.pos, pos); if (d < r + 0.62 && Math.abs(p.pos.y - pos.y) < 0.6) return { pos: tmp2.copy(pos).setY(p.pos.y).clone(), label: 'Scratch', range: 1.2, act: () => this.start(pos, r) }; } return null; }
  start(pos, r) { const p = this.cat; this.t = 0; this.n = 0; this.at = pos; p.yaw = Math.atan2(pos.x - p.pos.x, pos.z - p.pos.z); p.attach(this); const d = r + 0.4; p.pos.x = pos.x - Math.sin(p.yaw) * d; p.pos.z = pos.z - Math.cos(p.yaw) * d; }
  control(dt, p, input, mv) {
    this.t += dt; p.pose = 'scratch'; p.grounded = true; p.happy = 1; if (this.t > (this.n + 1) * 0.42) { this.n++; this.game.audio.scratch(); this.game.particles.dust(tmp.set(p.pos.x + Math.sin(p.yaw) * 0.35, p.pos.y + 0.6, p.pos.z + Math.cos(p.yaw) * 0.35), 3, [0.4, 0.3, 0.2]); if (this.n % 3 === 0) this.earn(2, 'A very good scratch', p.pos); }
    if (input.hit('jump') || (mv.mag > 0.3 && this.t > 0.3) || this.n > 9) { p.vel.set(0, 0, 0); return false; } return true;
  }
}

export class Box extends Toy {
  constructor(level) {
    super(level, 'box'); this.x = -5.5; this.z = 8.4; this.yaw = 0.5; const y = level.heightAt(this.x, this.z); this.y = y; const g = new THREE.Group(), M = level.M.card, w = 0.86, d = 0.74, h = 0.36, t = 0.018;
    const add = (a, b, c, x, yy, z, rx = 0, rz = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), M); m.position.set(x, yy, z); m.rotation.set(rx, 0, rz); m.castShadow = m.receiveShadow = true; g.add(m); };
    add(w, 0.02, d, 0, 0.02, 0); add(w, h, t, 0, h / 2, d / 2); add(w, h, t, 0, h / 2, -d / 2); add(t, h, d, w / 2, h / 2, 0); add(t, h, d, -w / 2, h / 2, 0); add(w, t, 0.26, 0, h - 0.04, d / 2 + 0.11, 0.7); add(w, t, 0.26, 0, h - 0.04, -d / 2 - 0.11, -0.7); add(0.26, t, d, w / 2 + 0.11, h - 0.05, 0, 0, -0.8); add(0.26, t, d, -w / 2 - 0.11, h - 0.05, 0, 0, 0.8);
    g.position.set(this.x, y, this.z); g.rotation.y = this.yaw; level.scene.add(g); this.g = g; this.t = 0; this.paid = 0;
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw); for (const [lx, lz, hx, hz] of [[0, d / 2, w / 2, 0.03], [0, -d / 2, w / 2, 0.03], [w / 2, 0, 0.03, d / 2], [-w / 2, 0, 0.03, d / 2]]) level.physics.addBox({ x: this.x + lx * c + lz * s, z: this.z - lx * s + lz * c, hx, hz, yaw: this.yaw, top: y + h, bottom: y, tag: 'nocam' });
  }
  markers() { return [{ pos: new V(this.x, this.y + 0.4, this.z), label: 'Cardboard box' }]; }
  target(p) { const d = Math.hypot(p.pos.x - this.x, p.pos.z - this.z); return p.grounded && d > 0.45 && d < 2.6 ? { pos: new V(this.x, this.y + 0.5, this.z), label: 'Hop in the box', range: 2.6, pounce: true, weight: 0.8 } : null; }
  update(dt) { const c = this.cat, inside = c.grounded && !c.host && Math.hypot(c.pos.x - this.x, c.pos.z - this.z) < 0.36 && c.pos.y < this.y + 0.2; if (inside && c.speed < 0.6) { this.t += dt; c.pose = this.t > 3.2 ? 'loaf' : 'sit'; c.idle = Math.max(c.idle, 4.6); c.happy = 0.5; if (this.t > 0.9 && this.t - dt <= 0.9) { this.game.audio.trill(); this.earn(8, 'If I fits, I sits', c.pos); } } else if (!inside) this.t = 0; /* the sides are too high to walk over */ if (inside && !this.told && Math.hypot(this.game.input.move.x, this.game.input.move.y) > 0.4 && (this.push = (this.push || 0) + dt) > 0.7) { this.told = true; this.game.hud.hint('Space to hop out', 3.5); } }
}

export class Nap extends Toy {
  constructor(level) { super(level, 'nap'); this.pos = level.cottage.world(-1.35, 0.6, 3.12); this.asleep = 0; }
  markers() { return [{ pos: this.pos, label: 'Sunny cushion' }]; }
  target(p) { return !p.host && p.pos.distanceTo(this.pos) < 1.5 ? { pos: this.pos, label: 'Nap in the sun', range: 1.5, act: () => { this.t = 0; this.n = 0; this.from = p.pos.clone(); p.attach(this); this.game.hud.hint('Purring. Move to wake up.', 3); } } : null; }
  control(dt, p, input, mv) {
    this.t += dt; const u = smooth(0, 0.6, this.t); p.pos.lerpVectors(this.from, this.pos, u); p.pos.y += Math.sin(u * Math.PI) * 0.25; p.yaw = dampAngle(p.yaw, this.level.cottage.yaw + 0.9, 4, dt); p.pose = this.t < 0.6 ? 'rise' : this.t < 1.6 ? 'loaf' : 'sleep'; p.model.purr = this.t > 1.5 ? 1 : 0; this.asleep = p.model.purr;
    if (Math.floor(this.t / 1.5) > this.n + 0 && this.t > 2.5) { this.n = Math.floor(this.t / 1.5); this.earn(2, 'Zzz...', p.pos); this.game.particles.sparkle(tmp.copy(p.pos).setY(p.pos.y + 0.4), 3, [1.4, 1.5, 2.2], 0.3); }
    if (this.t > 1 && (mv.mag > 0.3 || input.hit('jump') || input.hit('act'))) { p.vel.set(0, 2.5, 0); return false; } return true;
  }
  released(p) { p.model.purr = 0; this.asleep = 0; }
}

export class Crows extends Toy {
  constructor(level) {
    super(level, 'crows'); const P = PLACES.plough; this.P = P; this.list = []; this.state = 'ground'; this.t = 0;
    for (let i = 0; i < 11; i++) { const b = makeBird(false); b.home = new V(P.x + rnd(-11, 11), 0, P.z + rnd(-9, 9)); b.home.y = level.heightAt(b.home.x, b.home.z); b.pos = b.home.clone(); b.yaw = rnd(0, TAU); b.o = rnd(0, 9); b.fly = 0; b.up = 0; level.scene.add(b.group); this.list.push(b); }
  }
  markers() { return this.state === 'ground' ? [{ pos: new V(this.P.x, this.level.heightAt(this.P.x, this.P.z) + 0.6, this.P.z), label: 'Crows' }] : []; }
  /** For the dog, see kevinBuddy.js: who sits here, and what happens when he comes running */
  groundBirds() { return this.state === 'ground' ? this.list.map((b) => ({ pos: b.pos, shoo: () => { this.chased = true; } })) : []; }
  update(dt) {
    const c = this.cat, t = this.level.time; this.t -= dt;
    if (this.state === 'ground' && (this.chased || this.list.some((b) => flat(b.pos, c.pos) < (c.speed > 6 ? 4.5 : c.stalking ? 0.9 : 2.6)))) { this.chased = false; this.state = 'air'; this.t = 32; for (let i = 0; i < 5; i++) setTimeout(() => this.game.audio.caw(), i * 170); this.list.forEach((b) => { b.up = rnd(0, 0.5); for (let k = 0; k < 2; k++) this.game.particles.emit({ x: b.pos.x, y: b.pos.y + 0.2, z: b.pos.z, vx: rnd(-1, 1), vy: 1.2, vz: rnd(-1, 1), g: -0.8, drag: 1, life: 2.5, size: 0.12, r: 0.03, gr: 0.03, b: 0.05, shape: STRAW, spin: 3 }); }); this.earn(7, 'Scattered the crows', c.pos); }
    if (this.state === 'air' && this.t < 0 && flat(c.pos, this.P) > 16) this.state = 'ground';
    for (const b of this.list) {
      const air = this.state === 'air' && (b.up -= dt) < 0, px = b.pos.x, pz = b.pos.z; b.fly = damp(b.fly, air ? 1 : 0, air ? 5 : 1.2, dt);
      if (air) { const a = t * 0.42 + b.o, r = 14 + Math.sin(b.o * 3) * 5; tmp.set(this.P.x + Math.cos(a) * r, b.home.y + 9 + Math.sin(b.o * 5 + t * 0.6) * 2.5, this.P.z + Math.sin(a) * r); } else tmp.copy(b.home);
      const dist = b.pos.distanceTo(tmp); if (dist > 0.05) { tmp2.subVectors(tmp, b.pos).normalize().multiplyScalar(Math.min(dist * 2, 7.5) * dt); b.pos.add(tmp2); b.yaw = dampAngle(b.yaw, Math.atan2(b.pos.x - px, b.pos.z - pz), 5, dt); }
      const landed = !air && dist < 0.2; b.group.position.copy(b.pos); b.group.rotation.set(landed ? Math.max(0, Math.sin(t * 2.1 + b.o * 2)) ** 6 * 0.8 : 0, b.yaw, 0); b.flap(t * 13 + b.o, landed ? 0 : 1);
    }
  }
}
