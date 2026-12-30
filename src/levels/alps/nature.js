import * as THREE from 'three';
import { rng, noise2, fbm, voronoi, lerp, smooth, clamp, TAU } from '../../core/util.js';
import { shared, patch, seeThrough, translucency, FOLIAGE_NORMAL, GLSL_WIND, GLSL_BUMP } from '../../world/materials.js';

// Trees, rocks, snow and ice of the mountain. Every shape stands on the origin (icicles hang from it) and can be instanced with scatter().

const V = THREE.Vector3, UP = new V(0, 1, 0), v = (x, y, z) => new V(x, y, z);
const bag = () => ({ pos: [], nor: [], uv: [], idx: [], col: [], rime: [] });
const put = (o, p, n, s, t, c = [1, 1, 1]) => { o.pos.push(p.x, p.y, p.z); o.nor.push(n.x, n.y, n.z); o.uv.push(s, t); o.col.push(c[0], c[1], c[2]); return o.pos.length / 3 - 1; };
/** The same for needles, which also know how much rime they carry. */
const leaf = (o, p, n, s, t, c, rime) => { o.rime.push(rime); return put(o, p, n, s, t, c); };
/** Joins two rows of vertices with a strip of quads. */
const sew = (o, a, b) => { for (let i = 0; i + 1 < a.length; i++) o.idx.push(a[i], b[i], a[i + 1], a[i + 1], b[i], b[i + 1]); };
function geom(o, { color = true, normals = false } = {}) {
  const g = new THREE.BufferGeometry(), f = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
  f('position', o.pos, 3); f('normal', o.nor, 3); f('uv', o.uv, 2); if (color) f('color', o.col, 3); if (o.rime?.length) f('aRime', o.rime, 1);
  g.setIndex(o.idx); if (normals) g.computeVertexNormals(); return g;
}

/** Round tube through points, for trunks and branches. `long` stretches the bark into fibres. */
function tube(o, pts, radii, sides, { col = () => [1, 1, 1], long = 0.9, wrap = 2, lump = 0, seed = 0 } = {}) {
  let X = null, prev = null, len = 0; const T = v(), Y = v(), n = v(), p = v();
  pts.forEach((c, j) => {
    T.subVectors(pts[Math.min(j + 1, pts.length - 1)], pts[Math.max(j - 1, 0)]).normalize(); if (j) len += c.distanceTo(pts[j - 1]);
    if (!X) X = Math.abs(T.y) > 0.8 ? v(1, 0, 0) : v(0, 1, 0); X.addScaledVector(T, -X.dot(T)).normalize(); Y.crossVectors(T, X);
    const row = []; for (let i = 0; i <= sides; i++) {
      const a = (i / sides) * TAU, r = radii[j] * (1 + (lump ? (noise2(Math.cos(a) * 1.3 + seed + 9, Math.sin(a) * 1.3 + j * 0.7 + 9) - 0.5) * lump : 0));
      n.set(0, 0, 0).addScaledVector(X, Math.cos(a)).addScaledVector(Y, Math.sin(a)); row.push(put(o, p.copy(c).addScaledVector(n, r), n, (i / sides) * wrap, len * long, col(j / (pts.length - 1), n)));
    }
    if (prev) sew(o, row, prev); prev = row;
  });
}

// ---- Needles ----

// The needle atlas, in pixels: two flat sprays for long branches, a fringe of hanging twigs, a coarser spray for short branches, and two pine brushes
const AW = 1024, AH = 2048, CELL = { sprayA: [0, 0, 1024, 448], sprayB: [0, 448, 1024, 448], fringe: [0, 896, 1024, 320], sprayC: [0, 1216, 1024, 320], brushA: [0, 1536, 512, 512], brushB: [512, 1536, 512, 512] };
const cell = (n) => { const [x, y, w, h] = CELL[n], e = 3; return { u0: (x + e) / AW, u1: (x + w - e) / AW, v0: (y + e) / AH, v1: (y + h - e) / AH }; };
const CUT = 0.42;

function drawNeedles(g, R) {
  // Not colours but data: red is how light a needle is, green how soon it turns white with rime, blue is wood
  const ink = (l, rime, wood = 0) => `rgb(${Math.round(clamp(l / 50) * 255)},${Math.round(clamp(rime) * 255)},${Math.round(wood * 255)})`;
  /** A twig covered in needles. `bow` bends it, `fan` is how far needles stand out. */
  const twig = (x, y, ang, len, nl, { bow = 0, fan = 0.85, light = 1, stem = 2, dense = 1.6, wide = 1 } = {}) => {
    const n = Math.max(5, Math.round(len / dense)), pts = []; let a = ang; for (let i = 0; i <= n; i++) { pts.push([x, y, a]); a += bow / n; x += (Math.cos(a) * len) / n; y += (Math.sin(a) * len) / n; }
    const tones = [9, 15, 22, 31], paths = tones.map(() => []);
    pts.forEach(([px, py, pa], i) => { const t = i / n, l = nl * (0.55 + 0.45 * Math.min(1, t * 6)) * (1 - 0.35 * t * t); for (const s of [-1, 1]) { const da = s * fan * R.range(0.55, 1.15) * (1 - t * t * 0.55); paths[Math.min(3, Math.floor(R() * 2.6 + (s < 0 ? 1.2 : 0)))].push([px, py, px + Math.cos(pa + da) * l * R.range(0.8, 1.1), py + Math.sin(pa + da) * l * R.range(0.8, 1.1)]); } if (R() < 0.5) { const da = R.range(-0.3, 0.3); paths[3].push([px, py, px + Math.cos(pa + da) * l * 0.7, py + Math.sin(pa + da) * l * 0.7]); } });
    paths.forEach((list, k) => {
      if (k === 2) { g.strokeStyle = ink(20 * light + 4, 0.2, 1); g.lineWidth = stem; g.beginPath(); pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py))); g.stroke(); }
      const rime = light * [0.12, 0.3, 0.46, 0.66][k] * R.range(0.8, 1.2); g.strokeStyle = ink(tones[k] * light, rime); g.lineWidth = (k === 3 ? 1.3 : 1.6) * wide ** 0.8; g.beginPath(); for (const [ax, ay, bx, by] of list) { g.moveTo(ax, ay); g.lineTo(bx, by); } g.stroke();
      // Rime grows on the ends of the needles first
      if (k) { g.strokeStyle = ink(tones[k] * light * 1.1, rime + 0.22); g.lineWidth *= 1.15; g.beginPath(); for (const [ax, ay, bx, by] of list) { g.moveTo(lerp(ax, bx, 0.55), lerp(ay, by, 0.55)); g.lineTo(bx, by); } g.stroke(); }
    });
    // and snow lies along the top of the twig
    if (light > 0.65) { g.strokeStyle = ink(26, 0.95 * light); g.lineWidth = stem * 1.5; g.beginPath(); pts.forEach(([px, py], i) => (i % 5 < 3 ? g.lineTo(px, py) : g.moveTo(px, py))); g.stroke(); }
    return pts;
  };
  // Flat sprays: side twigs that point forward, each with twigs of its own, darker underneath
  for (const name of ['sprayA', 'sprayB', 'sprayC']) {
    const [x0, y0, w, h] = CELL[name], my = y0 + h / 2, flip = name === 'sprayB' ? -1 : 1, big = name === 'sprayC' ? 1.9 : 1; g.save(); g.beginPath(); g.rect(x0 + 8, y0 + 8, w - 16, h - 16); g.clip();
    const stemY = (t) => my + Math.sin(t * 3.4 + (flip > 0 ? 0 : 2)) * 11 * t, shape = (t) => smooth(-0.12, 0.3, t) * (1 - smooth(0.42, 1.04, t) * 0.88);
    for (const layer of [0, 1]) for (let i = 0, t = 0.03; t < 0.95; i++, t += R.range(0.017, 0.026) * (layer ? 1.25 : 1) * big) {
      const s = i % 2 ? 1 : -1, len = (h / 2 - 22) * shape(t) * R.range(0.8, 1.32) * (layer ? 0.94 : 0.98), ang = s * R.range(0.72, 1.0), light = layer ? R.range(0.92, 1.22) : 0.58, sx = x0 + 14 + t * (w - 60), sy = stemY(t);
      const p = twig(sx, sy, ang, len / Math.sin(Math.abs(ang)) * 0.95, 14 * big, { bow: -s * R.range(0.05, 0.5), light, stem: 2 * big, dense: 1.6 * big, wide: big });
      if (len > 60) for (let q = 0.3; q < 0.8; q += R.range(0.17, 0.26)) { const b = p[Math.floor(q * (p.length - 1))]; for (const e of [-1, 1]) if (R() < 0.6) twig(b[0], b[1], b[2] + e * R.range(0.5, 0.75), len * (1 - q) * R.range(0.4, 0.62) + 12, 12 * big, { light: light * R.range(0.86, 1.1), stem: 1.4, bow: -e * 0.2, dense: 1.6 * big, wide: big }); }
    }
    g.strokeStyle = ink(16, 0.6, 1); g.lineCap = 'round'; for (let i = 0; i < 40; i++) { const t = i / 40, u = (i + 1) / 40; g.lineWidth = lerp(8, 2, t); g.beginPath(); g.moveTo(x0 + 4 + t * (w - 60), stemY(t)); g.lineTo(x0 + 4 + u * (w - 60), stemY(u)); g.stroke(); }
    twig(x0 + 14 + 0.12 * w, stemY(0.12), 0, w * 0.82, 13 * big, { light: 1.12, fan: 0.95, stem: 0.1, dense: 1.7 * big, wide: big }); g.restore();
  }
  { // Fringe: twigs that hang straight down from a branch
    const [x0, y0, w, h] = CELL.fringe; g.save(); g.beginPath(); g.rect(x0 + 6, y0, w - 12, h - 8); g.clip();
    for (const layer of [0, 1]) for (let x = 16; x < w - 16; x += R.range(13, 25)) {
      const t = x / w, len = (h - 26) * R.range(0.4, 1) * (0.55 + 0.45 * Math.sin(Math.PI * clamp(t * 0.9 + 0.12))), light = layer ? R.range(0.7, 1.0) : 0.5, p = twig(x0 + x, y0 - 4, Math.PI / 2 - R.range(-0.08, 0.3), len, 12, { bow: R.range(-0.25, 0.25), fan: 0.62, light, stem: 1.6 });
      for (let q = 0.2; q < 0.75; q += R.range(0.14, 0.26)) { const b = p[Math.floor(q * (p.length - 1))], e = R() < 0.5 ? -1 : 1; twig(b[0], b[1], b[2] + e * R.range(0.3, 0.6), len * (1 - q) * 0.6 + 8, 11, { light, stem: 1.2, fan: 0.6, bow: -e * 0.4 }); }
    } g.restore();
  }
  // Stone pine: tufts of long soft needles at the ends of short thick shoots
  for (const name of ['brushA', 'brushB']) {
    const [x0, y0, w, h] = CELL[name], bx = x0 + w / 2, by = y0 + h - 4; g.save(); g.beginPath(); g.rect(x0 + 6, y0 + 6, w - 12, h - 6); g.clip(); g.lineCap = 'round';
    const tufts = Array.from({ length: 12 }, (_, i) => { const a = -Math.PI / 2 + (i % 2 ? 1 : -1) * R.range(0.05, 1.02), d = R.range(0.3, 0.8) * h * (1 - Math.abs(a + Math.PI / 2) * 0.27); return [a, d, i / 12]; });
    g.strokeStyle = ink(21, 0.2, 1); for (const [a, d] of tufts) { g.lineWidth = 6; g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(bx + Math.cos(a) * d * 0.35, by - d * 0.55, bx + Math.cos(a) * d, by + Math.sin(a) * d); g.stroke(); }
    for (const [a, d, k] of tufts) { const cx = bx + Math.cos(a) * d, cy = by + Math.sin(a) * d, f = lerp(a, -Math.PI / 2, 0.35); for (const [tone, count, wd] of [[11, 80, 2.4], [19, 90, 2.1], [29, 80, 1.8], [44, 34, 1.3]]) { g.strokeStyle = ink(tone * lerp(0.72, 1.12, k), tone / 50 + R.range(0, 0.15)); g.lineWidth = wd; g.beginPath(); for (let i = 0; i < count; i++) { const s = R(), na = f + (R() + R() - 1) * lerp(2.2, 1.25, s), l = R.range(50, 82), sx = cx + Math.cos(f) * (s * 34 - 24), sy = cy + Math.sin(f) * (s * 34 - 24), b = R.range(-0.22, 0.22); g.moveTo(sx, sy); g.quadraticCurveTo(sx + Math.cos(na) * l * 0.55, sy + Math.sin(na) * l * 0.55, sx + Math.cos(na + b) * l, sy + Math.sin(na + b) * l); } g.stroke(); } }
    g.restore();
  }
}

/** Shrinks a cut-out texture step by step, keeping the same share of solid pixels so that trees do not go thin and see-through far away. */
function solidMips(data, w, h) {
  const share = (d, k) => { let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] * k > CUT * 255) n++; return n / (d.length / 4); }, want = share(data, 1), out = [{ data, width: w, height: h }]; let src = data;
  while (w > 1 || h > 1) {
    const W = Math.max(1, w >> 1), H = Math.max(1, h >> 1), d = new Uint8Array(W * H * 4), sx = w > 1 ? 4 : 0, sy = h > 1 ? w * 4 : 0;
    for (let y = 0, o = 0; y < H; y++) for (let x = 0; x < W; x++, o += 4) { const i = (y * (h > 1 ? 2 : 1) * w + x * (w > 1 ? 2 : 1)) * 4; for (let c = 0; c < 4; c++) d[o + c] = (src[i + c] + src[i + sx + c] + src[i + sy + c] + src[i + sx + sy + c] + 2) >> 2; }
    let k = 1; if (W * H > 32) { let a = 0.5, b = 6; for (let i = 0; i < 9; i++) { k = (a + b) / 2; if (share(d, k) > want) b = k; else a = k; } }
    // The next size down is made from the untouched version, so the correction does not pile up
    const fixed = new Uint8Array(d); for (let i = 3; i < d.length; i += 4) fixed[i] = Math.min(255, d[i] * k);
    out.push({ data: fixed, width: W, height: H }); src = d; w = W; h = H;
  }
  return out;
}

let atlas = null;
function needleTexture() {
  if (atlas) return atlas;
  const c = document.createElement('canvas'); c.width = AW; c.height = AH; const g = c.getContext('2d'); drawNeedles(g, rng(77));
  // Clear pixels take the average of their cell, or edges would go dark
  const px = g.getImageData(0, 0, AW, AH).data, out = new Uint8Array(px.length);
  for (const n in CELL) {
    const [x0, y0, w, h] = CELL[n], sum = [0, 0, 0]; let k = 0;
    for (let y = y0; y < y0 + h; y += 2) for (let x = x0; x < x0 + w; x += 2) { const i = (y * AW + x) * 4; if (px[i + 3] > 200) { k++; for (let c2 = 0; c2 < 3; c2++) sum[c2] += px[i + c2]; } }
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { const i = (y * AW + x) * 4, a = px[i + 3] / 255; for (let c2 = 0; c2 < 3; c2++) out[i + c2] = lerp(sum[c2] / k, px[i + c2], a); out[i + 3] = px[i + 3]; }
  }
  const t = new THREE.DataTexture(out, AW, AH, THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8;
  t.mipmaps = solidMips(out, AW, AH); t.generateMipmaps = false; t.needsUpdate = true; return (atlas = t);
}

let bark = null;
/** Scaly mountain bark: colour, and relief as a normal map. */
function barkTextures() {
  if (bark) return bark;
  const w = 256, h = 512, H = new Float32Array(w * h), col = new Uint8Array(w * h * 4), nor = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const s = x / w, t = y / h, wob = fbm(s * 6, t * 6, 2, 6) - 0.5, c = voronoi(s * 11 + wob * 4, t * 14 + (fbm(s * 12 + 7, t * 12, 2, 12) - 0.5) * 3.4, 11, 1, 14), g = fbm(s * 44, t * 26, 4, 44, 26), e = smooth(-0.1, 0.34, c.d2 - c.d1 + (g - 0.5) * 0.3), i = y * w + x, k = i * 4;
    H[i] = e * (0.55 + c.id * 0.35) + g * 0.3; const l = (0.6 + e * 0.36) * (0.45 + g * 0.95) * (0.9 + c.id * 0.2), red = 1 + c.id * 0.05;
    col[k] = 124 * l * red; col[k + 1] = 115 * l; col[k + 2] = 107 * l; col[k + 3] = 255; const lich = smooth(0.6, 0.72, fbm(s * 5 + 3, t * 8, 3, 5, 8)) * e * 0.55; col[k] = lerp(col[k], 150, lich); col[k + 1] = lerp(col[k + 1], 156, lich); col[k + 2] = lerp(col[k + 2], 138, lich);
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const at = (a, b) => H[((b + h) % h) * w + ((a + w) % w)], dx = at(x + 1, y) - at(x - 1, y), dy = at(x, y + 1) - at(x, y - 1), n = 127 / Math.hypot(dx * 2.6, dy * 2.6, 1), k = (y * w + x) * 4; nor[k] = 128 - dx * 2.6 * n; nor[k + 1] = 128 - dy * 2.6 * n; nor[k + 2] = 128 + n; nor[k + 3] = 255; }
  const tex = (d, srgb) => { const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  return (bark = { map: tex(col, true), normalMap: tex(nor, false) });
}

// ---- Parts of a tree ----

/** Points and directions along one branch: out from the trunk, sagging under its snow, tip turned up. */
function branchPath(from, az, L, { rise, sag, tip, veer = 0, floor = -1 }, n) {
  const o = v(Math.cos(az), 0, Math.sin(az)), s = v(-o.z, 0, o.x);
  const at = (t) => { const p = from.clone().addScaledVector(o, L * (t - sag * 0.12 * t * t)).addScaledVector(s, veer * L * t * t); p.y = Math.max(from.y + L * (rise * t - sag * t * t + tip * t ** 4), floor + 0.05 * t); return p; };
  return { at, out: o, side: s, L, pts: Array.from({ length: n + 1 }, (_, i) => at(i / n)) };
}
const tangent = (P, t) => P.at(Math.min(1, t + 0.04)).sub(P.at(Math.max(0, t - 0.04))).normalize();

/** Needles along a branch: a spray folded down over it like a roof, and a fringe hanging below. */
function foliage(o, P, W, R, { spray, fringe, segs, droop, tint, fringeH, dark, rime = 0.3 }) {
  const c = cell(spray), rows = [], e1 = v(), N = v(), n = v();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, p = P.pts.length === segs + 1 ? P.pts[i] : P.at(t), T = tangent(P, t), S = v().crossVectors(T, UP).normalize(); N.crossVectors(S, T);
    const ao = lerp(dark, 1, smooth(0.05, 0.75, t)), row = [];
    for (const s of [-1, 0, 1]) {
      const d = droop * (s ? R.range(0.75, 1.25) : 0); e1.copy(p).addScaledVector(S, s * W * 0.5 * Math.cos(d)).addScaledVector(N, -Math.abs(s) * W * 0.5 * Math.sin(d));
      n.copy(P.out).multiplyScalar(0.55 + t * 0.4).addScaledVector(UP, 0.75).addScaledVector(S, s * 0.55).normalize(); const k = ao * (s ? 1.06 : 0.9);
      row.push(leaf(o, e1, n, lerp(c.u0, c.u1, t), s < 0 ? c.v0 : s > 0 ? c.v1 : (c.v0 + c.v1) / 2, [tint[0] * k, tint[1] * k, tint[2] * k], rime * lerp(0.4, 1.15, t) + (s ? 0.05 : 0)));
    }
    if (rows.length) sew(o, row, rows[rows.length - 1]); rows.push(row);
  }
  if (!fringe) return;
  const f = cell('fringe'), m = fringe; let prev = null; const u0 = R() * 0.25;
  for (let i = 0; i <= m; i++) {
    const t = lerp(0.1, 0.97, i / m), p = P.at(t), T = tangent(P, t), S = v().crossVectors(T, UP).normalize(), u = lerp(f.u0, f.u1, clamp(u0 + (i / m) * 0.75)), ao = lerp(dark, 0.86, smooth(0.1, 0.9, t)), H = fringeH * (0.65 + 0.35 * Math.sin(t * 3));
    n.copy(P.out).multiplyScalar(0.8).addScaledVector(UP, 0.35).normalize(); const q = [tint[0] * ao, tint[1] * ao, tint[2] * ao], a = leaf(o, e1.copy(p).addScaledVector(UP, 0.012), n, u, f.v0, q, rime * 0.7);
    e1.copy(p).addScaledVector(S, (i % 2 ? 1 : -1) * H * R.range(0.1, 0.42)).addScaledVector(P.out, H * 0.12); e1.y -= H; const b = leaf(o, e1, n, u, f.v1, q, rime * lerp(0.5, 1, t)); if (prev) sew(o, prev, [a, b]); prev = [a, b];
  }
}

/** A ragged collar of dark needles close to the trunk. */
function inner(o, c0, turn, ra, rb, gap, g, sd, R, m = 6) {
  const c = cell('fringe'), u0 = R() * 0.5, a = [], b = []; for (let i = 0; i <= m; i++) { const t = turn + (i / m) * TAU, d = v(Math.cos(t), 0.4, Math.sin(t)).normalize(), u = lerp(c.u0, c.u1, u0 + (i / m) * 0.5), j = 0.8 + 0.4 * noise2(i % m, sd * 9); a.push(leaf(o, v(c0.x + d.x * ra, c0.y + gap * 0.5, c0.z + d.z * ra), d, u, c.v0, [g, g, g], -0.2)); b.push(leaf(o, v(c0.x + d.x * rb * j, c0.y - gap * 0.62 * j, c0.z + d.z * rb * j), d, u, c.v1, [g * 1.5, g * 1.5, g * 1.5], 0)); } sew(o, b, a);
}

/** Snow lying along a branch: a fat lumpy loaf. uv.y says how far a point is from the edge, which the material then frays. */
function pillow(o, P, t0, t1, half, thick, droop, R, segs, across) {
  const sd = R() * 90, rows = [], q = v(), z = v(0, 1, 0), wide = (s, k) => 0.3 + 1.15 * noise2(s * segs * 0.7 + sd, k);
  for (let i = 0; i <= segs; i++) {
    const s = i / segs, t = lerp(t0, t1, s), p = P.at(t), T = tangent(P, t), S = v().crossVectors(T, UP).normalize(), end = Math.sqrt(Math.max(0, 1 - Math.abs(2 * s - 1) ** 3)), row = [], N = v().crossVectors(S, T).lerp(UP, 0.5).normalize();
    const taper = lerp(1, 0.6, smooth(0.5, 1, t)) * smooth(-0.2, 0.35, t), hl = half * taper * (0.15 + 0.85 * end) * wide(s, 3), hr = half * taper * (0.15 + 0.85 * end) * wide(s, 9), th = thick * end * (0.35 + 1.3 * noise2(s * segs * 0.62 + sd, 15));
    for (let j = 0; j <= across; j++) {
      const a = (j / across) * Math.PI, x = -Math.cos(a), w = (x < 0 ? hl : hr) * x, e = Math.sin(a);
      q.copy(p).addScaledVector(S, w).addScaledVector(N, th * e ** 0.8 * (0.8 + 0.4 * noise2(s * 5 + sd, x * 1.7 + 40)) - (w * w) / half * Math.tan(droop) * 0.8 - (e < 0.01 ? 0.02 : 0)); row.push(put(o, q, z, s, e * Math.min(1, end * 1.5)));
    }
    if (rows.length) sew(o, row, rows[rows.length - 1]); rows.push(row);
  }
}

/** What a branch has caught: a few soft pillows with gaps between them, smaller toward the tip. */
function burden(o, P, width, thick, droop, R, n, segs, across, from = 0.1, to = 0.9) {
  const len = (to - from) / n; for (let i = 0; i < n; i++) { if (n > 1 && R() < 0.14) continue; const a = from + len * (i + R.range(0, 0.16)), b = from + len * (i + R.range(0.74, 1.04)), m = (a + b) / 2; pillow(o, P, a, b, width * 0.5 * R.range(0.36, 0.7) * lerp(1.1, 0.6, m), thick * R.range(0.6, 1.35) * lerp(1.15, 0.6, m), droop, R, segs, across); }
}

/** A round dollop of snow. */
function dollop(o, c, rx, h, R, sides = 7, rings = 3) {
  const sd = R() * 90, z = v(0, 1, 0), top = put(o, v(c.x, c.y + h, c.z), z, 0, 1); let prev = null; const q = v();
  for (let j = 1; j <= rings; j++) {
    const a = (j / rings) * 1.72, row = []; for (let i = 0; i < sides; i++) { const t = (i / sides) * TAU, r = rx * Math.sin(Math.min(a, 1.57)) * (0.72 + 0.56 * noise2(Math.cos(t) * 1.2 + sd, Math.sin(t) * 1.2 + sd)); q.set(c.x + Math.cos(t) * r, c.y + Math.cos(a) * h - Math.max(0, r - rx * 0.55) * 0.35, c.z + Math.sin(t) * r); row.push(put(o, q, z, i / sides, 1 - j / rings)); }
    row.push(row[0]); if (prev) sew(o, row, prev); else for (let i = 0; i < sides; i++) o.idx.push(top, row[i + 1], row[i]); prev = row;
  }
}

const cone = (o, p, len) => tube(o, [0, 0.15, 0.7, 1].map((t) => v(p.x + t * 0.012, p.y - len * t, p.z)), [0.004, 0.019, 0.017, 0.002].map((r) => (r * len) / 0.11), 5, { wrap: 1, long: 9, col: () => [1.35, 0.85, 0.55] });

// ---- Trees ----

/** Tall, narrow mountain spruce, loaded with snow. Its lowest branches reach the ground and leave a den around the trunk. */
export function spruce(seed, { h = 9, snow = 1 } = {}) {
  const R = rng(seed * 7919 + 13), W = bag(), N = bag(), S = bag(), k = Math.min(1, h / 5), r = 0.0185 * h * R.range(0.92, 1.1), a1 = R() * TAU, wob = h * R.range(0.006, 0.02), lop = R() * TAU;
  // No two are alike: how wide, how ragged, how far apart and how low the branches hang, how white
  const R0 = h * 0.178 * R.range(0.84, 1.1), ragged = R.range(0.2, 0.42), airy = R.range(0.96, 1.16), hang = R.range(0.85, 1.18), hoar = R.range(0.28, 0.5), oneSide = R.range(0.06, 0.2);
  const axis = (y) => v(Math.cos(a1 + (y / h) * 3) * wob * (y / h), y, Math.sin(a1 + (y / h) * 3) * wob * (y / h));
  // Trunk, spreading into the roots at the foot
  const ty = [-0.45, 0, 0.07, 0.2, 0.55, 1.15, 0.24 * h, 0.4 * h, 0.6 * h, 0.8 * h, h * 0.985].map((y, i) => (i < 6 && i > 1 ? y * k : y)), tr = ty.map((y, i) => (i < 2 ? r * 1.75 : r * Math.max(0.05, (1 - y / h) ** 1.05) * (1 + 0.62 * Math.exp(-y * 9 / k))));
  tube(W, ty.map(axis), tr, 12, { lump: 0.36, seed: seed % 97, col: (t) => { const q = lerp(1, 0.25, smooth(0.46, 0.6, t)); return [q * 0.95, q, q]; } });
  let skirt = 0, y = 1.08 * k, turn = R() * TAU, tier = 0; const y0 = y;
  while (y < h * 0.955) {
    const f = (y - y0) / (h - y0), low = tier < 2, n = Math.round(lerp(7, 4.9, f) + R.range(-0.5, 0.4)), R1 = R0 * (1 - f) ** 0.8 * (tier === 0 ? 0.96 : 1) + 0.12 * k, gap = lerp(0.47, 0.25, f ** 0.8) * lerp(0.45, 1, Math.min(1.35, h / 9)) * airy;
    for (let i = 0; i < n; i++) {
      if (tier > 1 && R() < 0.06) continue;
      const az = turn + ((i + R.range(-0.27, 0.27)) / n) * TAU, L = R1 * R.range(1 - ragged, 1 + ragged * 0.55) * (1 + oneSide * Math.cos(az - lop)), by = y + R.range(-0.42, 0.42) * gap * (tier ? 1 : 0.2), segs = low ? 5 : f < 0.7 ? 4 : 3, load = snow * R.range(0.35, 1.25), rime = hoar + R.range(-0.12, 0.16) + f * 0.2;
      // The more snow on a branch the lower it hangs, with the tip still turned up
      const P = branchPath(axis(by), az, L, { rise: lerp(0.12, 0.9, f ** 1.3), sag: tier ? lerp(0.78, 0.5, f) * lerp(0.72, 1.12, Math.min(1, load)) * R.range(0.85, 1.12) * hang : R.range(0.86, 1.02), tip: lerp(0.18, 0.1, f), veer: R.range(-0.2, 0.2), floor: 0.03 }, segs), g = R.range(0.84, 1.14);
      const width = Math.min(L * lerp(0.5, 0.7, f), 0.8) * R.range(0.85, 1.15), droop = R.range(0.3, 0.62), tint = [g * R.range(0.9, 1.1), g, g * R.range(0.92, 1.1)], dark = lerp(0.26, 0.5, f);
      foliage(N, P, width, R, { spray: L < 0.75 * k + 0.1 ? 'sprayC' : R() < 0.5 ? 'sprayA' : 'sprayB', fringe: f > 0.86 ? 0 : low ? 4 : 3, segs, droop, dark, tint, rime, fringeH: Math.min(0.32, L * 0.2 + 0.06) });
      // Side shoots, so that a long branch is more than one flat leaf
      if (L > 0.62 * k) for (const [t, e] of [[R.range(0.3, 0.42), 1], [R.range(0.42, 0.58), -1]]) { const l = L * R.range(0.32, 0.48), q = branchPath(P.at(t), az + e * R.range(0.55, 0.95), l, { rise: R.range(-0.5, -0.15), sag: 0.25, tip: 0.2, floor: 0.02 }, 2); foliage(N, q, l * 0.6, R, { spray: 'sprayC', segs: 2, droop: R.range(0.3, 0.7), dark: lerp(dark, 1, 0.45), tint, rime: rime + 0.06 }); if (load > 0.8 && R() < 0.45) burden(S, q, l * 0.6, 0.045 * load, 0.4, R, 1, 2, 3, 0.15, 0.8); }
      if (low) tube(W, [0, 0.3, 0.62, 0.92].map((t) => P.at(t).addScaledVector(UP, -0.012)), [0.026, 0.018, 0.011, 0.004].map((q) => q * k), 4, { wrap: 1, col: () => [0.75, 0.72, 0.7] });
      if (load > 0.12) burden(S, P, width, (0.045 + 0.06 * Math.min(L, 1.4)) * load, droop, R, L > 1.7 ? 3 : L > 0.62 ? 2 : 1, low ? 4 : 3, low ? 4 : 3, low ? 0.16 : 0.08, R.range(0.8, 0.93));
      if (!tier) skirt += L * 0.9 / n;
      if (R() < (f > 0.5 && f < 0.9 ? 0.2 : 0.035)) cone(W, P.at(R.range(0.72, 0.9)).addScaledVector(P.side, R.range(-0.1, 0.1)), R.range(0.1, 0.14) * lerp(0.55, 1, k));
    }
    // Short dark growth close to the trunk, so that it does not show between the branches
    if (tier && f < 0.9) inner(N, axis(y), turn, r * 0.5, Math.min(0.42, R1 * 0.32), gap, lerp(0.26, 0.46, f), y, R);
    turn += 2.4; tier++; y += gap * R.range(0.88, 1.12);
  }
  // The leading shoot, with a last dab of snow
  for (let i = 0; i < 4; i++) foliage(N, branchPath(axis(h * 0.93 + i * 0.05 * k), turn + i * 1.7, 0.3 * k, { rise: 1.5, sag: 0.3, tip: 0 }, 2), 0.2 * k, R, { spray: 'sprayC', segs: 2, droop: 0.4, dark: 0.7, tint: [1, 1, 1], rime: hoar + 0.15 });
  if (snow > 0.1) dollop(S, axis(h * 0.985), 0.045 * k, 0.09 * k * Math.min(1, snow), R, 5, 2);
  // Dry twigs in the den
  for (let i = 0; i < 7; i++) { const P = branchPath(axis(R.range(0.5, 1.0) * k), i * 2.4 + R(), R.range(0.3, 0.8) * k, { rise: 0.05, sag: 0.45, tip: 0.25, veer: R.range(-0.3, 0.3) }, 3), c = () => [0.95, 0.95, 0.98]; tube(W, P.pts, [0.011, 0.008, 0.005, 0.0015].map((q) => q * k), 3, { wrap: 0.5, col: c }); for (const e of [-1, 1]) { const a = P.at(R.range(0.35, 0.7)); tube(W, [a, a.clone().addScaledVector(P.side, e * R.range(0.1, 0.22) * k).addScaledVector(P.out, 0.1 * k).add(v(0, R.range(-0.08, 0.03) * k, 0))], [0.005 * k, 0.0012 * k], 3, { wrap: 0.5, col: c }); } }
  return { wood: geom(W), needles: geom(N), snow: geom(S, { color: false, normals: true }), r, top: h, skirt };
}

/** A lighter spruce for a dense wood: a quarter of the triangles, in the same materials. */
export function midSpruce(seed, { h = 9, snow = 1 } = {}) {
  const R = rng(seed * 5323 + 31), W = bag(), N = bag(), S = bag(), k = Math.min(1, h / 5), r = 0.0175 * h * R.range(0.92, 1.1), a1 = R() * TAU, wob = h * R.range(0.004, 0.022), R0 = h * R.range(0.125, 0.175), ragged = R.range(0.25, 0.45), hang = R.range(0.9, 1.25), hoar = R.range(0.3, 0.54), T = 16, foot = R.range(0.07, 0.13) * h, axis = (y) => v(Math.cos(a1 + (y / h) * 3) * wob * (y / h), y, Math.sin(a1 + (y / h) * 3) * wob * (y / h)); let skirt = 0;
  const ty = [-0.4, 0, 0.12 * k, 0.55 * k, 0.25 * h, 0.6 * h, 0.98 * h]; tube(W, ty.map(axis), ty.map((y, i) => (i < 2 ? r * 1.6 : r * Math.max(0.05, 1 - y / h) * (1 + 0.5 * Math.exp((-y * 8) / k)))), 6, { lump: 0.3, seed: seed % 91, col: (t) => { const q = lerp(1, 0.3, smooth(0.4, 0.6, t)); return [q, q, q]; } });
  for (let j = 0, turn = R() * TAU; j < T; j++, turn += 2.4) {
    const f = j / T, y = lerp(foot, 0.97 * h, f ** 0.93), n = Math.round(lerp(5.4, 3.7, f) + R.range(-0.4, 0.4)), R1 = R0 * (1 - f) ** 0.76 + 0.11 * k, gap = (0.9 * h) / T;
    for (let i = 0; i < n; i++) {
      const az = turn + ((i + R.range(-0.3, 0.3)) / n) * TAU, L = R1 * R.range(1 - ragged, 1 + ragged * 0.6), load = snow * R.range(0.4, 1.25), P = branchPath(axis(y + R.range(-0.5, 0.5) * gap), az, L, { rise: lerp(0.1, 0.9, f ** 1.3), sag: lerp(0.8, 0.5, f) * lerp(0.75, 1.1, Math.min(1, load)) * hang, tip: 0.15, veer: R.range(-0.2, 0.2), floor: 0.03 }, 2), g = R.range(0.84, 1.14), width = Math.min(L * lerp(0.66, 0.84, f), 1) * R.range(0.88, 1.15), droop = R.range(0.35, 0.65);
      foliage(N, P, width, R, { spray: L < 0.8 ? 'sprayC' : R() < 0.5 ? 'sprayA' : 'sprayB', fringe: f < 0.8 ? 2 : 0, segs: 2, droop, dark: lerp(0.28, 0.5, f), tint: [g * R.range(0.92, 1.08), g, g], rime: hoar + R.range(-0.12, 0.16) + f * 0.2, fringeH: Math.min(0.36, L * 0.24 + 0.06) });
      if (load > 0.45) burden(S, P, width, (0.05 + 0.06 * Math.min(L, 1.4)) * load, droop, R, 1, 2, 3, R.range(0.08, 0.3), R.range(0.7, 0.92)); if (!j) skirt += L * 0.9 / n;
    }
    if (f < 0.85) inner(N, axis(y), turn, r * 0.5, Math.min(0.45, R1 * 0.36), gap, lerp(0.26, 0.46, f), y, R, 4);
  }
  for (let i = 0; i < 3; i++) foliage(N, branchPath(axis(h * 0.94 + i * 0.05 * k), i * 2.1, 0.26 * k, { rise: 1.5, sag: 0.3, tip: 0 }, 2), 0.2 * k, R, { spray: 'sprayC', segs: 2, droop: 0.4, dark: 0.7, tint: [1, 1, 1], rime: hoar + 0.15 });
  return { wood: geom(W), needles: geom(N), snow: geom(S, { color: false, normals: true }), r, top: h, skirt };
}

/** Swiss stone pine: thick, bent, round-headed, with needles in brushes. Some lean, some have a dead silver top. */
export function pine(seed, { h = 7, snow = 1, lean, dead } = {}) {
  const R = rng(seed * 6007 + 5), W = bag(), N = bag(), S = bag(), r = 0.034 * h * R.range(0.92, 1.12), la = R() * TAU, k = h / 7;
  lean ??= R() < 0.45 ? R.range(0.12, 0.3) : R.range(0.02, 0.07); dead ??= R() < 0.4;
  const live = dead ? 0.55 : 0.93, b1 = R() * TAU, b2 = R() * TAU, bend = h * 0.035;
  // The trunk leans, then straightens towards the light
  const axis = (y) => { const f = y / h, l = lean * h * (f - 0.42 * f * f) * 1.2; return v(Math.cos(la) * l + (Math.sin(f * 7 + b1) - Math.sin(b1)) * bend, y, Math.sin(la) * l + (Math.sin(f * 6 + b2) - Math.sin(b2)) * bend); };
  const ys = [-0.06, 0, 0.012, 0.035, 0.09, 0.18, 0.28, 0.38, 0.48, 0.58, 0.68, 0.78, 0.88, 0.97].map((f) => f * h), grey = (y) => (dead ? smooth(live - 0.1, live + 0.03, y / h) : 0);
  tube(W, ys.map(axis), ys.map((y, i) => (i < 2 ? r * 1.8 : r * Math.max(0.09, (1 - y / h) ** (dead ? 0.6 : 0.75)) * (1 + 0.6 * Math.exp((-y * 7) / k)))), 10, { lump: 0.6, seed: seed % 89, wrap: 3, col: (t) => { const g = grey(ys[Math.round(t * (ys.length - 1))]); return [lerp(0.95, 1.6, g), lerp(0.9, 1.85, g), lerp(0.88, 2.1, g)]; } });
  if (dead) for (let i = 0; i < 8; i++) { const y = lerp(live + 0.06, 0.94, i / 7) * h, P = branchPath(axis(y), i * 2.4 + la, R.range(0.5, 1.05) * k * (1.2 - i * 0.1), { rise: R.range(-0.1, 0.5), sag: 0.3, tip: 0.5, veer: R.range(-0.4, 0.4) }, 3); tube(W, P.pts, [0.035, 0.024, 0.014, 0.004].map((q) => q * k), 4, { wrap: 1, long: 0.3, col: () => [1.6, 1.85, 2.1] }); if (snow > 0.2) pillow(S, P, 0.05, 0.6, 0.045 * k, 0.04 * k * snow, 0.2, R, 3, 3); }
  const hoar = R.range(-0.12, 0.12), clump = (c, size, out, heaps = 3) => {
    const g = R.range(0.86, 1.12), n = 5, base = c.clone().addScaledVector(UP, -size * 0.22), m = v(), nn = v();
    for (let i = 0; i < n; i++) {
      // Each brush is a leaf-shaped cupped card that starts at the branch and curls up and outwards
      const a = (i / n) * TAU + R.range(-0.4, 0.4), el = i === 0 ? 1.2 : R.range(0.15, 0.95), d = v(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)).addScaledVector(out, 0.45).normalize(), s = v().crossVectors(d, UP).normalize(), u = v().crossVectors(s, d), cc = cell(R() < 0.5 ? 'brushA' : 'brushB'), L = size * R.range(0.95, 1.25), wd = L * 0.98, cup = R.range(0.2, 0.42); let prev = null;
      for (let j = 0; j <= 2; j++) { const t = j / 2, row = []; for (const x of [-1, 0, 1]) { m.copy(base).addScaledVector(d, L * t).addScaledVector(u, L * (0.26 * t * t - 0.12 * t) + (x ? cup * wd * 0.5 * (0.4 + 0.6 * t) : 0)).addScaledVector(s, x * wd * 0.5); nn.copy(m).sub(base).normalize().addScaledVector(UP, 0.7).addScaledVector(out, 0.35).normalize(); const q = g * lerp(0.34, 1.05, t); row.push(leaf(N, m, nn, x < 0 ? cc.u0 : x > 0 ? cc.u1 : (cc.u0 + cc.u1) / 2, lerp(cc.v1, cc.v0, t), [q * 0.98, q, q * 1.05], hoar + t * 0.22 + el * 0.16)); } if (prev) sew(N, row, prev); prev = row; }
    }
    if (snow > 0.1) for (let i = 0, a = R() * TAU; i < heaps; i++, a += TAU / 3 + R.range(-0.5, 0.5)) { const d = i ? size * R.range(0.26, 0.46) : size * 0.1; dollop(S, c.clone().add(v(Math.cos(a) * d, size * (i ? R.range(0.02, 0.16) : 0.17), Math.sin(a) * d)).addScaledVector(out, size * 0.18), size * R.range(0.3, 0.46) * (i ? 1 : 1.2), size * R.range(0.17, 0.28) * Math.min(1.2, snow), R, i ? 5 : 7, 2); }
  };
  const count = 25, f0 = R.range(0.2, 0.27), Rm = 0.275 * h * R.range(0.92, 1.08); let skirt = 0;
  for (let i = 0; i < count; i++) {
    const s = i / (count - 1), f = lerp(f0, live, s ** 0.92), az = i * 2.4 + R.range(-0.35, 0.35) + b1, L = Rm * Math.sqrt(Math.max(0.03, 1 - ((s - 0.3) / 0.78) ** 2)) * R.range(0.76, 1.14), P = branchPath(axis(f * h), az, L, { rise: lerp(0.05, 0.7, s), sag: lerp(0.42, 0.2, s), tip: 0.34, veer: R.range(-0.3, 0.3) }, 4), rb = r * lerp(0.36, 0.16, s);
    tube(W, P.pts, [1, 0.8, 0.62, 0.42, 0.18].map((q) => q * rb), 5, { wrap: 1, col: () => [0.86, 0.8, 0.76] }); if (snow > 0.1 && s < 0.75) pillow(S, P, 0.1, 0.62, rb * 1.7, rb * 1.5 * Math.min(1, snow), 0.35, R, 3, 4);
    const size = 0.6 * k * R.range(0.88, 1.15); clump(P.at(0.97), size, P.out);
    for (const [t, side] of L > 0.9 * k ? [[0.62, 1], [0.7, -1]] : [[0.5, i % 2 ? 1 : -1]]) { const a = P.at(t * 0.8), b = P.at(t).addScaledVector(P.side, side * L * R.range(0.24, 0.38)).addScaledVector(UP, 0.1 * k); if (L > 0.7 * k) tube(W, [a, a.clone().lerp(b, 0.5).addScaledVector(UP, -0.02), b], [rb * 0.5, rb * 0.36, rb * 0.15], 4, { wrap: 1, col: () => [0.86, 0.8, 0.76] }); clump(b, size * R.range(0.8, 1), P.out.clone().addScaledVector(P.side, side * 0.6).normalize(), 2); }
    if (i < 5) skirt += L / 5;
  }
  if (!dead) for (let i = 0; i < 3; i++) clump(axis(h * (0.86 + i * 0.045)).add(v(R.range(-0.2, 0.2), 0, R.range(-0.2, 0.2))), 0.5 * k, v(R.range(-0.3, 0.3), 0.2, R.range(-0.3, 0.3)));
  return { wood: geom(W), needles: geom(N), snow: geom(S, { color: false, normals: true }), r, top: h, skirt };
}

/** Distant spruce, 8 m tall: drooping sprays hung round a dark core like shingles. Three seeds, three shapes: full, thin and ragged, and one with a bare foot and a broken side. */
export function farTree(seed = 1) {
  const o = bag(), R = rng(seed * 37 + 5), kind = (seed - 1) % 3, T = [9, 10, 8][kind], h = [8, 8.6, 7.3][kind], R0 = [1.4, 1.06, 1.28][kind], hoar = [0.5, 0.38, 0.56][kind], foot = [0.35, 0.5, 1.35][kind], ragged = [0.2, 0.36, 0.34][kind], lop = R() * TAU, c = cell('sprayC'), p = v(), n = v(), bend = (y) => Math.sin((y / h) * 2.4) * 0.12;
  for (let i = 0; i < T; i++) {
    const f = i / (T - 1), y = lerp(foot, h * 0.93, f ** 0.94), r = lerp(R0, 0.2, f ** 0.86), m = f > 0.72 ? 3 : f > 0.3 ? 4 : 5, turn = i * 2.4 + R(), gap = (h / T) * lerp(1.25, 1, f);
    for (let j = 0; j < m; j++) {
      const a = turn + ((j + R.range(-0.25, 0.25)) / m) * TAU, L = r * R.range(1 - ragged, 1 + ragged * 0.7) * (kind === 2 ? 1 + 0.3 * Math.cos(a - lop) : 1), d = v(Math.cos(a), 0, Math.sin(a)), s = v(-d.z, 0, d.x), w = Math.min(L * 1.3, (r * TAU * 1.15) / m) + 0.15 * (1 - f) + 0.03, top = y + gap * R.range(0.5, 0.8), low = y - L * R.range(0.08, 0.42), b = R.range(-0.1, 0.12), row = [];
      for (const [t, e] of [[0, -1], [0, 1], [1, -1], [1, 1]]) { p.set(bend(y), t ? low + e * R.range(-0.07, 0.07) : top, 0).addScaledVector(d, t ? L : L * 0.06).addScaledVector(s, e * w * (t ? 0.5 : 0.3)); n.copy(d).multiplyScalar(0.8).addScaledVector(UP, 0.65).addScaledVector(s, e * 0.4).normalize(); row.push(put(o, p, n, t ? c.u1 : c.u0, e < 0 ? c.v0 : c.v1, [lerp(0.42, 1.08, t) + b, hoar - f * 0.22, t])); }
      o.idx.push(row[0], row[1], row[2], row[1], row[3], row[2]);
    }
  }
  // Core and trunk
  const ring = [0, 1, 2, 3].map((j) => { const d = v(Math.cos(j * TAU / 4), 0, Math.sin(j * TAU / 4)); return [put(o, v(d.x * R0 * 0.11, foot + 0.3, d.z * R0 * 0.11), d, 0, 2, [0.5, 0, 0]), d]; }), tip = put(o, v(bend(h), h, 0), UP, 0, 2, [0.5, 0, 0]), base = put(o, v(0, -0.9, 0), UP, 0, 2, [0.5, 0, 0]); for (let j = 0; j < 4; j++) o.idx.push(tip, ring[(j + 1) % 4][0], ring[j][0], base, ring[j][0], ring[(j + 1) % 4][0]);
  return geom(o);
}

// ---- Small plants ----

/** Dry grass, 8 to 25 cm, straw-coloured, some of it with seed heads. uv.y is the height, for the wind. */
export function tuft(seed) {
  const R = rng(seed * 263 + 9), o = bag(), n = 17 + (seed % 3) * 3, p = v(), nn = v();
  for (let i = 0; i < n; i++) {
    const a = R() * TAU, d = R.range(0.005, 0.045), h = R.range(0.08, 0.17) + (i % 3 ? 0 : 0.07), lean = R.range(0.1, 0.6) * h, az = a + R.range(-0.7, 0.7), w = R.range(0.0018, 0.0034), t = R.range(0.75, 1.2), dir = v(Math.cos(az), 0, Math.sin(az)), s = v(-Math.sin(az + 0.6), 0, Math.cos(az + 0.6)), col = R() < 0.3 ? [0.30 * t, 0.19 * t, 0.085 * t] : [0.47 * t, 0.345 * t, 0.155 * t];
    const at = (u) => p.set(Math.cos(a) * d, h * (u - 0.12 * u * u) - 0.02 * (1 - u), Math.sin(a) * d).addScaledVector(dir, lean * u * u), pt = (u, e, k = 1) => { at(u).addScaledVector(s, e * w * k); nn.copy(dir).multiplyScalar(0.4).addScaledVector(UP, 0.6).addScaledVector(s, e * 0.5).normalize(); const q = lerp(0.45, 1.05, u); return put(o, p, nn, 0, (h * u) / 0.25, col.map((x) => x * q)); };
    const r = [pt(0, -1), pt(0, 1), pt(0.55, -0.8), pt(0.55, 0.8), pt(1, 0)]; o.idx.push(r[0], r[1], r[2], r[2], r[1], r[3], r[2], r[3], r[4]);
    // Seed head: two thin leaves crossed
    if (i % 3 === 0) for (const q of [s, dir]) { const g = [[0.86, 0], [1.0, -1], [1.0, 1], [1.2, 0]].map(([u, e]) => { at(u).addScaledVector(q, e * 0.0065); return put(o, p, nn, 0, (h * u) / 0.25, [0.40 * t, 0.27 * t, 0.12 * t]); }); o.idx.push(g[0], g[2], g[1], g[1], g[2], g[3]); }
  }
  return geom(o);
}

/** A bit of alpine shrub that sticks out of the snow, 15 to 30 cm. Seeds 1, 4, 7 are bare, 2, 5, 8 carry berries, 3, 6, 9 are dwarf pine. */
export function twig(seed) {
  const R = rng(seed * 419 + 21), o = bag(), kind = (seed - 1) % 3, bark = kind === 2 ? [0.17, 0.115, 0.08] : [0.20, 0.095, 0.062], n = v();
  const limb = (a, b, r, c = bark) => { const i = o.pos.length / 3; tube(o, [a, b], [r, r * 0.35], 3, { col: () => c.map((x) => x * R.range(0.85, 1.15)), wrap: 1 }); for (let k = i; k < o.pos.length / 3; k++) o.uv[k * 2 + 1] = Math.max(0, o.pos[k * 3 + 1]) / 0.25; };
  const berry = (p) => { const r = R.range(0.0055, 0.0075), c = [0.52, 0.028, 0.018], id = [[1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1], [0, 1, 0], [0, -1, 0]].map(([x, y, z]) => put(o, v(p.x + x * r, p.y + y * r, p.z + z * r), n.set(x, y + 0.2, z).normalize(), 0, p.y / 0.25, y > 0 ? [0.7, 0.10, 0.06] : c)); for (let k = 0; k < 4; k++) o.idx.push(id[4], id[(k + 1) % 4], id[k], id[5], id[k], id[(k + 1) % 4]); };
  const stems = kind === 2 ? 2 : 3, tips = []; for (let i = 0, a = R() * TAU; i < stems; i++, a += TAU / stems + R.range(-0.5, 0.5)) {
    const d = v(Math.cos(a), 0, Math.sin(a)), h = R.range(0.15, 0.27), l = R.range(0.3, 0.7) * h, A = d.clone().multiplyScalar(0.012).setY(-0.03), M = d.clone().multiplyScalar(l * 0.4).setY(h * 0.55), E = d.clone().multiplyScalar(l).setY(h); limb(A, M, 0.0052); limb(M, E, 0.0036); tips.push([M, E]);
    if (kind < 2) for (let k = 0; k < 3; k++) { const f = R.range(0.15, 0.85), b = (k === 2 ? A.clone().lerp(M, 0.75) : M.clone().lerp(E, f)), e = a + (k % 2 ? 1 : -1) * R.range(0.5, 1.2), q = b.clone().add(v(Math.cos(e) * 0.06, R.range(0.03, 0.075), Math.sin(e) * 0.06).multiplyScalar(R.range(0.6, 1.2))); const id = [0, 1, 2].map((s) => put(o, v(b.x + Math.cos(s * 2.1) * 0.002, b.y, b.z + Math.sin(s * 2.1) * 0.002), n.set(Math.cos(s * 2.1), 0.3, Math.sin(s * 2.1)).normalize(), 0, b.y / 0.25, bark)), t = put(o, q, UP, 0, q.y / 0.25, bark.map((x) => x * 1.5)); for (let s = 0; s < 3; s++) o.idx.push(id[s], id[(s + 1) % 3], t); if (kind === 1 && k < 2 && (k || i < 2)) berry(q); }
  }
  // Dwarf pine: a brush of needles round the end of each shoot
  if (kind === 2) for (const [M, E] of tips) for (let k = 0; k < 40; k++) { const f = R(), b = M.clone().lerp(E, lerp(0.35, 1, f)), ax = E.clone().sub(M).normalize(), a = k * 2.4, d = v(Math.cos(a), R.range(-0.2, 0.4), Math.sin(a)).addScaledVector(ax, lerp(0.5, 1.6, f)).normalize(), s = v().crossVectors(d, UP).normalize(), L = R.range(0.035, 0.06), g = R.range(0.7, 1.35), c = [0.045 * g, 0.085 * g, 0.045 * g], u = b.y / 0.25; n.copy(d).add(UP).normalize(); o.idx.push(put(o, b.clone().addScaledVector(s, -0.0016), n, 0, u, c), put(o, b.clone().addScaledVector(s, 0.0016), n, 0, u, c), put(o, b.addScaledVector(d, L), n, 0, u, c.map((x) => x * 1.7))); }
  return geom(o);
}

// ---- Materials ----

/** Wood, needles and snow of a tree all move together, or the snow would come off its branch. Nothing below 0.8 m moves, so boulders may share the snow. `flutter` is extra for needles. */
const sway = (flutter = 0) => `
  #ifdef USE_INSTANCING
    mat4 natM = modelMatrix * instanceMatrix;
  #else
    mat4 natM = modelMatrix;
  #endif
  vEdge = uv.y; vWP = (natM * vec4(position, 1.)).xyz; vWN = normalize(mat3(natM) * normal);
  #ifdef NAT_SWAY
  { float hgt = max(position.y - .8, 0.); vec2 w = windAt(natM[3].xz + position.xz*.6) * uWind;
    transformed.xz += w * hgt * .006; transformed.y += sin(uTime*1.7 + position.x*2.3 + position.z*1.7) * uWind * min(hgt, 3.) * .0011;
    ${flutter ? `transformed += vec3(sin(uTime*5.3 + position.y*9. + position.x*7.), cos(uTime*4.1 + position.z*8.), sin(uTime*4.7 + position.x*9.)) * ${flutter.toFixed(4)} * uWind * smoothstep(.2, 1.4, length(position.xz)); ` : ''} }
  #endif`;
const wind = { value: 1 }, HEAD = 'varying vec3 vWP; varying vec3 vWN; varying float vEdge;\n';
const natural = (m, key, { flutter, moves, uniforms, vertHead = '', fragHead = '', ...rest }) => { if (moves) m.defines = { ...m.defines, NAT_SWAY: 1 }; return patch(m, { key: 'nat-' + key + !!moves, uniforms: { uTime: shared.uTime, uSun: shared.uSun, uNoise: shared.uNoise, uWind: wind, ...uniforms }, vertHead: `uniform float uWind; ${HEAD}${GLSL_WIND}\n${vertHead}`, vert: { begin_vertex: sway(flutter) }, fragHead: `${HEAD} uniform sampler2D uNoise; uniform vec3 uSun; ${GLSL_BUMP}\n${fragHead}`, ...rest }); };

/** Light on snow: it soaks in and comes out blue a little further round, glows at thin edges against the sun, and glitters close up. */
const snowLight = (share = '1.') => /* glsl */`
#if NUM_DIR_LIGHTS > 0
{ float sK = ${share};
  vec3 sL = directionalLights[0].direction, sC = directionalLights[0].color, sV = normalize(vViewPosition);
  float sh = dot(directLight.color, vec3(1.)) / max(dot(sC, vec3(1.)), 1e-4), nl = dot(normal, sL), dist = length(vViewPosition);
  // Where a face turns away from the sun the shadow map flickers from pixel to pixel, so it is not asked there
  sh = mix(.12, sh, smoothstep(.0, .2, dot(nonPerturbedNormal, sL)));
  float soak = max(0., (nl + .5) / 1.5) - max(0., nl);
  reflectedLight.directDiffuse += sK * sC * soak * mix(.22, .85, sh) * vec3(.42,.60,.92) * diffuseColor.rgb * RECIPROCAL_PI;
  float back = pow(max(dot(-sV, sL), 0.), 4.), rim = pow(1. - clamp(dot(normal, sV), 0., 1.), 2.);
  reflectedLight.directDiffuse += sK * sC * back * rim * mix(.10, 1., sh) * vec3(1.,.84,.66) * .16;
  if (dist < 14. && sh > .05 && sK > .5) {
    vec3 hw = inverseTransformDirection(normalize(sL + sV), viewMatrix), gp = vWP * 300. / exp2(floor(log2(max(dist, .6)) + .5)), id = floor(gp);
    vec3 r = fract(sin(vec3(dot(id, vec3(12.9898,78.233,37.719)), dot(id, vec3(39.346,11.135,83.155)), dot(id, vec3(73.156,52.235,9.151)))) * 43758.5453);
    float dotR = length(fract(gp) - .5 - (r - .5) * .4), s = smoothstep(.9935, .9995, dot(normalize(r - .5), hw)) * smoothstep(.42, .18, dotR);
    reflectedLight.directSpecular += sC * s * sh * max(nl, 0.) * 2.2 * smoothstep(14., 5., dist);
  }
}
#endif`;

/** Fresh snow. With `moves` it sways along with a tree; leave it out for rocks and the ground. */
export function snowMaterial(env, { moves = false } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0xf3f7ff, roughness: 0.82, ...(moves ? { side: THREE.DoubleSide, alphaTest: 0.5, alphaToCoverage: true } : {}) }); if (env) m.envMap = env;
  return natural(m, 'snow', { moves,
    frag: {
      color_fragment: `
        vec3 sw = pow(abs(vWN), vec3(3.)); sw /= sw.x+sw.y+sw.z; vec4 sA = texture2D(uNoise, vWP.xz*.55 + vWP.y*vec2(.23,.31), 1.5), sB = texture2D(uNoise, vWP.zy*1.7, 1.3)*sw.x + texture2D(uNoise, vWP.xz*1.7, 1.3)*sw.y + texture2D(uNoise, vWP.xy*1.7, 1.3)*sw.z;
        diffuseColor.rgb *= .93 + sA.g*.07 + sB.a*.03;
        #ifdef NAT_SWAY
          diffuseColor.a = .5 + vEdge*1.5 - .8*smoothstep(.32,.68, sB.g); if (!gl_FrontFacing) diffuseColor.rgb *= vec3(.40,.50,.66);
        #endif`,
      normal_fragment_maps: `normal = bumpN(-vViewPosition, normal, sA.g*.035 + sB.g*${moves ? '.03' : '.013'});`,
      lights_fragment_end: snowLight(),
    } });
}

/** Mountain rock: grey gneiss in thin tilted beds, cracked, stained by iron, with lichen, frost, and snow on everything that faces up. uv.x is the distance across the beds, uv.y the height above the foot. Sizes are in metres whatever the scale of the instance, and the pattern turns with the rock, so that it follows the beds. */
export function graniteMaterial(env) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94, vertexColors: true }); if (env) m.envMap = env;
  return natural(m, 'granite', {
    vertHead: 'attribute vec3 aLook; varying vec3 vRP; varying vec3 vRN; varying float vBed; varying vec3 vLook;',
    // Every rock takes its own piece of the pattern
    vert: { begin_vertex: sway() + '\n vec3 rS = vec3(length(natM[0].xyz), length(natM[1].xyz), length(natM[2].xyz)), rO = fract(natM[3].xzx*vec3(.137,.171,.053)); /* on a whole cliff the pattern is drawn larger, or one would see it repeat */ vRP = position*(rS.x > 12. ? rS*.36 : rS) + rO*vec3(23.,17.,31.); vRN = normal; vLook = aLook; vBed = uv.x*rS.y + (rO.x + rO.y)*7.;' },
    fragHead: `varying vec3 vRP; varying vec3 vRN; varying float vBed; varying vec3 vLook; vec2 fq, fqx, fqy;
      vec4 rTri(vec3 p, vec3 w, float soft){ return texture2D(uNoise, p.zy, soft)*w.x + texture2D(uNoise, p.xz, soft)*w.y + texture2D(uNoise, p.xy, soft)*w.z; }
      // Stretched along the beds on the sides of the rock, even on top of them
      vec4 rBed(float along, float across, float b, vec3 w, float soft){ return texture2D(uNoise, vec2(vRP.z*along, b*across), soft)*w.x + textureGrad(uNoise, fq*along*2., fqx*along*2.*exp2(soft), fqy*along*2.*exp2(soft))*w.y + texture2D(uNoise, vec2(vRP.x*along + .37, b*across), soft)*w.z; }
      float rLine(float n, float w){ return smoothstep(w, 0., abs(n-.5)); }`,
    frag: {
      color_fragment: `
        // The smooth normal chooses the side the pattern is laid on from, unless the face itself lies along that direction, where it would smear
        vec3 rx = dFdx(vRP), ry = dFdy(vRP), fn = abs(normalize(cross(rx, ry) + 1e-9)), gw = pow(abs(normalize(vRN)), vec3(5.))*smoothstep(.12,.5,fn) + pow(fn, vec3(5.))*.04; gw /= gw.x+gw.y+gw.z; float gD = length(vViewPosition), mass = vLook.x;
        // The plane a face that runs along the beds is painted in
        if (gw.y > .45) { fq = vRP.xz; fqx = rx.xz; fqy = ry.xz; } else if (gw.x > gw.z) { fq = vRP.zy; fqx = rx.zy; fqy = ry.zy; } else { fq = vRP.xy; fqx = rx.xy; fqy = ry.xy; }
        vec4 gM = texture2D(uNoise, vRP.xz*.037 + vRP.y*vec2(.031,.043)), gA = rTri(vRP*.27, gw, 0.), gB = rTri(vRP*1.3, gw, 0.), gC = rTri(vRP*6.7, gw, 0.);
        // On a face that runs along the beds the distance across them does not change, and the pattern would smear
        float side = smoothstep(.25,.62, length(vec2(dFdx(vBed), dFdy(vBed))) / max(length(vec2(length(rx), length(ry))), 1e-6)); vec3 bw = vec3(gw.x, 0., gw.z)/(gw.x+gw.z+1e-4)*side; bw.y = 1.-side;
        float gb = vBed + (gM.g-.5)*.45 + (gA.g-.5)*.10 + (gB.g-.5)*.03;
        // The noise has 256 steps. Close up a single one would tilt the surface enough to show as dashes where the sun only grazes it, so the relief is read blurred there. Further off, relief smaller than a few pixels would sparkle
        float px = length(rx) + length(ry), fine = smoothstep(.012, .003, px), mid = smoothstep(.10, .02, px), soft = smoothstep(14., 4., gD), gR = rTri(vRP*1.3, gw, 2.6*smoothstep(.022, .005, px)).g;
        vec4 b1 = rBed(.055, .21, gb, bw, soft*2.4), b2 = rBed(.24, .93, gb, bw, soft*1.2), b3 = rBed(.24, .93, gb - .022, bw, soft*1.2), b4 = rBed(.24, .93, gb, bw, 3.), jt = rBed(.075, .011, gb + gA.r*2., bw, 0.);
        // Partings between the beds, cracks across them, and a web of fine ones
        float part = max(rLine(b1.g, .022), rLine(b2.g, .035)*smoothstep(.45,.6,gA.r)*mix(.3, 1., fine)) * (.35+.65*side) * (1.-mass*.95), crack = max(rLine(jt.a, .018)*smoothstep(.40,.56,b1.r), rLine(gA.g, .010)*smoothstep(.44,.6,gB.r)), slit = max(part, crack);
        // The broad shapes only count from further off: close up they would show the steps of an 8-bit texture
        float wide = mix(.02, 1., smoothstep(2.5,13.,gD)), gH = (b1.g*.20*(1.-mass) + gA.g*.12*(1.+mass*.5))*wide + mix(b4.g*.05*fine, b2.g*.02, wide)*(1.-mass) + gR*.045*mid*(1.-mass*.55) + gC.g*.0035*fine - slit*mix(.012, .03, max(fine, wide));
        float tone = mix(b1.r*.45 + gA.r*.35 + b2.r*.2, gA.r*.42 + gM.r*.38 + gB.r*.20, mass);
        vec3 gr = mix(vec3(.075,.080,.095), vec3(.255,.243,.228), smoothstep(.30,.66,tone)); gr = mix(gr, vec3(.40,.38,.345), smoothstep(.54,.68,mix(b1.g, gA.b, mass)*.55+gB.r*.45)*.75);
        gr = mix(gr, gr*vec3(1.42,1.02,.62), smoothstep(.47,.64, gM.r*.45+b1.b*.10+gA.g*.45)*.85); gr = mix(gr, vec3(.21,.095,.038), smoothstep(.56,.66, gB.g*.5+b2.r*.5)*smoothstep(.46,.58,gM.g*.5+gA.r*.5)*.65);
        gr *= (.62 + mix(gB.g, gA.g, mass*.6)*.42 + gC.g*.36) * (1. + (gC.a-.5)*.42*smoothstep(9.,2.,gD)); gr = mix(gr, vec3(.60,.58,.55), smoothstep(.66,.80,gC.r)*.30*smoothstep(12.,3.,gD));
        gr *= mix(1., .62, smoothstep(.50,.68, texture2D(uNoise, vec2((vRP.x+vRP.z)*.17 + gB.g*.05, vRP.y*.03)).g)*max(side, mass*(1.-abs(vRN.y)))); gr *= 1.-slit*.72;
        gr *= 1. + (gC.b-.5)*.7*mass*smoothstep(7.,1.5,gD); float li = smoothstep(.57,.63, gB.r*.66+gC.g*.34+vLook.y*.05)*smoothstep(.46,.60,gA.g+vLook.y*.09); gr = mix(gr, vec3(.235,.255,.085)*(.55+gC.g*.9), li*.62); gr = mix(gr, vec3(.40,.42,.38), smoothstep(.60,.66,gB.g*.62+gC.r*.38+vLook.y*.05)*smoothstep(.45,.62,gA.b+vLook.y*.10)*.5);
        // Snow lies on everything that faces up, on the lip of every small bed too, and is blown up against the foot
        float lip = (b3.g-b2.g)*(1.-mass)*side*smoothstep(.36,.62, gA.r*.6+gB.r*.4)*mix(1., .45, smoothstep(8.,40.,gD)), up = normalize(vWN).y, lie = up*1.05 + (gA.g-.5)*.55 + (gB.g-.5)*mix(.62, .36, smoothstep(6.,30.,gD)) - .50 + vLook.z - smoothstep(0., -.35, up)*.5, hold = lie + lip*2.4 + (gC.g-.5)*.22*fine;
        // Beds catch it in steps; on smooth rock it is only a thin, soft-edged drift, and nothing sticks where the rock hangs over
        float drift = .08 + (gA.g-.5)*mix(.6, .30, mass) + (gB.g-.5)*mix(.08, .16, mass) + (gC.g-.5)*mix(.05*fine, .10, mass) - mass*.05 - smoothstep(-.12,-.45,up)*.3 - vEdge; hold = max(hold, drift*3.*(1.-mass));
        float gn = max(smoothstep(0., mix(.05, .16, mass), hold), smoothstep(-.01, .07, drift)*mass), dust = smoothstep(.47,.86, gC.g*.38 + gB.g*.42 + gC.a*.2 + up*.34 + lip*1.6 + dot(vWN, vec3(-.62,.2,.3))*.10) * mix(.5, .3, smoothstep(6.,30.,gD)) * (1.-mass*.72);
        gr = mix(gr, vec3(.78,.84,.92), dust*(1.-gn)); gr = mix(gr, vec3(.87,.92,.985)*(.95+gB.g*.08), gn); gH = mix(gH, gR*.022*mid + gC.g*.0025*fine + b1.g*.05*wide, gn) + smoothstep(0.,.3, lie + (gR-gB.g)*.6 + .06)*.012;
        diffuseColor.rgb *= mix(gr, gr/max(vColor, vec3(.35))*mix(vec3(1.), vColor, .45), gn);`,
      normal_fragment_maps: 'normal = bumpN(-vViewPosition, normal, gH);',
      lights_fragment_end: snowLight('gn'),
    } });
}


/** Sky light without its reflection, which nobody would see on needles and grass but which costs as much as all the rest. */
const DULL = `
#if defined(USE_ENVMAP) && defined(STANDARD) && defined(ENVMAP_TYPE_CUBE_UV)
  iblIrradiance += getIBLIrradiance(geometryNormal);
#endif`;

/** Turns a point of the needle atlas (tone, how soon it turns white, wood, cover) into a colour. `r` is how much rime there is, from below 0 to about 1. */
const NEEDLE = /* glsl */`
vec3 needle(vec4 t, float r, float pine, vec3 tint){
  vec3 c = mix(vec3(.066,.112,.074), vec3(.050,.096,.074), pine)*(t.r*t.r*3.0 + .045); c = mix(c, vec3(.105,.070,.048)*(.35+t.r), t.b)*tint;
  return mix(c, vec3(.80,.87,.96)*(.55+.45*min(1., tint.g)), smoothstep(.98-r, 1.28-r, t.g)*.96);
}`;

/** Everything a tree needs, `stalk` for tufts and twigs, and `rock` for the boulders. `wind.value` (1 = breeze) can be raised in a storm. */
export function treeMaterials(env) {
  const std = (o) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, ...o }); if (env) m.envMap = env; return m; };
  const wood = natural(std({ ...barkTextures(), roughness: 0.96 }), 'wood', { moves: true, frag: {
    // Driven snow sticks to one side of the trunk, above the den
    color_fragment: 'float wN = texture2D(uNoise, vec2(vWP.x - vWP.z, vWP.y*.6)*.9).g, wS = smoothstep(.78,.90, dot(vWN, vec3(.62,.25,-.74))*.5 + wN*.75) * smoothstep(1.1,1.7, vEdge); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.82,.87,.95), wS*.85);',
    normal_fragment_maps: 'normal = normalize(mix(normal, nonPerturbedNormal, wS*.8));',
  } });
  // Green needles, bark and rime are mixed here, so that the frost follows single needles and there can be more of it on the upper side, on the tips and to windward
  const needles = seeThrough(natural(std({ map: needleTexture(), alphaTest: CUT, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.75, envMapIntensity: 0.85 }), 'needles', { moves: true, flutter: 0.0035, vertHead: 'attribute float aRime; varying float vRime;', fragHead: 'varying float vRime;' + NEEDLE,
    vert: { begin_vertex: sway(0.0035) + '\n vRime = aRime;' }, fragReplace: { normal_fragment_begin: FOLIAGE_NORMAL, lights_fragment_maps: DULL, map_fragment: 'vec4 nT = texture2D(map, vMapUv); diffuseColor.a *= nT.a;', color_fragment: `
      float spr = step(vMapUv.y, .4375), nF = texture2D(uNoise, vWP.xz*.43 + vWP.y*vec2(.17,.29)).g*.45 + texture2D(uNoise, vWP.xz*2.3 + vWP.y*vec2(1.3,.7)).g*.55;
      diffuseColor.rgb = needle(nT, vRime + (gl_FrontFacing ? .20 : -.16)*spr + dot(vWN, vec3(-.62,.10,.30))*.20 + (nF-.5)*1.15, step(.75, vMapUv.y), vColor) * mix(1., gl_FrontFacing ? 1. : .62, spr);` },
    frag: { lights_fragment_end: translucency(1.5) } }));
  // Far away the cards hang all round the tree like shingles, over a dark core (uv.y above 1). The rime is worked out per corner, so thousands of them cost no more than plain cones
  const far = natural(std({ map: needleTexture(), alphaTest: CUT, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.9, envMapIntensity: 0.85 }), 'far', { vertHead: 'varying float vRime;', fragHead: 'varying float vRime;' + NEEDLE,
    vert: { begin_vertex: sway() + '\n vRime = color.g + color.b*.36 + dot(vWN, vec3(-.62,.35,.30))*.16 + (sin(natM[3].x*1.7 + position.y*1.9 + position.x*2.3) + sin(natM[3].z*2.3 - position.y*3.1 + position.z*2.9))*.17;' },
    fragReplace: { normal_fragment_begin: FOLIAGE_NORMAL, lights_fragment_maps: DULL, map_fragment: 'vec4 nT = vMapUv.y > 1. ? vec4(.16,.0,.3,1.) : texture2D(map, vMapUv); diffuseColor.a *= nT.a;', color_fragment: 'diffuseColor.rgb = needle(nT, vRime - (gl_FrontFacing ? 0. : .5), 0., vec3(vColor.r));' } });
  // Dry grass and twigs that stick out of the snow. They bend from the foot (uv.y is the height), and old snow clings to the lee side
  const stalk = natural(std({ side: THREE.DoubleSide, roughness: 0.9 }), 'stalk', { fragReplace: { normal_fragment_begin: FOLIAGE_NORMAL, lights_fragment_maps: DULL },
    vert: { begin_vertex: sway() + '\n { vec2 w = windAt(natM[3].xz + position.xz) * uWind; float b = uv.y*uv.y; transformed.xz += (w*.16 + vec2(sin(uTime*4.3 + natM[3].x*7. + position.x*30.), cos(uTime*3.7 + natM[3].z*7.))*.012*uWind)*b; }' },
    frag: { color_fragment: 'float kN = texture2D(uNoise, vWP.xz*3.1 + vWP.y*vec2(5.3,7.1)).g; diffuseColor.rgb = mix(diffuseColor.rgb*(.65+kN*.7), vec3(.84,.90,.98), smoothstep(.62,.74, kN + vWN.y*.10 - vEdge*.14)*.75);', lights_fragment_end: translucency(1.2) } });
  return { wood, needles, snow: snowMaterial(env, { moves: true }), far, stalk, rock: graniteMaterial(env), wind };
}

/** Clear, bluish ice. Shows the sky bent through it instead of the costly real refraction. */
export function iceMaterial(env) {
  const m = new THREE.MeshStandardMaterial({ color: 0xbfe2f2, roughness: 0.08, transparent: true, envMapIntensity: 1.25 }); if (env) m.envMap = env;
  return natural(m, 'ice', {
    frag: { normal_fragment_maps: 'float iN = texture2D(uNoise, vWP.xz*3.1 + vWP.y*vec2(1.1,1.7)).g; normal = bumpN(-vViewPosition, normal, iN*.006);' },
    fragReplace: { opaque_fragment: `
      { vec3 iV = normalize(vViewPosition); float nv = clamp(dot(normal, iV), 0., 1.), edge = pow(1.-nv, 1.7), milk = smoothstep(.45,.75,iN)*nv*nv; vec3 thru = vec3(.55,.70,.85);
        #ifdef ENVMAP_TYPE_CUBE_UV
          thru = textureCubeUV(envMap, envMapRotation * inverseTransformDirection(refract(-iV, normal, .763), viewMatrix), .22).rgb * envMapIntensity;
        #endif
        vec3 body = thru * mix(vec3(.80,.95,1.02), vec3(.42,.70,.90), edge) + totalDiffuse * (.10 + milk*.75), spec = totalSpecular;
        #if NUM_DIR_LIGHTS > 0
          body += directionalLights[0].color * pow(max(dot(-iV, directionalLights[0].direction), 0.), 6.) * vec3(.8,.95,1.) * .22 * (.4 + edge);
        #endif
        float a = clamp(.34 + edge*.60 + milk*.4, 0., .96), s = max(spec.r, max(spec.g, spec.b)); a = max(a, min(1., s*.8)); diffuseColor.a = a; outgoingLight = body + spec / max(a, .3); }
      #include <opaque_fragment>` },
  });
}

// ---- Rocks, drifts and ice ----

// Mountain rock lies in tilted beds and breaks along upright cracks. Every rock here is a pile of convex blocks cut along both, which gives ledges, steps and sharp corners.

/** Cuts a solid, given as flat faces { n, p }, and closes the hole. Keeps the side the plane's normal points away from. */
function cut(F, n, d) {
  const out = [], rim = [];
  for (const f of F) {
    const q = [], P = f.p; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], s = a.dot(n) - d, t = b.dot(n) - d; if (s <= 0) q.push(a); if (s * t < 0) { const c = a.clone().lerp(b, s / (s - t)); q.push(c); rim.push(c); } }
    if (q.length > 2) out.push({ n: f.n, p: q });
  }
  if (rim.length > 2) { const c = rim.reduce((s, p) => s.add(p), v()).divideScalar(rim.length), u = v(n.y, n.z, -n.x).cross(n).normalize(), w = v().crossVectors(n, u), turn = (p) => Math.atan2((p.x - c.x) * w.x + (p.y - c.y) * w.y + (p.z - c.z) * w.z, (p.x - c.x) * u.x + (p.y - c.y) * u.y + (p.z - c.z) * u.z); out.push({ n, p: rim.map((p) => [turn(p), p]).sort((a, b) => a[0] - b[0]).map((q) => q[1]).filter((p, i, l) => p.distanceToSquared(l[(i + 1) % l.length]) > 1e-10) }); }
  return out;
}
const CUBE = [v(1, 0, 0), v(-1, 0, 0), v(0, 1, 0), v(0, -1, 0), v(0, 0, 1), v(0, 0, -1)].map((n) => { const u = v(n.y, n.z, n.x), w = v().crossVectors(n, u); return { n, p: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => v().addScaledVector(n, 2).addScaledVector(u, a * 2).addScaledVector(w, b * 2)) }; });

/** Direction the beds face, and two directions along them. */
const bedding = (tilt, to, turn) => { const B = v(Math.sin(tilt) * Math.cos(to), Math.cos(tilt), Math.sin(tilt) * Math.sin(to)), X = v(Math.cos(turn), 0, Math.sin(turn)); X.addScaledVector(B, -X.dot(B)).normalize(); return { B, X, Z: v().crossVectors(X, B) }; };

/** Collects blocks and turns them into one shape. `bevel` is how much every edge is worn, `chip` how much may break off a corner, `rough` how uneven the faces are, `long` the longest straight edge allowed, `floor` where it is cut off out of sight, `foot` the height that counts as the ground, `most` how many triangles it may have. */
function pile(R, B, { bevel = 0.012, chip = 0.06, rough = 0.02, long = 0.2, floor = -0.12, foot = 0, ao = 0.05, most = 1e9, tight = false } = {}) {
  const blocks = [], sd = R() * 60, wob = (p, f, k) => noise2(p.x * f + p.y * f * 0.7 + sd + k * 13.7, p.z * f - p.y * f * 0.8 + sd + k * 5.3) + noise2(p.y * f * 1.3 + k * 9.1 + sd, (p.x - p.z) * f * 0.9 + sd) - 1;
  const shift = (p) => p.set(p.x + wob(p, 5, 1) * rough + wob(p, 13, 2) * rough * 0.4, p.y + wob(p, 5, 3) * rough * 0.5 + wob(p, 13, 4) * rough * 0.3, p.z + wob(p, 5, 5) * rough + wob(p, 13, 6) * rough * 0.4);
  const inside = (p, m, skip) => { for (const b of blocks) if (b !== skip && b.c.distanceToSquared(p) < b.r2) { let k = true; for (const [n, d] of b.planes) if (n.x * p.x + n.y * p.y + n.z * p.z > d - m) { k = false; break; } if (k) return true; } return false; };
  /** Adds the solid inside a list of planes [normal, distance]. Up to `chips` corners are knocked off, `wear` rounds the edges more or less. */
  const add = (planes, chips = 1, wear = 1) => {
    planes = [...planes, [v(0, -1, 0), -floor]]; let F = CUBE; for (const [n, d] of planes) if ((F = cut(F, n, d)).length < 4) return;
    const c = v(); let k = 0, r2 = 0; for (const f of F) for (const p of f.p) { c.add(p); k++; } c.divideScalar(k); for (const f of F) for (const p of f.p) r2 = Math.max(r2, c.distanceToSquared(p)); blocks.push({ F, planes, c, r2, chips, wear, tone: R.range(0.74, 1.16), warm: R.range(-0.07, 0.07), off: R.range(-1, 1) * 0.02 });
  };
  // Knocks corners off and wears the edges, but only where they can be seen
  const worn = (b) => {
    const key = (p) => Math.round(p.x * 5e3) + ',' + Math.round(p.y * 5e3) + ',' + Math.round(p.z * 5e3), edges = new Map(), corners = new Map(), more = [], q = v(); let F = b.F;
    for (const f of F) f.p.forEach((a, i) => { const e = f.p[(i + 1) % f.p.length], ka = key(a), kb = key(e); if (ka === kb) return; const k = ka < kb ? ka + kb : kb + ka; if (!edges.has(k)) edges.set(k, { a, b: e, n: [] }); edges.get(k).n.push(f.n); if (!corners.has(ka)) corners.set(ka, { p: a, n: v() }); corners.get(ka).n.add(f.n); });
    const seen = (p, n) => p.y > foot && !inside(q.copy(p).addScaledVector(n, bevel), 0, b), big = [], high = [...corners.values()].filter((c) => c.n.normalize().dot(B) > 0.1 && seen(c.p, c.n));
    for (let i = 0; i < b.chips && high.length; i++) { const c = high.splice(Math.floor(R() * high.length), 1)[0], n = c.n.add(v(R.range(-0.5, 0.5), R.range(-0.5, 0.2), R.range(-0.5, 0.5))).normalize(); big.push([n, c.p.dot(n) - R() ** 1.6 * chip - bevel]); }
    for (const e of edges.values()) if (e.n.length === 2 && e.n[0].dot(e.n[1]) < 0.86 && e.a.distanceTo(e.b) > bevel * 5) { const n = e.n[0].clone().add(e.n[1]).add(v(R.range(-0.35, 0.35), R.range(-0.35, 0.35), R.range(-0.35, 0.35))).normalize(); if ([0.1, 0.5, 0.9].some((t) => seen(e.a.clone().lerp(e.b, t), n))) more.push([n, Math.max(e.a.dot(n), e.b.dot(n)) - bevel * b.wear * R.range(0.35, 1.6)]); }
    b.big = big.filter(([n, d]) => { const G = cut(F, n, d); return G.length > 3 && (F = G); }); for (const [n, d] of more) { const G = cut(F, n, d); if (G.length > 3) F = G; } b.W = F;
  };
  // Once all the blocks are there. From then on the missing corners count, so that no snow is laid over them
  let done = false; const wearAll = () => { if (done) return; done = true; blocks.forEach(worn); for (const b of blocks) b.planes.push(...b.big); };
  /** Height of the rock at a point seen from above, or -9 beside it. */
  const top = (x, z) => { wearAll(); let h = -9; for (const { planes, c, r2 } of blocks) { if ((x - c.x) ** 2 + (z - c.z) ** 2 > r2) continue; let lo = -9, hi = 9; for (const [n, d] of planes) { const r = d - n.x * x - n.z * z; if (n.y > 1e-4) hi = Math.min(hi, r / n.y); else if (n.y < -1e-4) lo = Math.max(lo, r / n.y); else if (r < 0) hi = -9; } if (hi > lo) h = Math.max(h, hi); } return h; };
  const build = () => {
    const pos = [], nor = [], uv = [], col = [], idx = [], q = v(), n = v(), t = v();
    const mesh = (b, long) => {
      const P = [], ids = new Map(), at = (p) => { const k = Math.round(p.x * 4e3) + ',' + Math.round(p.y * 4e3) + ',' + Math.round(p.z * 4e3); if (!ids.has(k)) { ids.set(k, P.length); P.push(p); } return ids.get(k); }; let T = [];
      for (const { p } of b.W) { const r = p.map(at).filter((a, i, l) => a !== l[(i + 1) % l.length]); if (r.length < 3) continue; const c = p.reduce((s, a) => s.add(a), v()).divideScalar(p.length), wide = Math.min(...p.map((a) => a.distanceTo(c))); if (r.length > 4 && wide > long * 0.3) { const m = at(c); r.forEach((a, i) => T.push([m, a, r[(i + 1) % r.length]])); } else for (let i = 1; i < r.length - 1; i++) T.push([r[0], r[i], r[i + 1]]); }
      // Long edges are halved, so that they can be bent out of their straight line
      for (let pass = 0; pass < 3; pass++) { const mid = new Map(), half = (a, c) => { if (P[a].distanceTo(P[c]) < long) return -1; const k = a < c ? a * 1e4 + c : c * 1e4 + a; if (!mid.has(k)) { mid.set(k, P.length); P.push(P[a].clone().lerp(P[c], 0.5)); } return mid.get(k); }, N = []; for (let [a, c, d] of T) { let x = half(a, c), y = half(c, d), z = half(d, a); const k = (x >= 0) + (y >= 0) + (z >= 0); if (!k) { N.push([a, c, d]); continue; } while (k === 3 ? false : k === 1 ? x < 0 : z >= 0) [a, c, d, x, y, z] = [c, d, a, y, z, x]; if (k === 3) N.push([a, x, z], [x, c, y], [z, y, d], [x, y, z]); else if (k === 1) N.push([a, x, d], [x, c, d]); else N.push([x, c, y], [a, x, y], [a, y, d]); } if (!mid.size) break; T = N; }
      // Whatever is buried in other blocks or in the ground is never seen
      const hid = P.map((p) => inside(p, 0.004, b)); T = T.filter(([a, c, d]) => !(hid[a] && hid[c] && hid[d] && inside(q.copy(P[a]).add(P[c]).add(P[d]).divideScalar(3), 0.004, b) && !(tight && [[a, c], [c, d], [d, a]].some(([e, f]) => [0.25, 0.5, 0.75].some((k) => !inside(q.copy(P[e]).lerp(P[f], k), 0.004, b))))) && Math.max(P[a].y, P[c].y, P[d].y) > floor + 0.012); return { b, P, T };
    };
    // A rock that comes out too heavy is made again with longer edges
    wearAll(); let all; for (let k = 0, l = long; k < 6; k++, l *= 1.16) { all = blocks.map((b) => mesh(b, l)); if (all.reduce((s, m) => s + m.T.length, 0) <= most) break; }
    for (const { b, P, T } of all) {
      const G = P.map((p) => shift(p.clone())), N = P.map(() => v()), used = new Map(); for (const [a, c, d] of T) { n.subVectors(G[c], G[a]).cross(t.subVectors(G[d], G[a])); N[a].add(n); N[c].add(n); N[d].add(n); }
      const vert = (i) => {
        if (used.has(i)) return used.get(i); const p = G[i], m = N[i].normalize(); let dark = 0;
        // Corners and cracks see less of the sky
        t.set(m.y, m.z, m.x).cross(m).normalize(); const w = v().crossVectors(m, t); for (const [a, c, k] of [[0, 0, 1], [1, 0, 0.7], [-1, 0, 0.7], [0, 1, 0.7], [0, -1, 0.7]]) for (const d of [ao, ao * 2.8]) if (inside(q.copy(p).addScaledVector(m, k * d).addScaledVector(t, a * d * 0.7).addScaledVector(w, c * d * 0.7), 0, null)) dark++;
        const l = b.tone * (1 - dark * 0.09) * lerp(0.62, 1, smooth(foot - 0.02, foot + 0.12, p.y)) * lerp(0.72, 1, smooth(-0.9, 0.1, m.y)); pos.push(p.x, p.y, p.z); nor.push(m.x, m.y, m.z); uv.push(p.dot(B) + b.off, p.y - foot); col.push(l * (1 + b.warm), l, l * (1 - b.warm)); used.set(i, pos.length / 3 - 1); return pos.length / 3 - 1;
      };
      for (const f of T) idx.push(vert(f[0]), vert(f[1]), vert(f[2]));
    }
    return stony({ pos, nor, uv, col, idx, look: [] });
  };
  return { add, top, build, blocks };
}

/** Soft snow on a level place: thick in the middle, thin and ragged where the rock falls away, banked up against anything that rises. `shape(s, r, h)` may set its height instead, s running from 0 in the middle to 1 at the edge. Returns how far it reaches on average. */
function pad(o, top, cx, cz, R, thick, { reach = 0.6, sides = 20, rings = [0.34, 0.6, 0.8, 0.93, 1], level = 0.3, drop = 0.03, shape } = {}) {
  const y0 = top(cx, cz), sd = R() * 50, z = v(0, 1, 0), dir = Array.from({ length: sides }, (_, i) => [Math.cos((i / sides) * TAU), Math.sin((i / sides) * TAU)]), raw = dir.map(([c, s]) => { let r = 0.015, y = y0; for (; r < reach; r += 0.015) { const h = top(cx + c * (r + 0.015), cz + s * (r + 0.015)); if (y - h > drop || h - y > drop * 1.2) break; y = h; } return r; });
  let edge = raw.map((r, i) => r * (0.94 + 0.16 * noise2(i * 0.8 + sd, 3))); for (let k = 0; k < 2; k++) edge = edge.map((r, i) => Math.min(raw[i] + 0.025, (edge[(i + sides - 1) % sides] + r * 2 + edge[(i + 1) % sides]) / 4));
  const c0 = put(o, v(cx, shape ? shape(0, 0, y0) : y0 + thick, cz), z, 0, 1), q = v(); let prev = null;
  rings.forEach((s, j) => {
    const last = j === rings.length - 1, row = dir.map(([c, d], i) => {
      const r = edge[i] * s, b = Math.min(r, raw[i] - 0.005), h = top(cx + c * b, cz + d * b), over = Math.max(0, r - raw[i]);
      const y = last ? h - 0.008 - over * 0.8 : shape ? shape(s, r, h) : Math.max(lerp(h, y0, level * (1 - s ** 4)) + thick * (1 - s ** 2.6) ** 0.75 * (0.72 + 0.56 * noise2(cx * 9 + c * r * 7 + sd, cz * 9 + d * r * 7 + sd)), h + thick * 0.25 * (1 - s)) - over * 0.4; return put(o, q.set(cx + c * r, y, cz + d * r), z, r, last ? 0.12 : 1);
    });
    row.push(row[0]); if (prev) sew(o, row, prev); else for (let i = 0; i < sides; i++) o.idx.push(c0, row[i + 1], row[i]); prev = row;
  });
  return edge.reduce((s, r) => s + r, 0) / sides;
}

/** The best places for snow to lie: level spots with room around them, far enough from each other. */
function shelves(top, [x0, x1, z0, z1], count, { least = 0.05, low = 0.05, taken = [] } = {}) {
  const e = 0.025, nx = Math.ceil((x1 - x0) / e), nz = Math.ceil((z1 - z0) / e), H = new Float32Array(nx * nz), at = (i, j) => (i < 0 || j < 0 || i >= nx || j >= nz ? -9 : H[j * nx + i]), found = []; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) H[j * nx + i] = top(x0 + i * e, z0 + j * e);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const h = at(i, j); if (h < low) continue; let sum = 0, min = 9; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { let k = 1; for (let y = h; k < 9; k++) { const g = at(i + a * k, j + b * k); if (Math.abs(g - y) > 0.018) break; y = g; } const r = (k - 0.5) * e * Math.hypot(a, b); sum += r; min = Math.min(min, r); } if (min >= least * 0.6 && sum / 8 >= least) found.push({ x: x0 + i * e, z: z0 + j * e, r: sum / 8, m: min * 2 + sum / 8 }); }
  found.sort((a, b) => b.m - a.m); const out = []; for (const f of found) { if (out.length >= count) break; if ([...taken, ...out].every((g) => Math.hypot(g.x - f.x, g.z - f.z) > Math.max(g.r, f.r) * 1.15)) out.push(f); } return out;
}

/** Planes round the point c that shut in a stretch of rock: four walls along the cracks at the distances r (+X, +Z, -X, -Z), and some of the corners between them cut off, but no nearer than `keep`. They run through every bed, so the faces line up. */
function walls(R, { B, X, Z }, c, r, { skew = 0.2, lean = [-0.08, 0.2], lost = 0.7, keep = 0 } = {}) {
  const wall = (a, d) => { const n = v().addScaledVector(X, Math.cos(a)).addScaledVector(Z, Math.sin(a)).addScaledVector(B, R.range(...lean)).normalize(); return [n, d + n.dot(c)]; }, w = r.map((d, k) => wall((k / 4) * TAU + R.range(-skew, skew), d));
  for (let k = 0; k < 4; k++) if (R() < lost) { const p = r[k], q = r[(k + 1) % 4], a = Math.atan2(k % 2 ? p : q, k % 2 ? q : p); w.push(wall((k / 4) * TAU + (k % 2 ? TAU / 4 - a : a) + R.range(-0.35, 0.35), Math.max(keep, Math.hypot(p, q) - Math.min(p, q) * R.range(0.2, 0.75)))); } return w;
}
/** Stacks beds between the heights in `lows` inside shared walls. None begins above `end`. Each bed stands out or back a little; thin ones have weathered back. Upright cracks split some of them in two (`split` is how likely), and at the top one half may then lie lower. */
function stack(P, R, { B, X, Z }, c, w, lows, { cap = [], end = 9, out = 0.02, thin = 0.05, split = 0.6, wide = 0.2, chips = 2 } = {}) {
  for (let j = 0; j + 1 < lows.length && lows[j] < end; j++) {
    const y0 = lows[j], y1 = lows[j + 1], soft = y1 - y0 < thin, base = [[B.clone().negate(), -y0 + 0.004], ...cap], side = () => w.map(([n, d]) => [n, d - (soft ? R.range(0.6, 2) : R() < 0.18 ? R.range(1.5, 3) : R.range(-0.7, 1)) * out]);
    if (soft || R() > split) { P.add([[B, y1], ...base, ...side()], soft ? 0 : chips, soft ? 0.5 : 1); continue; }
    const n = (R() < 0.6 ? X : Z).clone().addScaledVector(R() < 0.5 ? X : Z, R.range(-0.3, 0.3)).addScaledVector(B, R.range(-0.12, 0.12)).normalize(), d = n.dot(c) + R.range(-1, 1) * wide; P.add([[B, y1], ...base, ...side(), [n, d - 0.003]], chips); P.add([[B, y1 - (R() < 0.55 && (j + 2 >= lows.length || y1 >= end) ? R.range(0.1, 0.45) * (y1 - y0) : 0)], ...base, ...side(), [n.clone().negate(), -d - 0.003]], chips);
  }
}

/** Broken block of mountain rock about 1 m across, lying in tilted beds, with a shoulder on one side and snow on top and on its steps. `stand` is the height of the snow in the middle, `flat` how far out it stays level. */
export function boulder(seed) {
  let P, o, stand, flat, reach, R;
  // Tried again with other numbers if the top came out too small to stand on
  for (let t = 0; t < 12; t++) {
    R = rng(seed * 4421 + 3 + t * 131); const K = bedding(R.range(0.16, 0.34), R() * TAU, R() * TAU), T = R.range(0.54, 0.6), m = v(0, 0.28, 0), cap = [[v(R.range(-0.06, 0.06), 1, R.range(-0.06, 0.06)).normalize(), T]]; P = pile(R, K.B, { bevel: 0.0085, chip: 0.12, rough: 0.03, long: 0.26, floor: -0.14, most: 1420 });
    // The top is worn level across the beds. On one side a step is left, about half as high
    const lows = [-0.8]; for (let y = R.range(0.08, 0.2); y < 0.62; y += R() < 0.3 ? R.range(0.028, 0.045) : R.range(0.12, 0.3)) lows.push(y); stack(P, R, K, m, walls(R, K, m, [0, 1, 2, 3].map(() => R.range(0.44, 0.49))), [...lows, 0.95], { cap, out: 0.013, split: 0.8, wide: 0.26 });
    const a = R() * TAU, h = R.range(0.2, 0.36), c = v(Math.cos(a) * 0.3, 0.1, Math.sin(a) * 0.3); stack(P, R, K, c, walls(R, K, c, [0, 1, 2, 3].map(() => R.range(0.24, 0.34))), [-0.8, h * R.range(0.3, 0.6), h], { out: 0.013, split: 0.4 });
    const S = 26; o = bag(); reach = pad(o, P.top, 0, 0, R, R.range(0.065, 0.085), { reach: 0.55, sides: S, level: 1, drop: 0.03 }); stand = o.pos[1]; flat = 0; for (let i = 0; i < S; i++) { let r = 0; for (let j = 0; j < 4; j++) { const k = (1 + j * S + i) * 3; if (Math.abs(o.pos[k + 1] - stand) < 0.045) r = Math.hypot(o.pos[k], o.pos[k + 2]); } flat += r / S; }
    if (flat > 0.32 && stand > 0.6 && stand < 0.72) break;
  }
  for (const s of shelves(P.top, [-0.7, 0.7, -0.7, 0.7], 2, { least: 0.05, low: 0.08, taken: [{ x: 0, z: 0, r: reach * 0.95 }] })) pad(o, P.top, s.x, s.z, R, 0.03 + s.r * 0.2, { reach: s.r * 2.4, sides: 10, rings: [0.5, 0.84, 1] });
  return { rock: P.build(), snow: geom(o, { color: false, normals: true }), stand, flat };
}

/** An outcrop that breaks out of a slope, 1 wide, 0.55 high and 0.5 deep: upright ribs of rock side by side, highest at the back toward one side, with steps in front (+z). Its foot goes down to -0.35, so it can stand on steep ground. */
export function crag(seed) {
  const R = rng(seed * 2099 + 17), s = R() < 0.5 ? -1 : 1, K = bedding(R.range(0.2, 0.42), Math.PI / 2 + s * R.range(0.4, 2.2), R.range(-0.25, 0.25)), P = pile(R, K.B, { bevel: 0.0055, chip: 0.05, rough: 0.024, long: 0.23, floor: -0.36, foot: -0.22, ao: 0.03, most: 3050 }), lows = [-0.9]; for (let y = R.range(-0.06, 0.03); y < 0.95; y += R() < 0.3 ? R.range(0.014, 0.026) : R.range(0.05, 0.17)) lows.push(y);
  // The same beds run through all the ribs. Each rib ends in a slanting break
  const rib = (x, z, rx, rz, top, slant, o) => { const c = v(x, 0.1, z), a = R() * TAU, n = v(Math.cos(a) * slant, 1, Math.abs(Math.sin(a)) * slant).normalize(), q = v(x, top, z); stack(P, R, K, c, walls(R, K, c, [rx, rz, rx, rz], { skew: 0.3, lean: [-0.03, 0.14], lost: 0.6 }), lows, { cap: [[n, n.dot(q)]], end: q.dot(K.B) - 0.04, thin: 0.03, out: 0.008, chips: 1, split: 0.25, wide: rx * 0.6, ...o }); };
  const at = s * R.range(0.08, 0.24), high = R.range(0.5, 0.55); rib(at, -0.08, R.range(0.13, 0.18), 0.15, high, R.range(0.3, 0.8));
  for (let k = 0, x = -0.4; k < 5; k++, x += R.range(0.17, 0.23)) { const d = Math.abs(x - at); rib(x, R.range(-0.1, 0.03), R.range(0.1, 0.15), R.range(0.13, 0.18), Math.max(0.1, high * (0.9 - d * R.range(0.8, 1.5)) * R.range(0.8, 1.05)), R.range(0.2, 0.8)); }
  for (let k = 0, x = R.range(-0.32, -0.2); k < 3; k++, x += R.range(0.22, 0.3)) rib(x, R.range(0.1, 0.16), R.range(0.13, 0.2), 0.11, high * R.range(0.12, 0.45), 0.3, { split: 0.5, wide: 0.1 });
  const o = bag(); for (const q of shelves(P.top, [-0.7, 0.7, -0.45, 0.45], 7, { least: 0.04, low: 0.02 })) pad(o, P.top, q.x, q.z, R, 0.014 + q.r * 0.16, { reach: q.r * 2.2, sides: 10, rings: [0.45, 0.8, 1], drop: 0.02 });
  const rock = P.build(), p = rock.attributes.position; let peak = -9; for (let i = 0; i < p.count; i++) peak = Math.max(peak, p.getY(i)); return { rock, snow: geom(o, { color: false, normals: true }), top: peak };
}

/** A step to climb on: 1 wide, 0.8 deep, from -0.6 up to a level top of snow at 0. The sides are broken. */
export function ledge(seed) {
  const R = rng(seed * 1543 + 7), K = bedding(R.range(0.07, 0.16), R() * TAU, R.range(-0.06, 0.06)), P = pile(R, K.B, { bevel: 0.011, chip: 0.05, rough: 0.024, long: 0.3, floor: -0.6, foot: -0.6, most: 690 }), c = v(0, -0.05, 0), w = walls(R, K, c, [0.5, 0.445, 0.5, 0.445], { skew: 0.05, lean: [-0.03, 0.1], lost: 0.9, keep: 0.455 }), a = -R.range(0.14, 0.2), b = a - R.range(0.03, 0.17);
  // Only the beds below the top one stand out and back: the top has to be wide enough for a cat all the way round
  const cap = [[UP, -0.034]]; stack(P, R, K, c, w, [-0.95, b, a], { cap, out: 0.022, split: 0.6, chips: 1 }); stack(P, R, K, c, w, [a, 0.2], { cap, out: 0.004, split: 0, chips: 0 });
  const o = bag(), sd = R() * 40; pad(o, P.top, 0, 0, R, 0.03, { reach: 0.62, sides: 26, rings: [0.45, 0.76, 0.93, 1], shape: (s, r, h) => Math.max(h + 0.004, -0.014 * noise2(r * 6 + sd, s * 3 + sd) * Math.min(1, r * 9) - 0.02 * smooth(0.38, 0.52, r)) });
  return { rock: P.build(), snow: geom(o, { color: false, normals: true }) };
}

/** A handful of sharp stones and chips, half sunk in the snow, 1 across. */
export function stones(seed) {
  const R = rng(seed * 877 + 3), pos = [], uv = [], col = []; for (let i = 0; i < 9; i++) {
    const s = i < 2 ? R.range(0.13, 0.19) : R.range(0.035, 0.09), a = R() * TAU, d = i < 2 ? R.range(0, 0.2) : 0.1 + 0.38 * Math.sqrt(R()), c = v(Math.cos(a) * d, s * R.range(-0.1, 0.25), Math.sin(a) * d), { B, X, Z } = bedding(R.range(0, 0.7), R() * TAU, R() * TAU); let F = CUBE;
    for (const [n, r] of [[B, 0.5], [B.clone().negate(), 0.5], [X, 0.95], [X.clone().negate(), 0.95], [Z, 0.7], [Z.clone().negate(), 0.7]]) F = cut(F, n.clone().add(v(R.range(-0.3, 0.3), R.range(-0.3, 0.3), R.range(-0.3, 0.3))).normalize(), r * s * R.range(0.75, 1.1)); for (let k = 0; k < 3; k++) F = cut(F, v(R.range(-1, 1), R.range(-0.2, 1), R.range(-1, 1)).normalize(), s * R.range(0.62, 0.85));
    const l = R.range(0.75, 1.1); for (const { p } of F) for (let k = 1; k < p.length - 1; k++) { const t = [p[0], p[k], p[k + 1]]; if (Math.max(...t.map((q) => q.y + c.y)) < -0.02) continue; for (const q of t) { pos.push(q.x + c.x, q.y + c.y, q.z + c.z); uv.push(q.dot(B) + i * 0.3, (q.y + c.y) * 1.5 + 0.17); const m = l * lerp(0.55, 1, smooth(-0.03, 0.06, q.y + c.y)); col.push(m, m, m); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aLook', new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3)); g.computeVertexNormals(); return g;
}

// ---- Other kinds of rock ----

// Besides beds there is rock that broke in one piece and was then rounded, scraped, split or tipped over. All of it is made 1 across, with the ground at y = 0.
// Each shape is { rock, snow, layers }. `layers` lists stretches of triangles in the rock that hang free above the ground, as [first, count]; everything else stands on it.

/** Points and triangles of a ball. */
const BALLS = [], ballOf = (n) => (BALLS[n] ||= (() => { const g = new THREE.IcosahedronGeometry(1, n).attributes.position, ids = new Map(), P = [], T = []; for (let i = 0; i < g.count; i++) { const p = v(g.getX(i), g.getY(i), g.getZ(i)), k = [p.x, p.y, p.z].map((q) => Math.round(q * 1e4)).join(); if (!ids.has(k)) { ids.set(k, P.length); P.push(p); } T.push(ids.get(k)); } return { P, T }; })());
/** Smooth lumps, from -1 to 1. */
const lump = (p, f, sd) => noise2(p.x * f + p.y * f * 0.7 + sd + 40, p.z * f - p.y * f * 0.8 + sd + 40) + noise2(p.y * f * 1.3 + sd * 1.7 + 40, (p.x - p.z) * f * 0.9 + sd + 40) - 1;
const heap = () => ({ ...bag(), look: [], layers: [] });
/** Turns a heap into geometry with everything the granite material wants to know. */
const stony = (o) => { const g = geom(o); g.setAttribute('aLook', new THREE.Float32BufferAttribute(o.look.length ? o.look : new Float32Array(o.pos.length), 3)); return g; };
/** Adds a mesh to a heap. `look` is how massive (0 bedded, 1 all of a piece), how much lichen and how much snow it carries, the last two from -1 to 1. */
function lay(o, P, T, { B = UP, foot = 0, look = [0, 0, 0], tone = 1, warm = 0, normals, shade } = {}) {
  const n = v(), t = v(), N = normals || P.map(() => v()), at = o.pos.length / 3; if (!normals) { for (let i = 0; i < T.length; i += 3) { const [a, b, c] = [T[i], T[i + 1], T[i + 2]]; n.subVectors(P[b], P[a]).cross(t.subVectors(P[c], P[a])); N[a].add(n); N[b].add(n); N[c].add(n); } N.forEach((q) => q.normalize()); }
  P.forEach((p, i) => { const m = N[i], l = tone * lerp(0.6, 1, smooth(foot - 0.02, foot + 0.13, p.y)) * lerp(0.62, 1, smooth(-0.9, 0.15, m.y)) * (shade ? shade(p, m) : 1); put(o, p, m, p.dot(B), p.y - foot, [l * (1 + warm), l, l * (1 - warm)]); o.look.push(...look); }); for (const i of T) o.idx.push(at + i); return N;
}
/** A solid shut in by planes [normal, distance], with all its edges rounded off: the higher `sharp`, the less. `c` is a point well inside, `axes` its rough proportions, so that the triangles come out even. */
function pebble(planes, { c = v(0, 0.2, 0), axes = [1, 1, 1], sharp = 9, n = 7, rough = 0.03, sd = 0, floor = -0.12 } = {}) {
  const { P, T } = ballOf(n), D = planes.map(([m, d]) => [m, 1 / Math.max(0.01, d - m.dot(c))]), q = v(); const out = P.map((p) => { q.set(p.x * axes[0], p.y * axes[1], p.z * axes[2]).normalize(); let s = 0; for (const [m, k] of D) { const a = m.dot(q) * k; if (a > 0) s += a ** sharp; } const r = s ** (-1 / sharp), w = v().copy(c).addScaledVector(q, r); return w.addScaledVector(q, (lump(w, 3.1, sd) * 1 + lump(w, 8.3, sd + 9) * 0.32) * rough); });
  const keep = [], used = new Map(), Q = [], id = (i) => { if (!used.has(i)) { used.set(i, Q.length); Q.push(out[i]); } return used.get(i); }; for (let i = 0; i < T.length; i += 3) if (Math.max(out[T[i]].y, out[T[i + 1]].y, out[T[i + 2]].y) > floor) keep.push(id(T[i]), id(T[i + 1]), id(T[i + 2])); return { P: Q, T: keep };
}
/** Planes that touch an egg with half axes a: `n` of them, evenly spread but not quite, some of them cutting deeper. */
const egg = (R, a, n, c, { from = 0.86, to = 1.02 } = {}) => Array.from({ length: n }, (_, i) => { const y = 1 - ((i + 0.5) / n) * 2, r = Math.sqrt(1 - y * y), t = i * 2.4 + R.range(-0.5, 0.5), m = v(Math.cos(t) * r, y + R.range(-0.16, 0.16), Math.sin(t) * r).normalize(); return [m, Math.hypot(m.x * a[0], m.y * a[1], m.z * a[2]) * R.range(from, to) + m.dot(c)]; });
/** Snow on a smooth rock: its own upper side once more, a little higher. At the edge it dips into the rock, so it ends in a clean line. */
function mantle(S, P, T, N, { thick = 0.05, from = 0.62, full = 0.9, sd = 0, patch = 0 } = {}) {
  const ids = new Map(), at = (i) => { if (!ids.has(i)) { const p = P[i], w = noise2(p.x * 3.4 + sd + 9, p.z * 3.4 + sd + 9), k = smooth(from, full, N[i].y) * (patch ? smooth(patch - 0.12, patch + 0.12, w) : 1), h = thick * (k * 1.3 - 0.3) * (0.65 + 0.7 * w); ids.set(i, put(S, v(p.x + N[i].x * h * 0.35, p.y + h, p.z + N[i].z * h * 0.35), UP, 0, h > 0 ? 1 : 0.16)); } return ids.get(i); };
  for (let i = 0; i < T.length; i += 3) if (Math.max(N[T[i]].y, N[T[i + 1]].y, N[T[i + 2]].y) > from) S.idx.push(at(T[i]), at(T[i + 1]), at(T[i + 2]));
}
const snowy = (S) => geom(S, { color: false, normals: true });
/** Points, triangles and normals of a finished rock, to lay snow on. */
const parts = (g) => { const p = g.attributes.position, m = g.attributes.normal, P = [], N = []; for (let i = 0; i < p.count; i++) { P.push(v().fromBufferAttribute(p, i)); N.push(v().fromBufferAttribute(m, i)); } return { P, N, T: g.index.array }; };

/** A boulder that a glacier carried here: one smooth lump without beds, lichen all over it. `fine` is for big ones. With `flat` its top is broad and level, `stand` high, and a cat can jump from it. */
export function erratic(seed, { fine = 6, flat = false } = {}) {
  let best = null; for (let t = 0; t < (flat ? 10 : 1); t++) {
    const R = rng(seed * 3163 + 11 + t * 97), o = heap(), S = bag(), a = flat ? [R.range(0.5, 0.56), 0.42, R.range(0.46, 0.52)] : [0.5, R.range(0.3, 0.42), R.range(0.36, 0.48)], c = v(0, flat ? 0.24 : R.range(0.16, 0.24), 0), sd = R() * 60, planes = egg(R, a, flat ? 13 : 12, c), sharp = flat ? 15 : R.range(7, 12);
    // One side was once broken off, and is flatter than the rest
    const s = R() * TAU; planes.push([v(Math.cos(s), R.range(-0.15, 0.35), Math.sin(s)).normalize(), a[2] * R.range(0.66, 0.8) + c.y * 0.1]); if (flat) for (const [m, w] of [[v(R.range(-0.03, 0.03), 1, R.range(-0.03, 0.03)).normalize(), 0.61], [v(1, 0.12, 0.2).normalize(), 0.5], [v(-1, 0.1, -0.1).normalize(), 0.5], [v(0.1, 0.12, 1).normalize(), 0.47], [v(-0.1, 0.1, -1).normalize(), 0.47]]) planes.push([m, w]);
    const { P, T } = pebble(flat ? planes.filter(([m], i) => i > 12 || m.y < 0.55) : planes, { c, axes: a, sharp, n: fine, rough: flat ? 0.02 : 0.034, sd, floor: -0.14 }), N = lay(o, P, T, { look: [1, R.range(0.1, 0.7), R.range(-0.2, 0.05)], tone: R.range(0.9, 1.08), warm: R.range(-0.02, 0.04) }); mantle(S, P, T, N, { thick: flat ? 0.075 : R.range(0.05, 0.085), from: flat ? 0.75 : R.range(0.62, 0.74), full: 0.95, sd });
    const g = { rock: stony(o), snow: snowy(S), layers: [] }; if (!flat) return g;
    let h = 0; const near = []; for (let i = 0; i < S.pos.length; i += 3) { const r = Math.hypot(S.pos[i], S.pos[i + 2]); near.push([r, S.pos[i + 1]]); if (r < 0.14) h = Math.max(h, S.pos[i + 1]); } g.stand = h; g.flat = Math.min(0.5, ...near.filter(([, y]) => y < h - 0.05).map(([r]) => r)); if (!best || g.flat > best.flat) best = g; if (g.flat > 0.32) break;
  }
  return best;
}

/** Blades of rock, standing on edge and leaning one way, about as high as they are long. `blades` is how many. Only their little steps hold snow. */
export function fin(seed, { blades } = {}) {
  const R = rng(seed * 5077 + 3), k = blades ?? 1 + Math.floor(R() * 3), t = R.range(0.14, 0.46), N = v(Math.cos(t), Math.sin(t), 0), U = v(-Math.sin(t), Math.cos(t), 0), Z = v(0, 0, 1), P = pile(R, N, { bevel: 0.0045, chip: 0.05, rough: 0.02, long: 0.2, floor: -0.36, foot: -0.12, ao: 0.03, most: 700 + k * 560 });
  const blade = (x, z, h, T, L) => {
    // Every blade is broken across into two to four pieces, highest at one of them and lower to both sides
    const n = L > 0.4 ? 3 + (R() < 0.4 ? 1 : 0) : 2, top = Math.floor(R() * n), tp = R.range(0.03, 0.075); let z0 = z - L / 2; for (let i = 0; i < n; i++) {
      const d = Math.abs(i - top), w = (L / n) * (d ? R.range(0.65, 1.1) : R.range(1.25, 1.6)), H = h * (d ? R.range(0.62, 0.9) ** d : 1), c = v(x, 0, z0 + w / 2), face = (s) => { const m = N.clone().multiplyScalar(s).addScaledVector(U, tp * R.range(0.7, 1.4)).addScaledVector(Z, R.range(-0.04, 0.04)).normalize(); return [m, m.dot(c) + T * R.range(0.42, 0.56)]; };
      const end = (s, outer) => { const m = Z.clone().multiplyScalar(s).addScaledVector(U, outer ? R.range(0.2, 0.52) : R.range(-0.02, 0.05)).addScaledVector(N, R.range(-0.1, 0.1)).normalize(); return [m, m.dot(c) + w / 2 + (outer ? 0 : 0.004)]; }, slope = (i < top ? -1 : i > top ? 1 : R() < 0.5 ? -1 : 1) * R.range(0.6, 1.5), m = U.clone().addScaledVector(Z, slope).addScaledVector(N, R.range(-0.5, 0.5)).normalize(), planes = [face(1), face(-1), end(-1, !i), end(1, i === n - 1), [m, m.dot(c.clone().addScaledVector(U, H))]];
      // The highest one runs out in a point, not in a chimney
      if (!d) { const q = U.clone().addScaledVector(Z, -slope * R.range(0.5, 1.4)).addScaledVector(N, R.range(-0.7, 0.7)).normalize(); planes.push([q, q.dot(c.clone().addScaledVector(U, H * 0.97).addScaledVector(Z, slope * w * 0.12))]); } P.add(planes, 1, 1); z0 += w;
    }
  };
  const gap = R.range(0.15, 0.24), main = Math.floor(R() * k); for (let i = 0; i < k; i++) { const d = Math.abs(i - main); blade((i - (k - 1) / 2) * gap + R.range(-0.02, 0.02), R.range(-0.14, 0.14) * (d ? 1 : 0.3), (d ? R.range(0.4, 0.66) : R.range(0.9, 1.05)) * 0.98, R.range(0.1, 0.17), d ? R.range(0.3, 0.6) : R.range(0.46, 0.72)); }
  // Two or three pieces have come down
  for (let i = 0; i < 3; i++) { const a = R() * TAU, r = R.range(0.26, 0.42), c = v(Math.cos(a) * r, R.range(-0.04, 0.03), Math.sin(a) * r), K = bedding(R.range(0.2, 1), R() * TAU, R() * TAU), s = R.range(0.06, 0.12); P.add([[K.B, 0.55], [K.X, 1.1], [K.Z, 0.8]].flatMap(([m, q]) => [1, -1].map((e) => { const w = m.clone().multiplyScalar(e); return [w, w.dot(c) + s * q]; })), 1); }
  const S = bag(); for (const q of shelves(P.top, [-0.5, 0.5, -0.55, 0.55], 4, { least: 0.032, low: 0 })) pad(S, P.top, q.x, q.z, R, 0.012 + q.r * 0.16, { reach: q.r * 2, sides: 9, rings: [0.5, 0.84, 1], drop: 0.02 }); const g = P.build(), c = g.attributes.position.count; for (let i = 0; i < c; i++) g.attributes.aLook.setXYZ(i, 0.35, -0.5, -0.3); return { rock: g, snow: snowy(S), layers: [] };
}

/** A rock tower, for something to climb: one solid needle, and round it upright columns out of the same rock which have broken off at different heights, each in a slanting point. 1 unit is 10 m. `foot` and `tip` are the radius at y = 0 and at the level top, `high` how high that is, `lean` how far it leans for each unit of height. `steps` [{ x, y, z, a, r }] are places to stand: each is a column broken off level at y, so they make a stair. No other part stands further out than 0.03 from the line between them, or further in than 0.045. */
export function tower(seed, { foot = 0.437, tip = 0.163, high = 1.5, lean = [0.055, -0.03], steps = [] } = {}) {
  const R = rng(seed * 3571 + 11), taper = (foot - tip) / high, B = v(0.86, 0.3, 0.4).normalize(), P = pile(R, B, { bevel: 0.0045, chip: 0.035, rough: 0.011, long: 0.16, floor: -0.07, foot: -0.01, ao: 0.03, most: 9000, tight: true });
  // A plane that would stand straight on an upright cone, tipped over with the whole tower
  const tip2 = (n, d) => { const m = v(n.x, n.y - lean[0] * n.x - lean[1] * n.z, n.z), l = m.length(); return [m.divideScalar(l), d / l]; }, face = (a, off) => tip2(v(Math.cos(a), taper, Math.sin(a)), foot + off);
  // The needle itself, broken across twice
  const sides = Array.from({ length: 9 }, (_, i) => [((i + R.range(-0.3, 0.3)) / 9) * TAU, R.range(-0.008, 0.008)]), cuts = [0.5, 1.02].map((y) => { const n = v(R.range(-0.4, 0.4), 1, R.range(-0.4, 0.4)).normalize(); return [n, n.y * y]; }); [-0.034, -0.026, -0.004].forEach((off, i) => { const w = sides.map(([a, o]) => face(a, off + o * (i < 2 ? 1 : 0.5))); if (i) w.push([cuts[i - 1][0].clone().negate(), -cuts[i - 1][1] + 0.003]); w.push(i < 2 ? cuts[i] : [v(0, 1, 0), high - 0.012]); P.add(w, 2); });
  // Three rings of columns, the outer ones lower and thicker
  for (const [n, h0, h1, off, w0, w1] of [[8, 0.2, 0.6, 0.022, 0.1, 0.16], [7, 0.58, 1.0, 0.008, 0.085, 0.13], [5, 0.95, 1.36, -0.004, 0.06, 0.09]]) { const turn = R() * TAU, order = Array.from({ length: n }, (_, i) => (i * 3) % n); for (let i = 0; i < n; i++) {
    const a = turn + ((i + R.range(-0.25, 0.25)) / n) * TAU, h = lerp(h0, h1, (order[i] + R.range(0.1, 0.9)) / n), w = R.range(w0, w1), o = off + R.range(-0.012, 0.008), t = v(-Math.sin(a), 0, Math.cos(a)), out = v(Math.cos(a), 0, Math.sin(a)), r = foot - taper * h, planes = [face(a + R.range(-0.12, 0.12), o), tip2(out.clone().negate(), 0.02)];
    // Corners cut off, sides that close in toward the top, and a break that falls outward and to one side
    for (const s of [-1, 1]) { planes.push(face(a + s * R.range(0.42, 0.7), o - R.range(0.002, 0.016)), tip2(t.clone().multiplyScalar(s).add(v(0, R.range(0.03, 0.11), 0)), w)); } const top = v(out.x * lean[0], 0, 0).set(out.x * r * 0.8 + lean[0] * h, h, out.z * r * 0.8 + lean[1] * h), m = v(0, 1, 0).addScaledVector(out, R.range(0.25, 1.1)).addScaledVector(t, R.range(-1.1, 1.1)).normalize(); planes.push([m, m.dot(top)]);
    // Room for whoever stands on a step
    for (const q of steps) if (h > q.y && Math.cos(a - q.a) > 0.55) { const u = v(Math.cos(q.a), 0, Math.sin(q.a)); planes.push([u, u.x * q.x + u.z * q.z - 0.034]); } P.add(planes, 2);
  } }
  // The stair: every step reaches out over the one below it by no more than a hand, and goes down until the tower swallows it
  for (const q of steps) { const o = v(Math.cos(q.a), 0, Math.sin(q.a)), t = v(-o.z, 0, o.x), c = v(q.x, q.y - 0.007, q.z), planes = [[v(0, 1, 0).addScaledVector(o, R.range(0, 0.05)).normalize(), 0]]; planes[0][1] = planes[0][0].dot(c); for (const [m, d] of [[o.clone().add(v(0, R.range(0.02, 0.1), 0)), q.r * R.range(0.9, 1)], [o.clone().addScaledVector(t, R.range(0.7, 1.1)), q.r * R.range(1.15, 1.35)], [o.clone().addScaledVector(t, -R.range(0.7, 1.1)), q.r * R.range(1.15, 1.35)], [t.clone().add(v(0, R.range(0, 0.06), 0)), q.r * R.range(0.95, 1.1)], [t.clone().negate().add(v(0, R.range(0, 0.06), 0)), q.r * R.range(0.95, 1.1)], [o.clone().negate(), 0.2]]) { planes.push([m.clone().normalize(), (m.dot(c) + d) / m.length()]); } P.add(planes, 1); }
  const S = bag(), taken = [{ x: lean[0] * high, z: lean[1] * high, r: tip * 0.8 }, ...steps.map((q) => ({ x: q.x, z: q.z, r: q.r }))]; pad(S, P.top, taken[0].x, taken[0].z, R, 0.012, { reach: tip * 1.1, sides: 18, level: 1, drop: 0.012 }); for (const q of steps) pad(S, P.top, q.x, q.z, R, 0.0075, { reach: q.r * 1.5, sides: 12, rings: [0.45, 0.8, 1], drop: 0.012, level: 0.8 });
  for (const q of shelves(P.top, [-0.55, 0.6, -0.6, 0.55], 16, { least: 0.022, low: 0.02, taken })) pad(S, P.top, q.x, q.z, R, 0.008 + q.r * 0.12, { reach: q.r * 2.2, sides: 10, rings: [0.5, 0.84, 1], drop: 0.012 }); const g = P.build(), c = g.attributes.position.count; for (let i = 0; i < c; i++) g.attributes.aLook.setXYZ(i, 0.62, 0.2, -0.12); return { rock: g, snow: snowy(S) };
}

/** A rock that stands by itself, nearly as broad on top as at the foot: a thick core and round it columns broken off at all heights, some of them higher than its level top. `foot` and `tip` are the radius at y = 0 and at the top, `high` how high that is, `bulge(a)` how much farther out it reaches in the direction a. Below 2 units each way. */
export function butte(seed, { foot = 0.76, tip = 0.61, high = 1.85, bulge = () => 0 } = {}) {
  const R = rng(seed * 4391 + 17), taper = (foot - tip) / high, B = v(0.28, 0.95, 0.16).normalize(), P = pile(R, B, { bevel: 0.006, chip: 0.06, rough: 0.018, long: 0.14, floor: -0.07, foot: -0.01, ao: 0.04, most: 17000, tight: true }), slab = (n, d) => { const l = n.length(); return [n.divideScalar(l), d / l]; };
  /* a plane that touches the rock in the direction a. The point it touches decides, so that it keeps to the bulges */ const face = (a, off, w = a) => { const n = v(Math.cos(a), taper, Math.sin(a)); return slab(n, (foot + bulge(w)) * Math.cos(a - w) + off); };
  const sides = Array.from({ length: 13 }, (_, i) => ((i + R.range(-0.3, 0.3)) / 13) * TAU), cuts = [0.5, 1.15].map((y) => { const n = v(R.range(-0.25, 0.25), 1, R.range(-0.25, 0.25)).normalize(); return [n, n.y * y]; }); [-0.03, -0.05, -0.03].forEach((off, i) => { const w = sides.map((a) => face(a, off)); if (i) w.push([cuts[i - 1][0].clone().negate(), -cuts[i - 1][1] + 0.003]); w.push(i < 2 ? cuts[i] : [v(0, 1, 0), high - 0.02]); P.add(w, 2); });
  for (const [n, h0, h1, o0, o1, w0, w1] of [[7, 0.25, 0.75, 0.09, 0.17, 0.13, 0.22], [9, 0.55, 1.25, 0.05, 0.12, 0.12, 0.20], [11, 1.05, 1.7, 0.02, 0.075, 0.10, 0.19], [12, 1.5, high + 0.008, -0.01, 0.035, 0.09, 0.17]]) { const turn = R() * TAU, order = Array.from({ length: n }, (_, i) => (i * 5) % n); for (let i = 0; i < n; i++) {
    const a = turn + ((i + R.range(-0.38, 0.38)) / n) * TAU, h = lerp(h0, h1, (order[i] + R.range(0.05, 0.95)) / n), w = R.range(w0, w1), o = R.range(o0, o1), t = v(-Math.sin(a), 0, Math.cos(a)), out = v(Math.cos(a), 0, Math.sin(a)), r = foot + bulge(a) + o - taper * h, planes = [face(a + R.range(-0.16, 0.16), o, a), slab(out.clone().negate(), -r * 0.5)];
    for (const s of [-1, 1]) planes.push(face(a + s * R.range(0.5, 0.95), o - R.range(0.03, 0.07), a), slab(t.clone().multiplyScalar(s).add(v(0, R.range(0.02, 0.10), 0)), w)); const top = v(out.x * r * 0.93, h, out.z * r * 0.93), m = v(0, 1, 0).addScaledVector(out, R.range(0.05, 0.7)).addScaledVector(t, R.range(-0.6, 0.6)).normalize(); planes.push([m, m.dot(top)]); P.add(planes, 2);
  } }
  const S = bag(); for (const q of shelves(P.top, [-0.98, 0.98, -0.98, 0.98], 44, { least: 0.024, low: 0.02, taken: [{ x: 0, z: 0, r: tip * 0.8 }] })) if (P.top(q.x, q.z) < high - 0.05) pad(S, P.top, q.x, q.z, R, 0.008 + q.r * 0.12, { reach: q.r * 2.2, sides: 12, rings: [0.45, 0.75, 0.92, 1], drop: 0.02 });
  const g = P.build(), c = g.attributes.position.count; for (let i = 0; i < c; i++) g.attributes.aLook.setXYZ(i, 0.85, 0.35, -0.22); return { rock: g, snow: snowy(S), layers: [] };
}

/** A whaleback: long and low, scraped smooth by ice from one end and plucked at the other, cut through by a few straight cracks. */
export function whaleback(seed) {
  const R = rng(seed * 6151 + 29), o = heap(), S = bag(), a = [0.52, R.range(0.11, 0.15), R.range(0.2, 0.3)], c = v(0, -0.02, 0), sd = R() * 60, dome = egg(R, a, 26, c, { from: 0.94, to: 1.03 }), cuts = [], k = 2 + Math.floor(R() * 2); for (let i = 0; i < k; i++) cuts.push([v(1, R.range(-0.12, 0.12), R.range(-0.55, 0.55)).normalize(), lerp(-0.26, 0.34, (i + R.range(0.25, 0.75)) / k)]);
  const look = [1, R.range(-0.5, 0.05), R.range(-0.34, -0.18)], warm = R.range(0, 0.06); for (let i = 0; i <= k; i++) {
    // The last pieces, down the ice, have been torn off lower
    const lo = i ? cuts[i - 1] : null, hi = i < k ? cuts[i] : null, x = ((lo ? lo[1] : -0.52) + (hi ? hi[1] : 0.5)) / 2, w = ((hi ? hi[1] : 0.5) - (lo ? lo[1] : -0.52)) / 2, drop = i === k ? R.range(0.03, 0.07) : i ? R.range(-0.008, 0.012) : 0, planes = dome.map(([m, d]) => [m, d - drop * Math.max(0, m.y)]); if (lo) planes.push([lo[0].clone().negate(), -lo[1] - 0.007]); if (hi) planes.push([hi[0], hi[1] - 0.007]);
    const { P, T } = pebble(planes, { c: v(x, -0.05, 0), axes: [w, a[1], a[2]], sharp: 26, n: 6, rough: 0.011, sd, floor: -0.09 }), N = lay(o, P, T, { look, tone: R.range(1.08, 1.2), warm }); mantle(S, P, T, N, { thick: 0.022, from: 0.8, full: 0.97, sd, patch: 0.56 });
  }
  return { rock: stony(o), snow: snowy(S), layers: [] };
}

/** Cuts a closed mesh through, throws away the side the normal points to and closes the hole with a broken face. */
function slice({ P, T }, n, d, sd) {
  const Q = [], K = [], ids = new Map(), rim = [], id = (i) => { if (!ids.has(i)) { ids.set(i, Q.length); Q.push(P[i]); } return ids.get(i); }, on = (i, j) => { const k = i < j ? i * 1e5 + j : j * 1e5 + i; if (!ids.has('e' + k)) { const s = P[i].dot(n) - d, t = P[j].dot(n) - d; ids.set('e' + k, Q.length); rim.push(Q.length); Q.push(P[i].clone().lerp(P[j], s / (s - t))); } return ids.get('e' + k); };
  for (let i = 0; i < T.length; i += 3) { const f = []; for (let e = 0; e < 3; e++) { const p = T[i + e], q = T[i + (e + 1) % 3], a = P[p].dot(n) <= d, b = P[q].dot(n) <= d; if (a) f.push(id(p)); if (a !== b) f.push(on(p, q)); } for (let e = 1; e + 1 < f.length; e++) K.push(f[0], f[e], f[e + 1]); }
  const m = rim.reduce((s, i) => s.add(Q[i]), v()).divideScalar(rim.length), u = v(n.y, n.z, -n.x).cross(n).normalize(), w = v().crossVectors(n, u), turn = (i) => Math.atan2(Q[i].clone().sub(m).dot(w), Q[i].clone().sub(m).dot(u)), ring = rim.map((i) => [turn(i), Q[i]]).sort((a, b) => a[0] - b[0]).map((q) => q[1]), C = [], F = [], rows = [1, 0.72, 0.42, 0.16].map((s, j) => ring.map((p) => { const q = m.clone().lerp(p, s); if (j) q.addScaledVector(n, (lump(q, 3.4, sd) * 0.03 + lump(q, 9, sd) * 0.012) * smooth(1, 0.8, s)); C.push(q); return C.length - 1; }));
  for (let j = 0; j < 3; j++) for (let i = 0; i < ring.length; i++) { const e = (i + 1) % ring.length, [a, b, x, y] = [rows[j][i], rows[j][e], rows[j + 1][i], rows[j + 1][e]]; F.push(a, b, x, b, y, x); } C.push(m); for (let i = 0; i < ring.length; i++) F.push(rows[3][i], rows[3][(i + 1) % ring.length], C.length - 1); return { P: Q, T: K, C, F };
}
/** A boulder that the frost has split in two. The gap runs along z and is `gap` wide at the foot and wider above, so a cat can walk through. */
export function split(seed, { gap = 0.14 } = {}) {
  const R = rng(seed * 7867 + 41), o = heap(), S = bag(), a = [R.range(0.42, 0.48), R.range(0.36, 0.44), R.range(0.4, 0.5)], c = v(0, 0.2, 0), sd = R() * 60, whole = pebble(egg(R, a, 13, c, { from: 0.88 }), { c, axes: a, sharp: R.range(10, 15), n: 9, rough: 0.026, sd, floor: -0.2 }), n = v(1, R.range(-0.1, 0.1), R.range(-0.16, 0.16)).normalize(), at = R.range(-0.07, 0.07), look = [1, R.range(0, 0.5), -0.05], warm = R.range(-0.02, 0.05);
  for (const s of [-1, 1]) {
    const m = n.clone().multiplyScalar(-s), H = slice(whole, m, m.x * at, sd), lean = -s * R.range(0.05, 0.16), sink = R.range(-0.05, 0.01), turn = R.range(-0.07, 0.07), foot = v(at, 0, 0); let near = 9;
    // Each half has tipped outward, and is pushed out until the gap is as wide as it should be at the ground
    const move = (p) => { const x = p.x - foot.x, y = p.y, c1 = Math.cos(lean), s1 = Math.sin(lean), x1 = x * c1 - y * s1, y1 = x * s1 + y * c1; return p.set(foot.x + x1 * Math.cos(turn) + p.z * Math.sin(turn), y1 + sink, p.z * Math.cos(turn) - x1 * Math.sin(turn)); }; H.P.forEach(move); H.C.forEach(move); for (const p of H.C) if (p.y > -0.08) near = Math.min(near, (p.x - foot.x) * s); for (const p of [...H.P, ...H.C]) p.x += s * (gap / 2 - near);
    const dark = (p) => lerp(0.72, 1, smooth(0, 0.5, p.y)), N = lay(o, H.P, H.T, { look, warm }); lay(o, H.C, H.F, { look: [0.8, -0.6, -0.35], tone: 1.12, warm: warm + 0.03, shade: dark }); mantle(S, H.P, H.T, N, { thick: 0.06, from: 0.68, full: 0.93, sd });
  }
  return { rock: stony(o), snow: snowy(S), layers: [] };
}

/** A great slab, tipped over against a boulder. Under it the ground is dry. `layers` is the slab, `dry` the dry ground: x, z and half widths. */
export function leaning(seed) {
  const R = rng(seed * 4057 + 19), o = heap(), S = bag(), sd = R() * 60, h = R.range(0.34, 0.42), a = [0.2, h * 0.72, R.range(0.2, 0.26)], c = v(-0.3, h * 0.36, R.range(-0.04, 0.04)), prop = pebble([...egg(R, a, 12, c, { from: 0.9 })], { c, axes: a, sharp: 12, n: 6, rough: 0.02, sd }), look = [0.9, 0.2, -0.1]; mantle(S, prop.P, prop.T, lay(o, prop.P, prop.T, { look }), { thick: 0.045, from: 0.68, full: 0.92, sd });
  // The slab goes from the ground on the right up over the top of the boulder and sticks out beyond it
  const top = Math.max(...prop.P.map((p) => p.y)), t = Math.atan2(top + 0.02, 0.78), X = v(-Math.cos(t), Math.sin(t), R.range(-0.05, 0.05)).normalize(), B = v(Math.sin(t), Math.cos(t), R.range(-0.08, 0.08)); B.addScaledVector(X, -B.dot(X)).normalize(); const Z = v().crossVectors(X, B), P = pile(R, B, { bevel: 0.008, chip: 0.05, rough: 0.018, long: 0.17, floor: -0.16, foot: 0, ao: 0.04, most: 900 }), T = R.range(0.1, 0.14), f = v(0.5, -0.03, 0);
  const wall = (m, d, j = 0.12) => { const w = m.clone().add(v(R.range(-j, j), R.range(-j, j), R.range(-j, j))).normalize(); return [w, w.dot(f) + d]; }, sides = [wall(Z, R.range(0.27, 0.33)), wall(Z.clone().negate(), R.range(0.27, 0.33)), wall(X, R.range(0.98, 1.08)), wall(X.clone().negate(), 0.08), wall(X.clone().add(Z), 0.95), wall(X.clone().sub(Z), 0.98)]; let y = 0; for (const w of [T * 0.62, T * 0.38]) { P.add([[B, B.dot(f) + y + w], [B.clone().negate(), -B.dot(f) - y + 0.002], ...sides.map(([m, d]) => [m, d - R.range(0, 0.025)])], 3); y += w; }
  const slab = P.build(), q = parts(slab), first = o.idx.length, base = o.pos.length / 3; for (const k of ['position', 'normal', 'uv', 'color']) o[{ position: 'pos', normal: 'nor', uv: 'uv', color: 'col' }[k]].push(...slab.attributes[k].array); q.P.forEach(() => o.look.push(0.3, 0.1, -0.05)); for (const i of q.T) o.idx.push(base + i); const s0 = S.idx.length; mantle(S, q.P, q.T, q.N, { thick: 0.042, from: 0.7, full: 0.86, sd });
  return { rock: stony(o), snow: snowy(S), layers: [[first, q.T.length]], snowLayers: [[s0, S.idx.length - s0]], dry: [0.05, 0, 0.36, 0.27] };
}

/** A slab, 1 across, to lie across other rocks: closed all round, its middle at y = 0, snow on top. `thick` is half its height. */
export function capstone(seed, thick = 0.12) {
  const R = rng(seed * 6121 + 23), o = heap(), S = bag(), a = [R.range(0.5, 0.57), thick, R.range(0.4, 0.48)], c = v(0, 0, 0), sd = R() * 60, tip = () => R.range(-0.06, 0.06), planes = [...egg(R, a, 13, c, { from: 0.88 }), [v(tip(), 1, tip()).normalize(), thick * 0.86], [v(tip(), -1, tip()).normalize(), thick * 0.8]];
  const { P, T } = pebble(planes, { c, axes: a, sharp: R.range(11, 15), n: 8, rough: 0.024, sd, floor: -9 }), N = lay(o, P, T, { look: [0.8, R.range(0.1, 0.5), 0], foot: -9, warm: R.range(-0.02, 0.05) }); mantle(S, P, T, N, { thick: 0.045, from: 0.72, full: 0.95, sd }); return { rock: stony(o), snow: snowy(S), layers: [[0, T.length]], snowLayers: [[0, S.idx.length]] };
}

/** One broken block with sharp corners, 1 across, its middle at y = 0, so that it can lie any way up. */
export function block(seed) {
  const R = rng(seed * 2381 + 5), K = bedding(R.range(0, 0.3), R() * TAU, R() * TAU), P = pile(R, K.B, { bevel: 0.022, chip: 0.2, rough: 0.03, long: 0.5, floor: -2, foot: -0.42, ao: 0.08 }), r = [R.range(0.24, 0.42), 0.5, R.range(0.3, 0.46)], dir = [K.B, K.X, K.Z];
  P.add(dir.flatMap((m, i) => [1, -1].map((s) => { const w = m.clone().multiplyScalar(s).add(v(R.range(-0.24, 0.24), R.range(-0.24, 0.24), R.range(-0.24, 0.24))).normalize(); return [w, r[i] * R.range(0.8, 1)]; })), 3); const g = P.build(), c = g.attributes.position.count; for (let i = 0; i < c; i++) g.attributes.aLook.setXYZ(i, 0.45, -0.6, -0.05); return { rock: g, snow: null, layers: [] };
}

/** Icicle hanging from the origin, about half a metre long. */
export function icicle(seed) {
  const R = rng(seed * 331 + 7), o = bag(), L = R.range(0.4, 0.6), n = 18, S = 8, r0 = L * R.range(0.062, 0.085), bx = R.range(-1, 1) * 0.018, bz = R.range(-1, 1) * 0.018, sd = R() * 50, f1 = R.range(34, 48), z = v(); let prev = null;
  for (let j = 0; j <= n; j++) {
    const t = (j / n) ** 1.12, y = 0.012 - (L + 0.012) * t, w = r0 * ((1 - t) ** 0.72 * 0.8 + 0.36 * Math.exp(-t * 13) + 0.085 * (1 - t ** 14)) * (1 + smooth(0, 0.2, t) * (0.10 * Math.sin(t * f1 + sd) * (1 - t * 0.5) + (noise2(t * 9 + sd, 2) - 0.5) * 0.42)), row = [];
    const cx = bx * Math.sin(t * 5 + sd) * t * 1.4, cz = bz * Math.cos(t * 4 + sd) * t * 1.4;
    for (let i = 0; i < S; i++) { const a = (i / S) * TAU, q = w * (1 + (noise2(Math.cos(a) * 1.1 + sd, Math.sin(a) * 1.1 + t * 0.9 + sd) - 0.5) * 0.6); row.push(put(o, v(cx + Math.cos(a) * q, j === n ? y - 0.002 : y, cz + Math.sin(a) * q), z, i / S, t)); }
    row.push(row[0]); if (prev) sew(o, row, prev); else for (let i = 1; i < S - 1; i++) o.idx.push(row[0], row[i + 1], row[i]); prev = row;
  }
  const tip = put(o, v(bx * Math.sin(5 + sd) * 1.4, -L - r0 * 0.12, bz * Math.cos(4 + sd) * 1.4), z, 0, 1); for (let i = 0; i < S; i++) o.idx.push(tip, prev[i], prev[i + 1]);
  return geom(o, { color: false, normals: true });
}

/** Wind-blown snow, about 1 x 0.3 x 1 m: a long gentle slope up from -x to a curved crest, and a steeper one down to +x. Flat at the rim. */
export function drift(seed) {
  const R = rng(seed * 577 + 11), o = bag(), S = 32, rings = [0, 0.1, 0.22, 0.35, 0.48, 0.61, 0.74, 0.86, 0.95, 1, 1.04], a1 = R() * TAU, a2 = R() * TAU, sd = R() * 50, H = 0.29 * R.range(0.9, 1.1), z = v(0, 1, 0), rim = [], q = v(); let prev = null;
  for (const s of rings) {
    const row = []; for (let i = 0; i < S; i++) {
      // Every point lies between the crest line and the outline
      const a = (i / S) * TAU, rad = 0.52 * (1 + 0.1 * Math.sin(2 * a + a1) + 0.06 * Math.sin(3 * a + a2)), c = Math.sin(a), e = clamp(1 - s), b = e * e * (3 - 2 * e), cz = c * 0.24, x = lerp(0.17 - cz * cz * 2.6, Math.cos(a) * rad, s), zz = lerp(cz, c * rad, s);
      const y = s > 1 ? -0.02 : H * b * (1 - 0.42 * c * c * e) * (0.86 + 0.28 * noise2(x * 3 + sd, zz * 3 + sd)) + Math.sin(x * 26 + noise2(x * 5 + sd, zz * 5) * 6) * 0.0035 * smooth(0, 0.3, e); row.push(put(o, q.set(x, y, zz), z, x, 1));
    }
    row.push(row[0]); if (prev) sew(o, row, prev); prev = row; if (s >= 0.95) rim.push([s, row]);
  }
  const g = geom(o, { color: false, normals: true }), n = g.attributes.normal, set = (i, k) => { q.fromBufferAttribute(n, i).lerp(UP, k).normalize(); n.setXYZ(i, q.x, q.y, q.z); };
  for (let i = 0; i < S; i++) set(i, 0.8); for (const [s, row] of rim) for (const i of row.slice(0, S)) set(i, s < 1 ? 0.5 : 1);
  return g;
}

/** Splinter of broken ice, 3 to 5 cm, with sharp faces. */
export function iceShard(seed) {
  const R = rng(seed * 97 + 29), n = 5, L = R.range(0.018, 0.028), top = [], bot = [];
  for (let i = 0; i < n; i++) { const a = ((i + R.range(-0.3, 0.3)) / n) * TAU, r = R.range(0.007, 0.013); top.push(v(Math.cos(a) * r * 0.8, L * R.range(0.5, 1.1), Math.sin(a) * r * 0.6)); bot.push(v(Math.cos(a) * r, -L * R.range(0.4, 1), Math.sin(a) * r * 0.75)); }
  const pos = [], tri = (...t) => t.forEach((p) => pos.push(p.x, p.y, p.z)); for (let i = 0; i < n; i++) { const k = (i + 1) % n; tri(bot[i], top[i], top[k]); tri(bot[i], top[k], bot[k]); } for (let i = 1; i < n - 1; i++) { tri(top[0], top[i + 1], top[i]); tri(bot[0], bot[i], bot[i + 1]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0), 2)); g.computeVertexNormals(); return g;
}
