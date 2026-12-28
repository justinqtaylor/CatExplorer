import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, noise2, smooth, wrapAngle, TAU } from '../../core/util.js';
import { makeCrab, makeGull, makeLizard, makeTurtle } from '../../entities/shore.js';
import { makeOyster } from '../../entities/waders.js';
import { Toy } from '../toy.js';
import { AT, PLACES, SEA, TUNNEL, outAt, sandy, shoreZ, strand } from './layout.js';
import { coastAt } from './island.js';
import { isBig } from './sea.js';
import { flat, spray } from './toys.js';

// Animals with opinions of their own: oystercatchers, ghost crabs, the gull with the conch fritters, lizards on the walls, and somebody small in the cave.

const V = THREE.Vector3, tmp = new V(), tmp2 = new V(), rnd = (a, b) => a + (b - a) * Math.random();

/** Two pairs of oystercatchers. They work along the edge of the water, and when a big wave is on its way they are the first to know. Nothing to win here: they have no time for cats, but they do like to look at one. */
export class Oysters extends Toy {
  constructor(level) { super(level, 'oysters'); this.pairs = [-9, -84].map((x, n) => ({ x, home: x, reach: strand(x) || [x - 8, x + 8], dir: -1, state: 'feed', t: rnd(3, 6), calm: 0, list: [0, 1].map((i) => { const b = makeOyster(); b.ox = i * 1.5 - 0.7; b.pos = new V(x + b.ox, SEA, shoreZ(x) - level.tide.edge + 1); b.yaw = rnd(0, TAU); b.v = 0; b.k = rnd(0, 9) + n; b.dig = 0; b.cry = 0; level.scene.add(b.group); return b; }) })); }
  markers() { return this.pairs.map((q) => ({ pos: q.list[0].pos, label: 'Oystercatchers' })); }
  /** The island is long. Whoever is far behind her is really another pair, further up the beach. */
  #follow(q) { const p = this.cat.pos; if (p.z > 60 || Math.abs(outAt(p.x, p.z)) > 70) return; for (const s of Math.random() < 0.5 ? [1, -1] : [-1, 1]) { const x = p.x + s * rnd(75, 110), r = strand(x); if (!r || this.pairs.some((o) => o !== q && Math.abs(o.x - x) < 40)) continue; q.x = q.home = x; q.reach = r; q.state = 'feed'; q.t = rnd(4, 8); for (const b of q.list) { b.pos.set(x + b.ox, SEA, shoreZ(x + b.ox) - this.level.tide.edge + 1); b.pos.y = this.level.heightAt(b.pos.x, b.pos.z); b.v = 0; } return; } }
  /** Loud, and always both at once. */
  pipe(q, n = 7, g = 1) { const A = this.game.audio, d = flat(this.cat.pos, q.list[0].pos), k = g * smooth(60, 6, d); if (k > 0.02) for (let i = 0; i < n; i++) A.tone({ f: 2150 + (i % 2) * 180, f1: 2950, t: 0.085, g: 0.045 * k, a: 0.01, delay: i * 0.12 * (1 - i * 0.02), wet: 1, bus: A.air }); q.list.forEach((b) => { b.cry = 0.12 * n + 0.2; }); }
  #fly(q) { const p = this.cat, d = Math.sign(q.x - p.pos.x) || 1; const [lo, hi] = q.reach; let to = q.x + d * rnd(20, 30); if (to > hi || to < lo) to = q.x - d * rnd(22, 32); const o = this.pairs.find((k) => k !== q); if (Math.abs(to - o.x) < 9) to = o.x + (to > o.x ? 10 : -10); q.x = clamp(to, lo, hi); q.state = 'fly'; q.t = 0; for (const b of q.list) b.from = b.pos.clone(); this.pipe(q, 9); }
  update(dt) {
    const L = this.level, T = L.tide, p = this.cat; for (const q of this.pairs) {
      if (q.state !== 'fly' && Math.abs(q.x - p.pos.x) > 170 && Math.random() < dt) this.#follow(q); const [lo, hi] = q.reach, near = Math.min(...q.list.map((b) => flat(b.pos, p.pos))), quiet = p.speed < 0.3 && !p.lunging; q.t += q.state === 'fly' ? dt : -dt; q.calm = quiet && near < 9 ? q.calm + dt : 0;
      const b0 = T.beat(q.x), alarm = isBig(b0.k + 1) && b0.g > 0.62; if (alarm && q.k !== b0.k && q.state !== 'fly') { q.k = b0.k; this.pipe(q, 5, 0.8); }
      if (q.state !== 'fly') {
        if (near < (p.stalking ? 1.3 : 2.6) && !quiet && p.speed > (p.stalking ? 0 : 5)) this.#fly(q); else if (near < 1.1 && !quiet) this.#fly(q);
        else if (near < (p.stalking ? 1.8 : 5) && !quiet) { if (q.state !== 'go') q.dir = Math.sign(q.x - p.pos.x) || 1; q.state = 'go'; q.t = 1.2; }
        else if (q.calm > 5 && near < 8 && !p.host) { if (q.state !== 'look') { q.state = 'look'; q.t = 14; } } else if (q.t < 0) { q.state = 'feed'; q.t = rnd(5, 10); q.dir = q.x > q.home + 14 || q.x > hi - 1 ? -1 : q.x < q.home - 14 || q.x < lo + 1 ? 1 : Math.random() < 0.5 ? -1 : 1; }
        // Sit still for a while, and they come and see what sort of thing this is
        if (q.state === 'look') { q.x = damp(q.x, clamp(p.pos.x + (q.x > p.pos.x ? 2.3 : -2.3), lo, hi), 0.35, dt); if (q.calm < 1) { q.state = 'go'; q.t = 1; } else if (!q.said && near < 3.4) { q.said = true; this.pipe(q, 8, 0.8); } } else { q.said = false; q.x = clamp(q.x + q.dir * (q.state === 'go' ? 1.9 : 0.18) * dt, lo, hi); }
      } else if (q.t > 4.6) { q.state = 'feed'; q.t = rnd(4, 8); }
      const far = near > 70; for (const [i, b] of q.list.entries()) {
        b.cry = Math.max(0, b.cry - dt); if (q.state === 'fly') { const u = clamp((q.t - i * 0.14) / 4.1); if (u < 1) { const k = smooth(0, 1, u), x = lerp(b.from.x, q.x + b.ox, k), z = lerp(b.from.z, shoreZ(q.x + b.ox) - T.front(q.x + b.ox) + 1, k) - Math.sin(k * Math.PI) * 9, dx = x - b.pos.x, dz = z - b.pos.z; if (dx * dx + dz * dz > 1e-6) b.yaw = dampAngle(b.yaw, Math.atan2(dx, dz), 8, dt); const g = Math.max(L.heightAt(x, z), SEA + T.y); b.pos.set(x, lerp(lerp(b.from.y, g, k), g + 1.1, Math.sin(Math.min(1, u * 1.04) * Math.PI) ** 0.6), z); b.group.position.copy(b.pos); b.group.rotation.set(0, b.yaw, Math.sin(q.t * 1.7) * 0.2, 'YXZ'); if (!far) b.pose(dt, { v: 0, fly: smooth(0, 0.05, u) * smooth(1, 0.95, u), cry: b.cry > 0 ? 0.6 : 0 }); continue; } }
        // Just above the water, higher up when a big one is coming. On top of a rock, not through it
        const x = q.x + b.ox + Math.sin(L.time * 0.3 + b.k) * 0.35, want = T.front(x) - 0.55 - i * 0.4 - (alarm ? 5.5 : 0) - (b0.g < 0.4 && isBig(b0.k) ? 0.8 : 0), u = outAt(b.pos.x, b.pos.z), dx = x - b.pos.x, look = q.state === 'look' && near < 6; let du = want - u; if (look) du = clamp(p.pos.z > b.pos.z ? -1 : 1, -Math.max(0, near - 2.2), Math.max(0, near - 2.2)) * 0.5; const need = Math.abs(du) > 0.35 || Math.abs(dx) > 0.5, sp = need ? Math.min(alarm || q.state === 'go' || du < -0.8 ? 4.2 : look ? 0.5 : 1.3, Math.hypot(dx, du) * 2.4) : 0;
        b.v = damp(b.v, sp, 10, dt); if (need) b.yaw = dampAngle(b.yaw, Math.atan2(dx, -du), 9, dt); else if (look) b.yaw = dampAngle(b.yaw, Math.atan2(p.pos.x - b.pos.x, p.pos.z - b.pos.z), 3, dt); b.pos.x += Math.sin(b.yaw) * b.v * dt; b.pos.z += Math.cos(b.yaw) * b.v * dt; if (!far) L.physics.resolve(b.pos, 0.09, 0.3, 0.45); const h = L.heightAt(b.pos.x, b.pos.z), g = far ? h : L.physics.ground(b.pos.x, b.pos.z, Math.max(h, b.pos.y) + 0.45).y, y = Math.max(g, SEA + T.surf(b.pos.x, b.pos.z, h - SEA) - 0.10); b.pos.y = Math.abs(y - b.pos.y) > 0.06 ? damp(b.pos.y, y, 16, dt) : y; if ((b.dig -= dt) < -rnd(1.5, 4)) b.dig = rnd(0.8, 1.8);
        b.group.position.copy(b.pos); b.group.rotation.set(0, b.yaw, 0); if (!far) b.pose(dt, { v: b.v, probe: q.state === 'feed' && b.v < 0.3 && b.dig > 0, cry: b.cry > 0 ? 1 : 0, yaw: near < 9 && b.v < 0.6 ? clamp(wrapAngle(Math.atan2(p.pos.x - b.pos.x, p.pos.z - b.pos.z) - b.yaw), -1.3, 1.3) : 0 });
      }
    }
  }
}

/** Ghost crabs, as pale as the sand, each beside its own hole. They only go sideways, and they only pinch in front. */
/** The mouth of a burrow: deepest a little to one side, an uneven edge that fades into the sand. */
/** For a dark hole that is only a flat sheet: from a low angle nobody looks down into it, but at its bright far side. So the dark goes the flatter one looks at it, or it would be a black line lying on the sand. */
export function shallow(mat) { mat.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('void main() {', 'varying float vDeep;\nvoid main() {').replace('#include <project_vertex>', '#include <project_vertex>\nvec3 hUp = normalize((modelMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), hTo = normalize(cameraPosition - (modelMatrix * vec4(transformed, 1.0)).xyz); vDeep = smoothstep(0.05, 0.42, dot(hUp, hTo));'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying float vDeep;\nvoid main() {').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vDeep;'); }; mat.customProgramCacheKey = () => 'shallow'; return mat; }
/** A round dark hole in the ground, seen from above: black in the middle, and it fades out at the edge. */
export const holeGeo = () => { const g = new THREE.BufferGeometry(), R = [0.0001, 0.55, 0.80, 0.90, 1], pos = [], col = [], ix = [], N = 30; R.forEach((r, i) => { for (let j = 0; j < N; j++) { const a = (j / N) * TAU, q = r * 0.098 * (1 + 0.16 * (noise2(Math.cos(a) * 1.7 + 9, Math.sin(a) * 1.7 + 9) - 0.5) * (i > 1 ? 1 : 0.4)), off = 0.014 * (1 - r); pos.push(Math.cos(a) * q, 0, Math.sin(a) * q - off); col.push(...[[0.006, 0.004, 0.003], [0.010, 0.007, 0.005], [0.035, 0.025, 0.015], [0.10, 0.075, 0.045], [0.24, 0.19, 0.12]][i], [1, 1, 0.97, 0.80, 0][i]); if (i) { const p = (i - 1) * N, k = (j + 1) % N; ix.push(p + j, p + k, p + N + j, p + k, p + N + k, p + N + j); } } }); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(ix); g.computeVertexNormals(); return g; };
export class Crabs extends Toy {
  constructor(level) {
    super(level, 'crabs'); this.told = 0; this.n = 0; this.list = [[-88, 5.6, 0], [-26, 6.2, 1], [-9, 5.0, 0], [1.5, 5.5, 1], [13, 5.6, 0], [-34.5, 5.0, 1], [52, 6.0, 0], [-104, 5.5, 1]].map(([x, u, k], i) => { const c = Object.assign(makeCrab(k), { home: new V(), pos: new V(), yaw: i * 1.7, state: 'rest', t: rnd(0.5, 3), v: 0, raise: 0, snip: 0, calm: 0, down: 0 }); level.scene.add(c.group); this.#settle(c, x, shoreZ(x) + u); return c; });
  }
  #settle(c, x, z) { c.home.set(x, this.level.terrain.heightAt(x, z), z); c.pos.copy(c.home); c.hole = this.#burrow(x + 0.34, z + 0.2, c); }
  /** There are crabs like these on every beach here: the ones she has left far behind turn up again where she is going. */
  #follow(c) { const p = this.cat.pos; if (Math.abs(outAt(p.x, p.z)) > 60) return; for (let i = 0; i < 6; i++) { const a = rnd(0, TAU), d = rnd(45, 75), [x, z] = coastAt(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d, -rnd(5, 6.2)); if (flat({ x, z }, p) < 40 || !sandy(x, z, 2) || this.list.some((o) => o !== c && flat(o.home, { x, z }) < 9) || this.level.physics.ground(x, z, 1e4).col) continue; this.#settle(c, x, z); c.state = 'rest'; c.t = rnd(1, 3); c.down = 0; return; } }
  /** A round dark hole with the sand it was dug out of beside it. */
  #burrow(x, z, c) { const H = this.level.terrain.heightAt, dark = (this.dark ||= shallow(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: true }))), y = H(x, z), e = 0.1, n = tmp.set(H(x - e, z) - H(x + e, z), 2 * e, H(x, z - e) - H(x, z + e)).normalize(), m = (c.mark ||= new THREE.Mesh((this.disc ||= holeGeo()), dark)); m.position.set(x, y + 0.012, z); m.quaternion.setFromUnitVectors(new V(0, 1, 0), n); m.scale.set(1.15, 1, 0.9); this.level.scene.add(m); this.level.prints?.dent(x, z, 0.13, 0.05, 0, 0.9); return new V(x, y, z); }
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
      const d = flat(c.pos, p.pos), g = ph.ground(c.pos.x, c.pos.z, c.pos.y + 0.4).y; c.t -= dt; c.calm = Math.max(0, c.calm - dt); if (d > 100 && Math.random() < dt) { this.#follow(c); continue; } c.snip = Math.max(0, c.snip - dt);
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
    this.way = [[TUNNEL[2][0] - 0.2, TUNNEL[2][1]], [TUNNEL[1][0], TUNNEL[1][1]], [TUNNEL[0][0], TUNNEL[0][1]], ...[[59.4, -42], [58.6, -50], [57.6, -60], [56, -74]].map(([a, b]) => [a + AT.bluff[0], b + AT.bluff[1]])].map(([a, b]) => ({ x: a, z: b })); level.tide.when('low', () => { if (this.state !== 'walk' && !this.done) { this.state = 'pool'; this.pos.copy(this.home); this.yaw = -2.4; this.k = 0; this.t.group.visible = true; } });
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
    // Any low narrow wall on the island will do, as long as there is sky above it and no row of conch shells on top. The banks between the salt ponds are too wide and full of loose stones
    for (const c of ph.colliders) { if (c.type !== 'box' || c.t0 !== c.t1) continue; const along = c.hx > c.hz, l = Math.max(c.hx, c.hz), w = Math.min(c.hx, c.hz), top = l < 1.1 || w > 0.34 || w < 0.09 ? 0 : c.t0 - level.heightAt(c.x, c.z); if (top < 0.32 || top > 1.45) continue; const a = along ? Math.atan2(c.cos, -c.sin) : Math.atan2(c.sin, c.cos), open = [-0.8, -0.4, 0, 0.4, 0.8].every((q) => Math.abs(ph.ground(c.x + Math.sin(a) * l * q, c.z + Math.cos(a) * l * q, c.t0 + 3).y - c.t0) < 0.16); if (open && !(level.conches || []).some((o) => { const x = o.x - c.x, z = o.z - c.z; return Math.abs(x * Math.sin(a) + z * Math.cos(a)) < l && Math.abs(x * Math.cos(a) - z * Math.sin(a)) < 0.4; })) walls.push({ x: c.x, z: c.z, a, l: l - 0.25, w, y: ph.ground(c.x, c.z, c.t0 + 3).y }); }
    this.walls = walls; const pick = []; for (let i = 0; i < 6; i++) { const w = this.#wall(PLACES.spawn, 0, 95, pick) || this.#wall(PLACES.spawn, 0, 150, pick); if (w) pick.push(w); }
    this.list = pick.map((w, i) => { const z = makeLizard(i % 2); Object.assign(z, { w, s: rnd(-0.6, 0.6) * w.l, to: 0, v: 0, yaw: w.a, state: 'sun', t: rnd(1, 4), curl: 1, still: 0, pos: new V(), look: 0 }); z.to = z.s; z.group.scale.setScalar(1.25); this.#place(z); level.scene.add(z.group); return z; });
  }
  /** A long piece of wall between `lo` and `hi` metres from `c` that is not next to another lizard's. */
  #wall(c, lo, hi, taken) { let best = null, bs = 0; for (const w of this.walls) { const d = flat(w, c); if (d < lo || d > hi || taken.some((q) => flat(q, w) < 9)) continue; const s = Math.min(w.l, 4) + rnd(0, 2) + 2 * (1 - d / hi); if (s > bs) { bs = s; best = w; } } return best; }
  /** Old masonry is not as even as what it stands on: how far the stone one sees lies above or below it, every 12 cm. One look through the triangles close to the top of the wall. */
  #top(w) {
    const n = Math.ceil((w.l * 2) / 0.12), top = new Array(n + 1).fill(-1), sn = Math.sin(w.a), cs = Math.cos(w.a), foot = top.map((_, i) => { const s = lerp(-w.l, w.l, i / n); return this.level.physics.ground(w.x + sn * s, w.z + cs * s, w.y + 0.25).y; }), ball = new THREE.Sphere();
    this.level.scene.traverseVisible((m) => {
      if (!m.isMesh || m.isSkinnedMesh || m.isInstancedMesh || m.material.transparent || m.material.alphaTest) return; const g = m.geometry, P = g.attributes.position, ix = g.index; if (!P) return; if (!g.boundingSphere) g.computeBoundingSphere(); ball.copy(g.boundingSphere).applyMatrix4(m.matrixWorld); if (Math.hypot(ball.center.x - w.x, ball.center.z - w.z) > ball.radius + w.l + 0.1) return;
      // Every corner as seen from the wall: along it, across it, height. Only triangles that cross the middle of its top count
      const e = m.matrixWorld.elements, A = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), X = e[0] * x + e[4] * y + e[8] * z + e[12] - w.x, Z = e[2] * x + e[6] * y + e[10] * z + e[14] - w.z; A[i * 3] = X * sn + Z * cs; A[i * 3 + 1] = X * cs - Z * sn; A[i * 3 + 2] = e[1] * x + e[5] * y + e[9] * z + e[13]; }
      for (let t = 0, c = ix ? ix.count : P.count; t + 2 < c; t += 3) {
        const a = (ix ? ix.getX(t) : t) * 3, b = (ix ? ix.getX(t + 1) : t + 1) * 3, d = (ix ? ix.getX(t + 2) : t + 2) * 3, s0 = Math.min(A[a], A[b], A[d]), s1 = Math.max(A[a], A[b], A[d]); if (s1 < -w.l || s0 > w.l || Math.max(A[a + 2], A[b + 2], A[d + 2]) < w.y - 0.3 || Math.min(A[a + 2], A[b + 2], A[d + 2]) > w.y + 0.6 || Math.min(A[a + 1], A[b + 1], A[d + 1]) > 0.05 || Math.max(A[a + 1], A[b + 1], A[d + 1]) < -0.05) continue;
        const D = (A[b + 1] - A[d + 1]) * (A[a] - A[d]) + (A[d] - A[b]) * (A[a + 1] - A[d + 1]); if (Math.abs(D) < 1e-9) continue;
        for (let i = Math.max(0, Math.ceil(((s0 + w.l) / (w.l * 2)) * n)), i1 = Math.min(n, Math.floor(((s1 + w.l) / (w.l * 2)) * n)); i <= i1; i++) { const s = lerp(-w.l, w.l, i / n); for (let k = -1; k < 2; k++) { const q = k * 0.05, u = ((A[b + 1] - A[d + 1]) * (s - A[d]) + (A[d] - A[b]) * (q - A[d + 1])) / D, v = ((A[d + 1] - A[a + 1]) * (s - A[d]) + (A[a] - A[d]) * (q - A[d + 1])) / D; if (u < 0 || v < 0 || u + v > 1) continue; const h = u * A[a + 2] + v * A[b + 2] + (1 - u - v) * A[d + 2] - foot[i]; if (h < 0.6 && h > top[i]) top[i] = h; } }
      }
    });
    return top;
  }
  /** Not before it has all been put up, and once more when the photographed stone may have arrived. */
  #look(z, dt) {
    const w = z.w, was = w.seen || 0; w.seen = was + dt; if (!((was < 0.6 && w.seen >= 0.6) || (was < 6 && w.seen >= 6))) return; const h = this.#top(w), n = h.length - 1, up = (i) => h[i] > 0.1; let from = 0, a = 0, b = 0;
    // Something stands on it, a post or a higher piece: the longest free part is its wall from now on
    for (let i = 0; i <= n; i++) if (up(i)) from = i + 1; else if (i - from > b - a) { a = from; b = i; } if (b - a < n && ((b - a) / n) * w.l > 0.5) { if (a) a++; if (b < n) b--; const m = lerp(-w.l, w.l, (a + b) / 2 / n); w.x += Math.sin(w.a) * m; w.z += Math.cos(w.a) * m; w.l *= (b - a) / n; z.s = clamp(z.s - m, -w.l, w.l); z.to = z.s; } else { a = 0; b = n; }
    w.top = h.slice(a, b + 1).map((v) => (v < -0.1 ? 0 : clamp(v, -0.05, 0.08)));
  }
  #place(z, near = 0) { const w = z.w; if (near) this.#look(z, near); z.pos.set(w.x + Math.sin(w.a) * z.s, z.pos.y || w.y, w.z + Math.cos(w.a) * z.s); if (z.state !== 'off') { const q = w.top && clamp((z.s + w.l) / (w.l * 2)) * (w.top.length - 1), i = Math.floor(q); z.pos.y = this.level.physics.ground(z.pos.x, z.pos.z, w.y + 0.25).y + (w.top ? lerp(w.top[i], w.top[Math.min(i + 1, w.top.length - 1)], q - i) : 0); } z.group.position.copy(z.pos); }
  markers() { return this.list.filter((z) => z.state !== 'off').map((z) => ({ pos: z.pos, label: 'Lizard' })); }
  target(p) { let best = null, bd = 2.7; for (const z of this.list) { if (z.state !== 'sun') continue; const d = p.pos.distanceTo(z.pos); if (d < bd) { bd = d; best = z; } } return best && { pos: best.pos, label: 'Pounce on the lizard', range: 2.7, pounce: true, weight: 0.1 }; }
  /** Away along the wall, to the end that is further from the cat. If she is already there, over the edge and into a crack. */
  #dash(z, d) { const p = this.cat, w = z.w, e = [-w.l, w.l].map((s) => ({ s, d: Math.hypot(w.x + Math.sin(w.a) * s - p.pos.x, w.z + Math.cos(w.a) * s - p.pos.z) })).sort((a, b) => b.d - a.d)[0]; this.game.audio.hiss({ f0: 3200, f1: 5200, t: 0.10, g: 0.04, q: 1.2 }); if (Math.abs(e.s - z.s) < 0.5 || (d < 0.9 && Math.random() < 0.4)) { z.state = 'off'; z.t = rnd(8, 13); z.drop = 0; return; } z.state = 'dash'; z.to = e.s; z.t = 3; }
  /** Something that is not the cat has come too close. */
  flee(z) { if (z.state === 'sun') this.#dash(z, 2); }
  update(dt) {
    const p = this.cat; for (const z of this.list) {
      if (z.state === 'held' || z.state === 'loose') continue; // see Hunt
      const d = p.pos.distanceTo(z.pos), w = z.w; z.group.visible = d < 45 && !(z.state === 'off' && z.drop >= 1); z.t -= dt; if (d > 45) { if (d > 110 && Math.random() < dt * 2) { const w = this.#wall(p.pos, 26, 95, this.list.filter((o) => o !== z).map((o) => o.w)); if (w) { z.w = w; z.yaw = w.a; z.pos.y = w.y; z.state = 'off'; z.t = -1; } } if (z.state === 'off' && z.t < 0) { z.state = 'sun'; z.s = rnd(-0.6, 0.6) * w.l; z.to = z.s; this.#place(z); } continue; } let push = 0, look = 0, want = 0;
      if (z.state === 'off') { z.drop += dt * 5; if (z.t < 0 && d > 5) { z.state = 'sun'; z.s = z.to = rnd(-0.7, 0.7) * w.l; z.t = rnd(2, 5); this.#place(z); } else { z.group.position.y = z.pos.y - z.drop * 0.5; z.group.rotation.set(1.2 * Math.min(1, z.drop), z.yaw, 0, 'YXZ'); } continue; }
      const hit = p.lunging && !z.hit && p.front(tmp, 0.2).setY(z.pos.y).distanceTo(z.pos) < 0.62; if (hit) { z.hit = true; this.earn(p.sneak ? 5 : 3, [p.sneak ? 'So close' : 'Too slow', 'It was here a moment ago', 'Only warm stone'][this.n++ % 3], z.pos); this.game.particles.dust(z.pos, 4, [0.7, 0.66, 0.56]); this.#dash(z, d); } if (!p.lunging) z.hit = false;
      if (z.state === 'sun') {
        const quiet = p.speed < 0.25 && p.grounded && !p.host, fear = p.host && !p.host.free ? 0 : p.stalking ? 0.62 : quiet ? 0.5 : p.speed > 5.5 ? 3 : 1.7; if (d < fear && !p.lunging) this.#dash(z, d); else if (Math.abs(z.s - z.to) < 0.03 && z.t < 0) { z.t = rnd(2.5, 6); if (d > 3 && Math.random() < 0.6) z.to = clamp(z.s + rnd(-0.7, 0.7), -w.l, w.l); }
        // Look at it long enough without moving and it shows how strong it is
        z.still = quiet && d < 3.2 ? z.still + dt : 0; if (z.still > 2.2 && z.still < 5.2) { push = 1; z.to = z.s; if (!z.paid && z.still > 3.4) { z.paid = true; this.earn(3, 'Press-ups, for your benefit', z.pos); } } want = clamp((z.to - z.s) * 6, -0.8, 0.8);
      } else { want = Math.sign(z.to - z.s) * 4.6; if (Math.abs(z.to - z.s) < 0.12) { z.state = 'sun'; z.t = rnd(2, 4); z.v *= 0.2; } }
      z.v = damp(z.v, want, 14, dt); z.s = clamp(z.s + z.v * dt, -w.l, w.l); if (Math.abs(z.v) > 0.08) z.yaw = dampAngle(z.yaw, w.a + (z.v < 0 ? Math.PI : 0), 16, dt); else if (d < 6) look = clamp(wrapAngle(Math.atan2(p.pos.x - z.pos.x, p.pos.z - z.pos.z) - z.yaw), -1.1, 1.1); this.#place(z, d < 20 && dt); z.group.rotation.set(0, z.yaw, 0); if (d < 22) z.pose(dt, { v: Math.abs(z.v), curl: Math.abs(z.v) > 1 ? 0.25 : 1, look, push });
    }
  }
}

/**
 * If the fox pup has come along, it hunts lizards for her: it sees one, creeps up, pounces, brings it and puts it down at her paws. The lizard is not hurt and runs home.
 * As long as that lasts the pup finds its own way (`send` in pup.js): straight lines over free ground, one jump up the wall and one down. If anything comes in between, it lets go and runs back to her.
 */
export class Hunt extends Toy {
  constructor(level, lizards) { super(level, 'hunt'); this.lizards = lizards; this.wait = rnd(4, 7); this.n = 0; this.sure = true; }
  /** Can she be left alone for a moment? Not on somebody's back, in a lap, in the water, in a house or down in the cave. */
  #calm(p) { return !p.host && p.grounded && outAt(p.pos.x, p.pos.z) < -14 && this.level.indoors(p) < 0.05; }
  #y(x, z, y) { return this.level.physics.ground(x, z, y + 0.4).y; }
  /** Free ground in a straight line? */
  #open(a, b) { const ph = this.level.physics, n = Math.ceil(flat(a, b) / 0.2); let y = a.y; for (let i = 1; i <= n; i++) { const x = a.x + (b.x - a.x) * i / n, z = a.z + (b.z - a.z) * i / n, g = this.#y(x, z, y); if (Math.abs(g - y) > 0.3 || ph.solid(x, g + 0.3, z, 0.13)) return false; y = g; } return true; }
  /** The place on the ground from which it can jump up to `at`, on the side of the wall where `from` is if possible. */
  #foot(w, at, from) { const nx = Math.cos(w.a), nz = -Math.sin(w.a), side = Math.sign((from.x - w.x) * nx + (from.z - w.z) * nz) || 1; for (const s of [side, -side]) { const r = (w.w + 0.46) * s, q = new V(at.x + nx * r, 0, at.z + nz * r); q.y = this.level.physics.ground(q.x, q.z, w.y - 0.1).y; if (at.y - q.y < 1.75 && this.#open(from, q)) return q; } return null; }
  update(dt) {
    const P = this.game.pup, p = this.cat; if (this.loose) this.#run(dt, this.loose); if (this.on && !P?.job) { if (this.on.got) this.#free(this.on.z); this.on = null; this.#rest(false); }
    if (!P?.on || P.gone > 0 || P.job || this.loose || this.game.state !== 'play' || !this.#calm(p) || (this.wait -= dt) > 0) return; this.wait = 0.7; let best = null, bd = 8; const cats = this.level.toys.find((t) => t.id === 'strays')?.list || []; // where one of the island cats is lying it does not dare
    for (const z of this.lizards.list) { const d = p.pos.distanceTo(z.pos); if (z.state !== 'sun' || d > bd || d < 2 || flat(P.pos, z.pos) > 9 || cats.some((k) => k.pos.distanceTo(z.pos) < 1.6)) continue; const e = Math.abs(z.s - 0.25) < z.w.l ? 1 : -1, on = new V(z.pos.x - Math.sin(z.w.a) * 0.25 * e, z.pos.y, z.pos.z - Math.cos(z.w.a) * 0.25 * e), foot = this.#foot(z.w, on, P.pos); if (foot) { bd = d; best = { z, on, foot, yaw: z.w.a + (e < 0 ? Math.PI : 0) }; } }
    if (!best) return; const J = this.on = { ...best, state: 'see', t: 0, stuck: 0 }; P.send((dt) => (this.on === J ? this.#step(dt, J, P, this.cat) : null)); if (!this.told) { this.told = true; this.game.hud.hint('The pup has seen something', 3); }
  }
  #to(J, state) { J.state = state; J.t = 0; J.stuck = 0; }
  /** Over the ground towards q at speed v, round what is in the way as far as that goes. Gives back how far it still is. */
  #walk(P, q, v, dt, J) { const x = P.pos.x, z = P.pos.z, d = flat(P.pos, q), s = Math.min(v * dt, d); if (d > 0.01) { P.pos.x += (q.x - x) / d * s; P.pos.z += (q.z - z) / d * s; this.level.physics.resolve(P.pos, 0.15, 0.4, 0.3); P.yaw = dampAngle(P.yaw, Math.atan2(q.x - x, q.z - z), 11, dt); } P.pos.y = damp(P.pos.y, this.#y(P.pos.x, P.pos.z, P.pos.y), 22, dt); const l = flat(P.pos, q); J.stuck = d - l < s * 0.4 && s > 1e-4 ? J.stuck + dt : 0; return l; }
  /** Through the air between the ground at a and the top of the wall at b: up first and then over, so that it clears the edge. The way down is the same, backwards. */
  #jump(P, a, b, u) { const k = smooth(0.18, 1, u); P.pos.lerpVectors(a, b, k); P.pos.y = a.y + (b.y - a.y) * (1 - (1 - u) ** 2.6) + Math.sin(u * Math.PI) * (0.12 + 0.10 * (b.y - a.y)); }
  #step(dt, J, P, p) {
    const z = J.z, A = this.game.audio; J.t += dt; J.quit ||= p.host || flat(p.pos, P.pos) > 13 || this.game.state === 'complete'; const face = (q, k = 8) => { P.yaw = dampAngle(P.yaw, Math.atan2(q.x - P.pos.x, q.z - P.pos.z), k, dt); }, hold = J.got ? () => this.#mouth(P, z, dt) : undefined;
    if ('see creep ready'.includes(J.state)) { if (J.quit) this.#to(J, 'back'); else if (z.state !== 'sun') this.#to(J, 'lost'); else { z.to = z.s; z.t = 1; } }
    switch (J.state) {
      case 'see': face(z.pos, 6); if (J.t > 0.9) this.#to(J, 'creep'); return { look: z.pos };
      case 'creep': { const d = this.#walk(P, J.foot, clamp(flat(P.pos, J.foot) * 0.8, 0.5, 1.5), dt, J); if (d < 0.05) this.#to(J, 'ready'); else if (J.stuck > 0.6 || J.t > 12) this.#to(J, 'back'); return { speed: 0.9, look: z.pos, up: -0.02 }; }
      case 'ready': face(z.pos, 9); P.yaw += Math.sin(J.t * 26) * 0.035 * smooth(0.15, 0.4, J.t); if (J.t > 0.7) { J.a = P.pos.clone(); J.b = J.on.clone(); this.#to(J, 'up'); A.jump(); } return { look: z.pos, up: -0.035, tilt: -0.1 };
      case 'up': { const T = 0.40 + 0.10 * (J.b.y - J.a.y), u = clamp(J.t / T); this.#jump(P, J.a, J.b, u); P.yaw = dampAngle(P.yaw, J.yaw, u > 0.45 ? 16 : 0, dt);
        if (u > 0.8 && !J.tried) { J.tried = true; if (z.state === 'sun' && (this.sure || Math.random() < 0.78)) { J.got = true; z.state = 'held'; z.hit = false; A.hiss({ f0: 2600, f1: 1500, t: 0.10, g: 0.06, q: 1 }); } else this.lizards.flee(z); } if (u >= 1) { A.footstep?.('hard', 0.3); this.#to(J, 'top'); } return { pose: 'pounce', then: hold }; }
      case 'top': if (J.t > (J.got ? 0.55 : 1.1)) { J.a = P.pos.clone(); J.b = this.#foot(z.w, P.pos, { ...p.pos, y: J.foot.y }) || J.foot; if (!this.#fits(J.b)) J.b = J.foot; this.#to(J, 'down'); } return { look: J.got ? p.pos : z.pos, then: hold };
      case 'down': { const u = clamp(J.t / (0.34 + 0.08 * (J.a.y - J.b.y))); face(J.b, 14); this.#jump(P, J.b, J.a, 1 - u); if (u >= 1) { A.footstep?.('sand', 0.3); this.#to(J, J.got ? 'bring' : 'lost'); } return { pose: 'pounce', then: hold }; }
      case 'bring': { const d = this.#walk(P, p.pos, Math.max(2.7, p.speed + 1.2), dt, J), end = J.quit || J.stuck > 0.6 || J.t > 9; if (d < 0.92 && Math.abs(p.pos.y - P.pos.y) < 0.5) this.#to(J, 'give'); else if (end) { this.#free(z); J.got = false; this.#rest(false); this.#to(J, 'back'); } return { speed: p.speed > 1 ? p.speed + 1.2 : 2.7, look: p.pos, then: hold }; }
      case 'give': face(p.pos, 9); if (J.t > 0.45 && J.got) { J.got = false; this.#free(z); this.#gift(z, P, p); } if (J.t > 1.5) { this.on = null; return null; } return { look: J.got || J.t < 0.7 ? tmp.copy(P.pos).add(tmp2.set(Math.sin(P.yaw) * 0.4, 0, Math.cos(P.yaw) * 0.4)) : p.pos, tilt: 0.30 * smooth(0, 0.35, J.t) * smooth(0.95, 0.65, J.t), up: J.t > 0.95 ? Math.sin(clamp((J.t - 0.95) / 0.4) * Math.PI) * 0.2 : 0, pose: J.t > 0.95 && J.t < 1.35 ? 'pounce' : 'stand', then: hold };
      case 'lost': face(z.pos, 6); if (J.t > 1) { this.#rest(false); this.#to(J, 'back'); } return { look: z.pos };
      default: { const d = this.#walk(P, p.pos, clamp(flat(p.pos, P.pos) * 2.5, 2, 9), dt, J); if (d < 1.3 || J.stuck > 0.5 || J.t > 6 || p.host) { this.on = null; if (this.wait < 5) this.#rest(false); return null; } return { speed: clamp(d * 2.5, 2, 9), look: p.pos }; }
    }
  }
  #fits(q) { return !this.level.physics.solid(q.x, q.y + 0.3, q.z, 0.1); }
  /** How long until the next one. When there are no more points in it, it still hunts now and then. */
  #rest(won) { this.sure = !won; const a = this.activity; this.wait = a && a.got >= a.cap ? rnd(80, 130) : won ? rnd(22, 36) : rnd(12, 20); }
  /** Crosswise between the teeth, tail curled, legs going. */
  #mouth(P, z, dt) { const h = P.fox.b.head; h.updateWorldMatrix(true, false); h.localToWorld(z.pos.set(...P.coat.grip)); z.pos.y -= 0.014; z.group.visible = true; z.group.position.copy(z.pos); z.group.rotation.set(0, P.yaw + Math.PI / 2, 0); z.pose(dt, { v: 0.35, curl: 1, held: 1 }); }
  #free(z) { const P = this.game.pup, x = z.pos.x, y = z.pos.z; z.state = 'loose'; z.age = 0; z.v = 0; z.yaw = z.group.rotation.y; z.pos.set(x, this.#y(x, y, (P?.pos.y ?? z.pos.y) + 0.1), y); z.group.position.copy(z.pos); z.group.rotation.set(0, z.yaw, 0); this.loose = z; }
  #gift(z, P, p) {
    const G = this.game, a = this.activity; if (a.got < a.cap) this.earn(4, ['A lizard, from your pup', 'Another one, just for you', 'Put down right at your paws'][this.n++ % 3], z.pos); p.happy = 4; P.yip(0.8); G.particles.hearts?.(tmp.copy(P.pos).setY(P.pos.y + 0.4), 3);
    if (!this.gave) { this.gave = true; this.level.later(0.6, () => G.hud.hint('The pup has caught a lizard for you. It is not hurt', 4.5)); } this.#rest(true);
  }
  /** Gets its breath back, tail held high, and is off to its own wall and into a crack. */
  #run(dt, z) {
    z.age += dt; const w = z.w, sn = Math.sin(w.a), cs = Math.cos(w.a), s = clamp((z.pos.x - w.x) * sn + (z.pos.z - w.z) * cs, -w.l * 0.8, w.l * 0.8), q = tmp.set(w.x + sn * s, 0, w.z + cs * s), d = flat(z.pos, q), near = this.cat.pos.distanceTo(z.pos) < 45; if (z.age < 1.1) { z.group.visible = near; z.pose(dt, { v: 0, curl: 1, push: z.age > 0.35 ? 1 : 0 }); return; }
    if (d < w.w * 0.5 || z.age > 7 || !near) { z.state = 'off'; z.t = rnd(9, 14); z.drop = 1; z.v = 0; z.group.visible = false; z.pos.y = w.y; this.loose = null; return; }
    z.v = damp(z.v, 4.4, 9, dt); z.yaw = dampAngle(z.yaw, Math.atan2(q.x - z.pos.x, q.z - z.pos.z), 14, dt); z.pos.x += (q.x - z.pos.x) / d * z.v * dt; z.pos.z += (q.z - z.pos.z) / d * z.v * dt; if (d > w.w + 0.3) this.level.physics.resolve(z.pos, 0.05, 0.1, 0.12); z.pos.y = damp(z.pos.y, d > w.w + 0.05 ? this.#y(z.pos.x, z.pos.z, z.pos.y - 0.2) : z.pos.y, 20, dt); z.group.visible = true; z.group.position.copy(z.pos); z.group.rotation.set(0, z.yaw, 0); z.pose(dt, { v: z.v, curl: 0.9 });
  }
}
