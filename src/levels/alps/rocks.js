import * as THREE from 'three';
import { clamp, distToPath, lerp, noise2, rng, smooth, TAU } from '../../core/util.js';
import { block, boulder, capstone, crag, erratic, fin, leaning, split, stones, whaleback } from './nature.js';
import { BOULDERS, CRAGS, FOXWAY, PATHS, PISTE, PLACES, POWDER, ROCKS, ROOFS, WIND, lakeAt, quiet } from './layout.js';
import { air } from './snow.js';

// All the rock on the mountain. No two that can be seen together are of the same kind and shape, and all of it is put into one mesh per piece of map, so that variety costs nothing.

const V = THREE.Vector3, TILE = 64, UP = new V(0, 1, 0), v = (x, y, z) => new V(x, y, z);

/** What stands at each of the CRAGS, in the same order. Fins and other tall things are on the skyline, whalebacks on open slopes; only every fourth or so is layered. */
const PLAN = ['fins', 'layers', 'whale', 'fins', 'layers', 'erratics', 'layers', 'split', 'leaning', 'fins', 'whale', 'split', 'whale', 'fins', 'erratics', 'leaning', 'layers', 'scree'];
/** The same mountain, but not the same stone: how light it is, and how warm. */
const TINT = { fins: [0.86, -0.02], layers: [1, 0.02], whale: [1.06, 0.03], erratics: [0.98, 0], split: [1.05, -0.02], leaning: [0.94, 0.06], scree: [1.18, 0.01] };

/** Collects rocks that stay where they are and makes one mesh of rock and one of snow for each square of the map. */
class Bake {
  constructor(H) { this.H = H; this.tiles = new Map(); }
  /** Adds a shape at m. Returns its triangles in the world, for the colliders. `tint` is how light and how warm, `size` the scale, for patterns that must keep their size. */
  add(g, snow, m, size, x, z, [light, warm] = [1, 0], off = 0, lift = 0.02) {
    const k = Math.floor(x / TILE) + ',' + Math.floor(z / TILE); if (!this.tiles.has(k)) this.tiles.set(k, { x: (Math.floor(x / TILE) + 0.5) * TILE, z: (Math.floor(z / TILE) + 0.5) * TILE, rock: null, snow: null }); const T = this.tiles.get(k), nm = new THREE.Matrix3().getNormalMatrix(m), flip = m.determinant() < 0, p = v(), n = v();
    const part = (geo, key) => {
      const o = (T[key] ||= { pos: [], nor: [], uv: [], col: [], look: [], idx: [] }), A = geo.attributes, at = o.pos.length / 3, out = []; for (let i = 0; i < A.position.count; i++) {
        p.fromBufferAttribute(A.position, i).applyMatrix4(m); n.fromBufferAttribute(A.normal, i).applyMatrix3(nm).normalize(); out.push(p.x, p.y, p.z); o.pos.push(p.x - T.x, p.y - 400, p.z - T.z); o.nor.push(n.x, n.y, n.z);
        // Height above the ground as it is here, so that the snow is blown up against the real foot of the rock
        if (key === 'snow') o.uv.push(0, A.uv.getY(i)); else { o.uv.push(A.uv.getX(i) * size + off, (p.y - this.H(p.x, p.z)) / Math.min(size, 5) + lift); o.col.push(A.color.getX(i) * light * (1 + warm), A.color.getY(i) * light, A.color.getZ(i) * light * (1 - warm)); if (A.aLook) o.look.push(A.aLook.getX(i), A.aLook.getY(i), A.aLook.getZ(i)); else o.look.push(0, 0, 0); }
      }
      const I = geo.index ? geo.index.array : Array.from({ length: A.position.count }, (_, i) => i), tri = []; for (let i = 0; i < I.length; i += 3) { const a = I[i], b = I[i + (flip ? 2 : 1)], c = I[i + (flip ? 1 : 2)]; o.idx.push(at + a, at + b, at + c); tri.push(a, b, c); } return { P: out, I: tri };
    };
    return { rock: part(g, 'rock'), snow: snow ? part(snow, 'snow') : null };
  }
  finish(M) {
    const all = []; for (const T of this.tiles.values()) for (const key of ['rock', 'snow']) { const o = T[key]; if (!o) continue; const g = new THREE.BufferGeometry(), f = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); f('position', o.pos, 3); f('normal', o.nor, 3); f('uv', o.uv, 2); if (key === 'rock') { f('color', o.col, 3); f('aLook', o.look, 3); } g.setIndex(o.idx); const m = new THREE.Mesh(g, M[key]);
      // Kept far below its own zero, because snow sways the more the higher it is above it
      m.position.set(T.x, 400, T.z); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); all.push(m); } return all;
  }
}

/** Boxes that follow the shape one sees, from its triangles: a grid of cells, each as high as the rock is there and sloping with it. `hung` lists stretches [first, count] of rock (and of snow, hungSnow) that one can walk under. */
function collide(ph, H, { rock, snow }, { yaw, cell, hung = [], hungSnow = [] }) {
  const c = Math.cos(yaw), s = Math.sin(yaw), ox = rock.P[0], oz = rock.P[2], loc = (x, z) => [(x - ox) * c - (z - oz) * s, (x - ox) * s + (z - oz) * c], step = cell / 3; let u0 = 1e9, w0 = 1e9, u1 = -1e9, w1 = -1e9; const flat = (P) => { const L = new Float32Array((P.length / 3) * 2); for (let i = 0; i < P.length; i += 3) { const [u, w] = loc(P[i], P[i + 2]); L[(i / 3) * 2] = u; L[(i / 3) * 2 + 1] = w; } return L; };
  const R = flat(rock.P); for (let i = 0; i < R.length; i += 2) { u0 = Math.min(u0, R[i]); u1 = Math.max(u1, R[i]); w0 = Math.min(w0, R[i + 1]); w1 = Math.max(w1, R[i + 1]); } const nx = Math.ceil((u1 - u0) / cell), nz = Math.ceil((w1 - w0) / cell), NX = nx * 3, NZ = nz * 3, layers = [0, 1].map(() => ({ hi: new Float32Array(NX * NZ).fill(-1e9), lo: new Float32Array(NX * NZ).fill(1e9) }));
  const paint = ({ P, I }, L, over) => { for (let t = 0; t < I.length; t += 3) { const [a, b, d] = [I[t], I[t + 1], I[t + 2]], au = L[a * 2], av = L[a * 2 + 1], bu = L[b * 2], bv = L[b * 2 + 1], du = L[d * 2], dv = L[d * 2 + 1], D = (bv - dv) * (au - du) + (du - bu) * (av - dv); if (Math.abs(D) < 1e-9) continue; const F = layers[over(t) ? 1 : 0];
    for (let j = Math.max(0, Math.ceil((Math.min(av, bv, dv) - w0) / step - 0.5)); j < NZ && w0 + (j + 0.5) * step <= Math.max(av, bv, dv); j++) for (let i = Math.max(0, Math.ceil((Math.min(au, bu, du) - u0) / step - 0.5)); i < NX && u0 + (i + 0.5) * step <= Math.max(au, bu, du); i++) { const u = u0 + (i + 0.5) * step, w = w0 + (j + 0.5) * step, p = ((bv - dv) * (u - du) + (du - bu) * (w - dv)) / D, q = ((dv - av) * (u - du) + (au - du) * (w - dv)) / D, r = 1 - p - q; if (p < -1e-6 || q < -1e-6 || r < -1e-6) continue; const y = p * P[a * 3 + 1] + q * P[b * 3 + 1] + r * P[d * 3 + 1], k = j * NX + i; if (y > F.hi[k]) F.hi[k] = y; if (y < F.lo[k]) F.lo[k] = y; } } };
  paint(rock, R, (t) => hung.some(([f, n]) => t >= f && t < f + n)); if (snow) paint(snow, flat(snow.P), (t) => hungSnow.some(([f, n]) => t >= f && t < f + n));
  // A box for `n` by `n` cells from i, j. Only as wide as the rock is, and tilted along the steeper of its two directions, unless it is a wall. Large ones only where that comes close to what one sees
  const box = (q, F, i, j, n) => {
    const S = [], m = n * 3; let lo = 1e9; for (let b = 0; b < m; b++) for (let a = 0; a < m; a++) { const X = i * 3 + a, Z = j * 3 + b; if (X >= NX || Z >= NZ) continue; const k = Z * NX + X; if (F.hi[k] < -1e8) continue; const u = u0 + (X + 0.5) * step, w = w0 + (Z + 0.5) * step; if (F.hi[k] > H(ox + u * c + w * s, oz - u * s + w * c) + 0.05) { S.push([u, w, F.hi[k]]); lo = Math.min(lo, F.lo[k]); } }
    if (!S.length) return true; if (n > 1 ? S.length < m * m : S.length < 4) return n === 1;
    const N = S.length, avg = (d) => S.reduce((e, p) => e + p[d], 0) / N, M = [avg(0), avg(1), avg(2)], fit = (d) => { let e = 0, f = 0; for (const p of S) { e += (p[d] - M[d]) * (p[2] - M[2]); f += (p[d] - M[d]) ** 2; } return f ? e / f : 0; }, gu = fit(0), gw = fit(1), al = Math.abs(gu) > Math.abs(gw), r = al ? gu : gw, D = al ? 0 : 1, steep = Math.abs(r) > 1.35; if (n > 1 && (steep || S.some((p) => Math.abs(M[2] + r * (p[D] - M[D]) - p[2]) > 0.09))) return false;
    const e = [0, 1].map((d) => [Math.min(...S.map((p) => p[d])) - step / 2, Math.max(...S.map((p) => p[d])) + step / 2]), mid = e.map((p) => (p[0] + p[1]) / 2), half = e.map((p) => (p[1] - p[0]) / 2), k = steep ? 0 : r * half[D], top = steep ? [...S].sort((p, o) => p[2] - o[2])[N >> 1][2] : M[2] + r * (mid[D] - M[D]), x = ox + mid[0] * c + mid[1] * s, z = oz - mid[0] * s + mid[1] * c, g = H(x, z); ph.addBox({ x, z, hx: half[1 - D], hz: half[D], top: [top - k, top + k], bottom: q && lo > g + 0.12 ? lo : g - 1, yaw: al ? yaw + Math.PI / 2 : yaw, tag: 'rock' }); return true;
  };
  for (const [q, F] of layers.entries()) { const go = (i, j, n) => { if (i >= nx || j >= nz || box(q, F, i, j, n)) return; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) go(i + (a * n) / 2, j + (b * n) / 2, n / 2); }; for (let j = 0; j < nz; j += 4) for (let i = 0; i < nx; i += 4) go(i, j, 4); }
}

/** Puts every rock on the mountain: what one sees, what one bumps into, and the small stuff round the feet. The meshes go into level.woods, so they vanish with everything else when the cat is under the snow. */
export function buildRocks(level) {
  const { scene, physics: ph, treeMats: M } = level, H = level.terrain.heightAt, R = rng(4711), bake = new Bake(H), near = level.lowTrees || [], done = [];
  // Library. Every shape is used a few times, never the same way
  const lib = { cob: [1, 2, 3, 4, 5].map((s) => erratic(s, { fine: 4 })), big: [11, 12, 13].map((s) => erratic(s, { fine: 8 })), block: [1, 2, 3, 4, 5, 6].map(block), shard: [3, 8, 12].map((s) => fin(s, { blades: 1 })), layered: [1, 2].map(boulder), chip: [1, 2, 3].map(stones) };
  // The fox keeps her doorstep and her way home clear
  const fox = (x, z, r) => Math.hypot(x - PLACES.den.x, z - PLACES.den.z) > 6 + r && distToPath(x, z, FOXWAY) > 2 + r;
  const free = (x, z, gap) => Math.hypot(x, z) < 119 && fox(x, z, 0.3 + gap) && !quiet(x, z) && lakeAt(x, z) < 0.01 && PATHS.every((p) => distToPath(x, z, p) > 1.5 + gap) && distToPath(x, z, PISTE) > 5.4 + gap && POWDER.every((p) => Math.hypot(x - p.x, z - p.z) > p.r + gap) && [[PLACES.hut, 11], [PLACES.portal, 9], [PLACES.tooth, 8], [PLACES.shelter, 4.5], [PLACES.bench, 3], [PLACES.glade, 8.5], [PLACES.hollow, 3.5], [{ x: -62, z: 55.4 }, 2.6], [{ x: -86.4, z: 60.2 }, 3]].every(([p, d]) => Math.hypot(x - p.x, z - p.z) > d + gap) && near.every((t) => Math.hypot(x - t.x, z - t.z) > t.r + 0.4 + gap);
  const slope = (x, z, d = 1.5) => v(H(x - d, z) - H(x + d, z), 2 * d, H(x, z - d) - H(x, z + d)).normalize(), low = (x, z, w) => Math.min(H(x, z), ...[[-1, 0], [1, 0], [0, -1], [0, 1]].map(([a, b]) => H(x + a * w, z + b * w)));
  /** On a slope things stand deeper, so that their lower side is in the snow too. */
  const foot = (x, z, w) => (low(x, z, w) + H(x, z)) / 2;
  /** One shape in one place. `y` counts from the ground, `lie` is how far it leans with the slope, rx and rz tip it. */
  const set = (g, { x, z, s, y = 0, ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1, lie = 0, base, tint, cell, hit = true }) => {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')); if (lie) q.premultiply(new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(UP, slope(x, z, s * 0.35)), lie)); const m = new THREE.Matrix4().compose(v(x, (base ?? H(x, z)) + y, z), q, v(s * sx, s * sy, s * sz)), w = bake.add(g.rock, g.snow, m, s, x, z, tint, R.range(0, 9)); if (hit) collide(ph, H, w, { yaw: ry, cell: cell ?? clamp(s * 0.085, 0.24, 0.62), hung: g.layers?.map(([f, n]) => [f, n]) || [], hungSnow: g.snowLayers || [] }); return m;
  };
  const tone = (kind) => [TINT[kind][0] * R.range(0.93, 1.07), TINT[kind][1] + R.range(-0.015, 0.015)], pick = (l) => l[Math.floor(R() * l.length)];
  /** Blocks and splinters scattered below something: many small ones, a few big ones, which have rolled furthest. `way` is the direction of the fan. */
  const scree = (x, z, r0, r1, way, wide, n, big) => {
    const put = []; for (let i = 0; i < n * 6 && put.length < n; i++) { const u = R(), s = 0.24 + (big - 0.24) * u ** 3.2, f = clamp(0.12 + 0.55 * (s / big) + R.range(-0.2, 0.42)), r = lerp(r0, r1, f), a = way + R.range(-1, 1) * wide * (0.6 + 0.4 * f), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (!free(px, pz, s * 0.5) || put.some((q) => Math.hypot(q[0] - px, q[1] - pz) < (q[2] + s) * 0.42) || ROCKS.some((b) => Math.hypot(b.x - px, b.z - pz) < (b.s + s) * 0.5)) continue; put.push([px, pz, s]); set(pick(lib.block), { x: px, z: pz, s, y: s * R.range(0.08, 0.24), ry: R() * TAU, rx: R.range(-0.6, 0.6), rz: R.range(-0.6, 0.6), sx: R.range(0.8, 1.25), sy: R.range(0.75, 1.2), tint: tone('scree'), hit: s > 0.5 }); }
  };
  const down = (x, z) => { const n = slope(x, z, 5); return Math.atan2(n.z, n.x); };

  /** Earth and gravel where no snow gets in: a ragged patch that follows the ground and dips under the snow at its edge. */
  const dryGround = (x, z, s, ry, [dx, dz, rx, rz], sd) => {
    const pos = [], nor = [], uv = [], col = [], look = [], idx = [], c = Math.cos(ry), e = Math.sin(ry), A = 48, B = 12; for (let j = 0; j <= B; j++) for (let i = 0; i < A; i++) { const a = (i / A) * TAU, f = (j / B) * (0.86 + 0.34 * noise2(Math.cos(a) * 2.2 + sd * 7, Math.sin(a) * 2.2 + sd)), u = (dx + Math.cos(a) * rx * f) * s, w = (dz + Math.sin(a) * rz * f) * s, X = x + u * c + w * e, Z = z - u * e + w * c, n = slope(X, Z, 0.3), k = 0.75 + 0.5 * noise2(X * 1.7, Z * 1.7); pos.push(X, H(X, Z) + 0.03 + 0.05 * (noise2(X * 2.3 + 9, Z * 2.3) - 0.5) + 0.05 * (noise2(X * 5.1, Z * 5.1 + 4) - 0.5) - smooth(0.45, 1, j / B) * 0.09, Z); nor.push(n.x, n.y, n.z); uv.push(0, 9); col.push(1.15 * k, 0.82 * k, 0.55 * k); look.push(1, -1, -1); if (j < B) { const p = j * A + i, q = j * A + ((i + 1) % A); idx.push(p, q, p + A, q, q + A, p + A); } }
    const g = new THREE.BufferGeometry(); for (const [n, a, k] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3], ['aLook', look, 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); g.setIndex(idx); bake.add(g, null, new THREE.Matrix4(), 1, x, z, [1, 0], 0, 9);
  };

  const kinds = {
    /** A group of blades: the tall one, and a lower one beside it out of the same bed. */
    fins(c, i, n) { const s = clamp(c.s * 0.66, 5.2, 9.4), at = (d, e) => ({ x: c.x + Math.cos(c.ry + e) * d, z: c.z + Math.sin(c.ry + e) * d }), k = [3, 2, 1, 2][n], y = (p, w) => low(p.x, p.z, w) - H(p.x, p.z) - 0.05 * s, t = tone('fins'), a = at(s * 0.12, 0), b = at(s * R.range(0.55, 0.7), R.range(2.2, 3.6)); set(fin(20 + i * 7, { blades: k }), { ...a, y: y(a, s * 0.2), s, ry: c.ry, sx: R.range(1, 1.25), sy: R.range(0.92, 1.12), tint: t, cell: 0.34 }); set(fin(21 + i * 7, { blades: 4 - k }), { ...b, y: y(b, s * 0.15), s: s * R.range(0.5, 0.66), ry: c.ry + R.range(-0.25, 0.25), sz: R.range(0.9, 1.3), tint: t, cell: 0.3 }); scree(c.x, c.z, s * 0.35, s * 1.1, down(c.x, c.z), 1.1, 12, s * 0.16); },
    /** Beds lying on each other, as before. */
    layers(c, i) { const w = R.range(0.92, 1.12); set(crag(1 + (i % 4)), { ...c, base: (low(c.x, c.z, c.s * 0.25) + H(c.x, c.z)) / 2 + 0.1, sx: w, sy: R.range(0.82, 1.18), sz: R.range(0.95, 1.2), rz: R.range(-0.07, 0.07), tint: tone('layers') }); scree(c.x, c.z, c.s * 0.4, c.s * 0.85, down(c.x, c.z), 0.8, 16, c.s * 0.13); },
    whale(c, i) { set(whaleback(1 + i), { x: c.x, z: c.z, s: c.s * R.range(1.1, 1.3), y: c.s * -0.012, ry: c.ry, lie: 0.9, sz: R.range(0.95, 1.35), sy: R.range(0.68, 0.9), tint: tone('whale') }); const a = c.ry + R.range(1.2, 1.9), d = c.s * R.range(0.42, 0.52); set(whaleback(30 + i), { x: c.x + Math.cos(a) * d, z: c.z + Math.sin(a) * d, s: c.s * R.range(0.4, 0.55), ry: c.ry + R.range(-0.15, 0.15), sy: 0.8, lie: 0.9, tint: tone('whale') }); },
    erratics(c, i) { const s = c.s * 0.52, t = c.ry; set(lib.big[i % 3], { x: c.x, z: c.z, s, base: foot(c.x, c.z, s * 0.4), y: -0.03 * s, ry: t, rz: R.range(-0.12, 0.12), sx: R.range(1, 1.15), sy: R.range(1, 1.18), tint: tone('erratics') }); for (const [a, d, k] of [[1.1, 0.72, 0.5], [2.7, 0.62, 0.3], [4.3, 0.95, 0.4]]) { const e = t + a + R.range(-0.3, 0.3), q = s * k * R.range(0.9, 1.15); set(lib.big[(i + 1 + (k > 0.45 ? 0 : 1)) % 3], { x: c.x + Math.cos(e) * s * d, z: c.z + Math.sin(e) * s * d, s: q, y: -0.06 * q, ry: R() * TAU, rx: R.range(-0.3, 0.3), sy: R.range(0.75, 1.1), tint: tone('erratics') }); } },
    /** Where a path comes by, it goes through the gap. */
    split(c, i) {
      let { x, z, ry } = c, gap = 0.72; for (const q of PATHS) for (let k = 1; k < q.length; k++) { const [ax, az] = q[k - 1], dx = q[k][0] - ax, dz = q[k][1] - az, t = clamp(((c.x - ax) * dx + (c.z - az) * dz) / (dx * dx + dz * dz)), X = ax + dx * t, Z = az + dz * t; if (Math.hypot(X - c.x, Z - c.z) < 2) { x = X; z = Z; ry = Math.atan2(dx, dz); gap = 0.95; } }
      const s = clamp(c.s * 0.62, 4.4, 6.6), g = split(3 + i, { gap: gap / s }); set(g, { x, z, s, base: foot(x, z, s * 0.42), y: -0.02 * s, ry, tint: tone('split'), cell: 0.36 }); scree(c.x, c.z, s * 0.55, s * 1.1, c.ry + R.range(0, 3), 0.9, 7, 0.9); },
    leaning(c, i) { const s = clamp(c.s * 0.86, 5.5, 9), g = leaning(2 + i), base = foot(c.x, c.z, s * 0.35) - 0.02 * s; set(g, { x: c.x, z: c.z, s, base, ry: c.ry, tint: tone('leaning'), cell: 0.4 }); dryGround(c.x, c.z, s, c.ry, g.dry, i); scree(c.x, c.z, s * 0.6, s * 1.0, c.ry + 2.4, 0.7, 7, 0.8); },
    /** Nothing left standing, only what has come down. */
    scree(c) { const w = down(c.x, c.z); scree(c.x - Math.cos(w) * c.s * 0.45, c.z - Math.sin(w) * c.s * 0.45, 0, c.s * 1.25, w, 0.62, 46, c.s * 0.27); },
  };
  CRAGS.forEach((c, i) => { const k = PLAN[i] || Object.keys(kinds)[i % 7]; kinds[k](c, i, PLAN.slice(0, i).filter((q) => q === k).length); done.push({ x: c.x, z: c.z, k, r: c.s }); });

  // Loose rocks. The first of each pair beside a hollow has a broad flat top to jump from: some are layered, some all of a piece
  const jump = new Map([0, 2, 4, 6, 11].map((i, n) => [BOULDERS[i], n])), tops = [() => erratic(2, { flat: true, fine: 8 }), () => boulder(3), () => erratic(5, { flat: true, fine: 8 }), () => erratic(9, { flat: true, fine: 8 }), () => boulder(4)], wide = { cob: 'erratics', block: 'scree', shard: 'fins', layered: 'layers', flat: 'split' }; let last = '';
  ROCKS.forEach((b) => {
    if (!fox(b.x, b.z, b.s * 0.75)) return;
    const first = [...jump].find(([q]) => q.x === b.x && q.z === b.z); if (first) { const g = tops[first[1] % 5](); set(g, { x: b.x, z: b.z, s: b.s, y: -0.12 * b.s, ry: b.ry, sx: [1.2, 1, 0.98, 1.12, 1][first[1] % 5], sz: [0.98, 1, 1.24, 1, 1][first[1] % 5], tint: tone(first[1] % 5 === 1 || first[1] % 5 === 4 ? 'layers' : 'erratics'), cell: 0.3 }); done.push({ x: b.x, z: b.z, k: 'flat', r: b.s, stand: g.stand }); return; }
    // Not what lies next to it, never the same shape as any of the five nearest, and beds only now and then
    const by = done.filter((d) => Math.hypot(d.x - b.x, d.z - b.z) < 7 + b.s * 3).map((d) => d.k), all = b.s < 0.8 ? ['cob', 'block', 'cob', 'block'] : ['cob', 'block', 'shard', 'cob', 'block', 'layered'], ok = all.filter((k) => !by.includes(k) && k !== last), k = pick(ok.length ? ok : all.filter((q) => q !== last)); last = k; const near = done.filter((d) => d.g).sort((p, q) => Math.hypot(p.x - b.x, p.z - b.z) - Math.hypot(q.x - b.x, q.z - b.z)).slice(0, 5).map((d) => d.g), list = lib[k].filter((q) => !near.includes(q)), g = pick(list.length ? list : lib[k]), roll = k === 'block';
    set(g, { x: b.x, z: b.z, s: b.s * (k === 'shard' ? 1.05 : roll ? 1.12 : 1.1), y: b.s * (roll ? R.range(0.12, 0.26) : k === 'shard' ? -0.04 : -0.1), ry: b.ry, rx: roll ? R.range(-0.7, 0.7) : R.range(-0.16, 0.16), rz: roll ? R.range(-0.7, 0.7) : R.range(-0.16, 0.16), sx: R.range(0.82, 1.2), sy: R.range(0.82, 1.22), sz: R.range(0.82, 1.2), lie: 0.5, tint: tone(wide[k]), hit: b.s > 0.42 }); done.push({ x: b.x, z: b.z, k, r: b.s, g });
  });
  // Chips round their feet
  for (const b of [...ROCKS, ...CRAGS]) if (PLAN[CRAGS.indexOf(b)] !== 'whale') for (let i = 0; i < Math.min(4, b.s); i++) { const a = R() * TAU, r = b.s * R.range(0.5, 0.75), x = b.x + Math.cos(a) * r, z = b.z + Math.sin(a) * r; if (free(x, z, 0)) set({ rock: pick(lib.chip) }, { x, z, y: -0.02, s: R.range(0.5, 1.2) * Math.min(1.6, b.s ** 0.4), ry: R() * TAU, tint: tone('scree'), hit: false }); }

  // Three ways to have a rock over one's head. Built last, so that nothing else moves
  const under = {
    /** One big slab leaning on a boulder. */
    lean(c, i) { const g = leaning(20 + i); set(g, { x: c.x, z: c.z, s: c.s, base: foot(c.x, c.z, c.s * 0.35) - 0.02 * c.s, ry: c.ry, tint: tone('leaning'), cell: 0.36 }); dryGround(c.x, c.z, c.s, c.ry, g.dry, 20 + i); return 0.3; },
    /** A flat stone lying across three others. */
    table(c, i) {
      const s = c.s, base = foot(c.x, c.z, s * 0.35), up = R.range(1.05, 1.2); [0.4, 2.5, 4.3].forEach((a, k) => { const e = c.ry + a + R.range(-0.2, 0.2), x = c.x + Math.sin(e) * s * 0.3, z = c.z + Math.cos(e) * s * 0.3, h = (base + up + 0.16 - H(x, z)) / 0.55; set(erratic(60 + i * 3 + k, { fine: 5 }), { x, z, s: R.range(1.35, 1.7), y: -0.06, ry: R() * TAU, sy: h / 1.5, tint: tone('erratics'), cell: 0.24 }); });
      set(capstone(1 + i, 0.105), { x: c.x, z: c.z, s, base: base + up + s * 0.1, ry: c.ry, rx: R.range(-0.07, 0.07), rz: R.range(0.04, 0.11), tint: tone('split'), cell: 0.36 }); dryGround(c.x, c.z, s, c.ry, [0, 0, 0.36, 0.32], 30 + i); return 0.4;
    },
    /** A boulder that fell into the gap of a split one and stuck. */
    jam(c, i) { const s = c.s, base = foot(c.x, c.z, s * 0.42); set(split(50 + i, { gap: 1.5 / s }), { x: c.x, z: c.z, s, base, y: -0.02 * s, ry: c.ry, tint: tone('split'), cell: 0.34 }); set(capstone(40 + i, 0.27), { x: c.x, z: c.z, s: 2.7, base: base + 2.05, ry: c.ry + R.range(-0.3, 0.3), rx: R.range(-0.12, 0.12), rz: R.range(-0.16, 0.16), tint: tone('erratics'), cell: 0.3 }); dryGround(c.x, c.z, s, c.ry, [0, 0, 0.2, 0.3], 40 + i); return 0.24; },
  };
  const dry = done.filter((d) => d.k === 'leaning').map((d) => ({ x: d.x, z: d.z, r: d.r * 0.26 })); ROOFS.forEach((c, i) => { dry.push({ x: c.x, z: c.z, r: under[c.k](c, i) * c.s }); done.push({ x: c.x, z: c.z, k: c.k, r: c.s }); }); dry.forEach((d, i) => air.uRoof.value[i]?.set(d.x, H(d.x, d.z) + 1.5, d.z, d.r));
  // Where a cat gets out of the wind: one place for every rock that is big enough. Under it if there is room, or else beside it, best on the side away from the wind
  level.lees = []; for (const d of done) {
    let best = null, most = 0; for (let i = 0; i < 16; i++) for (let j = 0; j < 8; j++) { const a = (i / 16) * TAU, r = d.r * 0.15 * j, x = d.x + Math.cos(a) * r, z = d.z + Math.sin(a) * r, y = ph.heightAt(x, z), k = ph.lee(x, y, z, 0.85, 0.85), s = k * 3 + Math.cos(a) * WIND.x + Math.sin(a) * WIND.z - r * 0.1; if (!k || s <= most || ph.ceiling(x, z, y + 0.3) < y + 0.9 || ph.ground(x, z, y + 0.5).col || ph.resolve({ x, y, z }, 0.24, 0.5, 0.2)) continue; most = s; best = { x, y, z, name: k > 1 ? 'Under the rocks' : 'Behind a rock' }; }
    if (best && !level.lees.some((q) => Math.hypot(q.x - best.x, q.z - best.z) < 2.5)) level.lees.push(best);
  }
  const meshes = bake.finish(M); for (const m of meshes) { scene.add(m); level.woods?.push(m); }
  return done;
}
