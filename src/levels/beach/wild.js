import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, noise2, smooth, wrapAngle, TAU } from '../../core/util.js';
import { makeCrab, makeGull, makeLizard, makeTurtle } from '../../entities/shore.js';
import { makeOyster } from '../../entities/waders.js';
import { Toy } from '../toy.js';
import { PLACES, SEA, TUNNEL, outAt, roadZ, shoreZ } from './layout.js';
import { isBig } from './sea.js';
import { flat, spray } from './toys.js';

// Animals with opinions of their own: oystercatchers, ghost crabs, the gull with the conch fritters, lizards on the walls, and somebody small in the cave.

const V = THREE.Vector3, tmp = new V(), tmp2 = new V(), rnd = (a, b) => a + (b - a) * Math.random();

/** Two pairs of oystercatchers. They work along the edge of the water, and when a big wave is on its way they are the first to know. Nothing to win here: they have no time for cats, but they do like to look at one. */
export class Oysters extends Toy {
  constructor(level) { super(level, 'oysters'); this.pairs = [-9, -58].map((x, n) => ({ x, home: x, dir: -1, state: 'feed', t: rnd(3, 6), calm: 0, list: [0, 1].map((i) => { const b = makeOyster(); b.ox = i * 1.5 - 0.7; b.pos = new V(x + b.ox, SEA, shoreZ(x) - level.tide.edge + 1); b.yaw = rnd(0, TAU); b.v = 0; b.k = rnd(0, 9) + n; b.dig = 0; b.cry = 0; level.scene.add(b.group); return b; }) })); }
  markers() { return this.pairs.map((q) => ({ pos: q.list[0].pos, label: 'Oystercatchers' })); }
  /** Loud, and always both at once. */
  pipe(q, n = 7, g = 1) { const A = this.game.audio, d = flat(this.cat.pos, q.list[0].pos), k = g * smooth(60, 6, d); if (k > 0.02) for (let i = 0; i < n; i++) A.tone({ f: 2150 + (i % 2) * 180, f1: 2950, t: 0.085, g: 0.045 * k, a: 0.01, delay: i * 0.12 * (1 - i * 0.02), wet: 1, bus: A.air }); q.list.forEach((b) => { b.cry = 0.12 * n + 0.2; }); }
  #fly(q) { const p = this.cat, d = Math.sign(q.x - p.pos.x) || 1; let to = q.x + d * rnd(20, 30); if (to > 12 || to < -84) to = q.x - d * rnd(22, 32); const o = this.pairs.find((k) => k !== q); if (Math.abs(to - o.x) < 9) to = o.x + (to > o.x ? 10 : -10); q.x = clamp(to, -84, 12); q.state = 'fly'; q.t = 0; for (const b of q.list) b.from = b.pos.clone(); this.pipe(q, 9); }
  update(dt) {
    const L = this.level, T = L.tide, p = this.cat; for (const q of this.pairs) {
      const near = Math.min(...q.list.map((b) => flat(b.pos, p.pos))), quiet = p.speed < 0.3 && !p.lunging; q.t += q.state === 'fly' ? dt : -dt; q.calm = quiet && near < 9 ? q.calm + dt : 0;
      const b0 = T.beat(q.x), alarm = isBig(b0.k + 1) && b0.g > 0.62; if (alarm && q.k !== b0.k && q.state !== 'fly') { q.k = b0.k; this.pipe(q, 5, 0.8); }
      if (q.state !== 'fly') {
        if (near < (p.stalking ? 1.3 : 2.6) && !quiet && p.speed > (p.stalking ? 0 : 5)) this.#fly(q); else if (near < 1.1 && !quiet) this.#fly(q);
        else if (near < (p.stalking ? 1.8 : 5) && !quiet) { if (q.state !== 'go') q.dir = Math.sign(q.x - p.pos.x) || 1; q.state = 'go'; q.t = 1.2; }
        else if (q.calm > 5 && near < 8 && !p.host) { if (q.state !== 'look') { q.state = 'look'; q.t = 14; } } else if (q.t < 0) { q.state = 'feed'; q.t = rnd(5, 10); q.dir = q.x > q.home + 14 || q.x > 10 ? -1 : q.x < q.home - 14 || q.x < -84 ? 1 : Math.random() < 0.5 ? -1 : 1; }
        // Sit still for a while, and they come and see what sort of thing this is
        if (q.state === 'look') { q.x = damp(q.x, clamp(p.pos.x + (q.x > p.pos.x ? 2.3 : -2.3), -84, 12), 0.35, dt); if (q.calm < 1) { q.state = 'go'; q.t = 1; } else if (!q.said && near < 3.4) { q.said = true; this.pipe(q, 8, 0.8); } } else { q.said = false; q.x = clamp(q.x + q.dir * (q.state === 'go' ? 1.9 : 0.18) * dt, -85, 13); }
      } else if (q.t > 4.6) { q.state = 'feed'; q.t = rnd(4, 8); }
      const far = near > 70; for (const [i, b] of q.list.entries()) {
        b.cry = Math.max(0, b.cry - dt); if (q.state === 'fly') { const u = clamp((q.t - i * 0.14) / 4.1); if (u < 1) { const k = smooth(0, 1, u), x = lerp(b.from.x, q.x + b.ox, k), z = lerp(b.from.z, shoreZ(q.x + b.ox) - T.front(q.x + b.ox) + 1, k) - Math.sin(k * Math.PI) * 9, dx = x - b.pos.x, dz = z - b.pos.z; if (dx * dx + dz * dz > 1e-6) b.yaw = dampAngle(b.yaw, Math.atan2(dx, dz), 8, dt); const g = Math.max(L.heightAt(x, z), SEA + T.y); b.pos.set(x, lerp(lerp(b.from.y, g, k), g + 1.1, Math.sin(Math.min(1, u * 1.04) * Math.PI) ** 0.6), z); b.group.position.copy(b.pos); b.group.rotation.set(0, b.yaw, Math.sin(q.t * 1.7) * 0.2, 'YXZ'); if (!far) b.pose(dt, { v: 0, fly: smooth(0, 0.05, u) * smooth(1, 0.95, u), cry: b.cry > 0 ? 0.6 : 0 }); continue; } }
        // Just above the water, higher up when a big one is coming
        const x = q.x + b.ox + Math.sin(L.time * 0.3 + b.k) * 0.35, want = T.front(x) - 0.55 - i * 0.4 - (alarm ? 5.5 : 0) - (b0.g < 0.4 && isBig(b0.k) ? 0.8 : 0), u = outAt(b.pos.x, b.pos.z), dx = x - b.pos.x, look = q.state === 'look' && near < 6; let du = want - u; if (look) du = clamp(p.pos.z > b.pos.z ? -1 : 1, -Math.max(0, near - 2.2), Math.max(0, near - 2.2)) * 0.5; const need = Math.abs(du) > 0.35 || Math.abs(dx) > 0.5, sp = need ? Math.min(alarm || q.state === 'go' || du < -0.8 ? 4.2 : look ? 0.5 : 1.3, Math.hypot(dx, du) * 2.4) : 0;
        b.v = damp(b.v, sp, 10, dt); if (need) b.yaw = dampAngle(b.yaw, Math.atan2(dx, -du), 9, dt); else if (look) b.yaw = dampAngle(b.yaw, Math.atan2(p.pos.x - b.pos.x, p.pos.z - b.pos.z), 3, dt); b.pos.x += Math.sin(b.yaw) * b.v * dt; b.pos.z += Math.cos(b.yaw) * b.v * dt; const g = L.heightAt(b.pos.x, b.pos.z); b.pos.y = Math.max(g, SEA + T.surf(b.pos.x, b.pos.z, g - SEA) - 0.10); if ((b.dig -= dt) < -rnd(1.5, 4)) b.dig = rnd(0.8, 1.8);
        b.group.position.copy(b.pos); b.group.rotation.set(0, b.yaw, 0); if (!far) b.pose(dt, { v: b.v, probe: q.state === 'feed' && b.v < 0.3 && b.dig > 0, cry: b.cry > 0 ? 1 : 0, yaw: near < 9 && b.v < 0.6 ? clamp(wrapAngle(Math.atan2(p.pos.x - b.pos.x, p.pos.z - b.pos.z) - b.yaw), -1.3, 1.3) : 0 });
      }
    }
  }
}

/** Ghost crabs, as pale as the sand, each beside its own hole. They only go sideways, and they only pinch in front. */
export class Crabs extends Toy {
  constructor(level) {
    super(level, 'crabs'); this.told = 0; this.n = 0; const H = level.terrain.heightAt; this.list = [[-29.5, 5.6, 0], [-15.4, 6.2, 1], [-2.4, 5.0, 0], [6.6, 5.5, 1], [13.8, 5.6, 0], [-34.5, 5.0, 1], [28.8, 6.0, 0], [-78, 5.5, 1]].map(([x, u, k], i) => { const z = shoreZ(x) + u; const c = makeCrab(k); Object.assign(c, { home: new V(x, H(x, z), z), pos: new V(x, H(x, z), z), yaw: i * 1.7, state: 'rest', t: rnd(0.5, 3), v: 0, raise: 0, snip: 0, calm: 0, down: 0 }); level.scene.add(c.group); c.hole = this.#burrow(x + 0.34, z + 0.2); return c; });
  }
  /** A round dark hole with the sand it was dug out of beside it. */
  #burrow(x, z) { const H = this.level.terrain.heightAt, dark = (this.dark ||= new THREE.MeshBasicMaterial({ color: 0x1d1710 })), y = H(x, z), e = 0.1, n = tmp.set(H(x - e, z) - H(x + e, z), 2 * e, H(x, z - e) - H(x, z + e)).normalize(), m = new THREE.Mesh((this.disc ||= new THREE.CircleGeometry(0.075, 22).rotateX(-Math.PI / 2)), dark); m.position.set(x, y + 0.012, z); m.quaternion.setFromUnitVectors(new V(0, 1, 0), n); m.scale.set(1.15, 1, 0.9); this.level.scene.add(m); this.level.prints?.dent(x, z, 0.13, 0.05, 0, 0.9); return new V(x, y, z); }
  /** Angle between where the crab looks and where the cat is. */
  #off(c) { const p = this.cat.pos; return wrapAngle(Math.atan2(p.x - c.pos.x, p.z - c.pos.z) - c.yaw); }
  markers() { return this.list.filter((c) => c.state !== 'gone').map((c) => ({ pos: c.pos, label: 'Crab' })); }
  target(p) { let best = null, bd = 2.7; for (const c of this.list) { if (c.state === 'gone' || c.state === 'tapped' || c.state === 'off') continue; const d = p.pos.distanceTo(c.pos); if (d < bd) { bd = d; best = c; } } return best && { pos: best.pos, label: Math.abs(this.#off(best)) > 1.15 ? 'Tap the crab' : 'Mind the claws', range: 2.7, pounce: true, weight: 0.2 }; }
  #pinch(c, p) {
    const a = Math.atan2(p.pos.x - c.pos.x, p.pos.z - c.pos.z); c.snip = 0.4; c.calm = 1.5; p.vel.set(Math.sin(a) * 4, 4.2, Math.cos(a) * 4); p.grounded = false; p.lunging = false; p.lungeAim = null; p.flung = true; p.peak = p.pos.y; p.swatT = 0; const A = this.game.audio; A.tone({ f: 1900, f1: 1300, t: 0.05, g: 0.12, type: 'square' }); A.tone({ f: 2300, f1: 1500, t: 0.05, g: 0.1, type: 'square', delay: 0.07 }); this.level.later(0.08, () => A.meow(1)); this.game.particles.sparkle(tmp.copy(c.pos).setY(c.pos.y + 0.2), 6, [2.2, 1.2, 0.5], 0.6);
    if (this.told++ < 2) this.game.hud.hint(this.told === 1 ? 'Ow. That end has claws' : 'It cannot pinch what is behind it', 3);
  }
  #tap(c) { c.state = 'tapped'; c.t = 1.5; c.v = 0; const A = this.game.audio; A.tone({ f: 420, f1: 300, t: 0.06, g: 0.14, type: 'triangle' }); this.game.particles.sparkle(tmp.copy(c.pos).setY(c.pos.y + 0.15), 14); this.earn(4, ['Tapped a crab', 'It did not see that coming', 'From behind. Well done'][this.n++ % 3], tmp); }
  update(dt) {
    const p = this.cat, L = this.level, ph = L.physics, T = L.tide;
    for (const c of this.list) {
      const d = flat(c.pos, p.pos), g = ph.ground(c.pos.x, c.pos.z, c.pos.y + 0.4).y; c.t -= dt; c.calm = Math.max(0, c.calm - dt); c.snip = Math.max(0, c.snip - dt);
      // Under water, or after a fright, it is in the sand up to its eyes and further
      const drowned = T.y + 0.05 > g - SEA; if (c.state === 'gone') { c.down = damp(c.down, 1, 5, dt); if (c.t < 0 && !drowned && d > 4) { c.state = 'rest'; c.t = rnd(1, 3); c.pos.copy(c.hole); c.yaw = rnd(0, TAU); } c.group.visible = c.down < 0.97; if (c.group.visible) { c.group.position.set(c.pos.x, g - c.down * 0.17, c.pos.z); c.pose(dt, { v: 0, tuck: 1 }); } continue; }
      if (drowned) { c.state = 'gone'; c.t = 1; continue; } c.group.visible = d < 60; if (!c.group.visible) { c.down = 0; continue; } c.down = damp(c.down, 0, 4, dt); const off = this.#off(c), dy = Math.abs(p.pos.y - c.pos.y); let want = 0, raise = 0;
      if (c.state === 'tapped') { if (c.t < 0) { c.state = 'off'; c.t = 3; } }
      else if (c.state === 'off') { const hx = c.hole.x - c.pos.x, hz = c.hole.z - c.pos.z, a = Math.atan2(hx, hz), s = Math.sin(a - c.yaw) > 0 ? 1 : -1; want = s * 3.4 * smooth(0, 0.35, Math.hypot(hx, hz)) + s * 0.3; c.yaw = dampAngle(c.yaw, a - s * Math.PI / 2, 12, dt); if (Math.hypot(hx, hz) < 0.14) c.t = -1; if (Math.random() < dt * 20) spray(this.game.particles, tmp.copy(c.pos).setY(g + 0.02), 1, 0.4); if (c.t < 0) { c.state = 'gone'; c.t = 9; spray(this.game.particles, tmp.copy(c.pos).setY(g + 0.03), 8, 0.4); } }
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

/** At the head of Deane's Dock a laughing gull watches over a tray of conch fritters. It looks at the sea, at the tray, and over its shoulder. */
export class Fritters extends Toy {
  constructor(level) {
    super(level, 'chips'); const at = level.crate, g = (this.tray = new THREE.Group()), card = new THREE.MeshStandardMaterial({ color: 0xf2ead8, roughness: 0.9, side: THREE.DoubleSide }), fry = new THREE.MeshStandardMaterial({ color: 0xb8712a, roughness: 0.75 }), add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); q.castShadow = q.receiveShadow = true; g.add(q); return q; };
    // A paper tray of conch fritters with a little pot of pink sauce, on a crate at the head of the dock
    this.at = at.clone(); g.position.copy(this.at); g.rotation.y = 0.45; level.scene.add(g); add(new THREE.BoxGeometry(0.27, 0.005, 0.19), card, 0, 0.004, 0); for (const s of [-1, 1]) { add(new THREE.BoxGeometry(0.29, 0.050, 0.004), card, 0, 0.026, s * 0.108, s * 0.5); add(new THREE.BoxGeometry(0.004, 0.050, 0.21), card, s * 0.148, 0.026, 0, 0, 0, -s * 0.5); } add(new THREE.CylinderGeometry(0.030, 0.024, 0.032, 18), card, 0.092, 0.022, 0.052); add(new THREE.CylinderGeometry(0.027, 0.027, 0.004, 18), new THREE.MeshStandardMaterial({ color: 0xe07a58, roughness: 0.35 }), 0.092, 0.036, 0.052);
    this.geos = [1, 2, 3].map((k) => { const q = new THREE.IcosahedronGeometry(0.030, 3), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = 0.82 + 0.42 * noise2(x * 60 + k * 9 + 9, z * 60 + y * 47 + 9); p.setXYZ(i, x * f, y * f, z * f); } q.computeVertexNormals(); return q; }); this.fry = fry; this.fries = [[-0.095, -0.055], [-0.035, -0.06], [0.03, -0.055], [0.092, -0.05], [-0.09, 0.008], [-0.03, 0.0], [0.032, 0.004], [-0.085, 0.062], [-0.022, 0.060], [0.036, 0.062], [-0.06, -0.026], [0.0, -0.03], [-0.055, 0.034], [0.004, 0.032], [-0.03, 0.004]].map(([x, z], i) => add(this.geos[i % 3], fry, x, i < 10 ? 0.030 : i < 14 ? 0.066 : 0.098, z, i * 2.1, i * 1.3, i)); this.gull = makeGull(); this.spot = at.clone().add(new V(-0.62, 0, 0)); this.spot.y = level.physics.ground(this.spot.x, this.spot.z, at.y + 0.5).y; this.gull.group.position.copy(this.spot); this.gull.group.scale.setScalar(1.02); this.yaw = Math.PI / 2; level.scene.add(this.gull.group); this.state = 'sea'; this.t = 3; this.n = 0; this.seen = 0; this.left = this.fries.length; this.shove = 0; this.pos = this.at.clone().setY(this.at.y + 0.1);
  }
  markers() { return [{ pos: this.pos, label: 'Conch fritters' }]; }
  target(p) { return flat(p.pos, this.at) < 1.3 && Math.abs(p.pos.y - this.at.y) < 1 && this.state !== 'cross' && !this.eat ? { pos: this.pos, label: 'Steal a fritter', range: 1.6, weight: -0.3, act: () => this.steal(p) } : null; }
  steal(p) {
    p.yaw = Math.atan2(this.at.x - p.pos.x, this.at.z - p.pos.z); p.model.startSwat(); this.eat = 1.9; const c = new THREE.Mesh(this.geos[0], this.fry); if (!p.model.held) { p.model.carry(c); this.mine = c; } if (this.left > 5) this.fries[--this.left].visible = false; this.earn(6, ['A conch fritter!', 'Still warm', 'Crunchy outside', 'Worth it'][this.n++ % 4], this.pos); this.game.particles.sparkle(this.pos, 14); this.level.later(0.45, () => this.#cross(3.4));
  }
  /** It is called a laughing gull for a reason. */
  #ha(g) { const A = this.game.audio; for (let i = 0; i < 6; i++) { const k = 1 - i * 0.03; A.voice({ pitch: [760 * k, 980 * k, 700 * k], form1: [1200, 1500, 1100], form2: [2500, 2800, 2300], t: i < 2 ? 0.15 : 0.24, g: 0.10 * g, delay: i * 0.17 + (i > 1 ? (i - 1) * 0.07 : 0) }); } }
  #cross(t) { if (this.state !== 'cross') { this.#ha(1); } this.state = 'cross'; this.t = t; }
  update(dt) {
    const p = this.cat, G = this.gull, d = flat(p.pos, this.spot), dy = Math.abs(p.pos.y - this.spot.y), A = this.game.audio; this.t -= dt; this.shove -= dt; if (this.eat) { this.eat -= dt; if (this.mine && this.eat < 0.6) { if (p.model.held === this.mine) p.model.carry(null); this.mine = null; for (let i = 0; i < 3; i++) A.hiss({ f0: 2400 + i * 300, t: 0.05, g: 0.05, q: 2, delay: i * 0.13 }); p.happy = 2; } if (this.eat < 0) this.eat = 0; }
    if (d > 70) return; const to = wrapAngle(Math.atan2(p.pos.x - this.spot.x, p.pos.z - this.spot.z) - this.yaw); let yaw = 0, pitch = 0, cry = 0, wings = 0, dip = 0;
    if (this.state === 'cross') { yaw = clamp(to, -2, 2); wings = 1; dip = 0.35; cry = Math.sin(this.t * 7) > 0 ? 1 : 0.2; this.yaw = dampAngle(this.yaw, Math.PI / 2 + clamp(to, -1.2, 1.2) * 0.6, 4, dt); if (d < 1.25 && dy < 0.9 && this.shove < 0 && !p.host) { this.shove = 1.4; const a = Math.atan2(p.pos.x - this.spot.x, p.pos.z - this.spot.z); p.vel.set(Math.sin(a) * 3.6, 3.4, Math.cos(a) * 3.6); if (p.pos.z < this.spot.z) p.vel.z = Math.abs(p.vel.z); p.grounded = false; p.flung = true; p.lunging = false; p.peak = p.pos.y; A.rustle(0.4); this.#ha(0.8); } if (this.t < 0) { if (d < 2.4 && !p.stalking && !p.host) this.t = 1.2; else { this.state = 'sea'; this.t = rnd(3, 4); } } }
    else {
      this.yaw = dampAngle(this.yaw, Math.PI / 2, 3, dt); yaw = { sea: 1.45, chips: 0, back: -1.45 }[this.state]; pitch = { sea: 0, chips: 0.45, back: 0.05 }[this.state]; if (this.t < 0) { this.state = { sea: Math.random() < 0.35 ? 'chips' : 'back', chips: 'back', back: 'sea' }[this.state]; this.t = { sea: rnd(3.2, 4.8), chips: 1.2, back: rnd(1.7, 2.4) }[this.state]; if (this.state === 'back' && d < 12) A.tone({ f: 620, f1: 480, t: 0.09, g: 0.06, type: 'triangle' }); }
      // Does it see her? Only where the head points, and creeping helps a lot
      const see = Math.abs(wrapAngle(to - G.look)) < 0.85, r = p.stalking ? (p.speed < 0.2 ? 1.5 : 2.3) : p.speed > 0.4 ? 6.5 : 4; if (((see && d < r) || (d < 1.6 && p.speed > 3 && !p.lunging)) && dy < 1.6 && !this.eat && !p.host) { this.seen += dt * (d < 2 ? 3 : 1.6); if (this.seen > 0.4) { this.seen = 0; this.#cross(2.6); if (!this.told) { this.told = true; this.game.hud.hint('It saw you. It cannot look everywhere at once, though', 4); } } } else this.seen = Math.max(0, this.seen - dt);
    }
    this.laugh = (this.laugh ?? 9) - dt; if (this.laugh < 0 && this.state !== 'cross') { this.laugh = rnd(14, 26); if (d < 30) this.#ha(0.5); } G.group.rotation.y = this.yaw; G.pose(dt, { yaw, pitch, cry, wings, dip, fast: wings ? 16 : 7, turn: this.state === 'cross' ? 12 : 5 });
  }
}

/** A young green turtle that the tide has left in the pool of the cave. It knows where the sea is, it would only rather not go alone. */
export class Turtle extends Toy {
  constructor(level) {
    super(level, 'turtle'); const { x, z } = PLACES.turtle, H = level.terrain.heightAt; this.t = makeTurtle(); this.home = new V(x, H(x, z) - 0.01, z); this.pos = this.home.clone(); this.yaw = -2.4; this.t.group.rotation.order = 'YXZ'; level.scene.add(this.t.group); this.state = 'pool'; this.k = 0; this.step = 0; this.rest = 0; this.paid = 0; this.v = 0; this.up = 0;
    // From the pool to the mouth of the cave, and on to where the water stands at low tide
    this.way = [[TUNNEL[2][0] - 0.2, TUNNEL[2][1]], [TUNNEL[1][0], TUNNEL[1][1]], [TUNNEL[0][0], TUNNEL[0][1]], [59.4, -42], [58.6, -50], [57.6, -60], [56, -74]].map(([a, b]) => ({ x: a, z: b })); level.tide.when('low', () => { if (this.state !== 'walk' && !this.done) { this.state = 'pool'; this.pos.copy(this.home); this.yaw = -2.4; this.k = 0; this.t.group.visible = true; } });
  }
  markers() { return this.level.found.cave && this.state !== 'gone' ? [{ pos: this.pos, label: 'Somebody small' }] : []; }
  target(p) { return this.state === 'pool' && flat(p.pos, this.pos) < 1.8 && Math.abs(p.pos.y - this.pos.y) < 1 ? { pos: tmp2.copy(this.pos).setY(this.pos.y + 0.2).clone(), label: 'Say hello', range: 2, act: () => { this.hi = 0; this.from = p.pos.clone(); p.attach(this); } } : null; }
  control(dt, p) {
    const t = (this.hi += dt), u = smooth(0, 0.7, t); tmp.set(this.pos.x + Math.sin(this.yaw) * 0.78, 0, this.pos.z + Math.cos(this.yaw) * 0.78); tmp.y = this.level.terrain.heightAt(tmp.x, tmp.z); p.pos.lerpVectors(this.from, tmp, u); p.yaw = dampAngle(p.yaw, this.yaw + Math.PI, 7, dt); p.grounded = true; p.happy = 1; p.pose = t < 0.7 ? 'walk' : 'stand'; p.hostSpeed = t < 0.7 ? 1.5 : 0; this.up = 1;
    if (t > 1.2 && this.state === 'pool') { this.state = 'walk'; this.k = 0; this.rest = 1.6; this.game.particles.hearts(tmp2.copy(this.pos).setY(this.pos.y + 0.4), 4); this.game.audio.hiss({ f0: 900, f1: 420, t: 0.7, g: 0.07, q: 0.8 }); this.earn(8, 'Nose to nose', this.pos); this.level.later(1.4, () => this.game.hud.hint('It wants to go back to the sea. Stay close to it', 5)); } if (t < 2.2) return true; p.vel.set(0, 0, 0); return false;
  }
  update(dt) {
    const p = this.cat, L = this.level, T = L.tide, d = flat(p.pos, this.pos), G = this.t.group; if (this.state === 'gone') return; const H = L.terrain.heightAt(this.pos.x, this.pos.z), sh = L.sheltered(this.pos.x, this.pos.z), w = (sh ? T.y : T.surf(this.pos.x, this.pos.z, H - SEA)) + SEA - H; G.visible = d < 75; let v = 0, yaw = 0, turn = this.yaw; const swim = w > 0.16;
    if (swim) {
      // Water under it: from here on it is quicker than any cat
      if (this.state !== 'swim') { this.state === 'walk' && !this.done && d < 14 && (this.done = true, this.game.particles.splash(tmp.copy(this.pos).setY(H + w), 26), this.game.audio.splash(), this.earn(6, 'Back in the sea', this.pos), this.game.audio.gain(5), p.happy = 3); this.state = 'swim'; this.gone = 0; } this.gone += dt; const g = this.way[this.k]; if (g) { turn = Math.atan2(g.x - this.pos.x, g.z - this.pos.z); if (Math.hypot(g.x - this.pos.x, g.z - this.pos.z) < 1.2) this.k++; } v = 1.7; if (this.gone > 14 || !g) { this.state = 'gone'; G.visible = false; return; }
    } else if (this.state === 'walk') {
      const g = this.way[this.k], far = Math.hypot(g.x - this.pos.x, g.z - this.pos.z), dx = Math.sin(this.yaw), dz = Math.cos(this.yaw), blocked = (p.pos.x - this.pos.x) * dx + (p.pos.z - this.pos.z) * dz > 0 && d < 0.55; turn = Math.atan2(g.x - this.pos.x, g.z - this.pos.z); this.rest -= dt; if (far < 0.7 && this.k < this.way.length - 1) { this.k++; if (this.k === 2 || this.k === 3) { this.earn(3, this.k === 2 ? 'It can hear the waves' : 'Out in the open', this.pos); } }
      // It walks while she is with it, and stops for breath now and then
      if (d < 4.5 && this.rest < 0 && !blocked) { v = 0.95; this.step += dt; if (this.step > 5.5) { this.step = 0; this.rest = 1.1; } } if (d > 4.5) { yaw = clamp(wrapAngle(Math.atan2(p.pos.x - this.pos.x, p.pos.z - this.pos.z) - this.yaw), -1.2, 1.2); } if (this.rest > 0 || d > 4.5) this.up = Math.max(this.up, 0.7);
    } else { yaw = d < 5 ? clamp(wrapAngle(Math.atan2(p.pos.x - this.pos.x, p.pos.z - this.pos.z) - this.yaw), -1.2, 1.2) : 0; this.up = Math.max(this.up, d < 3 ? 0.6 : 0); }
    this.up = damp(this.up, 0, 1.6, dt); this.v = damp(this.v, v, 5, dt); if (v) this.yaw = dampAngle(this.yaw, turn, 1.6, dt); this.pos.x += Math.sin(this.yaw) * this.v * dt; this.pos.z += Math.cos(this.yaw) * this.v * dt; const e = 0.22, y0 = L.terrain.heightAt(this.pos.x, this.pos.z), s = Math.sin(this.yaw) * e, c = Math.cos(this.yaw) * e, pitch = swim ? 0.05 : -Math.atan2(L.terrain.heightAt(this.pos.x + s, this.pos.z + c) - L.terrain.heightAt(this.pos.x - s, this.pos.z - c), 2 * e); this.pos.y = damp(this.pos.y, swim ? Math.max(y0, y0 + w - 0.13) : y0 - 0.008, swim ? 6 : 14, dt); G.position.copy(this.pos); this.tip = damp(this.tip || 0, pitch, 6, dt); G.rotation.set(this.tip, this.yaw, 0, 'YXZ');
    if (this.state === 'walk' && this.v > 0.3 && Math.random() < dt * 5) L.prints.dent(this.pos.x + rnd(-0.16, 0.16), this.pos.z + rnd(-0.16, 0.16), 0.07, 0.05, this.yaw, 0.5); if (d < 40) this.t.pose(dt, { v: this.v, yaw, up: this.up, swim: swim ? 1 : 0 });
  }
}

/** Curly-tailed lizards. They lie on the walls along the road with the tail rolled up over the back, and let nobody come close. Nobody who runs, anyway. */
export class Lizards extends Toy {
  constructor(level) {
    super(level, 'lizards'); this.n = 0; const ph = level.physics, walls = [];
    // Any low narrow wall near the road will do, as long as there is sky above it
    for (const c of ph.colliders) { if (c.type !== 'box' || c.t0 !== c.t1) continue; const along = c.hx > c.hz, l = Math.max(c.hx, c.hz), w = Math.min(c.hx, c.hz), top = c.t0 - SEA; if (l < 1.1 || w > 0.36 || top < 2.55 || top > 3.75 || Math.abs(c.z - roadZ(c.x)) > 14 || Math.abs(c.x) > 72) continue; const a = along ? Math.atan2(c.cos, -c.sin) : Math.atan2(c.sin, c.cos), open = [-0.8, -0.4, 0, 0.4, 0.8].every((q) => Math.abs(ph.ground(c.x + Math.sin(a) * l * q, c.z + Math.cos(a) * l * q, c.t0 + 3).y - c.t0) < 0.16); if (open) walls.push({ x: c.x, z: c.z, a, l: l - 0.25, w, y: ph.ground(c.x, c.z, c.t0 + 3).y }); }
    walls.sort((a, b) => b.l - a.l); const pick = []; for (const gap of [15, 9, 6]) for (const w of walls) if (pick.length < 6 && pick.every((q) => Math.hypot(q.x - w.x, q.z - w.z) > gap)) pick.push(w); this.walls = pick;
    this.list = pick.map((w, i) => { const z = makeLizard(i % 2); Object.assign(z, { w, s: rnd(-0.6, 0.6) * w.l, to: 0, v: 0, yaw: w.a, state: 'sun', t: rnd(1, 4), curl: 1, still: 0, pos: new V(), look: 0 }); z.to = z.s; z.group.scale.setScalar(1.25); this.#place(z); level.scene.add(z.group); return z; });
  }
  #place(z) { const w = z.w; z.pos.set(w.x + Math.sin(w.a) * z.s, z.pos.y || w.y, w.z + Math.cos(w.a) * z.s); if (z.state !== 'off') z.pos.y = this.level.physics.ground(z.pos.x, z.pos.z, w.y + 0.25).y; z.group.position.copy(z.pos); }
  markers() { return this.list.filter((z) => z.state !== 'off').map((z) => ({ pos: z.pos, label: 'Lizard' })); }
  target(p) { let best = null, bd = 2.7; for (const z of this.list) { if (z.state !== 'sun') continue; const d = p.pos.distanceTo(z.pos); if (d < bd) { bd = d; best = z; } } return best && { pos: best.pos, label: 'Pounce on the lizard', range: 2.7, pounce: true, weight: 0.1 }; }
  /** Away along the wall, to the end that is further from the cat. If she is already there, over the edge and into a crack. */
  #dash(z, d) { const p = this.cat, w = z.w, e = [-w.l, w.l].map((s) => ({ s, d: Math.hypot(w.x + Math.sin(w.a) * s - p.pos.x, w.z + Math.cos(w.a) * s - p.pos.z) })).sort((a, b) => b.d - a.d)[0]; this.game.audio.hiss({ f0: 3200, f1: 5200, t: 0.10, g: 0.04, q: 1.2 }); if (Math.abs(e.s - z.s) < 0.5 || (d < 0.9 && Math.random() < 0.4)) { z.state = 'off'; z.t = rnd(8, 13); z.drop = 0; return; } z.state = 'dash'; z.to = e.s; z.t = 3; }
  update(dt) {
    const p = this.cat; for (const z of this.list) {
      const d = p.pos.distanceTo(z.pos), w = z.w; z.group.visible = d < 45 && !(z.state === 'off' && z.drop >= 1); z.t -= dt; if (d > 45) { if (z.state === 'off' && z.t < 0) { z.state = 'sun'; z.s = rnd(-0.6, 0.6) * w.l; z.to = z.s; this.#place(z); } continue; } let push = 0, look = 0, want = 0;
      if (z.state === 'off') { z.drop += dt * 5; if (z.t < 0 && d > 5) { z.state = 'sun'; z.s = z.to = rnd(-0.7, 0.7) * w.l; z.t = rnd(2, 5); this.#place(z); } else { z.group.position.y = z.pos.y - z.drop * 0.5; z.group.rotation.set(1.2 * Math.min(1, z.drop), z.yaw, 0, 'YXZ'); } continue; }
      const hit = p.lunging && !z.hit && p.front(tmp, 0.2).setY(z.pos.y).distanceTo(z.pos) < 0.62; if (hit) { z.hit = true; this.earn(p.sneak ? 5 : 3, [p.sneak ? 'So close' : 'Too slow', 'It was here a moment ago', 'Only warm stone'][this.n++ % 3], z.pos); this.game.particles.dust(z.pos, 4, [0.7, 0.66, 0.56]); this.#dash(z, d); } if (!p.lunging) z.hit = false;
      if (z.state === 'sun') {
        const quiet = p.speed < 0.25 && p.grounded && !p.host, fear = p.host ? 0 : p.stalking ? 0.62 : quiet ? 0.5 : p.speed > 5.5 ? 3 : 1.7; if (d < fear && !p.lunging) this.#dash(z, d); else if (Math.abs(z.s - z.to) < 0.03 && z.t < 0) { z.t = rnd(2.5, 6); if (d > 3 && Math.random() < 0.6) z.to = clamp(z.s + rnd(-0.7, 0.7), -w.l, w.l); }
        // Look at it long enough without moving and it shows how strong it is
        z.still = quiet && d < 3.2 ? z.still + dt : 0; if (z.still > 2.2 && z.still < 5.2) { push = 1; z.to = z.s; if (!z.paid && z.still > 3.4) { z.paid = true; this.earn(3, 'Press-ups, for your benefit', z.pos); } } want = clamp((z.to - z.s) * 6, -0.8, 0.8);
      } else { want = Math.sign(z.to - z.s) * 4.6; if (Math.abs(z.to - z.s) < 0.12) { z.state = 'sun'; z.t = rnd(2, 4); z.v *= 0.2; } }
      z.v = damp(z.v, want, 14, dt); z.s = clamp(z.s + z.v * dt, -w.l, w.l); if (Math.abs(z.v) > 0.08) z.yaw = dampAngle(z.yaw, w.a + (z.v < 0 ? Math.PI : 0), 16, dt); else if (d < 6) look = clamp(wrapAngle(Math.atan2(p.pos.x - z.pos.x, p.pos.z - z.pos.z) - z.yaw), -1.1, 1.1); this.#place(z); z.group.rotation.set(0, z.yaw, 0); if (d < 22) z.pose(dt, { v: Math.abs(z.v), curl: Math.abs(z.v) > 1 ? 0.25 : 1, look, push });
    }
  }
}
