import * as THREE from 'three';
import { setGrids } from './light.js';

// Fetches the market: shapes, pictures and light, all made beforehand by tools/market.
const BASE = import.meta.env.BASE_URL + 'photo/market/';
/** Medium and Low load a smaller set of files */
let small = false;
/** Rows of numbers as pack.py wrote them: [where, how many, how many side by side, bytes for one, steps or plain]. T: the kind of array, or a function of the number of values */
function rows(src, [o, n, w, b, step], T = Uint8Array, signed = false) {
  const out = new T(n * w), lim = b > 1 ? 65535 : 255, half = signed ? (lim + 1) / 2 : 1e9; let p = o; for (let c = 0; c < w; c++) { let v = 0; for (let i = 0, k = c; i < n; i++, k += w) { const x = b > 1 ? src[p + i] | (src[p + n + i] << 8) : src[p + i]; v = step ? (v + x) & lim : x; out[k] = v >= half ? v - lim - 1 : v; } p += n * b; } return out;
}
/** One part of the market out of its shapes and the list of their copies: ready pieces, each small enough for short numbers */
function assemble(p, get, uvk) {
  const S = Int16Array, tn = get(p.tn, Uint16Array), tu = get(p.tu, Uint16Array), layer = get(p.layer), ms = get(p.ms, Uint16Array), T = layer.length, v0 = new Uint32Array(T + 1), t0 = new Uint32Array(T + 1); for (let i = 0; i < T; i++) { v0[i + 1] = v0[i] + tn[i * 2]; t0[i + 1] = t0[i] + tn[i * 2 + 1] * 3; }
  // Both lists count back from the newest number: 0 is a new one
  const index = get(p.index, Uint16Array), ref = Uint32Array.from(get(p.ref, Uint16Array)); for (let i = 0, base = 0; i < T; i++) { for (let k = t0[i], top = 0; k < t0[i + 1]; k++) index[k] = index[k] ? top - index[k] : top++; for (let k = v0[i], top = 0; k < v0[i + 1]; k++) ref[k] = base + (ref[k] ? top - ref[k] : top++); base += tu[i]; }
  const full = (a, w) => { const o = new a.constructor(ref.length * w); for (let i = 0, k = 0; i < ref.length; i++) for (let j = 0, r = ref[i] * w; j < w; j++) o[k++] = a[r + j]; return o; }, pos = full(get(p.pos, S, true), 3), nor = full(get(p.nor, Int8Array, true), 3), uv = full(get(p.uv, S, true), 2), tint = full(get(p.tint), 3), more = full(get(p.more), 3);
  const id = get(p.id, Uint16Array), at = get(p.at, Uint16Array), turn = get(p.turn, S, true), uvs = get(p.uvs, S, true), uvo = get(p.uvo, S, true), rt = get(p.rt), rm = get(p.rm), n = id.length, dots = !!p.lum, chro = dots && get(p.chro), two = dots && get(p.two), lum = dots && get(p.lum), lit = dots && get(p.lit), uv1 = dots ? null : get(p.uv1, Uint16Array), clamp = (v) => (v > 255 ? 255 : v), out = []; let iv = 0, il = 0, i2 = 0;
  p.pieces.forEach(([a, cls], j) => {
    const e = j + 1 < p.pieces.length ? p.pieces[j + 1][0] : n; let N = 0, M = 0; for (let i = a; i < e; i++) { const k = id[i]; N += v0[k + 1] - v0[k]; M += t0[k + 1] - t0[k]; } const P = new Float32Array(N * 3), A = { position: new Uint16Array(N * 4), normal: new Int8Array(N * 4), uv: new S(N * 2), tint: new Uint8Array(N * 4), more: new Uint8Array(N * 4) }, I = new Uint16Array(M); if (dots) A.lit = new Uint8Array(N * 4); else A.uv1 = new Uint16Array(N * 2); let o = 0, q = 0, lx = 1e9, ly = 1e9, lz = 1e9, hx = -1e9, hy = -1e9, hz = -1e9;
    for (let i = a; i < e; i++) {
      const k = id[i], g = ms[k] / p.mk / 32767, r = i * 9, a0 = turn[r] * g, a1 = turn[r + 1] * g, a2 = turn[r + 2] * g, b0 = turn[r + 3] * g, b1 = turn[r + 4] * g, b2 = turn[r + 5] * g, c0 = turn[r + 6] * g, c1 = turn[r + 7] * g, c2 = turn[r + 8] * g, X = p.lo[0] + (at[i * 3] / 65535) * p.size[0], Y = p.lo[1] + (at[i * 3 + 1] / 65535) * p.size[1], Z = p.lo[2] + (at[i * 3 + 2] / 65535) * p.size[2];
      // How the directions turn: the cross products of what became of the three axes
      const u0 = b1 * c2 - b2 * c1, u1 = b2 * c0 - b0 * c2, u2 = b0 * c1 - b1 * c0, w0 = c1 * a2 - c2 * a1, w1 = c2 * a0 - c0 * a2, w2 = c0 * a1 - c1 * a0, z0 = a1 * b2 - a2 * b1, z1 = a2 * b0 - a0 * b2, z2 = a0 * b1 - a1 * b0, su = uvs[i * 2] / 4096, sv = uvs[i * 2 + 1] / 4096, ou = uvo[i * 2], ov = uvo[i * 2 + 1], r0 = rt[i * 3] / 63.75, r1 = rt[i * 3 + 1] / 63.75, r2 = rt[i * 3 + 2] / 63.75, m0 = (rm[i * 3] / 63.75) ** 2, m1 = (rm[i * 3 + 1] / 63.75) ** 2, m2 = (rm[i * 3 + 2] / 63.75) ** 2, own = dots && two[i], q0 = dots && (Math.sqrt(chro[i * 3] / 255) * 255) / 127, q1 = dots && (Math.sqrt(chro[i * 3 + 1] / 255) * 255) / 127, q2 = dots && (Math.sqrt(chro[i * 3 + 2] / 255) * 255) / 127, la = layer[k], base = o;
      for (let t = t0[k]; t < t0[k + 1]; t++) I[q++] = base + index[t];
      for (let v = v0[k]; v < v0[k + 1]; v++, o++) {
        const f = v * 3, x = pos[f] / 32767, y = pos[f + 1] / 32767, z = pos[f + 2] / 32767, px = (P[o * 3] = X + x * a0 + y * b0 + z * c0), py = (P[o * 3 + 1] = Y + x * a1 + y * b1 + z * c1), pz = (P[o * 3 + 2] = Z + x * a2 + y * b2 + z * c2); if (px < lx) lx = px; if (py < ly) ly = py; if (pz < lz) lz = pz; if (px > hx) hx = px; if (py > hy) hy = py; if (pz > hz) hz = pz;
        const n0 = nor[f], n1 = nor[f + 1], n2 = nor[f + 2], nx = n0 * u0 + n1 * w0 + n2 * z0, ny = n0 * u1 + n1 * w1 + n2 * z1, nz = n0 * u2 + n1 * w2 + n2 * z2, l = 127 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1), h = o * 4; A.normal[h] = nx * l; A.normal[h + 1] = ny * l; A.normal[h + 2] = nz * l; A.uv[o * 2] = uv[v * 2] * su + ou; A.uv[o * 2 + 1] = uv[v * 2 + 1] * sv + ov;
        A.tint[h] = clamp(tint[f] * r0); A.tint[h + 1] = clamp(tint[f + 1] * r1); A.tint[h + 2] = clamp(tint[f + 2] * r2); A.tint[h + 3] = la; A.more[h] = clamp(more[f] * m0); A.more[h + 1] = clamp(more[f + 1] * m1); A.more[h + 2] = clamp(more[f + 2] * m2);
        if (!dots) { A.uv1[o * 2] = uv1[iv * 2]; A.uv1[o * 2 + 1] = uv1[iv * 2 + 1]; iv++; } else if (own) { A.lit[h] = lit[i2] * 2; A.lit[h + 1] = lit[i2 + 1] * 2; A.lit[h + 2] = lit[i2 + 2] * 2; i2 += 3; } else { const s = lum[il++]; A.lit[h] = clamp(s * q0); A.lit[h + 1] = clamp(s * q1); A.lit[h + 2] = clamp(s * q2); }
      }
    }
    const lo = [lx, ly, lz], size = [Math.max(hx - lx, 1e-3), Math.max(hy - ly, 1e-3), Math.max(hz - lz, 1e-3)]; for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) A.position[i * 4 + c] = ((P[i * 3 + c] - lo[c]) / size[c]) * 65535 + 0.5; out.push(piece(A, I, lo, size, cls));
  }); return out;
}
const WIDE = { position: 4, normal: 4, uv: 2, tint: 4, more: 4, lit: 4, uv1: 2 };
function piece(A, I, lo, size, cls = 2) { const g = new THREE.BufferGeometry(); for (const k in A) g.setAttribute(k, new THREE.BufferAttribute(A[k], WIDE[k], k !== 'uv')); g.setIndex(new THREE.BufferAttribute(I, 1)); g.boundingBox = new THREE.Box3(new THREE.Vector3(), new THREE.Vector3(1, 1, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0.5, 0.5, 0.5), 0.8661); return { g, lo, size, cls, mid: new THREE.Vector3(lo[0] + size[0] / 2, lo[1] + size[1] / 2, lo[2] + size[2] / 2), r: Math.hypot(...size) / 2 }; }
/** The ground is a net of heights */
function ground(p, get) {
  const { nx, nz, dx, dz } = p, N = nx * nz, y = get(p.y, Uint16Array), m = get(p.more), h = Float32Array.from(y, (v) => (v / 4095) * p.h), A = { position: new Uint16Array(N * 4), normal: new Int8Array(N * 4), more: new Uint8Array(N * 4) }, I = [], H = p.hole, open = (x, z) => H.some((b) => x > b[0] && x < b[2] && z > b[1] && z < b[3]); for (let j = 0, i = 0; j < nz; j++) for (let k = 0; k < nx; k++, i++) { const gx = (h[i + (k < nx - 1 ? 1 : 0)] - h[i - (k > 0 ? 1 : 0)]) / dx / (k > 0 && k < nx - 1 ? 2 : 1), gz = (h[i + (j < nz - 1 ? nx : 0)] - h[i - (j > 0 ? nx : 0)]) / dz / (j > 0 && j < nz - 1 ? 2 : 1), l = 127 / Math.hypot(gx, 1, gz); A.position[i * 4] = (k / (nx - 1)) * 65535; A.position[i * 4 + 1] = (y[i] / 4095) * 65535; A.position[i * 4 + 2] = (j / (nz - 1)) * 65535; A.normal[i * 4] = -gx * l; A.normal[i * 4 + 1] = l; A.normal[i * 4 + 2] = -gz * l; for (let c = 0; c < 3; c++) A.more[i * 4 + c] = m[i * 3 + c];
    if (k < nx - 1 && j < nz - 1) { const cx = p.x0 + (k + 0.5) * dx, cz = p.z0 + (j + 0.5) * dz; if (!open(cx, cz)) I.push(i, i + nx, i + nx + 1, i, i + nx + 1, i + 1); } }
  // Fine and coarse pieces do not meet exactly. An apron round the rim of each, straight down to the paving, so that nobody sees through between them
  const laid = (k, j) => k >= 0 && j >= 0 && k < nx - 1 && j < nz - 1 && !open(p.x0 + (k + 0.5) * dx, p.z0 + (j + 0.5) * dz), low = new Map(), rim = [], foot = (i) => { if (!low.has(i)) low.set(i, N + low.size); return low.get(i); }, side = (a, b) => rim.push(a, foot(a), b, b, foot(a), foot(b), a, b, foot(a), b, foot(b), foot(a));
  for (let j = 0; j < nz - 1; j++) for (let k = 0; k < nx - 1; k++) { if (!laid(k, j)) continue; const i = j * nx + k; if (!laid(k - 1, j)) side(i, i + nx); if (!laid(k + 1, j)) side(i + 1, i + nx + 1); if (!laid(k, j - 1)) side(i, i + 1); if (!laid(k, j + 1)) side(i + nx, i + nx + 1); }
  for (const n in A) { const o = A[n], q = (A[n] = new o.constructor((N + low.size) * 4)); q.set(o); for (const [i, l] of low) { for (let c = 0; c < 4; c++) q[l * 4 + c] = o[i * 4 + c]; if (n === 'position') q[l * 4 + 1] = 0; } } for (const i of rim) I.push(i);
  return { heights: h, pieces: [piece(A, new Uint32Array(I), [p.x0, 0, p.z0], [dx * (nx - 1), p.h, dz * (nz - 1)])] };
}
async function unpack(url) {
  const raw = await new Response((await fetch(url)).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = new DataView(raw).getUint32(0, true); return { head: JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, n))), get: (q, T, s) => rows(new Uint8Array(raw, 4 + n), q, T, s) };
}
/** A picture as plain bytes, upside down as the graphics card wants it */
async function bytes(url, S, into, at = 0) { const b = await createImageBitmap(await (await fetch(url)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), W = S || b.width, H = S || b.height, c = new OffscreenCanvas(W, H), g = c.getContext('2d', { willReadFrequently: true }); g.scale(1, -1); g.imageSmoothingQuality = 'high'; g.drawImage(b, 0, -H, W, H); b.close(); const d = g.getImageData(0, 0, W, H).data; if (!into) return { d, W, H }; into.set(d, at); }
/** The stack of scans: one texture with all the colors, one with all the relief */
async function stack(info, S, renderer, aniso) {
  const n = info.names.length; return Promise.all(['c', 'n'].map(async (kind) => {
    const data = new Uint8Array(S * S * 4 * n); await Promise.all(Array.from({ length: n }, (_, i) => bytes(`${BASE}${S > 600 ? 's' : 'm'}${i}${kind}.avif`, S, data, S * S * 4 * i))); const t = new THREE.DataArrayTexture(data, S, S, n); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; if (kind === 'c') t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; renderer.initTexture(t); t.image.data = null; return t; }));
}
/** The shoe prints in the snow: only one number for each dot */
async function trail(name, S, renderer, aniso) { const { d, W, H } = await bytes(`${BASE}${small ? 'm_' : ''}${name}.avif`, S), a = new Uint8Array(W * H); for (let i = 0; i < a.length; i++) a[i] = d[i * 4]; const t = new THREE.DataTexture(a, W, H, THREE.RedFormat); t.unpackAlignment = 1; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; renderer.initTexture(t); t.image.data = null; return t; }
async function sheetOf(k, renderer) { const { d, W, H } = await bytes(`${BASE}${small ? 'n' : 'l'}_${k}.avif`), t = new THREE.DataTexture(new Uint8Array(d.buffer), W, H); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; renderer.initTexture(t); return t; }

const pictures = (head, renderer) => Promise.all(head.parts.map((p) => (p.map ? sheetOf(p.name, renderer) : null)));
const built = (head, get, maps) => { const out = {}; head.parts.forEach((p, i) => { const f = p.flat ? ground(p, get) : { pieces: assemble(p, get, head.uvk) }; out[p.name] = { ...p, ...f, map: maps[i] }; }); return out; };
const lamps = ({ bulbs: b }, get) => ({ n: b.n, at: Float32Array.from(get(b.at, Uint16Array), (v, i) => b.lo[i % 3] + (v / 65535) * b.size[i % 3]), look: get(b.look), group: get(b.group) });

export const able = (r) => r.capabilities.isWebGL2 && 'DecompressionStream' in window && 'OffscreenCanvas' in window;
/** Everything that was made beforehand, as geometries ready to be drawn. `S`: how large the scans are used, 1024 or 512 */
export async function fetchWorld(renderer, S) {
  small = S < 600; const { head, get } = await unpack(BASE + (small ? 'world_m.bin' : 'world.bin')), aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy()); setGrids(head.grid.map((g) => { const c = get(g.data), d = new Uint8Array((c.length / 3) * 4); for (let i = 0, j = 0; i < c.length; i += 3, j += 4) { d[j] = c[i]; d[j + 1] = c[i + 1]; d[j + 2] = c[i + 2]; } return { ...g, data: d }; }));
  const [[color, relief], tracks, tracks2, maps] = await Promise.all([stack(head.stack, S, renderer, aniso), trail('tracks', S > 600 ? 4096 : 2048, renderer, aniso), trail('tracks2', S > 600 ? 2048 : 1024, renderer, aniso), pictures(head, renderer)]), parts = built(head, get, maps); parts.ground.tracks = tracks; parts.ground2.tracks = tracks2;
  /** How high the snow lies: in the market, else in the wide part round it, else on the rest of the square */
  const nets = ['ground', 'ground2', 'ground3'].map((k) => parts[k]), snowAt = (x, z) => { for (const G of nets) { const X = G.nx, H = G.heights, u = (x - G.x0) / G.dx, v = (z - G.z0) / G.dz; if (u < 0 || v < 0 || u >= X - 1 || v >= G.nz - 1) continue; const i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, o = j * X + i; return (H[o] * (1 - f) + H[o + 1] * f) * (1 - g) + (H[o + X] * (1 - f) + H[o + X + 1] * f) * g; } return 0.03; };
  return { parts, color, relief, tracks, mean: head.stack.mean, uvk: head.uvk, emk: head.emk, col: head.col, mark: head.mark, snowAt, bulbs: lamps(head, get) };
}
/** The wide part of the market, see wide.js: a file of its own, so that nobody has to wait for it before the game can start */
export async function fetchWide(renderer) { const { head, get } = await unpack(BASE + (small ? 'world2_m.bin' : 'world2.bin')); return { parts: built(head, get, await pictures(head, renderer)), col: head.col, mark: head.mark, bulbs: lamps(head, get) }; }
