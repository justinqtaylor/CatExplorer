import * as THREE from 'three';
import { clamp, damp, lerp } from '../../../core/util.js';
import { Toy } from '../../toy.js';
import { boxGeo } from '../town/parts.js';

// What the smaller things to do between the town, the airport and the two ends of the island have in common.

export const V = THREE.Vector3, rnd = (a, b) => a + (b - a) * Math.random(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** Where the wind goes, and the turn of something that looks into it. It never changes here: the trade wind comes from the east. */
export const WIND = new V(-0.613, 0, -0.79), INTO = Math.atan2(-WIND.x, -WIND.z);
export const plain = (color, roughness = 0.7, more = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...more });
/** One moving piece that throws a shadow. */
export function piece(geo, mat, to, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; m.position.set(x, y, z); to?.add(m); return m; }

/** Something at one place, that sleeps while she is far away. */
export class Spot extends Toy {
  constructor(level, id, x, z) { super(level, id); this.at = new V(x, level.heightAt(x, z), z); this.rest = 0; }
  get far() { return flat(this.cat.pos, this.at); }
  get full() { const a = this.activity; return a.got >= a.cap; }
  /** Says something once, when she comes within r metres. */
  greet(r, text, secs = 5) { if (!this.greeted && this.game.state === 'play' && !this.cat.host && this.far < r) { this.greeted = true; this.game.hud.hint(text, secs); } }
  /** Nobody is looking at it: far away, or behind her back. */
  unseen(at = this.at, near = 3) { const c = this.game.camera, d = this.look3 ||= new V(); c.getWorldDirection(d); const x = at.x - c.position.x, z = at.z - c.position.z, l = Math.hypot(x, z) || 1; return l > 60 || (l > near && (x * d.x + z * d.z) / l < 0.1); }
}

/** A ball, or anything else that is as round as one: it rolls, bounces off walls, and a cat that runs into it pushes it along. o: { pos, v, r, drag, m } with m the mesh. Returns how hard it hit the ground. */
const axis = new V(), turn = new THREE.Quaternion();
export function roll(o, dt, level, { cat, push = 1.12, up = 0.35 } = {}) {
  const ph = level.physics, P = o.pos, v = o.v, x0 = P.x, z0 = P.z; let hit = 0;
  if (cat && !cat.host && cat.pos.y < P.y + 0.4) { const dx = P.x - cat.pos.x, dz = P.z - cat.pos.z, d = Math.hypot(dx, dz), s = Math.sin(cat.yaw), c = Math.cos(cat.yaw), ahead = dx * s + dz * c; if (d < o.r + 0.24 && ahead > -0.05 && cat.speed > 0.5) { const k = cat.speed * push, side = (dx * c - dz * s) / (d || 1); /* it stays in front of her nose, more or less */ v.x = damp(v.x, s * k - c * side * 1.4, 14, dt); v.z = damp(v.z, c * k + s * side * 1.4, 14, dt); o.touched = true; } }
  const still = v.lengthSq() < 0.0016 && o.low; if (still) { v.set(0, 0, 0); return 0; }
  v.y -= 9.8 * dt; const n = Math.max(1, Math.ceil((v.length() * dt) / (o.r * 1.5))); for (let i = 0; i < n; i++) {
    P.addScaledVector(v, dt / n); const a = P.x, b = P.z; P.y -= o.r; if (ph.resolve(P, o.r, o.r * 2, 0.03)) { const nx = P.x - a, nz = P.z - b, l = Math.hypot(nx, nz); if (l > 1e-5) { const k = (v.x * nx + v.z * nz) / l; if (k < 0) { v.x -= (nx / l) * k * 1.45; v.z -= (nz / l) * k * 1.45; o.bumped = -k; } } } P.y += o.r;
    const g = ph.ground(P.x, P.z, P.y + 0.12).y + o.r; o.low = P.y <= g + 0.004; if (P.y <= g) { P.y = g; if (v.y < -0.6) { hit = Math.max(hit, -v.y); v.y *= -up; } else v.y = 0; }
  }
  if (o.low) { const e = 0.1, gx = (ph.ground(P.x + e, P.z, P.y + 0.1).y - ph.ground(P.x - e, P.z, P.y + 0.1).y) / (2 * e), gz = (ph.ground(P.x, P.z + e, P.y + 0.1).y - ph.ground(P.x, P.z - e, P.y + 0.1).y) / (2 * e); v.x -= clamp(gx, -0.6, 0.6) * 7 * dt; v.z -= clamp(gz, -0.6, 0.6) * 7 * dt; const s = Math.hypot(v.x, v.z), k = Math.max(0, s - (o.drag ?? 1.2) * dt) / (s || 1); v.x *= k; v.z *= k; }
  const dx = P.x - x0, dz = P.z - z0, l = Math.hypot(dx, dz); if (l > 1e-5 && o.m) { axis.set(dz / l, 0, -dx / l); o.m.quaternion.premultiply(turn.setFromAxisAngle(axis, l / o.r)); } return hit;
}

/** A laid rope of three strands along some points. */
export function ropeGeo(points, r, { side = 9, step = r * 1.7 } = {}) {
  const c = new THREE.CatmullRomCurve3(points.map((p) => (p.isVector3 ? p : new V(...p)))), l = c.getLength(), n = Math.max(2, Math.ceil(l / step)), g = new THREE.TubeGeometry(c, n, r, side), P = g.attributes.position, o = new V(), U = g.attributes.uv; for (let i = 0; i <= n; i++) { c.getPointAt(i / n, o); for (let j = 0; j <= side; j++) { const k = i * (side + 1) + j, s = 1 + 0.16 * Math.cos(3 * ((j / side) * Math.PI * 2 - ((i / n) * l) / (r * 3.6))); P.setXYZ(k, o.x + (P.getX(k) - o.x) * s, o.y + (P.getY(k) - o.y) * s, o.z + (P.getZ(k) - o.z) * s); U.setXY(k, j / side, ((i / n) * l) / 0.1); } } g.computeVertexNormals(); return g;
}
/** Rope wound tightly round a square post, as many times as `turns`. h: half the width of the post. The lowest turn is at 0. */
export const lash = (h, r, turns) => ropeGeo(Array.from({ length: turns * 24 + 1 }, (_, i) => { const a = (i / 24) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), k = (h + r * 0.9) / (Math.abs(s) ** 7 + Math.abs(c) ** 7) ** (1 / 7); return [s * k, (i / 24) * r * 2.02, c * k]; }), r, { side: 8, step: r * 2 });

/** Some shade: a roof of old iron on four posts. px and pz: half the way between the posts; h0, h1: how high it is in front (+z) and at the back, so that the rain runs away from the road. */
export function shed(k, { c, tin }, Q, { px, pz, h0, h1, over = 0.25, rust = 3 }) {
  const at = (z) => lerp(h1, h0, (z + pz) / (2 * pz)), o = pz + over; for (const s of [-1, 1]) for (const t of [-1, 1]) { k.box(c.weathered, 0.095, at(t * pz) + 0.3, 0.095, s * px, -0.3, t * pz, { solid: false, ry: Q.range(-0.06, 0.06) }); k.cylinder(s * px, t * pz, 0.07, at(t * pz), -0.3, 'nocam'); }
  for (const s of [-1, 1]) { k.beam(c.weathered, [s * px, at(-o) + 0.03, -o], [s * px, at(o) + 0.03, o], 0.06, 0.09); k.beam(c.grey, [s * px, at(pz) - 0.42, pz], [s * (px - 0.42), at(pz) + 0.02, pz], 0.045, 0.06); } for (const z of [-pz, 0, pz]) k.beam(c.weathered, [-px - over, at(z) + 0.09, z], [px + over, at(z) + 0.09, z], 0.045, 0.07);
  const a = Math.atan2(h0 - h1, 2 * pz), L = 2 * pz + 0.7, W = 2 * px + 0.6, n = Math.round(W / 0.8), w = W / n; for (let i = 0; i < n; i++) k.add(i === rust ? c.tinRust : i % 3 === 1 ? tin(0xb9bab4, 0.42) : tin(0xc4c4be, 0.22), boxGeo(w + 0.05, 0.006, L + (i % 2) * 0.08), -W / 2 + (i + 0.5) * w, (h0 + h1) / 2 + 0.14 + (i % 2) * 0.012, 0, -a, Q.range(-0.012, 0.012), 0);
  k.solid(W, L, 0, 0, [at(-L / 2) + 0.15, at(L / 2) + 0.15], h1); return { px, pz, at };
}
