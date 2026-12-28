import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, noise2, rng, smooth, TAU } from '../core/util.js';
import { peltMaterial, shellInstances } from '../world/creature.js';

// The things a cat can wear, made to measure from the shape of the cat itself, so that they sit on her fur and not in it. Which there are is in core/outfit.js, which also puts them on and
// takes them off. Each function returns { parts, move, fit }:
//  parts         [bone or mesh, thing that hangs on it] for each piece
//  move(dt, m, s) if it moves by itself: called at the end of m.update(dt, s)
//  fit(worn)      if it makes room for something else: called whenever what she wears has changed
// Everything is in the measures of the cat at rest (see catModel.js), before she is made CAT_SCALE times as big.

const V = THREE.Vector3, NECK = new V(0, 0.335, 0.16), HEAD = new V(0, 0.435, 0.255), v = new V(), q = new V();

/** The skin of the neck: `s` meters up from the shoulders, `a` around it (0 in front, positive to her left), `h` off the skin. */
class Neck {
  constructor({ real }) { this.field = real.field; this.real = real; const f = 0.72; this.up = new V(0, Math.cos(f), Math.sin(f)); this.fore = new V(0, -Math.sin(f), Math.cos(f)); this.lean = f; }
  middle(s, out = new V()) { return out.copy(NECK).addScaledVector(this.up, s); }
  radius(s, a) { const { field: F, up, fore } = this, x = Math.sin(a), c = Math.cos(a), y = fore.y * c, z = fore.z * c, Y = NECK.y + up.y * s, Z = NECK.z + up.z * s; let r = 0.03; while (r < 0.16 && F(x * r, Y + y * r, Z + z * r) < 0) r += 0.003; for (let e = 0.0015; e > 1e-4; e /= 2) r += F(x * r, Y + y * r, Z + z * r) < 0 ? e : -e; return r; }
  point(s, a, h, out = new V()) { const r = this.radius(s, a) + h; return this.middle(s, out).add(v.set(Math.sin(a) * r, this.fore.y * Math.cos(a) * r, this.fore.z * Math.cos(a) * r)); }
  /** Which bones move the skin at this place, as { bone: how much }. */
  weights(p) {
    const { geo, bones } = this.real, P = geo.attributes.position.array, I = geo.attributes.skinIndex.array, W = geo.attributes.skinWeight.array, names = Object.keys(bones); if (!this.real.throat) { const l = (this.real.throat = []); for (let i = 0; i < P.length / 3; i++) if (P[i * 3 + 1] > 0.18 && P[i * 3 + 2] > 0.02) l.push(i); }
    const out = {}; let sum = 0; for (const i of this.real.throat) { const d = (P[i * 3] - p.x) ** 2 + (P[i * 3 + 1] - p.y) ** 2 + (P[i * 3 + 2] - p.z) ** 2; if (d > 9e-4) continue; const k = Math.exp(-d / 1.1e-4); for (let j = 0; j < 4; j++) { const w = W[i * 4 + j] * k; if (w) { const n = names[I[i * 4 + j]]; out[n] = (out[n] || 0) + w; sum += w; } } }
    if (!sum) return { neck: 1 }; for (const n in out) out[n] /= sum; return out;
  }
}

/** Plain knitting, four stitches wide and four rows high: every stitch is a V of two strands. Red and green say which way the wool faces, blue is how deep it lies. */
let stitches; function knitted() {
  if (stitches) return stitches; const S = 128, N = 4, h = new Float32Array(S * S), leg = (x, y, side) => { const ax = 0.5 + side * 0.07, ay = -0.42, bx = 0.5 + side * 0.4, by = 0.62, dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)), d = Math.hypot(x - ax - dx * t, y - ay - dy * t) / 0.235, ply = Math.sin((t * 5.2 + (x - ax - dx * t) * side * 5) * TAU) * 0.05; return d < 1 ? Math.sqrt(1 - d * d) * (0.8 + 0.2 * Math.sin(t * Math.PI)) + ply * (1 - d) : 0; };
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const x = ((i / S) * N) % 1, y = ((j / S) * N) % 1; let m = 0; for (let r = -1; r <= 1; r++) for (const s of [-1, 1]) m = Math.max(m, leg(x, y - r, s)); h[i + j * S] = m; }
  const R = rng(7), n = new Uint8Array(S * S * 4), c = new Uint8Array(S * S * 4), at = (i, j) => h[((i + S) % S) + ((j + S) % S) * S]; for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const k = (i + j * S) * 4, x = (at(i - 1, j) - at(i + 1, j)) * 2.6, y = (at(i, j - 1) - at(i, j + 1)) * 2.6, l = Math.hypot(x, y, 1), t = lerp(0.34, 1, Math.pow(at(i, j), 0.7)) * (0.9 + R() * 0.14); n[k] = (x / l * 0.5 + 0.5) * 255; n[k + 1] = (y / l * 0.5 + 0.5) * 255; n[k + 2] = (0.5 / l + 0.5) * 255; c[k] = c[k + 1] = c[k + 2] = Math.min(255, t * 255); n[k + 3] = c[k + 3] = 255; }
  return (stitches = { S, n, c });
}
/** Wool, in the colors of the shape. Seen at a flat angle the short hairs on it catch the light. */
function wool(env) {
  const { S, n, c } = knitted(), tex = (d) => { const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, map: tex(c), normalMap: tex(n), roughness: 0.95, envMap: env || null, envMapIntensity: 0.6 });
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n float fuzz = pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.5); diffuseColor.rgb = mix(diffuseColor.rgb, min(vec3(1.), diffuseColor.rgb*1.7 + .035), fuzz*.8);'); }; m.customProgramCacheKey = () => 'wool'; return m;
}
const RED = [0.36, 0.012, 0.02], WHITE = [0.80, 0.74, 0.64], STITCH = 0.0056; // the width of one stitch

/** Builds a strip or tube row by row: rows of n + 1 points each, `put(i, j)` returns { p, uv, c }. */
function sheet(rows, n, put) {
  const pos = [], uv = [], col = [], ix = []; for (let i = 0; i < rows; i++) for (let j = 0; j <= n; j++) { const o = put(i, j); pos.push(o.p.x, o.p.y, o.p.z); uv.push(...o.uv); col.push(...o.c); }
  for (let i = 0; i < rows - 1; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, b = a + n + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals();
  // The seam of a tube gets one normal, not two
  const N = g.attributes.normal; for (let i = 0; i < rows; i++) { const a = i * (n + 1), b = a + n; if (Math.hypot(pos[a * 3] - pos[b * 3], pos[a * 3 + 1] - pos[b * 3 + 1], pos[a * 3 + 2] - pos[b * 3 + 2]) > 1e-6) continue; v.fromBufferAttribute(N, a).add(q.fromBufferAttribute(N, b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); } return g;
}
const shade = (o, get = true, cast = true) => { o.castShadow = cast; o.receiveShadow = get; return o; };

// ---- The scarf that Urs gives away ----

const LINKS = 5, LINK = 0.0255, BELOW = -0.047;
/** Knitted by his sister: red with white stripes, two and a bit times round the neck, one end thrown over and hanging down. The part round the neck moves with the skin under it, the end hangs by itself. */
export function makeScarf(model, env) {
  const N = new Neck(model), fur = model.real.L.fur, lie = fur * 0.45, J = 26, rows = [], skin = []; // rows: { c, side, out, w, t, k, v, weights }
  const stripe = (d) => { const m = ((d % 0.175) + 0.175) % 0.175; return (m > 0.05 && m < 0.0605) || (m > 0.071 && m < 0.0815) ? WHITE : RED; };
  // Two turns and a quarter, from low on the shoulders up the neck, the second one lying on the edge of the first
  const turns = 2.2, A0 = Math.PI * 0.9, M = 150, path = []; for (let i = 0; i <= M; i++) { const u = i / M, a = A0 - u * turns * TAU, k = smooth(0.32, 0.68, u), s = lerp(-0.021, 0.0175, k) + Math.sin(a * 2 + 1) * 0.0022 + (noise2(u * 9, 3.3) - 0.5) * 0.006, w = 0.0225 + (noise2(u * 11, 7.7) - 0.5) * 0.004, t = 0.0112 + (noise2(u * 8, 1.7) - 0.5) * 0.002, end = smooth(0, 0.03, u) * smooth(1, 0.97, u); path.push({ s, a, w: w * lerp(0.5, 1, end), t: t * lerp(0.25, 1, end), h: lie + t * 0.92 + k * smooth(1, 0.8, u) * 0.0035 }); }
  const both = (a, b) => { const o = {}; for (const [w, k] of [[a, 0.4], [b, 0.6]]) for (const n in w) o[n] = (o[n] || 0) + w[n] * k; return o; }; // the turns stay together when she bends her neck
  let along = 0, last = null; for (const o of path) { const c = N.point(o.s, o.a, o.h), side = new V(); if (last) along += c.distanceTo(last); last = c; const lo = N.point(o.s - 0.012, o.a, 0), hi = N.point(o.s + 0.012, o.a, 0); side.copy(lo).sub(hi).normalize(); const out = N.point(o.s, o.a, 0.01).sub(N.point(o.s, o.a, 0)).normalize(); out.addScaledVector(side, -out.dot(side)).normalize(); rows.push({ c, side, out, w: o.w, t: o.t, d: along, fold: 1, skin: both(N.weights(N.point(o.s, o.a, 0)), N.weights(N.point(0.004, o.a, 0))) }); }
  const turnsEnd = rows.length;
  // The end: up from behind the wraps, over them, and down in front
  const AT = 0.2, over = [[0.050, 0.001, 0.4], [0.049, 0.009, 0.8], [0.042, 0.0225], [0.030, 0.0285], [0.014, 0.0305], [-0.004, 0.0295], [-0.022, 0.0265], [-0.036, 0.0195], [BELOW, 0.0105]].map(([s, h, w = 1]) => ({ p: N.point(s, AT, lie + h), s, w })), curve = new THREE.CatmullRomCurve3(over.map((o) => o.p), false, 'centripetal'), OV = 26;
  for (let i = 0; i <= OV; i++) { const u = i / OV, f = u * (over.length - 1), e = Math.min(over.length - 2, f | 0), c = curve.getPoint(u), T = curve.getTangent(u), side = new V(1, 0, 0).addScaledVector(T, -T.x).normalize(), out = new V().crossVectors(T, side).normalize(); if (i) along += c.distanceTo(last); last = c; rows.push({ c, side, out, w: 0.0195 * lerp(over[e].w, over[e + 1].w, f - e) * lerp(1.06, 1, u), t: lerp(0.0062, 0.0042, u), d: along, fold: 0.45, skin: N.weights(N.point(lerp(over[e].s, over[e + 1].s, f - e), AT, 0)), end: true }); }
  const root = rows[rows.length - 1], base = root.c.clone(), by = root.skin.neck || 0; root.skin = { neck: by, chest: 1 - by };
  // From there on straight down, on links of its own
  const D = 30; for (let i = 1; i <= D; i++) { const l = (i / D) * LINKS * LINK, f = i / D; along += (LINKS * LINK) / D; const c = base.clone(); c.y -= l; const x = l / LINK, k = Math.min(LINKS - 1, x | 0), r = x - k, W = {}; if (r < 0.5) { W['+' + Math.max(0, k - 1)] = 0.5 - r; W['+' + k] = (W['+' + k] || 0) + 0.5 + r; } else { W['+' + k] = 1.5 - r; const n = '+' + Math.min(LINKS - 1, k + 1); W[n] = (W[n] || 0) + r - 0.5; } rows.push({ c, side: new V(1, 0, 0), out: new V(0, 0, 1), w: 0.0195 * (1 + 0.05 * Math.sin(f * 7)), t: 0.0042, d: along, fold: 0.45, skin: W, end: true }); }
  const put = (R) => (i, j) => { const o = R[i], a = (j / J) * TAU, cs = Math.cos(a), sn = Math.sin(a), e = 0.72, x = Math.sign(cs) * Math.abs(cs) ** e, y = Math.sign(sn) * Math.abs(sn) ** (o.end ? 0.6 : 0.85); // soft folds along it, which wander from side to side
    const f1 = 0.28 * Math.sin(o.d * 21) + 0.1, f2 = -0.45 + 0.2 * Math.sin(o.d * 33 + 2), g = sn > 0 ? 1 - o.fold * (0.42 * Math.exp(-(((x - f1) / 0.16) ** 2)) + 0.3 * Math.exp(-(((x - f2) / 0.13) ** 2))) : 1;
    return { p: o.c.clone().addScaledVector(o.side, x * o.w).addScaledVector(o.out, y * o.t * g), uv: [(a / TAU) * (o.end ? 4 : 5), o.d / (STITCH * 0.86 * 4)], c: stripe(o.d) }; };
  const geos = [sheet(turnsEnd, J, put(rows.slice(0, turnsEnd))), sheet(rows.length - turnsEnd, J, put(rows.slice(turnsEnd)))]; geos.forEach((g, k) => { const from = k ? turnsEnd : 0; for (let i = 0; i < g.attributes.position.count; i++) skin.push(rows[from + ((i / (J + 1)) | 0)].skin); });
  // Fringe: short thick threads
  { const R = rng(12), pts = [], n = 11, tip = base.y - LINKS * LINK; for (let i = 0; i < n; i++) { const x = base.x + ((i + 0.5) / n - 0.5) * 0.035, l = 0.013 * (0.8 + R() * 0.45), dx = (R() - 0.5) * 0.004, dz = (R() - 0.5) * 0.004, g = sheet(4, 5, (r, j) => { const a = (j / 5) * -TAU, t = r / 3, w = 0.0014 * (1 - t * 0.35); return { p: new V(x + dx * t + Math.cos(a) * w, tip + 0.002 - l * t, base.z + dz * t + Math.sin(a) * w), uv: [0.1 + j * 0.02, t * 0.4], c: i % 3 === 1 ? WHITE : RED }; }); pts.push(g); for (let k = 0; k < g.attributes.position.count; k++) skin.push({ ['+' + (LINKS - 1)]: 1 }); } geos.push(...pts); }
  const geo = mergeGeometries(geos); for (const g of geos) g.dispose();

  // Its own set of bones: those of the cat that matter here, and a chain for the end
  const old = model.mesh.skeleton, names = [...new Set(skin.flatMap((w) => Object.keys(w)))].filter((n) => n[0] !== '+'), links = Array.from({ length: LINKS }, (_, i) => { const b = new THREE.Bone(); b.position.set(base.x, base.y - i * LINK, base.z); return b; }), bones = [...names.map((n) => model.bones[n]), ...links], inv = [...names.map((n) => old.boneInverses[old.bones.indexOf(model.bones[n])]), ...links.map((b) => new THREE.Matrix4().makeTranslation(-b.position.x, -b.position.y, -b.position.z))];
  const id = (n) => (n[0] === '+' ? names.length + +n.slice(1) : names.indexOf(n)), si = new Uint16Array(skin.length * 4), sw = new Float32Array(skin.length * 4); skin.forEach((w, i) => { const l = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 4), t = l.reduce((s, e) => s + e[1], 0); l.forEach(([n, x], j) => { si[i * 4 + j] = id(n); sw[i * 4 + j] = x / t; }); }); geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  const mesh = shade(new THREE.SkinnedMesh(geo, wool(env))); mesh.frustumCulled = false; mesh.add(...links); mesh.bind(new THREE.Skeleton(bones, inv.map((m) => m.clone())), model.mesh.bindMatrix);
  const end = new Hanging(model, base, root.skin, links); return { parts: [[model.mesh, mesh]], move: (dt, m, s) => end.move(dt, s) };
}

/** The loose end: a chain that hangs from the front of the neck, swings, and lies on her chest, on her paws or on the floor. All of it happens in the plane that divides her left from her right. */
class Hanging {
  constructor(model, base, skin, links) {
    Object.assign(this, { model, links, skin: Object.entries(skin), t: 0 }); this.rest = this.skin.map(([n]) => { const r = model.real.bones[n].pos; return new V(base.x - r[0], base.y - r[1], base.z - r[2]); }); const b = model.real.L.body, soft = model.real.L.fur * 0.5 + 0.006;
    // What it cannot go through, on the bones: [bone, y, z, radius]. It always comes out at the front, or at the bottom if there is room
    this.round = [['chest', 0.297, 0.112, 0.076 + b.chest], ['chest', 0.268, 0.132, 0.044 + b.chest], ['neck', 0.330, 0.170, 0.050 + b.neck]].map(([n, y, z, r]) => ({ n, p: new V(0, y - model.real.bones[n].pos[1], z - model.real.bones[n].pos[2]), r: r + soft, y: 0, z: 0 })); this.n = links.map(() => ({ y: 0, z: 0, py: 0, pz: 0 })); this.n.push({ y: 0, z: 0, py: 0, pz: 0 }); this.fresh = true;
  }
  move(dt, s) {
    if (!(dt > 0)) return; const { model: m, n, links, round } = this, B = m.bones, T = m.tilt, on = s.grounded || !['rise', 'fall', 'pounce', 'hang', 'scratch'].includes(s.pose); // is there something under her
     this.t += dt; B.chest.updateWorldMatrix(true, false); B.neck.updateWorldMatrix(false, false);
    const at = v.set(0, 0, 0); this.skin.forEach(([b, w], i) => at.addScaledVector(q.copy(this.rest[i]).applyMatrix4(B[b].matrixWorld), w)); T.worldToLocal(at); const X = at.x, Y = at.y, Z = at.z; for (const c of round) { T.worldToLocal(q.copy(c.p).applyMatrix4(B[c.n].matrixWorld)); c.y = q.y; c.z = q.z; c.low = on && q.y - c.r < 0.02; }
    if (this.fresh || Math.hypot(n[0].y - Y, n[0].z - Z) > 0.3) { this.fresh = false; n.forEach((k, i) => { k.y = k.py = Y - i * LINK; k.z = k.pz = Z + 0.004 * i; }); }
    this.up = n[n.length - 1].y > Y + 0.01 ? (this.up || 0) + dt : 0; const thin = this.up > 0.3; // thrown up and stuck there: it may fall through her
    const floor = on ? 0.0085 : -9, air = s.speed || 0, legs = air > 4.5 ? [] : m.legs.filter((l) => l.front && l.side > 0 && round[0].y - l.y > 0.2), steps = Math.min(8, Math.max(1, Math.round(dt * 150))), h = dt / steps, y0 = n[0].y, z0 = n[0].z, g = on ? 9 : 3.5;
    for (let k = 1; k <= steps; k++) {
      n[0].y = lerp(y0, Y, k / steps); n[0].z = lerp(z0, Z, k / steps); const drag = Math.exp(-(5.5 + air) * h), wind = (-air * air * 0.1 + Math.sin(this.t * 23 + k) * air * 0.3) * (round[0].low ? 0.2 : 1);
      for (let i = 1; i < n.length; i++) { const o = n[i], vy = (o.y - o.py) * drag, vz = (o.z - o.pz) * drag; o.py = o.y; o.pz = o.z; o.y += vy - g * h * h; o.z += vz + wind * h * h; }
      for (let r = 0; r < 5; r++) {
        for (let i = 1; i < n.length; i++) { const a = n[i - 1], b = n[i], dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dy, dz) || 1e-6, e = (l - LINK) / l; if (i === 1) { b.y -= dy * e; b.z -= dz * e; } else { a.y += dy * e * 0.4; a.z += dz * e * 0.4; b.y -= dy * e * 0.6; b.z -= dz * e * 0.6; } }
        for (let i = 2; i < n.length; i++) { const a = n[i - 2], b = n[i], dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dy, dz) || 1e-6; if (l < LINK * 1.86) { const e = ((LINK * 1.86 - l) / l) * 0.4; b.y += dy * e; b.z += dz * e; } } // thick wool does not fold sharply
        for (let i = 1; i < n.length; i++) { const o = n[i]; for (const c of round) { const dy = o.y - c.y, dz = o.z - c.z, l = Math.hypot(dy, dz) || 1e-6; if (l < c.r && !thin) { const e = (c.r - l) / l, up = dy > 0 || c.low, y = up ? 0 : dy * e, z = up ? Math.sqrt(c.r * c.r - dy * dy) - dz : dz * e; o.y += y; o.z += z; o.py += y * 0.9; o.pz += z * 0.9; } }
          for (const l of legs) { const c = round[0], u = (c.y - o.y) / (c.y - l.y); if (u > 0.45 && u < 1.1) { const z = lerp(c.z, l.z, u) + 0.030; if (o.z < z && z - o.z < 0.05) { o.pz += (z - o.z) * 0.9; o.z = z; } } } if (o.y < floor) { o.y = floor; o.pz = lerp(o.pz, o.z, 0.5); } }
      }
    }
    const yaw = B.chest.rotation.y; links.forEach((b, i) => { const a = n[i], c = n[i + 1]; b.position.set(X + Math.sin(this.t * 3.1 + i) * 0.0012 * (1 + air), a.y, a.z); b.rotation.set(Math.atan2(-(c.z - a.z), -(c.y - a.y)), yaw, 0, 'YXZ'); });
  }
}

// ---- The gold collar ----

export function makeCollar(model, env) {
  const N = new Neck(model), lie = model.real.L.fur * 0.72 + 0.001, gold = new THREE.MeshStandardMaterial({ color: 0xffc76e, roughness: 0.21, metalness: 1, envMap: env || null, envMapIntensity: 1.45, emissive: 0x4a2a00, emissiveIntensity: 0.12 }), gem = new THREE.MeshStandardMaterial({ color: 0x06633a, roughness: 0.06, envMap: env || null, envMapIntensity: 1.6, emissive: 0x06502c, emissiveIntensity: 0.5 }), dark = new THREE.MeshStandardMaterial({ color: 0x120a02, roughness: 0.9 }), g = new THREE.Group(), ring = new THREE.Group(), n = 96, W = 0.0082; g.add(ring);
  // A band with a slight belly and beaded edges, as wide as 1 across; fit() gives it the size of the neck
  const turn = (prof, seg, bead = 0) => { const pos = [], ix = [], P = prof.length; for (let i = 0; i <= seg; i++) for (const [r, y, o] of prof) { const a = (i / seg) * TAU, b = 1 + bead * (0.5 - Math.abs(Math.sin((i / seg) * TAU * 42))) * (o || 0); pos.push(Math.sin(a) * (1 + r * b), y, Math.cos(a) * (1 + r * b)); } for (let i = 0; i < seg; i++) for (let j = 0; j < P - 1; j++) { const a = i * P + j, b = a + P; ix.push(a, b, a + 1, a + 1, b, b + 1); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setIndex(ix); q.computeVertexNormals(); return q; };
  const r0 = 0.070, k = 1 / r0, tube = (y, r) => Array.from({ length: 7 }, (_, j) => { const a = (j / 6) * TAU; return [(0.0012 + Math.cos(a) * r) * k, y + Math.sin(a) * r, 1]; }), band = turn([[-0.0008 * k, -W], [0.0012 * k, -W], [0.0020 * k, -W * 0.6], [0.0024 * k, 0], [0.0020 * k, W * 0.6], [0.0012 * k, W], [-0.0008 * k, W], [-0.0008 * k, -W]], n), rim = (y) => turn(tube(y, 0.0016), 504, -0.4);
  const metal = [band, rim(-W), rim(W)], stones = [], place = (geo, a, out, sx = 1) => geo.scale(sx, 1, 1).rotateY(a).translate(Math.sin(a) * (1 + out * k), 0, Math.cos(a) * (1 + out * k)); for (const o of metal) { o.deleteAttribute('uv'); }
  const unit = (geo) => geo.scale(k, 1, k); // what is not part of the band keeps its shape when the band is stretched to size
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; if (i === 0) continue; if (i % 2) metal.push(place(unit(new THREE.SphereGeometry(0.0026, 10, 7)), a, 0.0026)); else { metal.push(place(unit(new THREE.TorusGeometry(0.0047, 0.0011, 7, 20).scale(1.25, 1, 1)), a, 0.0030)); stones.push(place(unit(new THREE.SphereGeometry(0.0044, 16, 10).scale(1.25, 1, 0.62)), a, 0.0026)); } }
  const join = (l) => { const o = mergeGeometries(l.map((x) => { const y = x.index ? x.toNonIndexed() : x; y.deleteAttribute('uv'); return y; })); return o; }; ring.add(shade(new THREE.Mesh(join(metal), gold)), shade(new THREE.Mesh(join(stones), gem), true, false));
  // The bell: two half shells with a seam, a slot below, and a loop to hang it by
  const hang = new THREE.Group(), R = 0.0132, shell = new THREE.LatheGeometry(Array.from({ length: 33 }, (_, i) => { const a = (i / 32) * Math.PI, e = Math.exp(-(((a - Math.PI / 2) / 0.1) ** 2)); return new THREE.Vector2(Math.sin(a) * R * (1 + e * 0.075), -Math.cos(a) * R); }), 36), slot = new THREE.TorusGeometry(R * 0.985, 0.0011, 6, 26, Math.PI * 0.72).rotateZ(-Math.PI * 0.86), hole = (s) => new THREE.SphereGeometry(0.0024, 10, 8).translate(Math.sin(1.13) * R * 0.94 * s, -Math.cos(1.13) * R * 0.94, 0);
  const ball = join([shell, new THREE.TorusGeometry(0.0034, 0.0010, 7, 16).translate(0, R + 0.0022, 0)]), cut = join([slot, hole(1), hole(-1)]); for (const [geo, m] of [[ball, gold], [cut, dark]]) hang.add(shade(new THREE.Mesh(geo, m), true, m === gold)); for (const o of hang.children) o.position.y = -R - 0.0056; g.add(hang); g.rotation.x = N.lean;
  let lean = 0, spin = 0, last = 0, low = 0;
  return { parts: [[model.bones.neck, g]],
    /** On her own neck it sits low. Over a scarf it goes up under the chin. */
    fit(worn) {
      const s = worn.scarf ? 0.073 : 0.040, size = (a) => Math.max(N.radius(s - W * 0.8, a), N.radius(s + W * 0.8, a)) + lie, f = size(0), b = size(Math.PI), z = (f + b) / 2, l = Math.max(...[0.7, 1.05, 1.4, 1.75, 2.1, 2.45].map((a) => { const r = size(a), c = (Math.cos(a) * r - (f - b) / 2) / z; return (Math.sin(a) * r) / Math.sqrt(Math.max(0.2, 1 - c * c)); })); N.middle(s, g.position).addScaledVector(N.fore, (f - b) / 2).sub(NECK); ring.scale.set(l, 1, z); hang.position.set(0, -W * 0.7, z + 0.004); low = worn.scarf ? -0.25 : -1.15;
    },
    /** The bell hangs straight down, wherever the neck points, and swings a little behind. */
    move(dt, m, s) {
      const B = m.bones, a = m.tilt.rotation.x + B.body.rotation.x + B.chest.rotation.x + B.neck.rotation.x, want = clamp(-(a + N.lean), low, 0.5) + Math.sin(m.time * 13) * 0.3 * m.gait; if (dt > 0) { const n = Math.min(4, Math.max(1, Math.round(dt * 120))), h = dt / n; for (let i = 0; i < n; i++) { spin += ((want - lean) * 190 - spin * 11) * h; lean += spin * h; } } hang.rotation.set(lean, 0, Math.sin(m.time * 9) * 0.22 * m.gait);
    } };
}

// ---- The Santa hat ----

/** Knitted, with an edge and a bobble of white fluff, a little crooked between the ears. */
export function makeHat(model, env) {
  const { field: F, L } = model.real, big = L.fur > 0.009 ? 1.1 : 1, g = new THREE.Group(), shells = model.fur ? Math.min(10, model.fur.geometry.instanceCount) : 0, rx = 0.0335 * big, rz = 0.036 * big, cz = 0.279, lie = L.fur * 0.22, crown = (x, z) => { let y = 0.56; while (y > 0.44 && F(x, y, z) > 0) y -= 0.0008; return y; }, tip = 0.05; // how much it leans to one side
  const edge = (a) => { const x = Math.sin(a) * rx, z = cz + Math.cos(a) * rz; return new V(x, crown(x, z) + lie, z); }, E = Array.from({ length: 49 }, (_, i) => edge((i / 48) * TAU)), mean = E.reduce((s, p) => s + p.y, 0) / 49; for (const p of E) p.y = lerp(p.y, mean - p.x * tip, 0.35);
  const ringAt = (a) => { const f = (((a / TAU) % 1) + 1) % 1 * 48, i = f | 0; return E[i].clone().lerp(E[Math.min(48, i + 1)], f - i); };
  // The knitted part folds over to one side under the weight of its bobble
  const curve = new THREE.CatmullRomCurve3([[0, 0.002, cz], [0.0005, 0.024, cz - 0.003], [0.008, 0.047, cz - 0.009], [0.028, 0.061, cz - 0.017], [0.050, 0.053, cz - 0.025], [0.061, 0.032, cz - 0.029]].map(([x, y, z]) => new V(x * big, mean + y * big, cz + (z - cz) * big))), M = 34, K = 40, fr = curve.computeFrenetFrames(M), T = new V(0, 1, 0);
  // Frames that start square with her head, so that the rows of stitches begin level
  let side = new V(1, 0, 0); const frames = Array.from({ length: M + 1 }, (_, i) => { const t = fr.tangents[i]; side = side.clone().addScaledVector(t, -side.dot(t)).normalize(); return { t, side, fore: new V().crossVectors(side, t).normalize() }; }); let run = 0, prev = null;
  const felt = sheet(M + 1, K, (i, j) => {
    const u = i / M, a = (j / K) * TAU, f = frames[i], c = curve.getPointAt(u), r = (0.0345 * (1 - u) ** 0.74 + 0.0068) * big, bend = smooth(0.3, 0.5, u) * smooth(0.95, 0.7, u), wr = 1 + 0.045 * Math.sin(i * 1.35 + Math.sin(a) * 1.5) * bend + 0.035 * Math.sin(a * 3 + u * 9) * smooth(0.1, 0.35, u); if (j === 0) { if (prev) run += c.distanceTo(prev); prev = c; }
    const p = c.clone().addScaledVector(f.side, Math.sin(a) * r * wr).addScaledVector(f.fore, Math.cos(a) * r * wr); if (u < 0.22) p.lerp(ringAt(a).add(T.clone().multiplyScalar(0.002 + u * 0.05)), smooth(0.22, 0, u)); return { p, uv: [(a / TAU) * 10 * Math.pow(r / (0.0413 * big), 0.6), run / (STITCH * 0.8 * 4)], c: RED };
  }); g.add(shade(new THREE.Mesh(felt, wool(env))));
  // The white parts are real fluff where the cat has real fur, and only bumpy where it has none
  const R = rng(4), fluff = (geo, long) => { const p = geo.attributes.position, nr = geo.attributes.normal, n = p.count, lay = new Float32Array(n * 3), pelt = new Float32Array(n * 4), col = new Float32Array(n * 3).fill(0.88), seen = new Map(); for (let i = 0; i < n; i++) { const key = [p.getX(i), p.getY(i), p.getZ(i)].map((x) => x.toFixed(4)).join(), k = seen.get(key) ?? R(); seen.set(key, k); lay.set([(noise2(i * 0.7, 2) - 0.5) * 0.004, -0.0022, (noise2(2, i * 0.7) - 0.5) * 0.004], i * 3); pelt.set([long * (0.75 + k * 0.5), 0, 1, 0], i * 4); col[i * 3 + 1] = 0.85; col[i * 3 + 2] = 0.79; const d = shells ? k * 0.0008 : k * 0.0035; p.setXYZ(i, p.getX(i) + nr.getX(i) * d, p.getY(i) + nr.getY(i) * d, p.getZ(i) + nr.getZ(i) * d); } geo.setAttribute('lay', new THREE.BufferAttribute(lay, 3)); geo.setAttribute('pelt', new THREE.BufferAttribute(pelt, 4)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals(); return geo; };
  const loop = new THREE.CatmullRomCurve3(Array.from({ length: 24 }, (_, i) => ringAt((i / 24) * TAU).add(new V(0, 0.0035, 0))), true), end = curve.getPointAt(1), white = mergeGeometries([new THREE.TubeGeometry(loop, 72, 0.0085 * big, 14, true), new THREE.SphereGeometry(0.0118 * big, 26, 18).translate(end.x, end.y - 0.006, end.z)].map((o) => fluff(o, 0.0062)));
  const mat = (o) => { const m = peltMaterial({ tint: true, cell: 0.0012, sheen: 0.03, glow: 0.35, ...o }); m.envMap = env || null; m.envMapIntensity = 0.75; return m; }; g.add(shade(new THREE.Mesh(white, shells ? mat({}) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, envMap: env || null, envMapIntensity: 0.45 })))); if (shells) { const f = shade(new THREE.Mesh(shellInstances(white, shells), mat({ layered: true })), true, false); f.frustumCulled = false; g.add(f); }
  g.position.copy(HEAD).negate(); return { parts: [[model.bones.head, g]] };
}

// ---- The silver ear clip from the old rooms under the market ----

/** Bent round the outer edge of her left ear: a band between two twisted wires, a row of silver grains along it, and a small moon that hangs from it with its horns down, as people wore them in the Roman provinces.
 *  E: the ear it is made for, v: how far up. Its middle is the edge of the ear. Gives back { group, hang, at }: `hang` is what hangs, `at` where the group belongs in the frame of the ear */
export function silverClip(env, E = { w: 0.034, h: 0.071 }, v0 = 0.44) {
  const rim = (k) => { const low = (1 - k) ** 2.5; return new V(1.05 * E.w * Math.max(0, 1 - k ** 1.75) ** 0.72 + 0.004 * k, k * E.h - 0.004 * (1 - k) - low * 0.013, -low * 0.012 - 0.007 * k); }, at = rim(v0), out = (k) => { const a = rim(k - 0.02), b = rim(k + 0.02); return new V(b.y - a.y, a.x - b.x, 0).normalize(); }, wide = 0.082;
  // Over the edge from the hollow of the ear to its back. The ear is cupped, and so is the clip. a: 0 in front, 1 behind; more: how far off the surface
  const fold = (k, a, more = 0) => { const f = (0.5 - a) * Math.PI, c = Math.cos(f), n = -0.0095 + (0.0128 + more) * Math.max(0, c) ** 0.72, d = Math.max(0, -n) / E.w, b = -0.0021 + (0.0056 + more) * Math.sin(f) - 0.0225 * (1 - k * 0.7) * (1 - (1 - d) ** 2); return rim(k).addScaledVector(out(k), n).add(new V(0, 0, b)).sub(at); };
  const silver = new THREE.MeshStandardMaterial({ color: 0xf6f3ec, roughness: 0.26, metalness: 0.62 /* not all of it: in the dark there is nothing for it to mirror */, envMap: env || null, envMapIntensity: 1.5, emissive: 0x6a6258, emissiveIntensity: 0.16, side: THREE.DoubleSide }), old = new THREE.MeshStandardMaterial({ color: 0x9da3a8, roughness: 0.46, metalness: 0.5, envMap: env || null, envMapIntensity: 1.1, emissive: 0x30353a, emissiveIntensity: 0.2, side: THREE.DoubleSide });
  const g = new THREE.Group(), bright = [], plain = (x) => { const y = x.index ? x.toNonIndexed() : x; y.deleteAttribute('uv'); return y; }, N = 34, M = 6, pos = [], ix = []; for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const p = fold(v0 + (j / M - 0.5) * 2 * wide, i / N); pos.push(p.x, p.y, p.z); } for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } const band = new THREE.BufferGeometry(); band.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); band.setIndex(ix); band.computeVertexNormals(); g.add(shade(new THREE.Mesh(band, old), true, false));
  for (const s of [-1, 1]) { const line = new THREE.CatmullRomCurve3(Array.from({ length: 25 }, (_, i) => fold(v0 + s * wide, i / 24, 0.0003))), T = 15; for (const o of [0, Math.PI]) { const F = line.computeFrenetFrames(150), pts = Array.from({ length: 151 }, (_, i) => { const u = i / 150, a = u * TAU * T + o; return line.getPointAt(u).addScaledVector(F.normals[i], Math.cos(a) * 0.00062).addScaledVector(F.binormals[i], Math.sin(a) * 0.00062); }); bright.push(plain(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 220, 0.00072, 6))); } for (const e of [0, 1]) { const p = fold(v0 + s * wide, e, 0.0003); bright.push(plain(new THREE.SphereGeometry(0.0019, 14, 10).translate(p.x, p.y, p.z))); } }
  for (let i = 1; i < 14; i++) { const p = fold(v0, i / 14, 0.0004); bright.push(plain(new THREE.SphereGeometry(i % 2 ? 0.0012 : 0.00085, 10, 8).translate(p.x, p.y, p.z))); if (i % 2) for (const s of [-1, 1]) { const q = fold(v0 + s * wide * 0.52, (i + 0.5 * s) / 14, 0.0002); bright.push(plain(new THREE.SphereGeometry(0.0007, 8, 6).translate(q.x, q.y, q.z))); } } g.add(shade(new THREE.Mesh(mergeGeometries(bright), silver)));
  // The moon, on a ring at the lower end
  const hang = new THREE.Group(), R = 0.0074, r = 0.0058, y0 = -0.0112, d = 0.0030, sh = new THREE.Shape(), tip = Math.acos(clamp((R * R - r * r + d * d) / (2 * R * d), -1, 1)) /* from straight down */, inner = Math.atan2(R * Math.sin(tip), R * Math.cos(tip) - d); sh.absarc(0, y0, R, -Math.PI / 2 + tip, Math.PI * 1.5 - tip, false); sh.absarc(0, y0 - d, r, Math.PI * 1.5 - inner, -Math.PI / 2 + inner, true); sh.closePath();
  const moon = plain(new THREE.ExtrudeGeometry(sh, { depth: 0.0008, bevelEnabled: true, bevelSize: 0.0003, bevelThickness: 0.0003, bevelSegments: 2, curveSegments: 28 }).translate(0, 0, -0.0004)), bits = [moon, plain(new THREE.TorusGeometry(0.0017, 0.00048, 7, 18).rotateY(Math.PI / 2).translate(0, y0 + R + 0.0013, 0))]; for (const s of [-1, 1]) { bits.push(plain(new THREE.SphereGeometry(0.0013, 10, 8).translate(s * R * Math.sin(tip), y0 - R * Math.cos(tip), 0))); for (const z of [-1, 1]) for (const [a, k] of [[0, 0.0011], [0.5, 0.0008], [-0.5, 0.0008]]) if (s > 0) bits.push(plain(new THREE.SphereGeometry(k, 8, 6).translate(Math.sin(a) * R * 0.80, y0 + Math.cos(a) * R * 0.80, z * 0.0007))); } hang.add(shade(new THREE.Mesh(mergeGeometries(bits), silver))); const e = v0 - wide * 0.4; hang.position.copy(rim(e)).addScaledVector(out(e), 0.0042).add(new V(0, 0, -0.001)).sub(at); const ring = shade(new THREE.Mesh(plain(new THREE.TorusGeometry(0.0021, 0.0005, 7, 20)), silver), true, false); ring.position.copy(hang.position).addScaledVector(out(e), -0.0002); g.add(ring, hang); return { group: g, hang, at };
}
export function makeClip(model, env) {
  const c = silverClip(env, model.real.L.ears), H = c.hang, up = new THREE.Quaternion(), way = new THREE.Quaternion(), want = new THREE.Quaternion(), Y = new V(0, 1, 0), e = new THREE.Euler(); c.group.position.copy(c.at); let fresh = true;
  return { parts: [[model.ears[1], c.group]],
    /** The moon hangs straight down, whatever the ear is doing, and comes after it a little late */
    move(dt, m) { c.group.getWorldQuaternion(up).invert(); m.group.getWorldQuaternion(way); want.setFromAxisAngle(Y, Math.atan2(2 * (way.w * way.y + way.x * way.z), 1 - 2 * (way.y * way.y + way.x * way.x)) + 0.7); way.setFromEuler(e.set(Math.sin(m.time * 13) * 0.35 * m.gait, 0, Math.sin(m.time * 9 + 1) * 0.28 * m.gait)); up.multiply(want).multiply(way); if (fresh) { fresh = false; H.quaternion.copy(up); } else H.quaternion.slerp(up, 1 - Math.exp(-16 * dt)); } };
}
