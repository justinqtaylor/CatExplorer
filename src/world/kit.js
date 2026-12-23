import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);

/** Box whose texture is measured in metres, so masonry and planks keep their size. */
export function boxGeo(w, h, d, uv = 0.5, bevel = 0) {
  const g = new THREE.BoxGeometry(w, h, d), t = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < 24; i++) { const [a, b] = dims[i >> 2]; t.setXY(i, t.getX(i) * a * uv, t.getY(i) * b * uv); }
  return g;
}

/** Assembles a structure in local space, merges it into one mesh per material, and registers its colliders. */
export class Kit {
  constructor(physics, { x = 0, y = 0, z = 0, yaw = 0 } = {}) {
    this.physics = physics; this.o = { x, y, z }; this.yaw = yaw; this.parts = new Map();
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
  box(mat, w, h, d, x, y, z, { solid = true, uv = 0.5, rx = 0, ry = 0, rz = 0, tag } = {}) {
    this.add(mat, boxGeo(w, h, d, uv), x, y + h / 2, z, rx, ry, rz);
    if (solid) this.solid(w, d, x, z, y + h, y, ry, tag);
    return this;
  }
  /** Beam between two points. */
  beam(mat, a, b, w, d = w, uv = 0.5) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), dir = B.clone().sub(A), l = dir.length();
    const g = boxGeo(w, l, d, uv); g.applyQuaternion(q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
    return this.add(mat, g, (A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
  }
  solid(w, d, x, z, top, bottom, ry = 0, tag) {
    const p = this.world(x, 0, z), up = (v) => (Array.isArray(v) ? v.map((k) => k + this.o.y) : v + this.o.y);
    return this.physics.addBox({ x: p.x, z: p.z, hx: w / 2, hz: d / 2, top: up(top), bottom: up(bottom), yaw: this.yaw + ry, tag });
  }
  cylinder(x, z, r, top, bottom, tag) { const p = this.world(x, 0, z); return this.physics.addCylinder({ x: p.x, z: p.z, r, top: top + this.o.y, bottom: bottom + this.o.y, tag }); }
  finish(parent) {
    this.parts.forEach((list, mat) => {
      const m = new THREE.Mesh(mergeGeometries(list), mat); m.castShadow = !mat.userData.noCast; m.receiveShadow = true; this.group.add(m);
    });
    parent?.add(this.group); return this;
  }
}
