import * as THREE from 'three';
import { lerp } from '../../../core/util.js';
import { Walls } from '../../../core/walls.js';
import { photo } from '../../../photo/state.js';
import { softDot } from '../../../world/textures.js';
import { RoomKit, join, metric } from './whiterooms.js';

// Rooms that are only made when somebody comes near, a little with every picture, so that nobody sees the game stumble. The walls, the floor and the roof of the house stand there from the start; what a room is made of from inside, and all that is in it, comes later.
// Everything is counted from the place of the house, like the house itself.

const HALF = Math.PI / 2, LIE = { front: [0, 1], back: [0, -1], right: [1, 1], left: [1, -1] };
/** Lit by the open sky a wall is brighter than a camera set for a room would like, see shop.js. */
const TONE = () => [1.06, 1.06, 1.08].map((v) => v * (photo.on ? 2.2 : 1));

/** A face of a wall in pieces of about `step`, so that the light can change along it. It runs from a to b, looks the way `lie` says and lies at `at`. top: its height, a number or a function. holes: [from, to, y, h]. */
export function plaster(k, mat, lie, at, a, b, y0, top, holes = [], step = 0.45) {
  const [side, s] = LIE[lie], flip = (s < 0) !== !!side, T = typeof top === 'function' ? top : () => top, cut = (p, q, more) => { const l = [p, ...more.filter((v) => v > p + 1e-3 && v < q - 1e-3).sort((m, n) => m - n), q], out = [p]; for (let i = 1; i < l.length; i++) { const n = Math.ceil((l[i] - l[i - 1]) / step - 1e-6); for (let j = 1; j <= n; j++) out.push(lerp(l[i - 1], l[i], j / n)); } return out; };
  const low = Math.min(T(a), T(b)), us = cut(a, b, [...holes.flatMap((h) => [h[0], h[1]]), (a + b) / 2]), ys = cut(y0, low, holes.flatMap((h) => [h[2], h[2] + h[3]])), n = ys.length - 1, high = Math.max(...us.map(T)) - low, more = high > 0.01 ? Math.ceil(high / step) : 0, P = [], N = [], U = [], y = (j, u) => (j <= n ? ys[j] : low + ((T(u) - low) * (j - n)) / more);
  for (let i = 1; i < us.length; i++) for (let j = 0; j < n + more; j++) {
    const u0 = us[i - 1], u1 = us[i], um = (u0 + u1) / 2, ym = (y(j, um) + y(j + 1, um)) / 2; if (holes.some((h) => um > h[0] && um < h[1] && ym > h[2] && ym < h[2] + h[3])) continue; const Q = [[u0, y(j, u0)], [u1, y(j, u1)], [u1, y(j + 1, u1)], [u0, y(j + 1, u0)]];
    for (const c of flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) { const [u, v] = Q[c]; side ? P.push(at, v, u) : P.push(u, v, at); side ? N.push(s, 0, 0) : N.push(0, 0, s); U.push(u / 2, v / 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return k.add(mat, g);
}
/** A level sheet from x0 to x1 and z0 to z1, in pieces small enough for the light. Its boards run along x. */
export const ground = (k, mat, x0, x1, z0, z1, y, step = 0.4) => k.add(mat, metric(new THREE.PlaneGeometry(x1 - x0, z1 - z0, Math.ceil((x1 - x0) / step), Math.ceil((z1 - z0) / step)).rotateX(-HALF), false), (x0 + x1) / 2, y, (z0 + z1) / 2);

/**
 * How bright it is in a room without the saved light of the Photo picture: every point gets its share of the windows and doors.
 * rooms: [{ x0, x1, z0, z1, base, lights: [[x, y, z, which way it shines in x and z, how much]] }]. floor and top(x, z): where it gets darker toward the edges.
 */
export function daylight(rooms, floor, top) {
  return (x, y, z, nx, ny, nz) => {
    const r = rooms.find((q) => x > q.x0 - 0.05 && x < q.x1 + 0.05 && z > q.z0 - 0.05 && z < q.z1 + 0.05) || rooms[0]; let e = r.base; for (const [lx, ly, lz, ax, az, k] of r.lights) { const dx = lx - x, dy = ly - y, dz = lz - z, d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2) + 1e-4; e += (k * 2 * (0.25 + 0.75 * Math.max(0, -(dx * ax + dz * az) / d)) * Math.max(0, 0.36 + (0.64 * (dx * nx + dy * ny + dz * nz)) / d)) / (d2 + 1.2); }
    const w = (d, n) => 1 - 0.3 * Math.exp(-Math.max(0, d) / 0.3) * (1 - Math.abs(n)); return Math.min(1.3, e) * w(y - floor, ny) * w(top(x, z) - y, ny) * w(Math.min(x - r.x0, r.x1 - x), nx) * w(Math.min(z - r.z0, r.z1 - z), nz);
  };
}

/**
 * What is inside a house. `make(S)` is a generator: every `yield` in it is a place where the rest can wait for the next picture. S has what the furniture in whiterooms.js needs (q, dots, glass, prints, shells), and `add(object)` for what is not merged.
 * o: { make, light: see daylight(), mid: [x, z] of the rooms, from: how near she has to be for it to be made, to: how far it can be seen, prints: () => material, looks: materials that nobody else has, so that the graphics card meets them behind the loading screen }
 */
export class Inside {
  constructor(level, k, o) {
    this.level = level; this.k = k; this.o = { from: 115, to: 48, near: 3, budget: 5, ...o }; this.at = k.world(o.mid[0], 0, o.mid[1]); this.ready = false; this.work = null; this.slow = 0; this.group = new THREE.Group(); this.group.position.copy(k.group.position); this.group.rotation.y = k.yaw; level.scene.add(this.group); this.waiting = [];
    level.fades.push({ m: this.group, x: this.at.x, z: this.at.z, r: 0, from: 0, to: this.o.to });
    // One tiny triangle of everything special, seen only by the very first picture
    if (o.looks) { const g = new THREE.PlaneGeometry(0.01, 0.01); g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(12).fill(1), 3)); this.swatch = new THREE.Group(); this.swatch.visible = false; for (const m of o.looks()) { const s = new THREE.Mesh(g, m); s.receiveShadow = true; s.userData.noWall = true; this.swatch.add(s); } this.group.add(this.swatch); }
  }
  /** Lit by the light that tools/light has traced, or by our own? */
  get traced() { return !!photo.light?.boxes.some((b) => b.room && Math.hypot(b.x - this.at.x, b.z - this.at.z) < this.o.near); }
  update() {
    if (this.ready) return; const c = this.level.game.camera.position; if (!this.work && Math.hypot(c.x - this.at.x, c.z - this.at.z) > this.o.from) return; const t = performance.now(); this.work ||= this.#all(); do { if (this.work.next().done) { this.ready = true; return; } } while (performance.now() - t < this.o.budget);
  }
  /** All of it at once, for tools and tests. */
  now() { this.work ||= this.#all(); while (!this.ready) this.ready = !!this.work.next().done; }
  *#all() {
    const { level, k, o } = this, q = new RoomKit(level.physics, { ...k.o, yaw: k.yaw }), boxes = [], lit = !this.traced, tone = TONE(), S = { level, q, k, c: o.paint, dots: [], glass: [], prints: [], shells: [], add: (m) => { m.traverse?.((e) => { if (e.isMesh) e.receiveShadow = true; }); this.group.add(m); return m; } }, solid = q.solid.bind(q); this.S = S; // S.shade(geometry): our own light on its corners. S.bright(x, y, z, nx, ny, nz): how much there is at one place
    const shade = (S.shade = (g, each = 1) => { if (!lit) return; const p = g.attributes.position.array, n = g.attributes.normal.array, c = g.attributes.color, a = c.array, z = c.itemSize; for (let i = 0, j = 0; i < p.length; i += 3, j += z) { const f = o.light(p[i], p[i + 1], p[i + 2], n[i], n[i + 1], n[i + 2]); a[j] *= f * tone[0] * each; a[j + 1] *= f * tone[1] * each; a[j + 2] *= f * tone[2] * each; } });
    this.bright = S.bright = (...at) => (lit ? o.light(...at) * tone[1] : 1);
    q.solid = (w, d, x, z, top, bottom, ry = 0, tag) => { if (tag !== 'thin' && Math.min(w, d) > 0.2) boxes.push([w, d, x, z, Array.isArray(top) ? Math.max(...top) : top, bottom, ry]); return solid(w, d, x, z, top, bottom, ry, 'nocam'); };
    yield* o.make(S);
    // The camera keeps out of the furniture as well. That is not in what walls.js knows, which was put together when the level was built
    { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial(), list = boxes.map(([w, d, x, z, t, b, ry]) => new THREE.BoxGeometry(w, t - b, d).applyMatrix4(new THREE.Matrix4().makeRotationY(ry).setPosition(x, (t + b) / 2, z))); if (list.length) { g.add(new THREE.Mesh(join(list), m)); g.position.copy(this.group.position); g.rotation.y = k.yaw; const R = o.reach || 14, area = { x0: Math.floor(this.at.x) - R, z0: Math.floor(this.at.z) - R, w: 2 * R, d: 2 * R }, own = new Walls({ scene: g, terrain: {} }, area), W = level.game.rig?.walls; if (W) { const ray = W.ray.bind(W); W.ray = (x, y, z, dx, dy, dz, max) => { const d = ray(x, y, z, dx, dy, dz, max); if (x < area.x0 || z < area.z0 || x > area.x0 + area.w || z > area.z0 + area.d) return d; const b = W.back, e = own.ray(x, y, z, dx, dy, dz, d); W.back = e < d ? own.back : b; return e; }; } } } yield;
    for (const [mat, list] of q.parts) { let n = 0; for (const g of list) { if (g.attributes.color) shade(g, 1); if ((n += g.attributes.position.count) > 900) { n = 0; yield; } } const m = new THREE.Mesh(join(list), mat); m.castShadow = !mat.userData.noCast; m.receiveShadow = true; this.group.add(m); q.parts.delete(mat); yield; }
    if (S.prints.length) { const g = join(S.prints); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); yield; shade(g, 1); const m = new THREE.Mesh(g, o.prints()); m.receiveShadow = true; this.group.add(m); yield; }
    if (S.shells.length) { const g = join(S.shells); if (g.attributes.color) shade(g, 1); this.group.add(new THREE.Mesh(g, o.shells)); yield; }
    const blobs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-HALF), new THREE.MeshBasicMaterial({ map: softDot(), transparent: true, opacity: photo.on ? 0.5 : 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), Math.max(1, S.dots.length)), t = new THREE.Object3D(); blobs.count = S.dots.length; S.dots.forEach(([x, z, w, l, ry, y], i) => { t.position.set(x, y + 0.004 + (i % 40) * 0.00015, z); t.rotation.y = ry; t.scale.set(w, 1, l); t.updateMatrix(); blobs.setMatrixAt(i, t.matrix); }); blobs.renderOrder = 1; blobs.userData.noWall = true; this.group.add(blobs); if (this.swatch) this.group.remove(this.swatch); this.S = null; for (const f of this.waiting) f();
  }
  /** Calls f when everything is there. */
  then(f) { this.ready ? f() : this.waiting.push(f); }
}
