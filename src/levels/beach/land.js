import * as THREE from 'three';
import { MAP, islandMaps } from './island.js';
import { SEA, cover, height } from './layout.js';
import { plantsIn, treesIn } from './grown.js';
import { BASE, T, makeBase, makeTile, mapTexels } from './tile.js';

// The ground of the whole island. Close to the camera it is made of squares with a point for every metre, which come and go as she travels; further away a coarse sheet with a point every 8 m does.
// The shaders read the same squares from a picture that wraps round: the square at i, j always lies at the same place in it, and a small table says which one is there now.

const { x0: MX, z0: MZ, cell: MC, nx: MN, nz: MD } = MAP;
/** Read by every shader on this island. uField: height from the water, plants (below zero: bare), rock, under the rock. uLines: metres to the side of the middle of a road, metres inside the brine, calm water. uBase: the coarse sheet, the same as uField. uMap: metres out to sea, metres inside the brine, metres out to sea as the waves know it, see swellMap in island.js. */
export const land = { uField: { value: null }, uLines: { value: null }, uSlots: { value: null }, uTiles: { value: 9 }, uBase: { value: null }, uMap: { value: null } };
export const GLSL_LAND = /* glsl */`
uniform sampler2D uField, uLines, uSlots, uBase, uMap; uniform float uTiles;
/** Is the fine ground there? In the last metre of a square the next one is read as well. */
bool there(vec2 t){ return all(lessThan(abs(texelFetch(uSlots, ivec2(mod(t + .5, uTiles)), 0).xy - t), vec2(.5))); }
bool loaded(vec2 p){ vec2 t = floor(p/${T}.), u = floor((p + 1.)/${T}.); return there(t) && (t == u || there(u)); }
vec4 fineAt(vec2 p){ return texture2D(uField, (p + .5)/(${T}.*uTiles)); }
vec4 linesAt(vec2 p){ return texture2D(uLines, (p + .5)/(${T}.*uTiles)); }
vec4 mapAt(vec2 p){ vec2 o = vec2(${MX}., ${MZ}.), q = clamp(p, o, o + vec2(${(MN - 1) * MC}., ${(MD - 1) * MC}.)); vec4 m = texture2D(uMap, ((q - o)/${MC}. + .5)/vec2(${MN}., ${MD}.)); m.rb += length(p - q); return m; }
vec4 coarseAt(vec2 p){ vec2 o = vec2(${BASE.x0}., ${BASE.z0}.), q = clamp(p, o, o + vec2(${(BASE.nx - 1) * BASE.cell}., ${(BASE.nz - 1) * BASE.cell}.)); vec4 b = texture2D(uBase, ((q - o)/${BASE.cell}. + .5)/vec2(${BASE.nx}., ${BASE.nz}.)); b.r -= length(p - q)*.03; return b; }
/** Metres out to sea, the same as outAt in island.js. */
float outSea(vec2 p){ return mapAt(p).r; }
/** Metres inside the brine of a salt pond. */
float salina(vec2 p){ return loaded(p) ? linesAt(p).g : mapAt(p).g; }`;

/** The order in which the corners of a square are joined: all of them, or a sixteenth in the middle and all along the edge, with an apron that hangs down to hide the seam to the coarse sheet. */
const N = T + 1, full = () => { const ix = []; for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) { const a = j * N + i, b = a + N; ix.push(a, b, a + 1, a + 1, b, b + 1); } return ix; };
function thin() {
  const S = 4, ix = []; for (let j = 0; j < T; j += S) for (let i = 0; i < T; i += S) {
    const a = j * N + i, b = a + S * N, edge = [j === 0, i + S === T, j + S === T, i === 0]; if (!edge.some(Boolean)) { ix.push(a, b, a + S, a + S, b, b + S); continue; }
    const mid = a + (S / 2) * (N + 1), ring = []; for (let k = 0; k < S; k += edge[3] ? 1 : S) ring.push(a + k * N); for (let k = 0; k < S; k += edge[2] ? 1 : S) ring.push(b + k); for (let k = 0; k < S; k += edge[1] ? 1 : S) ring.push(b + S - k * N); for (let k = 0; k < S; k += edge[0] ? 1 : S) ring.push(a + S - k); ring.forEach((p, k) => ix.push(mid, p, ring[(k + 1) % ring.length]));
  }
  for (let k = 0; k < T; k += 4) for (const [a, b, o] of [[k, k + 4, 0], [T * N + k + 4, T * N + k, 2], [(k + 4) * N, k * N, 3], [k * N + T, (k + 4) * N + T, 1]]) { const p = N * N + o * (T / 4 + 1), u = p + (o % 2 ? (o === 3 ? (a / N) / 4 : ((a - T) / N) / 4) : (a % N) / 4), v = p + (o % 2 ? (o === 3 ? (b / N) / 4 : ((b - T) / N) / 4) : (b % N) / 4); ix.push(a, b, u, u, b, v); } return ix;
}
/** The lower edge of the apron: every fourth corner along the four sides again, further down. */
function apron(pos, nor, drop) { const P = new Float32Array((N * N + 4 * (T / 4 + 1)) * 3), Q = new Float32Array(P.length); P.set(pos); Q.set(nor); let o = N * N * 3; for (const at of [(k) => k, (k) => k * N + T, (k) => T * N + k, (k) => k * N]) for (let k = 0; k <= T; k += 4) { const a = at(k) * 3; P[o] = pos[a]; P[o + 1] = pos[a + 1] - drop; P[o + 2] = pos[a + 2]; Q[o] = nor[a]; Q[o + 1] = nor[a + 1]; Q[o + 2] = nor[a + 2]; o += 3; } return [P, Q]; }

/** Workers that make squares. Without them the page makes them itself, one at a time. */
class Makers {
  constructor(low) {
    this.low = low; this.id = 0; this.wait = new Map(); this.queue = []; this.busy = []; this.all = []; const n = Math.min(3, Math.max(1, (navigator.hardwareConcurrency || 4) - 2));
    try { for (let k = 0; k < n; k++) { const w = new Worker(new URL('./land.worker.js', import.meta.url), { type: 'module' }); w.onmessage = ({ data }) => { this.busy[k]--; const f = this.wait.get(data.id); this.wait.delete(data.id); f?.done(data.out); this.#next(); }; w.onerror = () => this.#fail(); w.postMessage({ maps: islandMaps() }); this.all.push(w); this.busy.push(0); } } catch { this.#fail(); }
  }
  #fail() { if (this.broken) return; this.broken = true; for (const w of this.all) w.terminate(); this.all = []; for (const f of [...this.wait.values(), ...this.queue]) f.done(this.#self(f.m)); this.wait.clear(); this.queue = []; }
  #self(m) { if (m.kind === 'tile') { const t = makeTile(m.i, m.j); t.grown = plantsIn(m.i, m.j, t, m.low); return t; } return m.kind === 'base' ? makeBase(m.from, m.to) : treesIn(m.i0, m.i1, m.j0, m.j1); }
  ask(m, urgent) { return new Promise((done) => { m.low = this.low; if (this.broken) { setTimeout(() => done(this.#self(m)), 0); return; } const f = { m, done }; urgent ? this.queue.unshift(f) : this.queue.push(f); this.#next(); }); }
  #next() { while (this.queue.length) { let k = 0; for (let i = 1; i < this.all.length; i++) if (this.busy[i] < this.busy[k]) k = i; if (!this.all.length || this.busy[k] > 1) return; const f = this.queue.shift(); f.m.id = ++this.id; this.wait.set(f.m.id, f); this.busy[k]++; this.all[k].postMessage(f.m); } }
  stop() { for (const w of this.all) w.terminate(); this.all = []; this.broken = true; this.queue = []; }
}

export class Land {
  /** hole: a rectangle of squares of 1 m to leave out. */
  constructor(renderer, { low = false, hole = null, material }) {
    this.r = renderer; this.low = low; this.hole = hole; this.R = low ? 3 : 4; const n = (this.n = this.R * 2 + 1); land.uTiles.value = n; this.slots = new Array(n * n).fill(null); this.asked = new Set(); this.group = new THREE.Group(); this.near = new THREE.Group(); this.far = new THREE.Group(); this.group.add(this.near, this.far); this.on = { tile: [], gone: [] }; this.makers = new Makers(low); this.mat = material(true); this.matFar = material(false);
    const tex = (w, h, data, format, type, wrap) => { const t = new THREE.DataTexture(data, w, h, format, type); t.magFilter = t.minFilter = type === THREE.FloatType ? THREE.NearestFilter : THREE.LinearFilter; t.wrapS = t.wrapT = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.needsUpdate = true; return t; }; this.tex = tex;
    this.field = tex(n * T, n * T, new Uint16Array(n * n * T * T * 4), THREE.RGBAFormat, THREE.HalfFloatType, true); this.lines = tex(n * T, n * T, new Uint16Array(n * n * T * T * 4), THREE.RGBAFormat, THREE.HalfFloatType, true); this.table = tex(n, n, new Float32Array(n * n * 4).fill(1e6), THREE.RGBAFormat, THREE.FloatType, false); renderer.initTexture(this.field); renderer.initTexture(this.lines);
    land.uField.value = this.field; land.uLines.value = this.lines; land.uSlots.value = this.table; land.uMap.value = tex(MN, MD, mapTexels(), THREE.RGBAFormat, THREE.HalfFloatType, false);
    this.full = new THREE.BufferAttribute(new Uint16Array(full()), 1); this.thin = new THREE.BufferAttribute(new Uint16Array(thin()), 1); this.heightAt = this.heightAt.bind(this); this.parts = [];
  }
  /** Everything that has to be there before the first picture: the coarse sheet, the trees far away, and the squares round `at`. */
  async ready(at) {
    const rows = 33, jobs = []; for (let z = 0; z < BASE.nz; z += rows) jobs.push(this.makers.ask({ kind: 'base', from: z, to: Math.min(BASE.nz, z + rows) })); const wood = Promise.all([[-55, -30], [-30, -12], [-12, 8], [8, 34]].map(([i0, i1]) => this.makers.ask({ kind: 'trees', i0, i1, j0: -3, j1: 48 })));
    this.lod(at); const { nx, nz } = BASE, H = new Float32Array(nx * nz), F = new Uint16Array(nx * nz * 4); for (const b of await Promise.all(jobs)) { H.set(b.H, b.from * nx); F.set(b.field, b.from * nx * 4); } this.H = H; this.F = F; land.uBase.value = this.tex(nx, nz, F, THREE.RGBAFormat, THREE.HalfFloatType, false); this.#sheet(); this.woods = await wood;
    while (this.asked.size) { this.update(true); await new Promise((f) => setTimeout(f, 4)); }
  }
  /** The coarse sheet, in pieces of 512 m. Where the sea is so deep that nobody sees the ground there is none. */
  #sheet() {
    const { x0, z0, cell, nx, nz } = BASE, H = this.H; for (let cj = 0; cj < nz - 1; cj += T) for (let ci = 0; ci < nx - 1; ci += T) {
      const pos = new Float32Array(N * N * 3), nor = new Float32Array(N * N * 3); let lo = 1e9, hi = -1e9; for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) { const i = ci + a, j = cj + b, k = j * nx + i, q = (b * N + a) * 3, h = H[k], sx = (H[i < nx - 1 ? k + 1 : k] - H[i ? k - 1 : k]) / (2 * cell), sz = (H[j < nz - 1 ? k + nx : k] - H[j ? k - nx : k]) / (2 * cell), l = 1 / Math.hypot(sx, 1, sz); pos[q] = x0 + i * cell; pos[q + 1] = SEA + h; pos[q + 2] = z0 + j * cell; nor[q] = -sx * l; nor[q + 1] = l; nor[q + 2] = -sz * l; lo = Math.min(lo, h); hi = Math.max(hi, h); }
      if (hi < -7) continue; const c = new THREE.Vector3(x0 + (ci + T / 2) * cell, SEA + (lo + hi) / 2, z0 + (cj + T / 2) * cell), m = this.#mesh(pos, nor, 0.001, c, T * cell * 0.72 + (hi - lo) / 2, this.matFar); m.userData.at = c; this.far.add(m); }
  }
  #mesh(pos, nor, drop, c, r, mat) { const [P, Q] = apron(pos, nor, drop), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Q, 3)); g.setIndex(this.thin); g.boundingSphere = new THREE.Sphere(c, r); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m; }
  #slot(i, j) { const n = this.n; return (((j % n) + n) % n) * n + (((i % n) + n) % n); }
  at(i, j) { const t = this.slots[this.#slot(i, j)]; return t && t.i === i && t.j === j ? t : null; }
  /** A square has arrived. */
  #put(t) {
    const { n, r, hole } = this, k = this.#slot(t.i, t.j), old = this.slots[k]; this.asked.delete(t.i + ',' + t.j); if (Math.max(Math.abs(t.i - this.ci), Math.abs(t.j - this.cj)) > this.R) return; if (old) { for (const f of this.on.gone) f(old); this.near.remove(old.mesh); old.mesh.geometry.dispose(); }
    // Straight into the picture. copyTextureToTexture of three.js would first ask the graphics card for ten of its settings, and wait for the answers: a few milliseconds, or a tenth of a second when it is busy
    const gl = r.getContext(), at = { x: (k % n) * T, y: Math.floor(k / n) * T }; r.state.activeTexture(gl.TEXTURE0); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); for (const [data, to] of [[t.field, this.field], [t.line, this.lines]]) { const all = to.image.data; r.state.bindTexture(gl.TEXTURE_2D, r.properties.get(to).__webglTexture); gl.texSubImage2D(gl.TEXTURE_2D, 0, at.x, at.y, T, T, gl.RGBA, gl.HALF_FLOAT, data); for (let y = 0; y < T; y++) all.set(data.subarray(y * T * 4, (y + 1) * T * 4), ((at.y + y) * n * T + at.x) * 4); } r.state.unbindTexture(); this.table.image.data.set([t.i, t.j, 0, 0], k * 4); this.table.needsUpdate = true;
    const c = new THREE.Vector3((t.i + 0.5) * T, (t.lo + t.hi) / 2, (t.j + 0.5) * T), m = (t.mesh = this.#mesh(t.pos, t.nor, 2.5, c, Math.hypot(T * 0.72, (t.hi - t.lo) / 2 + 3), this.mat)); m.castShadow = true; m.matrixAutoUpdate = false; t.index = this.full; t.pos = t.nor = t.line = null;
    if (hole && hole.x0 < (t.i + 1) * T && hole.x1 > t.i * T && hole.z0 < (t.j + 1) * T && hole.z1 > t.j * T) { const ix = [], q = this.full.array; for (let z = 0; z < T; z++) for (let x = 0; x < T; x++) { const X = t.i * T + x, Z = t.j * T + z; if (X >= hole.x0 && X < hole.x1 && Z >= hole.z0 && Z < hole.z1) continue; const o = (z * T + x) * 6; for (let e = 0; e < 6; e++) ix.push(q[o + e]); } t.index = new THREE.BufferAttribute(new Uint16Array(ix), 1); t.holed = true; }
    this.slots[k] = t; this.near.add(m); this.#fit(t); for (const f of this.on.tile) f(t);
  }
  #fit(t) { const d = this.cam ? Math.hypot(Math.max(0, Math.abs(this.cam.x - (t.i + 0.5) * T) - T / 2), Math.max(0, Math.abs(this.cam.z - (t.j + 0.5) * T) - T / 2)) : 0, g = t.mesh.geometry, near = t.holed || d < (g.index === t.index ? 102 : 90); if (g.index !== (near ? t.index : this.thin)) g.setIndex(near ? t.index : this.thin); }
  /** The camera is here: which squares are wanted, nearest first, and how fine each has to be. */
  lod(cam) {
    this.cam ||= new THREE.Vector3(); this.cam.copy(cam); const i = Math.floor(cam.x / T), j = Math.floor(cam.z / T), { R } = this; if (this.ci == null || Math.abs(cam.x / T - this.ci - 0.5) > 0.62 || Math.abs(cam.z / T - this.cj - 0.5) > 0.62) {
      this.ci = i; this.cj = j; const want = []; for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) if (!this.at(i + a, j + b) && !this.asked.has(i + a + ',' + (j + b))) want.push([i + a, j + b, Math.hypot(a, b)]); const q = this.makers.queue; for (let k = q.length - 1; k >= 0; k--) { const m = q[k].m; if (m.kind === 'tile' && Math.max(Math.abs(m.i - i), Math.abs(m.j - j)) > R) { q.splice(k, 1); this.asked.delete(m.i + ',' + m.j); } }
      want.sort((a, b) => a[2] - b[2]); for (const [a, b] of want) { this.asked.add(a + ',' + b); this.makers.ask({ kind: 'tile', i: a, j: b }).then((t) => this.parts.push(t)); }
    }
    for (const t of this.slots) if (t) this.#fit(t);
  }
  /** Called with every picture: takes in the squares that have been made, one at a time. */
  update(all = false) { const n = all ? 1e9 : this.parts.length > 20 ? 2 : 1; for (let k = 0; this.parts.length && k < n; k++) this.#put(this.parts.shift()); }

  /** Height of the ground, exactly as it is drawn, whether that piece is there or not. */
  heightAt(x, z) {
    const pit = this.pit; if (pit && x > pit.x0 && x < pit.x1 && z > pit.z0 && z < pit.z1) return pit.heightAt(x, z); // dug out later, see dug/pit.js
    const i = Math.floor(x / T), j = Math.floor(z / T), t = this.at(i, j), u = x - i * T, v = z - j * T, p = u | 0, q = v | 0, a = u - p, b = v - q; if (t) { const H = t.H, k = q * N + p; return a + b <= 1 ? H[k] + (H[k + 1] - H[k]) * a + (H[k + N] - H[k]) * b : H[k + N + 1] + (H[k + N] - H[k + N + 1]) * (1 - a) + (H[k + 1] - H[k + N + 1]) * (1 - b); }
    const X = i * T + p, Z = j * T + q, h1 = height(X + 1, Z), h2 = height(X, Z + 1); if (a + b <= 1) { const h = height(X, Z); return h + (h1 - h) * a + (h2 - h) * b; } const h = height(X + 1, Z + 1); return h + (h2 - h) * (1 - a) + (h1 - h) * (1 - b);
  }
  normalAt(x, z, out) { const e = 0.6; return out.set(this.heightAt(x - e, z) - this.heightAt(x + e, z), 2 * e, this.heightAt(x, z - e) - this.heightAt(x, z + e)).normalize(); }
  slopeAt(x, z) { const e = 0.7; return Math.hypot(this.heightAt(x + e, z) - this.heightAt(x - e, z), this.heightAt(x, z + e) - this.heightAt(x, z - e)) / (2 * e); }
  /** What covers the ground: 1 plants, or below zero bare sand, 2 rock, 3 under rock. */
  coverAt(x, z, ch) { const i = Math.floor(x / T), j = Math.floor(z / T), t = this.at(i, j); if (t) return THREE.DataUtils.fromHalfFloat(t.field[((Math.floor(z) - j * T) * T + Math.floor(x) - i * T) * 4 + ch]); return cover(x, z, height(x, z), 0.05)[ch - 1]; }
  dispose() { this.makers.stop(); }
}
