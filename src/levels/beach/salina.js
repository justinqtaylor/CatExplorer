import * as THREE from 'three';
import { distToPath, distToSegment, lerp, noise2, rng, TAU } from '../../core/util.js';
import { Kit, boxGeo } from '../../world/kit.js';
import { detail, shared } from '../../world/materials.js';
import { scatterTiled } from '../../world/plants.js';
import { BANK, BOARDS, DITCH, EDGES, NODES, PLACES, POND, SEA, SIZE, WALL, roadZ, salinaAt } from './layout.js';
import { GLSL_AIR, sea } from './sea.js';
import { boulder } from './nature.js';

// The Town Salina: shallow ponds of brine that people cut off from the sea with loose stone walls, to let the sun make salt of it. The walls are a network that a cat can walk, see EDGES in layout.js.

const V = THREE.Vector3, v = (x, y, z) => new V(x, y, z), BOX = { x0: -126, z0: 40, w: 160, d: 85, n: 2 };
/** What lives in the brine gives it its colour: copper, lilac, pink, brown, and here and there one that is only blue. */
const TINTS = [[0.66, 0.30, 0.135], [0.38, 0.305, 0.40], [0.58, 0.30, 0.28], [0.235, 0.31, 0.40], [0.36, 0.195, 0.13], [0.50, 0.375, 0.42], [0.58, 0.375, 0.245]];
/** More walls beyond the far bank, where nobody can go. Only to look at. */
const BEYOND = [[-109, 47, -116, 124], [-100, 72, -104, 124], [-83, 90, -84, 124], [-61, 98, -61, 124], [-35, 106, -35, 124], [-8, 106, -7, 124], [11, 105, 12, 124], [-125, 70, -101, 74], [-118, 100, -84, 104], [-84, 112, -35, 114], [-35, 118, 20, 116]];

/** Every pond gets one colour. A coarse map of the walls, filled pond by pond, as a small texture. */
function tints(walls) {
  const { x0, z0, w, d, n } = BOX, W = w * n, D = d * n, id = new Int16Array(W * D), out = new Uint8Array(W * D * 4), C = PLACES.causeway; const at = (i, j) => [x0 + (i + 0.5) / n, z0 + (j + 0.5) / n];
  for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) { const [x, z] = at(i, j); if (walls.some(([a, b, c, e]) => distToSegment(x, z, a, b, c, e) < 0.42) || distToPath(x, z, BANK) < 1.6 || (Math.abs(x - C.x) < C.half && z < C.z1) || (Math.abs(x - DITCH.x0) < 0.45 || Math.abs(x - DITCH.x1 - 0.4) < 0.45)) id[j * W + i] = -1; }
  let k = 0; for (let s = 0; s < W * D; s++) { if (id[s]) continue; k++; const todo = [s]; id[s] = k; let count = 0; while (todo.length) { const c = todo.pop(), i = c % W; count++; for (const q of [i ? c - 1 : -1, i < W - 1 ? c + 1 : -1, c - W, c + W]) if (q >= 0 && q < W * D && !id[q]) { id[q] = k; todo.push(q); } } }
  for (let pass = 0; pass < 8; pass++) { const old = id.slice(); for (let c = 0; c < W * D; c++) if (old[c] < 0) for (const q of [c - 1, c + 1, c - W, c + W]) if (old[q] > 0) { id[c] = old[q]; break; } }
  // Ponds side by side never have the same colour
  const next = Array.from({ length: k + 1 }, () => new Set()), pick = [0]; for (let c = 0; c < W * D; c++) for (const q of [c + 1, c + W]) if (id[c] > 0 && id[q] > 0 && id[c] !== id[q]) { next[id[c]].add(id[q]); next[id[q]].add(id[c]); }
  for (let n = 1; n <= k; n++) { let t = (n * 3 + (n >> 2) + 4) % TINTS.length; for (let i = 0; i < TINTS.length && [...next[n]].some((o) => pick[o] === t); i++) t = (t + 1) % TINTS.length; pick[n] = t; }
  for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) { const c = j * W + i, x = at(i, j)[0], t = x > DITCH.x0 - 0.6 && x < DITCH.x1 + 0.7 ? [0.46, 0.255, 0.12] : TINTS[pick[Math.max(0, id[c])]]; for (let q = 0; q < 3; q++) out[c * 4 + q] = t[q] * 255; out[c * 4 + 3] = 255; }
  const t = new THREE.DataTexture(out, W, D); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

/** Water that hardly moves. Brown, violet or grey by what lives in it, and a mirror from low down. */
const brine = (tint) => new THREE.ShaderMaterial({
  transparent: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, uniforms: { uBed: sea.uBed, uTint: { value: tint }, uTime: shared.uTime, uSun: shared.uSun, uNoise: shared.uNoise, uDrop: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -99, 0)) } },
  vertexShader: 'attribute float aNear; varying vec3 vW; varying float vK; void main(){ vW = position; vK = aNear; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec3 vW; varying float vK; uniform float uTime; uniform sampler2D uBed; uniform sampler2D uTint; uniform vec4 uDrop[6]; ${GLSL_AIR}
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
    void main(){
      vec3 V = cameraPosition - vW; float dist = length(V); V /= dist; vec2 p = vW.xz; vec3 tint; float stone = 0., depth = .24;
      vec4 n1 = texture2D(uNoise, p*.045), n2 = texture2D(uNoise, p*.27);
      if (vK > .5) { tint = texture2D(uTint, (p - vec2(${BOX.x0}., ${BOX.z0}.))/vec2(${BOX.w}., ${BOX.d}.)).rgb; depth = ${POND.toFixed(3)} - texture2D(uBed, (p + ${(SIZE / 2).toFixed(1)})/${(SIZE + 1).toFixed(1)} + ${(0.5 / (SIZE + 1)).toFixed(7)}).r + (n2.g-.5)*.05; if (depth < 0.) discard; }
      else { // Far off the walls are only drawn
        vec2 c = p/vec2(23., 31.); c.y += hash(vec2(floor(c.x), 3.))*.9; vec2 id = floor(c), q = (.5 - abs(fract(c)-.5))*vec2(23., 31.); float h = hash(id); tint = mix(vec3(.40,.30,.32), h < .25 ? vec3(.62,.30,.15) : h < .45 ? vec3(.38,.30,.40) : h < .62 ? vec3(.58,.29,.28) : h < .74 ? vec3(.235,.31,.40) : vec3(.40,.22,.15), .75); float w = min(q.x, q.y); stone = smoothstep(.75, .35, w + (n2.r-.5)*.5); }
      vec2 rp = (texture2D(uNoise, p*.55 + vec2(uTime*.021, uTime*.013)).rg - .5)*.022*(.4 + 1.8*smoothstep(.4,.65,n1.r)) + (texture2D(uNoise, p*2.1 - uTime*.03).rg - .5)*.012*smoothstep(30., 6., dist);
      for (int i=0;i<6;i++){ vec2 d = p-uDrop[i].xy; float age = uTime-uDrop[i].z, l = length(d); rp += d/max(l,.05)*sin((l-age*.8)*16.)*exp(-abs(l-age*.8)*4.)*exp(-age*1.4)*uDrop[i].w*.12; }
      vec3 N = normalize(vec3(rp.x, 1., rp.y)); float nv = clamp(dot(N,V), 0., 1.), fres = min(.03 + .97*pow(1.-nv, 4.6), .60); vec3 R = reflect(-V, N); R.y = abs(R.y)*.98 + .02;
      vec3 refl = airAt(R); vec2 sky = R.xz/(R.y + .16); float puff = smoothstep(.52,.70, texture2D(uNoise, sky*.13 + uTime*.0006).g*.65 + texture2D(uNoise, sky*.41).r*.35); refl = mix(refl, vec3(1.02), puff*.62*smoothstep(.02,.2,R.y));
      vec3 body = tint*(.80 + n1.g*.35 + (n2.r-.5)*.18)*1.05; body = mix(vec3(.80,.77,.74), body, smoothstep(.0,.13, depth + (n1.b-.5)*.08));
      // A small wind roughens it, so that its own colour stays in the mirror, too
      refl *= mix(vec3(1.), tint/dot(tint, vec3(.333)), .45*smoothstep(.0,.05,depth)); vec3 col = mix(body, refl, fres) + vec3(1.,.95,.86)*pow(max(dot(R,uSun),0.), 1400.)*8.; float a = mix(1.-exp(-depth*12.), 1., fres); a *= smoothstep(0.,.018,depth);
      col = mix(col, mix(vec3(.42,.395,.35), vec3(.66,.63,.57), n2.g), stone); a = max(a, stone); float f = (1.-exp(-dist*dist*1.1e-7))*.75; gl_FragColor = vec4(mix(col, hazeAt(-V), f), a);
    }`,
});

export function buildSalina(level, q) {
  const { scene, physics: ph, M } = level, H = level.terrain.heightAt, R = rng(4), stones = [], pos = [], nor = [], ix = [], C = PLACES.causeway, COL = [0xd9ccb4, 0xc9bca6, 0xe6dccb, 0xb8a78c, 0xcdb48f, 0xa89d8c], tone = () => COL[Math.floor(R() * COL.length)], loose = (x, z, y, s, o = {}) => stones.push({ x, y, z, s, sx: R.range(0.9, 1.6), sy: R.range(0.55, 0.95), ry: R() * TAU, rx: R.range(-0.4, 0.4), rz: R.range(-0.4, 0.4), color: tone(), ...o });
  // Heaped walls: a rough core, and stones laid on it by hand. 0.7 m of it carries a cat
  const heap = (ax, az, bx, bz, { top = WALL, wide = 0.33, solid = true, every = 0.30, big = 1 } = {}) => {
    const l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l, n = Math.max(1, Math.ceil(l / 1.2)), o = pos.length / 3; for (let i = 0; i <= n; i++) { const t = i / n, x = lerp(ax, bx, t), z = lerp(az, bz, t), y = SEA + top - 0.09; for (const [k, h] of [[-1.6, -1], [-0.9, 0], [0.9, 0], [1.6, -1]]) { const X = x - dz * k * wide, Z = z + dx * k * wide; pos.push(X, h ? Math.min(y - 0.25, H(X, Z) - 0.15) : y, Z); nor.push(-dz * Math.sign(k) * (h ? 0.8 : 0.3), 0.6, dx * Math.sign(k) * (h ? 0.8 : 0.3)); } if (i < n) for (let k = 0; k < 3; k++) { const a = o + i * 4 + k, b = a + 4; ix.push(a, a + 1, b, a + 1, b + 1, b); } }
    for (let d = 0.08; d < l; d += every * R.range(0.8, 1.25)) { for (const side of [-1, 1]) { const s = R.range(0.17, 0.32) * big, k = side * wide * R.range(0.75, 1.15), x = ax + dx * d - dz * k, z = az + dz * d + dx * k; loose(x, z, SEA + top - 0.13 - s * 0.32 + R.range(-0.03, 0.03), s); } if (R() < 0.6) { const s = R.range(0.13, 0.22), k = R.range(-0.4, 0.4) * wide; loose(ax + dx * d - dz * k, az + dz * d + dx * k, SEA + top - 0.05 - s * 0.45, s); } }
    if (solid) { const c = ph.addBox({ x: (ax + bx) / 2, z: (az + bz) / 2, hx: 0.36, hz: l / 2, yaw: Math.atan2(dx, dz), top: SEA + top, bottom: SEA + 0.6, tag: 'wall' }); c.foot = 'hard'; }
  };
  for (const e of EDGES) {
    for (const w of e.parts) heap(...w);
    // Where it has slid, its stones lie about in the water
    for (const [a, b] of e.cuts) for (let d = a; d < b; d += b - a > 3 ? 0.42 : 0.7) { const [x, z] = e.at(d), k = R.range(-0.9, 0.9), s = R.range(0.12, 0.26), X = x + k * 0.9, Z = z + R.range(-0.5, 0.5); loose(X, Z, Math.min(SEA + POND + 0.02 - s * 0.4, H(X, Z) + s * 0.4), s); }
    for (const [x, z, r] of e.steps) { loose(x, z, SEA + WALL - 0.24 - r * 0.42, r * 1.05, { sx: 1.1, sy: 0.72, rx: 0, rz: 0 }); ph.addCylinder({ x, z, r: r * 0.86, top: SEA + WALL - 0.22, bottom: SEA + 0.6, tag: 'wall' }).foot = 'hard'; }
  }
  for (const n of NODES) if (salinaAt(n.x, n.z) > 1 && EDGES.some((e) => (e.a === n.id || e.b === n.id))) { const c = ph.addCylinder({ x: n.x, z: n.z, r: 0.42, top: SEA + WALL, bottom: SEA + 0.6, tag: 'wall' }); c.foot = 'hard'; for (let i = 0; i < 4; i++) { const a = i * 1.57 + R(), s = R.range(0.2, 0.3); loose(n.x + Math.cos(a) * 0.3, n.z + Math.sin(a) * 0.3, SEA + WALL - 0.12 - s * 0.35, s); } }
  for (const w of BEYOND) heap(...w, { solid: false, every: 0.5, big: 1.5 }); const zc = roadZ(C.x) + 6; heap(DITCH.x0 - 0.2, zc, DITCH.x0 - 0.2, 70.4, { top: WALL - 0.08, wide: 0.24 }); for (const x of [C.x - C.half - 0.35, C.x + C.half + 0.3]) heap(x, zc + 1, x, x < C.x ? C.z1 - 0.5 : 58, { top: C.y + 0.08, wide: 0.18, every: 0.42, big: 0.75, solid: false });
  // Rubble along the road side of the ponds and on the far bank
  for (let x = -122; x < 18; x += R.range(0.25, 0.9)) { if (Math.abs(x - C.x) < C.half + 0.4) continue; const z = roadZ(x) + 5.3 + R.range(-0.7, 1.3), s = R.range(0.06, 0.24); loose(x, z, H(x, z) + s * 0.1, s); }
  for (let i = 1; i < BANK.length; i++) { const [ax, az] = BANK[i - 1], [bx, bz] = BANK[i], l = Math.hypot(bx - ax, bz - az); for (let d = 0; d < l; d += 0.22) { const side = R() < 0.5 ? -1 : 1, k = side * (R() < 0.75 ? R.range(1.9, 2.9) : R.range(0.5, 1.9)), x = lerp(ax, bx, d / l) - ((bz - az) / l) * k, z = lerp(az, bz, d / l) + ((bx - ax) / l) * k, s = Math.abs(k) > 1.9 ? R.range(0.12, 0.34) : R.range(0.04, 0.1); if (x > 19) continue; loose(x, z, H(x, z) + s * 0.12, s); } }
  const rough = detail(new THREE.MeshStandardMaterial({ roughness: 0.96, flatShading: true }), { scale: 1.9, amount: 0.55, relief: 0 }), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(ix); const core = new THREE.Mesh(g, detail(new THREE.MeshStandardMaterial({ color: 0x8f8471, roughness: 1, side: THREE.DoubleSide }), { scale: 1.2, amount: 0.7, relief: 6 })); core.receiveShadow = true; scene.add(core);
  for (const k of [0, 1, 2]) scene.add(scatterTiled(boulder(60 + k, { fine: 1, cuts: 9, flat: 0.8 }), rough, stones.filter((_, i) => i % 3 === k), 31, { cast: q !== 'low', receive: true }));

  // Boards over the channel, the raked salt, and what is left of an old windmill, with a nest on it
  const kit = new Kit(ph, { y: SEA }); for (const [ax, az, bx, bz] of BOARDS) { const l = Math.hypot(bx - ax, bz - az), a = Math.atan2(bx - ax, bz - az); for (const o of [-0.17, 0.17]) kit.add(M.pier, boxGeo(0.32, 0.05, l + R.range(0, 0.2), 0.5, true), (ax + bx) / 2 + Math.cos(a) * o, WALL + 0.03, (az + bz) / 2 - Math.sin(a) * o, 0, a + R.range(-0.02, 0.02), 0); const c = kit.solid(0.7, l, (ax + bx) / 2, (az + bz) / 2, WALL + 0.055, WALL - 0.05, a, 'wall'); c.foot = 'wood'; }
  const S = PLACES.stump, sy = H(S.x, S.z) - SEA; for (const [x, z, h, lean] of [[-0.8, -0.8, 3.1, 0.05], [0.8, -0.8, 2.3, -0.08], [-0.8, 0.8, 1.7, 0.1], [0.8, 0.8, 3.2, -0.03]]) { kit.beam(M.pile, [S.x + x, sy - 0.4, S.z + z], [S.x + x + lean * h, sy + h, S.z + z + lean], 0.2); kit.cylinder(S.x + x, S.z + z, 0.12, sy + h, sy - 0.4, 'nocam'); } kit.beam(M.pile, [S.x - 0.8, sy + 2.0, S.z - 0.8], [S.x + 0.7, sy + 2.9, S.z + 0.8], 0.14); kit.beam(M.pile, [S.x - 0.95, sy + 3.05, S.z - 0.9], [S.x + 0.95, sy + 3.15, S.z + 0.9], 0.18); kit.beam(M.pile, [S.x + 1.9, sy + 0.1, S.z - 1.4], [S.x + 3.8, sy + 0.12, S.z + 0.3], 0.16);
  for (let i = 0; i < 46; i++) { const a = R() * TAU, b = a + R.range(0.7, 1.8), r = R.range(0.32, 0.56), y = sy + 3.18 + (i / 46) * 0.32; kit.beam(M.pile, [S.x + 0.1 + Math.cos(a) * r, y, S.z + 0.1 + Math.sin(a) * r], [S.x + 0.1 + Math.cos(b) * r, y + R.range(-0.05, 0.07), S.z + 0.1 + Math.sin(b) * r], R.range(0.012, 0.03)); } level.nest = v(S.x + 0.1, SEA + sy + 3.42, S.z + 0.1); kit.finish(scene);
  const h = PLACES.heap, hy = H(h.x, h.z), rings = 14, seg = 56, sp = [0, hy + 1.18, 0], si = []; for (let j = 1; j <= rings; j++) for (let i = 0; i < seg; i++) { const a = (i / seg) * TAU, r = (j / rings) * 2.35, x = h.x + Math.cos(a) * r, z = h.z + Math.sin(a) * r, up = 1.18 * (1 - (r / 2.35) ** 1.15) + (noise2(x * 1.7, z * 1.7) - 0.5) * 0.16 * Math.sin((j / rings) * Math.PI); sp.push(x - h.x, H(x, z) + (j === rings ? -0.06 : up), z - h.z); const c = 1 + (j - 1) * seg + i, e = 1 + (j - 1) * seg + ((i + 1) % seg); if (j === 1) si.push(0, e, c); else si.push(c - seg, e - seg, c, e - seg, e, c); } const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setIndex(si); sg.computeVertexNormals(); const sm = new THREE.Mesh(sg, detail(new THREE.MeshStandardMaterial({ color: 0xf3f1ee, roughness: 0.62 }), { scale: 5, amount: 0.14, relief: 5, rough: 0.5 })); sm.position.set(h.x, 0, h.z); sm.castShadow = sm.receiveShadow = true; scene.add(sm); ph.addMound({ x: h.x, z: h.z, r: 2.3, h: 1.1, y: hy - 0.03 });

  // The water: one sheet near by, with the colour of each pond, and one for everything further off
  const P = [], K = [], I = [], quad = (c, k) => { const o = P.length / 3; for (const [x, z] of c) { P.push(x, SEA + POND, z); K.push(k); } I.push(o, o + 2, o + 1, o, o + 3, o + 2); }, box = (a, b, c, d, k) => quad([[a, c], [b, c], [b, d], [a, d]], k); box(-126, 34, 40, 125, 1); box(-780, 40, 125, 580, 0); box(-780, -126, 40, 125, 0);
  const w = new THREE.BufferGeometry(); w.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); w.setAttribute('aNear', new THREE.Float32BufferAttribute(K, 1)); w.setIndex(I); const mat = brine(tints([...EDGES.flatMap((e) => e.P.slice(1).map((p, i) => [...e.P[i], ...p])), ...BEYOND])), m = new THREE.Mesh(w, mat); m.renderOrder = 1; m.frustumCulled = false; scene.add(m);
  let n = 0; return { mesh: m, drop: (x, z, s = 1) => mat.uniforms.uDrop.value[n++ % 6].set(x, z, shared.uTime.value, s) };
}
