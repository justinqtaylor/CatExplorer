import * as THREE from 'three';
import { clamp, lerp, noise2, smooth } from '../../../core/util.js';
import { SEA } from '../layout.js';
import { sandMaterial } from '../ground.js';
import { T } from '../tile.js';
import { AREA, AT, F, TOP, W, across, before } from './place.js';

// The hollow itself. The squares of the ground that lie here are left out of the big sheet, and a finer one takes their place, with a point every ten centimeters. It can be made again in every picture, and `heightAt` of the land asks it: she walks on exactly what one sees.
// Sand never lies steeper than about 34 degrees. So the hollow is a cone round a floor: the deeper the floor goes, the wider it gets by itself.

const { x0: X0, z0: Z0, size: SIZE } = AREA, PER = 10, N = SIZE * PER + 1, M = SIZE + 1, NN = N * N, SLOPE = 0.7, EASE = 0.12, FOOT = Math.sqrt(EASE);
/** The floor when all has come down: half its length along the ring, and its radius */
const LONG = 1.25, WIDE = 1.35;
/** How high the slope is at r meters from the edge of the floor */
const rise = (r) => (r <= 0 ? 0.03 * r : SLOPE * (Math.sqrt(r * r + EASE) - FOOT));

/** What the slides and the light do to the look of the sand. uFlow: how fast it runs down. uDamp: how dark the fresh sand is. uSing: how far the pattern has come out. uGlow: light from the signs */
export const look = { uDigA: { value: new THREE.Vector4(AT.x, AT.y, AT.z, 0) }, uDigF: { value: new THREE.Vector4(F.x, F.z, W.x, W.z) }, uFlow: { value: 0 }, uDamp: { value: 0.4 }, uSing: { value: 0 }, uShake: { value: 0 }, uGlow: { value: 0 }, uDigT: { value: 0 } };

/** The sand of the island with a few things more: what lay deeper is damp and comes in layers, streams run down it, and it can lie in a pattern. */
function digMaterial() {
  const m = sandMaterial(true, false, true), was = m._shape || m.onBeforeCompile, key = (m._key || m.customProgramCacheKey).call(m), put = (s, a, b) => { if (!s.includes(a)) throw new Error('dug: no ' + a); return s.replace(a, b); };
  m.onBeforeCompile = (s, r) => {
    was.call(m, s, r); Object.assign(s.uniforms, look); s.vertexShader = 'attribute vec2 aDig; varying vec2 vD;\n' + put(s.vertexShader, 'vR = aRock;', 'vR = aRock; vD = aDig;');
    let f = s.fragmentShader; f = put(f, 'void main() {', /* glsl */`
      varying vec2 vD; uniform vec4 uDigA, uDigF; uniform float uFlow, uDamp, uSing, uShake, uGlow, uDigT;
      /** The pattern that the floor falls into when the stone sounds: ridges round the middle, crossed by six rays. */
      float song(vec2 q){ float r = length(q*vec2(.86,1.)), a = atan(q.y, q.x); return cos(r*25. - uShake*uDigT*3.)*.62 + cos(a*6. + sin(r*6.)*.5)*cos(r*13. + 1.)*.55*smoothstep(.12,.5,r); }
      void main() {`);
    f = put(f, 'inland = -outSea(p);', 'inland = mix(-outSea(p), 6., smoothstep(.02,.10,vD.x));'); f = put(f, "vec4 fd = fineAt(p);", 'vec4 fd = fineAt(p); fd.g *= 1.-smoothstep(.01,.08,vD.x);');
    f = put(f, 'float dune = ', 'float dune = (1.-smoothstep(.02,.10,vD.x))*');
    f = put(f, 'diffuseColor.rgb = col;', /* glsl */`
      { float deep = vD.x; vec2 c = p - uDigA.xz, q = vec2(dot(c, uDigF.zw), dot(c, uDigF.xy)); float in_ = smoothstep(.015,.07,deep);
        // Damp from half a meter down, in thin layers as the wind has laid them
        float bed = texture2D(uNoise, vec2(vW.y*1.55 + n2.r*.06 + n1.g*.25, .37 + n1.r*.4)).g, bed2 = texture2D(uNoise, vec2(vW.y*4.7 + n2.g*.12, .11)).r, damp = smoothstep(.10,.60, deep + (n2.g-.5)*.35 + (n3.g-.5)*.18)*uDamp;
        col = mix(col, col*vec3(.735,.665,.565), damp); col *= 1. + in_*((bed-.5)*.34 + (bed2-.5)*.16)*smoothstep(.06,.3,deep)*(1.-smoothstep(.0,.5,uFlow)*.6);
        // Small lumps where it broke off
        float lump = smoothstep(.56,.72, n4.g*.55 + n3.r*.45)*in_*nearK; relief += lump*.0022*(1.-uFlow);
        // What runs down: long streaks, always on their way to the floor
        float a0 = atan(q.y, q.x)/6.2831853, a1 = fract(a0), a = fwidth(a0) <= fwidth(a1) + .00001 ? a0 : a1; if (uFlow > .002 && vD.y > .0) { float w = vD.y, s1 = texture2D(uNoise, vec2(a*5., w*.10 + uDigT*.22)).g, s2 = texture2D(uNoise, vec2(a*17. + .3, w*.22 + uDigT*.40)).r, s3 = texture2D(uNoise, vec2(a*41., w*.42 + uDigT*.66)).b, k = uFlow*in_*smoothstep(.0,.25,w); float run = s1*.46 + s2*.34 + s3*.20; col = mix(col, dry*(.50 + run*1.02), k*.82); relief *= 1. - k*.8; }
        // The pattern
        float on = uSing*(1.-smoothstep(1.35,1.75, length(q*vec2(.72,1.05))))*(1.-smoothstep(.10,.45,vD.y)); if (on > .002) { float h0 = song(q), e = .012; vec2 g = vec2(song(q+vec2(e,0.))-h0, song(q+vec2(0.,e))-h0)/e; slope += (g.x*uDigF.zw + g.y*uDigF.xy)*.021*on; col *= 1. + h0*.13*on; } }
      diffuseColor.rgb = col;`);
    // The light of the signs on the sand round them: it comes from the nearest place on the ring
    f = put(f, '#include <emissivemap_fragment>', /* glsl */`#include <emissivemap_fragment>
      if (uGlow > .001) { vec3 d = vW - uDigA.xyz; float u = dot(d.xz, uDigF.zw), b = dot(d.xz, uDigF.xy), w = d.y*.936 - b*.352, o = b*.936 + d.y*.352; vec2 q = vec2(u, w + .64); float l = length(q); vec3 to = vec3(q*(1.8/max(l,.2)-1.), .12-o); float r2 = dot(to,to); totalEmissiveRadiance += diffuseColor.rgb*vec3(.10,.86,.80)*uGlow*(.055/(.05+r2)); }`);
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => key + '|dug'; return m;
}

export class Pit {
  constructor(level) {
    this.level = level; const L = level.terrain, H = (this.H = new Float32Array(M * M)), G = new Float32Array(M * M * 2), at = (i, j) => L.heightAt(X0 + i, Z0 + j); Object.assign(this, { x0: X0, x1: X0 + SIZE, z0: Z0, z1: Z0 + SIZE, dig: 0, open: 0 });
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const k = j * M + i; H[k] = at(i, j); G[k * 2] = (at(i + 1, j) - at(i - 1, j)) / 2; G[k * 2 + 1] = (at(i, j + 1) - at(i, j - 1)) / 2; }
    // What was there before: the same three corners as in the big sheet, and the same slopes, or one would see the border
    const f32 = (n) => new Float32Array(n); this.was = f32(NN); this.gx = f32(NN); this.gz = f32(NN); this.u = f32(NN); this.b = f32(NN); this.n1 = f32(NN); this.n2 = f32(NN); this.n3 = f32(NN); this.pile = f32(NN); this.hole = f32(NN); this.heap = f32(NN); this.h = f32(NN);
    const extra = 4 * N, P = (this.P = f32((NN + extra) * 3)), Q = (this.Q = f32((NN + extra) * 3)), R = (this.R = f32((NN + extra) * 3)), D = (this.D = f32((NN + extra) * 2)), back = { x: TOP.x - F.x * 1.25, z: TOP.z - F.z * 1.25 };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i, X = i / PER, Z = j / PER, p = Math.min(SIZE - 1, Math.floor(X + 1e-6)), q = Math.min(SIZE - 1, Math.floor(Z + 1e-6)), a = X - p, b = Z - q, o = q * M + p, x = X0 + X, z = Z0 + Z, h = a + b <= 1 ? H[o] + (H[o + 1] - H[o]) * a + (H[o + M] - H[o]) * b : H[o + M + 1] + (H[o + M] - H[o + M + 1]) * (1 - a) + (H[o + 1] - H[o + M + 1]) * (1 - b), mix = (c) => lerp(lerp(G[o * 2 + c], G[o * 2 + 2 + c], a), lerp(G[(o + M) * 2 + c], G[(o + M) * 2 + 2 + c], a), b);
      this.was[k] = this.h[k] = h; this.gx[k] = mix(0); this.gz[k] = mix(1); const u = (this.u[k] = across(x, z)), v = (this.b[k] = before(x, z)); this.n1[k] = (noise2(x * 0.55 + 7, z * 0.55) - 0.5) * 0.9 + (noise2(x * 1.9, z * 1.9 + 3) - 0.5) * 0.34; this.n2[k] = (noise2(x * 2.6 + 1, z * 2.6) - 0.5) * 0.05 + (noise2(x * 6.3, z * 6.3 + 9) - 0.5) * 0.024; this.n3[k] = smooth(0.35, 0.75, noise2(x * 0.8 + 20, z * 0.8 + 2)) * 0.8 + 0.2;
      // Sand that stays lying against the stones, a little behind the ring and between the pieces
      this.pile[k] = (u > 0 ? 0.17 : 0.10) * Math.exp(-(((Math.abs(u) - 1.72) / 0.42) ** 2) - ((v + 0.12) / 0.42) ** 2) + 0.08 * Math.exp(-(((u + 1.35) / 0.4) ** 2) - ((v - 0.95) / 0.35) ** 2);
      const r = Math.hypot(x - TOP.x, z - TOP.z); this.hole[k] = r < 0.52 ? 1 - smooth(0.12, 0.52, r) : 0; this.heap[k] = Math.exp(-(((x - back.x) ** 2 + (z - back.z) ** 2) / 0.16)) * (0.7 + this.n3[k] * 0.4);
      P[k * 3] = x; P[k * 3 + 2] = z; R[k * 3 + 2] = 1;
    }
    const ix = []; for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) { const a = j * N + i, b = a + N; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    // An apron along the edge, against pinholes
    const side = [(k) => [k, 0], (k) => [N - 1, k], (k) => [N - 1 - k, N - 1], (k) => [0, N - 1 - k]]; this.rim = []; side.forEach((f, s) => { for (let k = 0; k < N; k++) { const [i, j] = f(k), a = j * N + i, o = NN + s * N + k; this.rim.push(a); P[o * 3] = P[a * 3]; P[o * 3 + 2] = P[a * 3 + 2]; R[o * 3 + 2] = 1; if (k < N - 1) { const [i2, j2] = f(k + 1), b = j2 * N + i2; ix.push(a, b, o, o, b, o + 1); } } });
    const g = (this.geo = new THREE.BufferGeometry()), put = (n, d, s) => g.setAttribute(n, new THREE.BufferAttribute(d, s).setUsage(THREE.DynamicDrawUsage)); put('position', P, 3); put('normal', Q, 3); put('aRock', R, 3); put('aDig', D, 2); g.setIndex(new THREE.BufferAttribute(new Uint16Array(ix), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(X0 + SIZE / 2, SEA + 2, Z0 + SIZE / 2), SIZE * 0.75);
    this.mesh = new THREE.Mesh(g, digMaterial()); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.matrixAutoUpdate = false; this.mesh.userData.noWall = true; level.scene.add(this.mesh);
    // The same heights for the grains, see grains.js: how high above the floor, and how deep below the old ground
    this.map = f32(NN * 2); this.tex = new THREE.DataTexture(this.map, N, N, THREE.RGFormat, THREE.FloatType); this.set(0, 0);
    // Out of the big sheet with those squares
    const cut = (t) => { const x = t.i * T, z = t.j * T; if (x >= X0 + SIZE || x + T <= X0 || z >= Z0 + SIZE || z + T <= Z0) return; const all = L.full.array, out = []; for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) { if (x + i >= X0 && x + i < X0 + SIZE && z + j >= Z0 && z + j < Z0 + SIZE) continue; const o = (j * T + i) * 6; for (let e = 0; e < 6; e++) out.push(all[o + e]); } t.index = new THREE.BufferAttribute(new Uint16Array(out), 1); t.holed = true; t.mesh.geometry.setIndex(t.index); this.#there(); };
    for (const t of L.slots) if (t) cut(t); L.on.tile.push(cut); L.on.gone.push(() => setTimeout(() => this.#there(), 0)); L.pit = this;
  }
  /** Without the ground around it, far away, nothing of this is drawn */
  #there() { const L = this.level.terrain, i = Math.floor(X0 / T); this.mesh.visible = !!(L.at(i, -1) || L.at(i, 0)); }

  /** The ground as it is now. dig: his hole, 0 to 1. open: how much has slid down, 0 to 1 */
  set(dig, open) {
    this.dig = dig; this.open = open; const { was, h, u, b, n1, n2, n3, pile, hole, heap, P, Q, R, D, gx, gz } = this, k1 = smooth(0, 0.92, open), floor = lerp(AT.y + 2.15, AT.y, k1), long = LONG * smooth(0.12, 1, open), wide = lerp(0.05, WIDE, smooth(0.05, 1, open)), first = smooth(0, 0.1, open);
    for (let k = 0; k < NN; k++) {
      let y = was[k] - hole[k] * dig * 0.40 + heap[k] * dig * 0.17, w = 0; if (open > 0) { const r = Math.hypot(Math.max(0, Math.abs(u[k]) - long), b[k] + 0.12) - wide + n1[k] * smooth(-0.5, 1.2, Math.abs(b[k])), c = floor + rise(r) + n2[k] * (r > 0 ? 1 : 0.55) + pile[k] * k1, d = y - c; if (d > 0) { y = c - 0.13 * (1 - Math.exp(-d / 0.045)) * n3[k] * first * Math.min(1, Math.max(0, r) * 2); w = Math.max(0, r); } } h[k] = y; D[k * 2 + 1] = w; D[k * 2] = Math.max(0, was[k] - y);
    }
    const S = PER / 2; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i, o = k * 3; let sx = gx[k], sz = gz[k], up = 0; if (i > 0 && j > 0 && i < N - 1 && j < N - 1) { sx += (h[k + 1] - was[k + 1] - h[k - 1] + was[k - 1]) * S; sz += (h[k + N] - was[k + N] - h[k - N] + was[k - N]) * S; }
      const l = 1 / Math.hypot(sx, 1, sz); P[o + 1] = h[k]; Q[o] = -sx * l; Q[o + 1] = l; Q[o + 2] = -sz * l;
      // Down in the hollow less of the sky is seen
      const d = D[k * 2]; if (d > 0.02) up = smooth(0.1, 1.7, d) * 0.55; R[o + 1] = up;
    }
    this.rim.forEach((a, i) => { const o = (NN + i) * 3; P[o + 1] = P[a * 3 + 1] - 0.4; Q[o] = Q[a * 3]; Q[o + 1] = Q[a * 3 + 1]; Q[o + 2] = Q[a * 3 + 2]; });
    for (let k = 0; k < NN; k++) { this.map[k * 2] = h[k] - AT.y; this.map[k * 2 + 1] = D[k * 2]; } this.tex.needsUpdate = true;
    for (const n of ['position', 'normal', 'aRock', 'aDig']) this.geo.attributes[n].needsUpdate = true;
  }
  /** As it is drawn */
  heightAt(x, z) {
    const X = clamp((x - X0) * PER, 0, N - 1.001), Z = clamp((z - Z0) * PER, 0, N - 1.001), p = X | 0, q = Z | 0, a = X - p, b = Z - q, o = q * N + p, h = this.h; return a + b <= 1 ? h[o] + (h[o + 1] - h[o]) * a + (h[o + N] - h[o]) * b : h[o + N + 1] + (h[o + N] - h[o + N + 1]) * (1 - a) + (h[o + 1] - h[o + N + 1]) * (1 - b);
  }
}
