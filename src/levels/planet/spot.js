import * as THREE from 'three';
import { clamp } from '../../core/util.js';
import { R, heightTo, lean } from './ball.js';

// For animals that are one shape drawn several times over: a place on the ball with a way it is heading, and corners and triangles to make the shape out of.

const V = THREE.Vector3, t = new V(), l = new V(), X = new V(), Y = new V(), Z = new V(), P = new V(), TAU = Math.PI * 2;

/** A place on the ball, `d` from its middle, heading along `w`. */
export class Spot {
  constructor(d, yaw = 0) { this.d = d.clone().normalize(); this.w = new V(0, 0, 1); this.#level(); if (yaw) this.turn(yaw); }
  #level() { this.w.addScaledVector(this.d, -this.w.dot(this.d)); if (this.w.lengthSq() < 1e-6) this.w.set(1, 0, 0).addScaledVector(this.d, -this.d.x); this.w.normalize(); }
  /** To the left by so much. */
  turn(a) { l.crossVectors(this.d, this.w); this.w.multiplyScalar(Math.cos(a)).addScaledVector(l, Math.sin(a)).normalize(); return this; }
  /** How far it has to turn to look at a place. */
  to(b) { t.copy(b).normalize(); const u = t.dot(this.d); t.addScaledVector(this.d, -u); l.crossVectors(this.d, this.w); return Math.atan2(t.dot(l), t.dot(this.w)); }
  /** Toward a place, no faster than `rate` in this moment. */
  face(b, rate) { const a = this.to(b); this.turn(clamp(a, -rate, rate)); return Math.abs(a); }
  go(m) { const k = m / R, c = Math.cos(k), s = Math.sin(k); t.copy(this.d); this.d.multiplyScalar(c).addScaledVector(this.w, s).normalize(); this.w.multiplyScalar(c).addScaledVector(t, -s); this.#level(); return this; }
  /** The place that lies ahead and to the left of it. */
  ahead(m, left, out) { l.crossVectors(this.d, this.w); return out.copy(this.d).addScaledVector(this.w, m / R).addScaledVector(l, left / R).normalize(); }
  get high() { return heightTo(this.d.x, this.d.y, this.d.z); }
  /** Where it stands, from the middle of the ball. */
  at(up, out) { return out.copy(this.d).multiplyScalar(R + this.high + up); }
  /** `slope`: it leans with the ground. */
  matrix(out, { up = 0, size = 1, slope = true, high = this.high } = {}) { if (slope) lean(this.d, Y); else Y.copy(this.d); Z.copy(this.w).addScaledVector(Y, -this.w.dot(Y)).normalize(); X.crossVectors(Y, Z); P.copy(this.d).multiplyScalar(R + high + up); return out.makeBasis(X.multiplyScalar(size), Y.multiplyScalar(size), Z.multiplyScalar(size)).setPosition(P); }
}

/** Corners, triangles, and for every corner what it is part of. */
export class Shape {
  constructor() { this.p = []; this.n = []; this.a = []; this.i = []; }
  put(x, y, z, n, a) { this.p.push(x, y, z); this.n.push(...n); this.a.push(...a); return this.p.length / 3 - 1; }
  grid(I, J, f) { const o = []; for (let i = 0; i <= I; i++) for (let j = 0; j <= J; j++) o.push(f(i / I, j / J)); for (let i = 0; i < I; i++) for (let j = 0; j < J; j++) { const c = i * (J + 1) + j; this.i.push(o[c], o[c + J + 1], o[c + 1], o[c + 1], o[c + J + 1], o[c + J + 2]); } return this; }
  ball(x, y, z, r, I, J, a) { return this.grid(I, J, (i, j) => { const b = j * Math.PI, s = Math.sin(b), m = [Math.sin(i * TAU) * s, Math.cos(b), Math.cos(i * TAU) * s]; return this.put(x + m[0] * r, y + m[1] * r, z + m[2] * r, m, a); }); }
  /** For `n` of them, with the numbers `aDo` and `aMo`, four each, that say what each one is doing. */
  done(n) { const g = new THREE.InstancedBufferGeometry(), own = (k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }; g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(this.a, 4)); g.setIndex(this.i); g.setAttribute('shade', new THREE.InstancedBufferAttribute(new Float32Array(n * 2).fill(1), 2)); g.do = own('aDo'); g.mo = own('aMo'); g.boundingSphere = new THREE.Sphere(new V(), 1e4); return g; }
}
/** All of them together. */
export function many(g, skin, n) { const m = new THREE.InstancedMesh(g, skin, n); m.frustumCulled = false; m.receiveShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.userData.noWall = true; return m; }
