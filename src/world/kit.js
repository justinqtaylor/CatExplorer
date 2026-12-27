import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);

/** Box whose texture is measured in metres, so masonry and planks keep their size. With `grain`, planks run along the longer side of each face. */
export function boxGeo(w, h, d, uv = 0.5, grain = false) {
  const g = new THREE.BoxGeometry(w, h, d), t = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < 24; i++) { const [a, b] = dims[i >> 2], x = t.getX(i) * a * uv, y = t.getY(i) * b * uv; grain && a > b ? t.setXY(i, y, x) : t.setXY(i, x, y); }
  return g;
}

/** Two parts with a face in the same plane flicker against each other there. One of them grows by half a millimeter all round; moved, it would leave a crack somewhere else. Planes are found by direction and distance; faces of the same plane are compared by the space they take. */
function apart(lists) {
  const all = [], open = [], planes = new Map(); for (const list of lists) for (const g of list) {
    const id = all.push(g) - 1, P = g.attributes.position.array, own = new Map(); let sx = 0, sy = 0, sz = 0, sum = 0; for (let i = 0; i < P.length; i += 9) {
      const ax = P[i], ay = P[i + 1], az = P[i + 2], ux = P[i + 3] - ax, uy = P[i + 4] - ay, uz = P[i + 5] - az, vx = P[i + 6] - ax, vy = P[i + 7] - ay, vz = P[i + 8] - az; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z); sx += x; sy += y; sz += z; sum += l; if (l < 5e-4) continue; x /= l; y /= l; z /= l;
      const k = (((Math.round(x * 40) + 40) * 81 + Math.round(y * 40) + 40) * 81 + Math.round(z * 40) + 40) * 1e7 + Math.round((x * ax + y * ay + z * az) * 1000) + 5e6; let o = own.get(k); if (!o) own.set(k, (o = { id, lo: [ax, ay, az], hi: [ax, ay, az] })); for (let j = 0; j < 9; j++) { const v = P[i + j], c = j % 3; if (v < o.lo[c]) o.lo[c] = v; if (v > o.hi[c]) o.hi[c] = v; }
    }
    open.push(Math.hypot(sx, sy, sz) > sum * 0.002); /* a sheet and not a body: it cannot grow out of its own plane, so the other one has to */ for (const [k, o] of own) { const l = planes.get(k); l ? l.push(o) : planes.set(k, [o]); }
  }
  const meets = new Map(), meet = (a, b) => { let s = meets.get(a); if (!s) meets.set(a, (s = new Set())); s.add(b); };
  for (const [k, l] of planes) { const next = planes.get(k + 1), q = next ? l.concat(next) : l; if (q.length < 2) continue; q.sort((a, b) => a.lo[0] - b.lo[0]);
    for (let i = 0; i < q.length; i++) for (let j = i + 1; j < q.length && q[j].lo[0] <= q[i].hi[0]; j++) { const a = q[i], b = q[j]; if (a.id === b.id) continue; let n = 0; for (let c = 0; c < 3; c++) if (Math.min(a.hi[c], b.hi[c]) - Math.max(a.lo[c], b.lo[c]) > 0.003) n++; if (n > 1) { meet(a.id, b.id); meet(b.id, a.id); } } }
  const step = new Int8Array(all.length), size = new THREE.Vector3(), mid = new THREE.Vector3(); for (const id of [...meets.keys()].sort((a, b) => a - b)) {
    if (open[id]) continue; const taken = new Set(); for (const o of meets.get(id)) if (o < id || open[o]) taken.add(step[o]); let s = 0; while (taken.has(s) && s < 5) s++; if (!s) continue; step[id] = s;
    const g = all[id], A = g.attributes.position; g.computeBoundingBox(); g.boundingBox.getSize(size); g.boundingBox.getCenter(mid); const d = 0.0012 * s, fx = 1 + d / Math.max(size.x, 0.002), fy = 1 + d / Math.max(size.y, 0.002), fz = 1 + d / Math.max(size.z, 0.002); for (let i = 0; i < A.count; i++) A.setXYZ(i, mid.x + (A.getX(i) - mid.x) * fx, mid.y + (A.getY(i) - mid.y) * fy, mid.z + (A.getZ(i) - mid.z) * fz); g.boundingBox = null;
  }
}

/** Assembles a structure in local space, merges it into one mesh per material, and registers its colliders. */
export class Kit {
  constructor(physics, { x = 0, y = 0, z = 0, yaw = 0, woodUv = 0.5 } = {}) {
    this.woodUv = woodUv; this.physics = physics; this.o = { x, y, z }; this.yaw = yaw; this.parts = new Map();
    this.group = new THREE.Group(); this.group.position.set(x, y, z); this.group.rotation.y = yaw;
  }
  world(lx, ly, lz) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw); return new THREE.Vector3(this.o.x + lx * c + lz * s, this.o.y + ly, this.o.z - lx * s + lz * c); }
  add(mat, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    geo.applyMatrix4(m4.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), one));
    if (!this.parts.has(mat)) this.parts.set(mat, []);
    const g = geo.index ? geo.toNonIndexed() : geo;
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    this.parts.get(mat).push(g); return this;
  }
  /** y is the underside. Solid by default. */
  box(mat, w, h, d, x, y, z, { solid = true, uv = mat.userData.grain ? this.woodUv : 0.5, rx = 0, ry = 0, rz = 0, tag } = {}) {
    this.add(mat, boxGeo(w, h, d, uv, mat.userData.grain), x, y + h / 2, z, rx, ry, rz);
    if (solid) this.solid(w, d, x, z, y + h, y, ry, tag);
    return this;
  }
  /** Beam between two points. */
  beam(mat, a, b, w, d = w, uv = mat.userData.grain ? this.woodUv : 0.5) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), dir = B.clone().sub(A), l = dir.length();
    const g = boxGeo(w, l, d, uv); g.applyQuaternion(q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
    return this.add(mat, g, (A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
  }
  solid(w, d, x, z, top, bottom, ry = 0, tag) {
    if (!this.physics) return null; // decoration that moves has no fixed collider
    const p = this.world(x, 0, z), up = (v) => (Array.isArray(v) ? v.map((k) => k + this.o.y) : v + this.o.y);
    return this.physics.addBox({ x: p.x, z: p.z, hx: w / 2, hz: d / 2, top: up(top), bottom: up(bottom), yaw: this.yaw + ry, tag });
  }
  cylinder(x, z, r, top, bottom, tag) { const p = this.world(x, 0, z); return this.physics.addCylinder({ x: p.x, z: p.z, r, top: top + this.o.y, bottom: bottom + this.o.y, tag }); }
  finish(parent) {
    apart(this.parts.values());
    this.parts.forEach((list, mat) => {
      const m = new THREE.Mesh(mergeGeometries(list), mat); m.castShadow = !mat.userData.noCast; m.receiveShadow = true; this.group.add(m);
    });
    parent?.add(this.group); return this;
  }
}
