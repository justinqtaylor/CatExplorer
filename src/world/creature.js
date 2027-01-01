import * as THREE from 'three';
import { clamp, lerp } from '../core/util.js';

/** Everything built inside `make` gets cells that are `k` times as large: for figures that only stand in for a while. Small parts stay as they are, or they would fall apart. */
let coarse = 1; export const rough = (k, make) => { coarse = k; try { return make(); } finally { coarse = 1; } };

/**
 * Turns a list of soft shapes (tapered capsules tied to bones) into one smooth, skinned animal mesh.
 * Shapes are blended as a signed distance field, then meshed with surface nets.
 *
 * prim: { a:[x,y,z], b?:[x,y,z], r, r2?, bone, sq?:[sx,sy,sz], k? }   sq squashes the shape per axis.
 */
export function buildCreature({ prims, bones, cell, k = 0.03, color, displace, skinSoft = 0.014 }) {
  if (cell > 0.006) cell *= coarse;
  const names = Object.keys(bones), P = prims.map((p) => {
    const s = p.sq || [1, 1, 1], b = p.b || p.a, a2 = p.a.map((v, i) => v / s[i]), d = b.map((v, i) => v / s[i] - a2[i]), l = d[0] ** 2 + d[1] ** 2 + d[2] ** 2, dr = (p.r2 ?? p.r) - p.r;
    // steep: how fast the distance to this shape can change along the way, at most
    return { ax: a2[0], ay: a2[1], az: a2[2], dx: d[0], dy: d[1], dz: d[2], l: 1 / (l || 1e-9), r: p.r, dr, sx: 1 / s[0], sy: 1 / s[1], sz: 1 / s[2], m: Math.min(...s), k: p.k ?? k, bone: names.indexOf(p.bone), steep: 1 + (l ? Math.abs(dr) / Math.sqrt(l) : 0) };
  });
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  prims.forEach((p) => [p.a, p.b || p.a].forEach((c) => {
    for (let i = 0; i < 3; i++) {
      const r = Math.max(p.r, p.r2 ?? 0) * (p.sq ? p.sq[i] : 1) + cell * 3;
      lo[i] = Math.min(lo[i], c[i] - r); hi[i] = Math.max(hi[i], c[i] + r);
    }
  }));
  const field = (x, y, z, L) => {
    let d = 1e9;
    for (let i = 0; i < L.length; i++) {
      const q = L[i], e = toPrim(q, x, y, z);
      if (e > d + q.k) continue;
      const h = Math.max(q.k - Math.abs(d - e), 0) / q.k;
      d = Math.min(d, e) - h * h * q.k * 0.25;
    }
    return displace ? d + displace(x, y, z) : d;
  };

  // Block by block: which shapes matter here at all? Blocks that are all outside or all inside only get their sign
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / cell) + 1), [nx, ny, nz] = n, sy = nx, sz = nx * ny, B = 6;
  const v = new Float32Array(nx * ny * nz), near = new Uint8Array(nx * ny * nz), owner = new Uint16Array(nx * ny * nz), lists = [], D = new Float64Array(P.length), K = Math.max(...P.map((q) => q.k)), slack = displace ? Math.max(0.06, cell * 4) : 0;
  for (let l0 = 0; l0 < nz; l0 += B) for (let j0 = 0; j0 < ny; j0 += B) for (let i0 = 0; i0 < nx; i0 += B) {
    const i1 = Math.min(nx, i0 + B), j1 = Math.min(ny, j0 + B), l1 = Math.min(nz, l0 + B), hx = (i1 - 1 - i0) / 2, hy = (j1 - 1 - j0) / 2, hz = (l1 - 1 - l0) / 2, R = (Math.sqrt(hx * hx + hy * hy + hz * hz) + 2.5) * cell, cx = lo[0] + (i0 + hx) * cell, cy = lo[1] + (j0 + hy) * cell, cz = lo[2] + (l0 + hz) * cell;
    let most = 1e9, least = 1e9; for (let i = 0; i < P.length; i++) { const e = toPrim(P[i], cx, cy, cz), r = P[i].steep * R; D[i] = e - r; if (D[i] < least) least = D[i]; if (e + r < most) most = e + r; }
    const sign = least > K + slack ? 1 : most < -slack ? -1 : 0, L = sign ? null : P.filter((q, i) => D[i] < most + 4 * K), id = L ? lists.push(L) - 1 : 0;
    for (let l = l0; l < l1; l++) for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) { const o = i + sy * j + sz * l; if (sign) v[o] = sign; else { v[o] = field(lo[0] + i * cell, lo[1] + j * cell, lo[2] + l * cell, L); near[o] = 1; owner[o] = id; } }
  }

  // Surface nets
  const at = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [], own = [], O = EDGES.map(([a, b]) => [(a & 1) + sy * ((a >> 1) & 1) + sz * (a >> 2), (b & 1) + sy * ((b >> 1) & 1) + sz * (b >> 2), a, b]);
  for (let l = 0; l < nz - 1; l++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = i + sy * j + sz * l; if (!near[o]) continue; let a = 0, b = 0, g = 0, c = 0;
    for (let q = 0; q < 12; q++) {
      const [o0, o1, e0, e1] = O[q], v0 = v[o + o0], v1 = v[o + o1];
      if (v0 < 0 === v1 < 0) continue;
      const t = v0 / (v0 - v1);
      a += lerp(e0 & 1, e1 & 1, t); b += lerp((e0 >> 1) & 1, (e1 >> 1) & 1, t); g += lerp(e0 >> 2, e1 >> 2, t); c++;
    }
    if (!c) continue;
    at[o] = pos.length / 3; own.push(owner[o]);
    pos.push(lo[0] + (i + a / c) * cell, lo[1] + (j + b / c) * cell, lo[2] + (l + g / c) * cell);
  }
  const quad = (a, b, c, d, flip) => (flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d));
  for (let l = 1; l < nz - 1; l++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = i + sy * j + sz * l; if (!near[o]) continue; const s = v[o] < 0;
    if (s !== v[o + 1] < 0) quad(at[o - sy - sz], at[o - sz], at[o], at[o - sy], !s);
    if (s !== v[o + sy] < 0) quad(at[o - 1 - sz], at[o - 1], at[o], at[o - sz], !s);
    if (s !== v[o + sz] < 0) quad(at[o - 1 - sy], at[o - sy], at[o], at[o - 1], !s);
  }

  // Normals from the field, plus colours and bone weights
  const count = pos.length / 3, nor = new Float32Array(count * 3), col = new Float32Array(count * 3), fur = new Float32Array(count);
  const si = new Uint16Array(count * 4), sw = new Float32Array(count * 4), h = cell * 0.7, bd = new Float64Array(names.length), tw = [0, 0, 0, 0], tb = [0, 0, 0, 0];
  for (let i = 0; i < count; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], L = lists[own[i]];
    const gx = field(x + h, y, z, L) - field(x - h, y, z, L), gy = field(x, y + h, z, L) - field(x, y - h, z, L), gz = field(x, y, z + h, L) - field(x, y, z - h, L), gl = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
    nor[i * 3] = gx / gl; nor[i * 3 + 1] = gy / gl; nor[i * 3 + 2] = gz / gl;
    bd.fill(1e9); let m = 1e9; for (const q of P) { const e = toPrim(q, x, y, z); if (e < bd[q.bone]) bd[q.bone] = e; if (e < m) m = e; }
    // The four bones that matter most
    tw.fill(-1); tb.fill(0); for (let b = 0; b < bd.length; b++) { const w = Math.exp(-(bd[b] - m) / skinSoft); let j = 4; while (j > 0 && w > tw[j - 1]) j--; if (j < 4) { for (let c = 3; c > j; c--) { tw[c] = tw[c - 1]; tb[c] = tb[c - 1]; } tw[j] = w; tb[j] = b; } }
    let ws = 0; for (let j = 0; j < 4; j++) ws += tw[j] = Math.max(0, tw[j]); for (let j = 0; j < 4; j++) { si[i * 4 + j] = tb[j]; sw[i * 4 + j] = tw[j] / ws; }
    const c = color(x, y, z, [gx / gl, gy / gl, gz / gl], names[tb[0]]);
    col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2]; fur[i] = c[3] ?? 1;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('fur', new THREE.BufferAttribute(fur, 1));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  return { geo, bones };
}
/** Distance from a point to one shape. */
function toPrim(q, x, y, z) { x = x * q.sx - q.ax; y = y * q.sy - q.ay; z = z * q.sz - q.az; let t = (x * q.dx + y * q.dy + z * q.dz) * q.l; t = t < 0 ? 0 : t > 1 ? 1 : t; x -= q.dx * t; y -= q.dy * t; z -= q.dz * t; return (Math.sqrt(x * x + y * y + z * z) - q.r - q.dr * t) * q.m; }
const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];

/** Make a posable copy. Bone rest positions are given in model space. */
export function instantiate({ geo, bones }, material) {
  const list = [], map = {};
  for (const name in bones) { const b = new THREE.Bone(); b.name = name; map[name] = b; list.push(b); }
  let root;
  for (const name in bones) {
    const { parent, pos } = bones[name], pp = parent ? bones[parent].pos : [0, 0, 0];
    map[name].position.set(pos[0] - pp[0], pos[1] - pp[1], pos[2] - pp[2]);
    if (parent) map[parent].add(map[name]); else root = map[name];
  }
  const mesh = new THREE.SkinnedMesh(geo, material);
  mesh.add(root); mesh.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(list);
  mesh.bind(skeleton);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.boundingSphere = geo.boundingSphere.clone(); mesh.boundingSphere.radius *= 1.6;
  return { mesh, bones: map, skeleton };
}

/** Repeat a skinned geometry in thin layers; the fur shader cuts each layer into strands. */
export function furShells(geo, layers) {
  const n = geo.attributes.position.count, out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color', 'fur', 'skinIndex', 'skinWeight']) {
    const a = geo.attributes[name], arr = new a.array.constructor(a.array.length * layers);
    for (let l = 0; l < layers; l++) arr.set(a.array, l * a.array.length);
    out.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize));
  }
  const sh = new Float32Array(n * layers), src = geo.index.array, ix = new Uint32Array(src.length * layers);
  for (let l = 0; l < layers; l++) { sh.fill((l + 1) / layers, l * n, (l + 1) * n); for (let i = 0; i < src.length; i++) ix[l * src.length + i] = src[i] + l * n; }
  out.setAttribute('shell', new THREE.BufferAttribute(sh, 1));
  out.setIndex(new THREE.BufferAttribute(ix, 1));
  out.boundingSphere = geo.boundingSphere;
  return out;
}

export function furMaterial({ length, density, curl = 0 }) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = 'attribute float shell; attribute float fur; varying vec3 vRest; varying float vShell; varying float vFur;\n' + s.vertexShader
      .replace('#include <begin_vertex>', `vec3 transformed = position + normalize(normal + vec3(0.,-.45,-.55)*shell*(1.-abs(normal.z)*.5)) * shell * fur * ${length.toFixed(4)};
        vRest = position; vShell = shell; vFur = fur;`);
    s.fragmentShader = `varying vec3 vRest; varying float vShell; varying float vFur;
      float h31(vec3 p){ p = fract(p*.1031); p += dot(p, p.zyx+31.32); return fract((p.x+p.y)*p.z); }\n` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 fp = vRest * ${density.toFixed(1)} + ${curl.toFixed(2)} * sin(vRest.yzx*${(density * 0.35).toFixed(1)} + vShell*2.);
        vec3 fc = floor(fp); float fh = h31(fc);
        float strand = length(fract(fp) - .5 - (vec3(h31(fc+3.), h31(fc+5.), h31(fc+9.))-.5)*.35);
        if (vShell > .25 + fh*.8 || strand > .82 - vShell*.42) discard;
        diffuseColor.rgb *= mix(.55, 1.12, vShell) * (.86 + fh*.28);`);
  };
  m.customProgramCacheKey = () => 'fur' + length + density + curl;
  return m;
}

// ---- Finer creatures: animals that are looked at from close by ----

/** Grid lines from a to b whose spacing follows `step(t)`, so cells can be small on a face and large on a back. */
export function gridLines(a, b, step) { const out = [a]; while (out[out.length - 1] < b) out.push(out[out.length - 1] + step(out[out.length - 1]) * coarse); return new Float32Array(out); }

/**
 * Like buildCreature, with a grid of uneven spacing (`grid`: the lines along x, y and z) and hollows (`carve`: balls taken out, such as eye sockets).
 * `displace` adds a little to the distance (up to about 0.015). Empty space is skipped in blocks, which makes it several times faster per triangle. Also returns `ao`, how open each spot is, and the field itself.
 */
export function buildFine({ prims, bones, grid, k = 0.03, carve = [], skinSoft = 0.014, displace }) {
  const names = Object.keys(bones), P = prims.map((p) => { const s = p.sq || [1, 1, 1], b = p.b || p.a, a2 = p.a.map((v, i) => v / s[i]), d = b.map((v, i) => v / s[i] - a2[i]); return { ax: a2[0], ay: a2[1], az: a2[2], dx: d[0], dy: d[1], dz: d[2], l: 1 / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1e-9), r: p.r, dr: (p.r2 ?? p.r) - p.r, sx: 1 / s[0], sy: 1 / s[1], sz: 1 / s[2], m: Math.min(...s), k: p.k ?? k, bone: names.indexOf(p.bone) }; });
  const prim = toPrim;
  const field = (x, y, z, L = P) => { let d = 1e9; for (let i = 0; i < L.length; i++) { const q = L[i], e = prim(q, x, y, z); if (e > d + q.k) continue; const h = Math.max(q.k - Math.abs(d - e), 0) / q.k; d = Math.min(d, e) - h * h * q.k * 0.25; } for (const c of carve) { const e = c.r - Math.hypot(x - c.a[0], y - c.a[1], z - c.a[2]), h = Math.max(c.k - Math.abs(d - e), 0) / c.k; if (e > d - c.k) d = Math.max(d, e) + h * h * c.k * 0.25; } return displace ? d + displace(x, y, z) : d; };
  const [X, Y, Z] = grid, nx = X.length, ny = Y.length, nz = Z.length, v = new Float32Array(nx * ny * nz), near = new Uint8Array(nx * ny * nz), at = new Int32Array(nx * ny * nz).fill(-1), B = 5, lists = [], owner = new Int32Array(nx * ny * nz), sy = nx, sz = nx * ny;
  for (let l0 = 0; l0 < nz; l0 += B) for (let j0 = 0; j0 < ny; j0 += B) for (let i0 = 0; i0 < nx; i0 += B) {
    const i1 = Math.min(nx, i0 + B), j1 = Math.min(ny, j0 + B), l1 = Math.min(nz, l0 + B), e = (A, a, b) => [(A[a] + A[Math.min(b, A.length - 1)]) / 2, (A[Math.min(b, A.length - 1)] - A[a]) / 2], [cx, hx] = e(X, i0, i1), [cy, hy] = e(Y, j0, j1), [cz, hz] = e(Z, l0, l1), R = Math.hypot(hx, hy, hz), D = P.map((q) => prim(q, cx, cy, cz)), d = Math.min(...D), far = d > R + 0.02 || field(cx, cy, cz) < -R - 0.012;
    const L = far ? null : P.filter((q, i) => D[i] < d + 2 * R + q.k), id = L ? lists.push(L) - 1 : -1, sign = d > 0 ? 1 : -1;
    for (let l = l0; l < l1; l++) for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) { const n = i + sy * j + sz * l; owner[n] = id; if (L) { v[n] = field(X[i], Y[j], Z[l], L); near[n] = 1; } else v[n] = sign; }
  }
  // Surface nets, as above
  const pos = [], idx = [], own = [], O = EDGES.map(([a, b]) => [(a & 1) + sy * ((a >> 1) & 1) + sz * (a >> 2), (b & 1) + sy * ((b >> 1) & 1) + sz * (b >> 2), a, b]);
  for (let l = 0; l < nz - 1; l++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const n = i + sy * j + sz * l; if (!near[n]) continue; let a = 0, b = 0, c = 0, m = 0;
    for (let q = 0; q < 12; q++) { const [o0, o1, e0, e1] = O[q], v0 = v[n + o0], v1 = v[n + o1]; if (v0 < 0 === v1 < 0) continue; const t = v0 / (v0 - v1); a += lerp(e0 & 1, e1 & 1, t); b += lerp((e0 >> 1) & 1, (e1 >> 1) & 1, t); c += lerp(e0 >> 2, e1 >> 2, t); m++; }
    if (!m) continue; at[n] = pos.length / 3; own.push(owner[n]); pos.push(lerp(X[i], X[i + 1], a / m), lerp(Y[j], Y[j + 1], b / m), lerp(Z[l], Z[l + 1], c / m));
  }
  const quad = (a, b, c, d, flip) => (flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d));
  for (let l = 1; l < nz - 1; l++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const n = i + sy * j + sz * l; if (!near[n]) continue; const s = v[n] < 0; if (s !== v[n + 1] < 0) quad(at[n - sy - sz], at[n - sz], at[n], at[n - sy], !s); if (s !== v[n + sy] < 0) quad(at[n - 1 - sz], at[n - 1], at[n], at[n - sz], !s); if (s !== v[n + sz] < 0) quad(at[n - 1 - sy], at[n - sy], at[n], at[n - 1], !s); }
  const count = pos.length / 3, nor = new Float32Array(count * 3), ao = new Float32Array(count), si = new Uint16Array(count * 4), sw = new Float32Array(count * 4), h = 0.0024, bd = new Float32Array(names.length);
  for (let i = 0; i < count; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], L = lists[own[i]], a = field(x + h, y, z, L) - field(x - h, y, z, L), b = field(x, y + h, z, L) - field(x, y - h, z, L), c = field(x, y, z + h, L) - field(x, y, z - h, L), g = Math.hypot(a, b, c) || 1, N = [a / g, b / g, c / g]; nor.set(N, i * 3);
    let o = 0; for (const e of [0.014, 0.042]) o += clamp(field(x + N[0] * e, y + N[1] * e, z + N[2] * e) / e) * 0.5; ao[i] = o;
    bd.fill(1e9); let m = 1e9; for (const q of P) { const e = prim(q, x, y, z); if (e < bd[q.bone]) bd[q.bone] = e; if (e < m) m = e; }
    const w = []; for (let q = 0; q < bd.length; q++) if (bd[q] < m + 0.1) w.push([Math.exp(-(bd[q] - m) / skinSoft), q]); w.sort((p, q) => q[0] - p[0]); const t = w.slice(0, 4).reduce((s, q) => s + q[0], 0); for (let q = 0; q < 4 && q < w.length; q++) { si[i * 4 + q] = w[q][1]; sw[i * 4 + q] = w[q][0] / t; }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); geo.setIndex(idx); geo.computeBoundingSphere();
  return { geo, bones, ao, field };
}

/** Fur layers as instances of one geometry, outermost first so that hidden hairs cost nothing. */
export function shellInstances(geo, layers) { const g = new THREE.InstancedBufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setIndex(geo.index); g.instanceCount = layers; g.setAttribute('shell', new THREE.InstancedBufferAttribute(Float32Array.from({ length: layers }, (_, i) => (layers - i) / layers), 1)); g.boundingSphere = geo.boundingSphere; return g; }

/** A picture that is painted hair by hair, straight into memory: quicker than a canvas, and the same on every machine. The fourth channel says how strongly a hair is banded. */
export class HairPainter {
  constructor(w, h, base) { this.w = w; this.h = h; const d = (this.data = new Uint8ClampedArray(w * h * 4)); for (let i = 0; i < d.length; i += 4) { d[i] = base[0]; d[i + 1] = base[1]; d[i + 2] = base[2]; d[i + 3] = base[3]; } this.seen = new Uint8Array(w * h); }
  dab(x, y, c, a) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const d = this.data, p = x + y * this.w, i = p * 4; if (!this.seen[p]) { if (a < 0.08) return; this.seen[p] = 1; a = 1; } d[i] += (c[0] - d[i]) * a; d[i + 1] += (c[1] - d[i + 1]) * a; d[i + 2] += (c[2] - d[i + 2]) * a; d[i + 3] += (c[3] - d[i + 3]) * a; }
  /** From root to tip, thinner toward the tip. `box` keeps it inside its own part of the picture. */
  hair(x0, y0, x1, y1, w, c, a = 1, box) {
    const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy), n = Math.max(1, Math.ceil(l)), ux = l ? -dy / l : 1, uy = l ? dx / l : 0;
    for (let i = 0; i <= n; i++) { const t = i / n, r = w * (1 - t * 0.75) * 0.5, m = Math.ceil(r - 0.25), x = x0 + dx * t, y = y0 + dy * t; if (box && (x < box[0] + m || y < box[1] + m || x >= box[0] + box[2] - m || y >= box[1] + box[3] - m)) continue; for (let j = -m; j <= m; j++) this.dab(x + ux * j, y + uy * j, c, a * clamp(r + 0.75 - Math.abs(j)) * (1 - t * t * 0.55)); }
  }
  /** Spots that no hair has reached take the colour beside them, so the ground colour never shows through as specks or as a rim. */
  fill() { const { w, h, seen } = this, d = new Uint32Array(this.data.buffer), n = w * h; for (let i = 1; i < n; i++) if (!seen[i]) { if (seen[i - 1]) { d[i] = d[i - 1]; seen[i] = 2; } else if (i >= w && seen[i - w]) { d[i] = d[i - w]; seen[i] = 2; } } for (let i = n - w - 1; i >= 0; i--) if (!seen[i]) { if (seen[i + 1]) { d[i] = d[i + 1]; seen[i] = 2; } else if (seen[i + w]) { d[i] = d[i + w]; seen[i] = 2; } } }
  texture() { const t = new THREE.DataTexture(new Uint8Array(this.data.buffer), this.w, this.h, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }
}

/**
 * Coat of a finer creature: real strands that lean along the body, each with the colour of the spot where it grows.
 * Needs the attributes `lay` (which way hair falls, and how far, in metres) and `pelt` (length, part, openness). `uv` is GLSL for vec2 coatUV(vec3 rest, vec3 normal, float part, float jitter).
 * layered: the hairs themselves; otherwise the skin under them. `bare` is for skin that is seen without any hairs on it. tint: the colours come with the shape (attribute `color`) and not from a picture.
 */
export function peltMaterial({ map, uv, layered, cell = 0.0015, texel = 0.00086, bare = false, sheen = 0.1, glow = 0.55, key = '', tint = false }) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.82, alphaToCoverage: !!layered, vertexColors: tint });
  m.onBeforeCompile = (s) => {
    if (!tint) s.uniforms.uCoat = { value: map };
    s.vertexShader = `${layered ? 'attribute float shell;' : 'const float shell = 0.;'} attribute vec3 lay; attribute vec4 pelt; varying vec3 vRest, vRN, vLay, vTan; varying vec4 vPelt; varying float vSh;\n` + s.vertexShader
      .replace('#include <defaultnormal_vertex>', `vec3 tl = lay / max(length(lay), 1e-5);
        #ifdef USE_SKINNING
          tl = (bindMatrixInverse * (boneMatX*skinWeight.x + boneMatY*skinWeight.y + boneMatZ*skinWeight.z + boneMatW*skinWeight.w) * bindMatrix * vec4(tl, 0.)).xyz;
        #endif
        vTan = normalMatrix * tl;\n#include <defaultnormal_vertex>`)
      .replace('#include <begin_vertex>', 'vec3 transformed = position + (normal * pelt.x + lay * .45 * shell) * shell; vRest = position; vRN = normal; vLay = lay; vPelt = pelt; vSh = shell;')
      // Every layer asks for the shadow at the same spot, the tips; otherwise sunlit and shaded hairs mix into speckles
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          worldPosition.xyz += (modelMatrix * vec4(objectNormal * pelt.x * (1. - shell), 0.)).xyz;
        #endif`);
    s.fragmentShader = `${tint ? '' : 'uniform sampler2D uCoat;'} varying vec3 vRest, vRN, vLay, vTan; varying vec4 vPelt; varying float vSh; vec3 hj; float hk, hw;
      vec3 h33(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p, p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
      const mat3 STRAND = mat3(.6124,.5000,-.6124, -.0474,.7980,.6008, .7891,-.3389,.5123);
      ${tint ? '' : uv}\n` + s.fragmentShader
      .replace('#include <color_fragment>', `{
        float face = step(.5, vPelt.y), cs = ${cell.toFixed(5)} * (1. - face*.36); vec3 N = normalize(vRN); float px = max(length(dFdx(vRest)), length(dFdy(vRest))), lod = clamp(log2(px / ${texel.toFixed(6)}), 0., 6.);
        vec3 at = vRest - vLay * vSh * (.55 + .1*vSh), q = STRAND * at / cs, c = floor(q); // the grid is turned, so that rows of hairs never line up with the fur
         vec3 h = h33(c), k = h33(floor(at / ${(cell * 4.2).toFixed(5)} + (h - .5)*.7) + 71.); hw = px / cs; hj = h - .5; hk = k.x - .5; float seen = 1. - smoothstep(.35, 1.5, hw);
        ${tint && layered ? 'if (vPelt.x < .001) discard;' : ''}
        ${layered ? `vec3 o = (q - c - .5 - hj*.5) * STRAND, ld = vLay / max(length(vLay), 1e-5); o -= N*dot(o, N); o -= ld * dot(o, ld) * .74; float top = min(1., (.66 + .46*h.x) * (.84 + .26*k.y)), rad = mix(1.02, .40, smoothstep(.12, 1., vSh/top)), w = clamp(hw*.26, .06, .34);
        float a = smoothstep(rad + w, rad - w, length(o)) * (1. - smoothstep(top - .06, top + .02, vSh)); a = mix(a, step(.12 + .76*fract(h.y*7. + h.z*3. + vSh*9.7), a), smoothstep(.25, .75, hw)); if (a < .07) discard; diffuseColor.a = a; // far away: all or nothing, because half-covered layers do not add up
       ` : 'float top = 1.;'}
        vec4 tx = ${tint ? 'vec4(vColor.rgb, 0.)' : 'textureLod(uCoat, coatUV(mix((c + .5) * STRAND * cs, at, max(face*.85, smoothstep(.7, 1.6, hw))), N, vPelt.y, hj.y*.2), lod)'}; vec3 col = tx.rgb; float lum = dot(col, vec3(.3,.55,.15)), t = vSh / top;
        col *= 1. + hj.y*.62*seen*(1. - face*.62) + hk*.26*(1. - face*.5);
        ${layered ? `col *= mix(mix(.55, .84, smoothstep(.12, .5, lum)), 1.06, smoothstep(0., .6, vSh));
        // Banded hairs: pale in the middle, dark at the tip
        col *= 1. + tx.a*.45*smoothstep(.1,.4,vSh)*(1.-smoothstep(.5,.8,t)); col = mix(col, col*vec3(.30,.27,.26), tx.a*smoothstep(.66,.98,t + hj.z*.35)*.8);` : bare ? '' : tint ? 'col = mix(tx.rgb, col*mix(mix(.5, .8, smoothstep(.12, .5, lum)), .95, smoothstep(.006, .02, px)), smoothstep(.0005, .004, vPelt.x));' : 'col *= mix(.5, .8, smoothstep(.12, .5, lum));'}
        diffuseColor.rgb = col; }`)
      .replace('#include <normal_fragment_maps>', `float open = vPelt.z; vec3 hv = (viewMatrix * vec4(hj + vec3(hk, hj.z*.3, -hk)*.8, 0.)).xyz; normal = normalize(normal + vTan * (.12 + .30*vSh) + hv * ${layered ? '.46' : '.2'} * (1. - smoothstep(.3, 1.5, hw)*.72) * (1. - step(.5, vPelt.y)*.4));`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.indirectDiffuse *= mix(.45, 1., open); reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, dot(reflectedLight.indirectDiffuse, vec3(.3,.55,.15)) * diffuseColor.rgb / max(.02, dot(diffuseColor.rgb, vec3(.3,.55,.15))), .45); // light wanders between the hairs, so grass and sky tint fur less than a smooth skin
        reflectedLight.directDiffuse *= mix(.62, 1., open);
        #if NUM_DIR_LIGHTS > 0
        { // A soft streak of shine across the hairs, and sun that comes through the outermost ones
          vec3 Ld = directLight.direction, V = geometryViewDir, T = normalize(vTan + normalize(vNormal)*.35 + hv*.10); float a = dot(T, Ld), b = dot(T, V), nv = min(1., abs(dot(normalize(vNormal), V))), kk = pow(max(0., sqrt(max(0., 1.-a*a))*sqrt(max(0., 1.-b*b)) - a*b), 9.);
          reflectedLight.directSpecular += directLight.color * kk * ${sheen.toFixed(3)} * (.3 + vSh) * mix(vec3(1.), diffuseColor.rgb*2., .5) * open * smoothstep(-.25, .35, dot(normalize(vNormal), Ld));
          reflectedLight.directDiffuse += directLight.color * diffuseColor.rgb * ${(glow / 3.14).toFixed(3)} * vSh * pow(1. - nv, 2.) * (.25 + pow(max(0., dot(-V, Ld)*.5+.5), 3.)*2.2);
        }
        #endif`);
  };
  m.customProgramCacheKey = () => [tint ? 'coat' : 'pelt', key, !!layered, bare, cell, texel, sheen, glow].join(); return m;
}
