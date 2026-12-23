import * as THREE from 'three';
import { clamp, lerp } from '../core/util.js';

/**
 * Turns a list of soft shapes (tapered capsules tied to bones) into one smooth, skinned animal mesh.
 * Shapes are blended as a signed distance field, then meshed with surface nets.
 *
 * prim: { a:[x,y,z], b?:[x,y,z], r, r2?, bone, sq?:[sx,sy,sz], k? }   sq squashes the shape per axis.
 */
export function buildCreature({ prims, bones, cell, k = 0.03, color, displace, skinSoft = 0.014 }) {
  const P = prims.map((p) => {
    const s = p.sq || [1, 1, 1], b = p.b || p.a;
    const a2 = p.a.map((v, i) => v / s[i]), b2 = b.map((v, i) => v / s[i]);
    const d = b2.map((v, i) => v - a2[i]);
    return { a: a2, d, l: d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1e-9, r: p.r, r2: p.r2 ?? p.r, s, m: Math.min(...s), k: p.k ?? k, bone: p.bone };
  });
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  prims.forEach((p) => [p.a, p.b || p.a].forEach((c) => {
    for (let i = 0; i < 3; i++) {
      const r = Math.max(p.r, p.r2 ?? 0) * (p.sq ? p.sq[i] : 1) + cell * 3;
      lo[i] = Math.min(lo[i], c[i] - r); hi[i] = Math.max(hi[i], c[i] + r);
    }
  }));
  const prim = (q, x, y, z) => {
    x = x / q.s[0] - q.a[0]; y = y / q.s[1] - q.a[1]; z = z / q.s[2] - q.a[2];
    const t = clamp((x * q.d[0] + y * q.d[1] + z * q.d[2]) / q.l);
    return (Math.hypot(x - q.d[0] * t, y - q.d[1] * t, z - q.d[2] * t) - lerp(q.r, q.r2, t)) * q.m;
  };
  const field = (x, y, z) => {
    let d = 1e9;
    for (const q of P) {
      const e = prim(q, x, y, z);
      if (e > d + q.k) continue;
      const h = Math.max(q.k - Math.abs(d - e), 0) / q.k;
      d = Math.min(d, e) - h * h * q.k * 0.25;
    }
    return displace ? d + displace(x, y, z) : d;
  };

  // Surface nets
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / cell) + 1), [nx, ny, nz] = n;
  const v = new Float32Array(nx * ny * nz), id = (i, j, l) => i + nx * (j + ny * l);
  for (let l = 0; l < nz; l++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++)
    v[id(i, j, l)] = field(lo[0] + i * cell, lo[1] + j * cell, lo[2] + l * cell);
  const at = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [];
  for (let l = 0; l < nz - 1; l++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, c = 0;
    for (const [e0, e1] of EDGES) {
      const v0 = v[id(i + (e0 & 1), j + ((e0 >> 1) & 1), l + (e0 >> 2))], v1 = v[id(i + (e1 & 1), j + ((e1 >> 1) & 1), l + (e1 >> 2))];
      if (v0 < 0 === v1 < 0) continue;
      const t = v0 / (v0 - v1);
      sx += lerp(e0 & 1, e1 & 1, t); sy += lerp((e0 >> 1) & 1, (e1 >> 1) & 1, t); sz += lerp(e0 >> 2, e1 >> 2, t); c++;
    }
    if (!c) continue;
    at[id(i, j, l)] = pos.length / 3;
    pos.push(lo[0] + (i + sx / c) * cell, lo[1] + (j + sy / c) * cell, lo[2] + (l + sz / c) * cell);
  }
  const quad = (a, b, c, d, flip) => (flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d));
  for (let l = 1; l < nz - 1; l++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = v[id(i, j, l)] < 0;
    if (s !== v[id(i + 1, j, l)] < 0) quad(at[id(i, j - 1, l - 1)], at[id(i, j, l - 1)], at[id(i, j, l)], at[id(i, j - 1, l)], !s);
    if (s !== v[id(i, j + 1, l)] < 0) quad(at[id(i - 1, j, l - 1)], at[id(i - 1, j, l)], at[id(i, j, l)], at[id(i, j, l - 1)], !s);
    if (s !== v[id(i, j, l + 1)] < 0) quad(at[id(i - 1, j - 1, l)], at[id(i, j - 1, l)], at[id(i, j, l)], at[id(i - 1, j, l)], !s);
  }

  // Normals from the field, plus colours and bone weights
  const count = pos.length / 3, nor = new Float32Array(count * 3), col = new Float32Array(count * 3), fur = new Float32Array(count);
  const si = new Uint16Array(count * 4), sw = new Float32Array(count * 4), names = Object.keys(bones), h = cell * 0.7;
  for (let i = 0; i < count; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    const g = [field(x + h, y, z) - field(x - h, y, z), field(x, y + h, z) - field(x, y - h, z), field(x, y, z + h) - field(x, y, z - h)];
    const gl = Math.hypot(...g) || 1;
    for (let c = 0; c < 3; c++) nor[i * 3 + c] = g[c] / gl;
    const bd = new Array(names.length).fill(1e9);
    P.forEach((q) => { const b = names.indexOf(q.bone); bd[b] = Math.min(bd[b], prim(q, x, y, z)); });
    const m = Math.min(...bd), w = bd.map((d, b) => [Math.exp(-(d - m) / skinSoft), b]).sort((a, b) => b[0] - a[0]).slice(0, 4);
    while (w.length < 4) w.push([0, 0]);
    const ws = w.reduce((a, b) => a + b[0], 0);
    w.forEach(([ww, b], j) => { si[i * 4 + j] = b; sw[i * 4 + j] = ww / ws; });
    const c = color(x, y, z, [g[0] / gl, g[1] / gl, g[2] / gl], names[w[0][1]]);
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
