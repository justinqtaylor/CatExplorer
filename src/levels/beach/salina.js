import * as THREE from 'three';
import { lerp, noise2, rng, TAU } from '../../core/util.js';
import { Kit } from '../../world/kit.js';
import { detail, shared } from '../../world/materials.js';
import { scatterTiled } from '../../world/plants.js';
import { EDGES, NODES, PLACES, POND, SEA, WALL, roadZ, salinaAt } from './layout.js';
import { PONDS, barAt, basinAt, inside } from './island.js';
import { BARS } from './salt.js';
import { SALINA } from './truth.js';
import { GLSL_LAND } from './land.js';
import { GLSL_AIR, sea } from './sea.js';
import { boulder } from './nature.js';

// The Town Salina: shallow ponds of brine that people cut off from the sea with loose stone walls, to let the sun make salt of it. The walls are a network that a cat can walk, see EDGES in layout.js. And the water of all the other ponds.

const V = THREE.Vector3, v = (x, y, z) => new V(x, y, z), BOX = { x0: -1272, z0: 32, w: 1604, d: 916, m: 2 };
/** What lives in the brine gives it its colour: copper, lilac, pink, brown, and here and there one that is only blue. */
const TINTS = [[0.66, 0.30, 0.135], [0.38, 0.305, 0.40], [0.58, 0.30, 0.28], [0.235, 0.31, 0.40], [0.36, 0.195, 0.13], [0.50, 0.375, 0.42], [0.58, 0.375, 0.245]];

/** Every pond between the walls gets one colour. A coarse map of the walls, filled pond by pond, as a small texture. */
function tints() {
  const { x0, z0, w, d, m } = BOX, W = w / m, D = d / m, id = new Int16Array(W * D), out = new Uint8Array(W * D * 4), mark = (P, r) => { for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i], l = Math.hypot(bx - ax, bz - az); for (let q = 0; q <= l; q += 0.7) { const x = lerp(ax, bx, q / l), z = lerp(az, bz, q / l); for (let dz = -r; dz <= r; dz += 1) for (let dx = -r; dx <= r; dx += 1) { const a = Math.floor((x + dx - x0) / m), b = Math.floor((z + dz - z0) / m); if (a >= 0 && b >= 0 && a < W && b < D) id[b * W + a] = -1; } } } };
  for (const e of EDGES) mark(e.P, 0); for (const b of BARS) mark(b.p, Math.floor(b.half)); for (let b = 0; b < D; b++) for (let a = 0; a < W; a++) if (basinAt(x0 + (a + 0.5) * m, z0 + (b + 0.5) * m) < 0) id[b * W + a] = -1;
  let k = 0; const many = [0]; for (let s = 0; s < W * D; s++) { if (id[s]) continue; k++; const todo = [s]; id[s] = k; many[k] = 0; while (todo.length) { const c = todo.pop(), i = c % W; many[k]++; for (const q of [i ? c - 1 : -1, i < W - 1 ? c + 1 : -1, c - W, c + W]) if (q >= 0 && q < W * D && !id[q]) { id[q] = k; todo.push(q); } } }
  for (let pass = 0; pass < 5; pass++) { const old = id.slice(); for (let c = 0; c < W * D; c++) if (old[c] < 0) for (const q of [c - 1, c + 1, c - W, c + W]) if (old[q] > 0) { id[c] = old[q]; break; } }
  // Ponds side by side never have the same colour. The wide water behind them has the colour of its mud
  const next = Array.from({ length: k + 1 }, () => new Set()), pick = [0]; for (let c = 0; c < W * D; c++) for (const q of [c + 1, c + W]) if (id[c] > 0 && id[q] > 0 && id[c] !== id[q]) { next[id[c]].add(id[q]); next[id[q]].add(id[c]); }
  for (let n = 1; n <= k; n++) { let t = (n * 3 + (n >> 2) + 4) % TINTS.length; for (let i = 0; i < TINTS.length && [...next[n]].some((o) => pick[o] === t); i++) t = (t + 1) % TINTS.length; pick[n] = many[n] > 12000 ? 7 : t; }
  const all = [...TINTS, [0.44, 0.31, 0.225]]; for (let c = 0; c < W * D; c++) { const t = all[pick[Math.max(0, id[c])]]; for (let q = 0; q < 3; q++) out[c * 4 + q] = t[q] * 255; out[c * 4 + 3] = 255; }
  const t = new THREE.DataTexture(out, W, D); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

/** Water that hardly moves. Brown, violet or grey by what lives in it, and a mirror from low down. */
const brine = (tint) => new THREE.ShaderMaterial({
  transparent: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, uniforms: { ...sea, uTint: { value: tint }, uTime: shared.uTime, uSun: shared.uSun, uNoise: shared.uNoise, uDrop: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -99, 0)) } },
  vertexShader: 'attribute vec4 aPond; varying vec3 vW; varying vec4 vK; void main(){ vW = position; vK = aPond; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec3 vW; varying vec4 vK; uniform float uTime; uniform sampler2D uTint; uniform vec4 uDrop[6]; ${GLSL_AIR} ${GLSL_LAND}
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
    void main(){
      vec3 V = cameraPosition - vW; float dist = length(V); V /= dist; vec2 p = vW.xz; vec3 tint = vK.rgb;
      vec4 n1 = texture2D(uNoise, p*.045), n2 = texture2D(uNoise, p*.27);
      if (vK.a < .5) tint = texture2D(uTint, (p - vec2(${BOX.x0}., ${BOX.z0}.))/vec2(${BOX.w}., ${BOX.d}.)).rgb;
      float depth = (loaded(p) ? ${POND.toFixed(3)} - fineAt(p).r : smoothstep(-.8, 5., mapAt(p).g)*.26 - .012) + (n2.g-.5)*.05; if (depth < 0.) discard;
      vec2 rp = (texture2D(uNoise, p*.55 + vec2(uTime*.021, uTime*.013)).rg - .5)*.022*(.4 + 1.8*smoothstep(.4,.65,n1.r)) + (texture2D(uNoise, p*2.1 - uTime*.03).rg - .5)*.012*smoothstep(30., 6., dist);
      for (int i=0;i<6;i++){ vec2 d = p-uDrop[i].xy; float age = uTime-uDrop[i].z, l = length(d); rp += d/max(l,.05)*sin((l-age*.8)*16.)*exp(-abs(l-age*.8)*4.)*exp(-age*1.4)*uDrop[i].w*.12; }
      vec3 N = normalize(vec3(rp.x, 1., rp.y)); float nv = clamp(dot(N,V), 0., 1.), fres = min(.03 + .97*pow(1.-nv, 4.6), .60); vec3 R = reflect(-V, N); R.y = abs(R.y)*.98 + .02;
      vec3 refl = airAt(R); vec2 sky = R.xz/(R.y + .16); float puff = smoothstep(.52,.70, texture2D(uNoise, sky*.13 + uTime*.0006).g*.65 + texture2D(uNoise, sky*.41).r*.35); refl = mix(refl, vec3(1.02), puff*.62*smoothstep(.02,.2,R.y));
      vec3 body = tint*(.80 + n1.g*.35 + (n2.r-.5)*.18)*1.05; body = mix(vec3(.80,.77,.74), body, smoothstep(.0,.13, depth + (n1.b-.5)*.08));
      // A small wind roughens it, so that its own colour stays in the mirror, too
      refl *= mix(vec3(1.), tint/dot(tint, vec3(.333)), .45*smoothstep(.0,.05,depth)); vec3 col = mix(body, refl, fres) + vec3(1.,.95,.86)*pow(max(dot(R,uSun),0.), 1400.)*8.; float a = mix(1.-exp(-depth*12.), 1., fres); a *= smoothstep(0.,.018,depth);
      float f = (1.-exp(-dist*dist*1.1e-7))*.75; gl_FragColor = vec4(mix(col, hazeAt(-V), f), a);
    }`,
});

export function buildSalina(level, q) {
  const { scene, physics: ph, M } = level, H = level.terrain.heightAt, R = rng(4), stones = [], cores = new Map(), COL = [0xd9ccb4, 0xc9bca6, 0xe6dccb, 0xb8a78c, 0xcdb48f, 0xa89d8c], tone = () => COL[Math.floor(R() * COL.length)], loose = (x, z, y, s, o = {}) => stones.push({ x, y, z, s, sx: R.range(0.9, 1.6), sy: R.range(0.55, 0.95), ry: R() * TAU, rx: R.range(-0.4, 0.4), rz: R.range(-0.4, 0.4), color: tone(), ...o });
  // Heaped walls: a rough core, and stones laid on it by hand. 0.7 m of it carries a cat
  const heap = (ax, az, bx, bz, { top = WALL, wide = 0.33, solid = true, every = 0.30, big = 1 } = {}) => {
    const l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l, n = Math.max(1, Math.ceil(l / 1.2)), key = Math.floor(ax / 128) + ',' + Math.floor(az / 128); if (!cores.has(key)) cores.set(key, { pos: [], nor: [], ix: [] }); const { pos, nor, ix } = cores.get(key), o = pos.length / 3; for (let i = 0; i <= n; i++) { const t = i / n, x = lerp(ax, bx, t), z = lerp(az, bz, t), y = SEA + top - 0.09; for (const [k, h] of [[-1.6, -1], [-0.9, 0], [0.9, 0], [1.6, -1]]) { const X = x - dz * k * wide, Z = z + dx * k * wide; pos.push(X, h ? Math.min(y - 0.25, H(X, Z) - 0.15) : y, Z); nor.push(-dz * Math.sign(k) * (h ? 0.8 : 0.3), 0.6, dx * Math.sign(k) * (h ? 0.8 : 0.3)); } if (i < n) for (let k = 0; k < 3; k++) { const a = o + i * 4 + k, b = a + 4; ix.push(a, a + 1, b, a + 1, b + 1, b); } }
    for (let d = 0.08; d < l; d += every * R.range(0.8, 1.25)) { for (const side of [-1, 1]) { const s = R.range(0.17, 0.32) * big, k = side * wide * R.range(0.75, 1.15), x = ax + dx * d - dz * k, z = az + dz * d + dx * k; loose(x, z, SEA + top - 0.13 - s * 0.32 + R.range(-0.03, 0.03), s); } if (R() < 0.6) { const s = R.range(0.13, 0.22), k = R.range(-0.4, 0.4) * wide; loose(ax + dx * d - dz * k, az + dz * d + dx * k, SEA + top - 0.05 - s * 0.45, s); } }
    if (solid) { const c = ph.addBox({ x: (ax + bx) / 2, z: (az + bz) / 2, hx: 0.36, hz: l / 2, yaw: Math.atan2(dx, dz), top: SEA + top, bottom: SEA + 0.6, tag: 'wall' }); c.foot = 'hard'; }
  };
  for (const e of EDGES) {
    for (const w of e.parts) heap(...w);
    // Where it has slid, its stones lie about in the water
    for (const [a, b] of e.cuts) for (let d = a; d < b; d += b - a > 3 ? 0.42 : 0.7) { const [x, z] = e.at(d), k = R.range(-0.9, 0.9), s = R.range(0.12, 0.26), X = x + k * 0.9, Z = z + R.range(-0.5, 0.5); loose(X, Z, Math.min(SEA + POND + 0.02 - s * 0.4, H(X, Z) + s * 0.4), s); }
    for (const [x, z, r] of e.steps) { loose(x, z, SEA + WALL - 0.24 - r * 0.42, r * 1.05, { sx: 1.1, sy: 0.72, rx: 0, rz: 0 }); ph.addCylinder({ x, z, r: r * 0.86, top: SEA + WALL - 0.22, bottom: SEA + 0.6, tag: 'wall' }).foot = 'hard'; }
  }
  for (const n of NODES) if (salinaAt(n.x, n.z) > 0.6) { const c = ph.addCylinder({ x: n.x, z: n.z, r: 0.42, top: SEA + WALL, bottom: SEA + 0.6, tag: 'wall' }); c.foot = 'hard'; for (let i = 0; i < 4; i++) { const a = i * 1.57 + R(), s = R.range(0.2, 0.3); loose(n.x + Math.cos(a) * 0.3, n.z + Math.sin(a) * 0.3, SEA + WALL - 0.12 - s * 0.35, s); } }
  // Low edges of stone hold the causeways together
  for (const B of BARS) for (let i = 1; i < B.p.length; i++) { const [ax, az] = B.p[i - 1], [bx, bz] = B.p[i], l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l, nz = (bx - ax) / l, n = Math.max(1, Math.round(l / 9)); for (const k of [-B.half - 0.35, B.half + 0.3]) for (let q = 0; q < n; q++) { const a = q / n, b = (q + 1) / n, X0 = lerp(ax, bx, a) + nx * k, Z0 = lerp(az, bz, a) + nz * k, X1 = lerp(ax, bx, b) + nx * k, Z1 = lerp(az, bz, b) + nz * k; if (basinAt(X0, Z0) < 1 || basinAt(X1, Z1) < 1 || barAt((X0 + X1) / 2, (Z0 + Z1) / 2) < -0.6) continue; heap(X0, Z0, X1, Z1, { top: PLACES.causeway.y + 0.08, wide: 0.18, every: 0.42, big: 0.75, solid: false }); } }
  // Rubble along the road side of the ponds
  for (let x = -1268; x < 0; x += R.range(0.3, 1.1)) { const z = roadZ(x) + 5.3 + R.range(-0.7, 1.3), s = R.range(0.06, 0.24); if (Math.abs(basinAt(x, z + 0.5)) > 9 && basinAt(x, z) < 0) continue; if (barAt(x, z) < 1.2) continue; loose(x, z, H(x, z) + s * 0.1, s); }
  const rough = detail(new THREE.MeshStandardMaterial({ roughness: 0.96, flatShading: true }), { scale: 1.9, amount: 0.55, relief: 0 }), bed = detail(new THREE.MeshStandardMaterial({ color: 0x8f8471, roughness: 1, side: THREE.DoubleSide }), { scale: 1.2, amount: 0.7, relief: 6 });
  for (const c of cores.values()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(c.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(c.nor, 3)); g.setIndex(c.ix); const m = new THREE.Mesh(g, bed); m.receiveShadow = true; scene.add(m); level.fade(m, 0, 1300); }
  for (const k of [0, 1, 2]) { const g = scatterTiled(boulder(60 + k, { fine: 1, cuts: 9, flat: 0.8 }), rough, stones.filter((_, i) => i % 3 === k), 48, { cast: q !== 'low', receive: true }); scene.add(g); level.fade(g, 0, q === 'low' ? 80 : 150); }

  // The raked salt, and what is left of an old windmill, with a nest on it
  const kit = new Kit(ph, { y: SEA });
  const S = PLACES.stump, sy = H(S.x, S.z) - SEA; for (const [x, z, h, lean] of [[-0.8, -0.8, 3.1, 0.05], [0.8, -0.8, 2.3, -0.08], [-0.8, 0.8, 1.7, 0.1], [0.8, 0.8, 3.2, -0.03]]) { kit.beam(M.pile, [S.x + x, sy - 0.4, S.z + z], [S.x + x + lean * h, sy + h, S.z + z + lean], 0.2); kit.cylinder(S.x + x, S.z + z, 0.12, sy + h, sy - 0.4, 'nocam'); } kit.beam(M.pile, [S.x - 0.8, sy + 2.0, S.z - 0.8], [S.x + 0.7, sy + 2.9, S.z + 0.8], 0.14); kit.beam(M.pile, [S.x - 0.95, sy + 3.05, S.z - 0.9], [S.x + 0.95, sy + 3.15, S.z + 0.9], 0.18); kit.beam(M.pile, [S.x + 1.9, sy + 0.1, S.z - 1.4], [S.x + 3.8, sy + 0.12, S.z + 0.3], 0.16);
  for (let i = 0; i < 46; i++) { const a = R() * TAU, b = a + R.range(0.7, 1.8), r = R.range(0.32, 0.56), y = sy + 3.18 + (i / 46) * 0.32; kit.beam(M.pile, [S.x + 0.1 + Math.cos(a) * r, y, S.z + 0.1 + Math.sin(a) * r], [S.x + 0.1 + Math.cos(b) * r, y + R.range(-0.05, 0.07), S.z + 0.1 + Math.sin(b) * r], R.range(0.012, 0.03)); } level.nest = v(S.x + 0.1, SEA + sy + 3.42, S.z + 0.1); kit.finish(scene);
  const h = PLACES.heap, hy = H(h.x, h.z), rings = 14, seg = 56, sp = [0, hy + 1.18, 0], si = []; for (let j = 1; j <= rings; j++) for (let i = 0; i < seg; i++) { const a = (i / seg) * TAU, r = (j / rings) * 2.35, x = h.x + Math.cos(a) * r, z = h.z + Math.sin(a) * r, up = 1.18 * (1 - (r / 2.35) ** 1.15) + (noise2(x * 1.7, z * 1.7) - 0.5) * 0.16 * Math.sin((j / rings) * Math.PI); sp.push(x - h.x, H(x, z) + (j === rings ? -0.06 : up), z - h.z); const c = 1 + (j - 1) * seg + i, e = 1 + (j - 1) * seg + ((i + 1) % seg); if (j === 1) si.push(0, e, c); else si.push(c - seg, e - seg, c, e - seg, e, c); } const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setIndex(si); sg.computeVertexNormals(); const sm = new THREE.Mesh(sg, detail(new THREE.MeshStandardMaterial({ color: 0xf3f1ee, roughness: 0.62 }), { scale: 5, amount: 0.14, relief: 5, rough: 0.5 })); sm.position.set(h.x, 0, h.z); sm.castShadow = sm.receiveShadow = true; scene.add(sm); ph.addMound({ x: h.x, z: h.z, r: 2.3, h: 1.1, y: hy - 0.03 });

  // The water of all ponds, in squares of 16 m wherever one of them is. Those of the Town Salina find their colour in the map of its walls
  const P = [], K = [], I = [], all = [{ p: SALINA }, ...PONDS]; for (const q of all) { q.x0 = Math.min(...q.p.map((p) => p[0])) - 16; q.x1 = Math.max(...q.p.map((p) => p[0])) + 16; q.z0 = Math.min(...q.p.map((p) => p[1])) - 16; q.z1 = Math.max(...q.p.map((p) => p[1])) + 16; }
  const X0 = Math.min(...all.map((q) => q.x0)), X1 = Math.max(...all.map((q) => q.x1)), Z0 = Math.min(...all.map((q) => q.z0)), Z1 = Math.max(...all.map((q) => q.z1)); for (let z = Z0; z < Z1; z += 16) for (let x = X0; x < X1; x += 16) { if (basinAt(x + 8, z + 8) < -13) continue; let best = null, bd = -1e9; for (const q of all) { if (x + 8 < q.x0 || x + 8 > q.x1 || z + 8 < q.z0 || z + 8 > q.z1) continue; const d = inside(q.p, x + 8, z + 8); if (d > bd) { bd = d; best = q; } } if (!best) continue; const o = P.length / 3; for (const [a, b] of [[0, 0], [16, 0], [16, 16], [0, 16]]) { P.push(x + a, SEA + POND, z + b); K.push(...(best.tint || [0, 0, 0]), best.tint ? 1 : 0); } I.push(o, o + 2, o + 1, o, o + 3, o + 2); }
  const w = new THREE.BufferGeometry(); w.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); w.setAttribute('aPond', new THREE.Float32BufferAttribute(K, 4)); w.setIndex(I); const mat = brine(tints()), m = new THREE.Mesh(w, mat); m.renderOrder = 1; m.frustumCulled = false; scene.add(m);
  let n = 0; return { mesh: m, drop: (x, z, s = 1) => mat.uniforms.uDrop.value[n++ % 6].set(x, z, shared.uTime.value, s) };
}
