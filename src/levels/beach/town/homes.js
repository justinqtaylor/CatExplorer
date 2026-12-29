import * as THREE from 'three';
import { clamp, lerp, rng, smooth, TAU } from '../../../core/util.js';
import { GLSL_BUMP, GLSL_WIND, patch, shared } from '../../../world/materials.js';
import { Toy } from '../../toy.js';
import { PLANS } from '../homes.js';
import { HOMES } from '../sites.js';
import { SEA } from '../layout.js';
import { TownKit, boxGeo, railing, rubble, ruinWall } from './parts.js';
import { box, gardenWall } from './street.js';
import { hollow } from './open/shell.js';

// The houses all over the island, with what stands in their yards. Where they are and what they look like is in ../homes.js.

const V = THREE.Vector3, HALF = Math.PI / 2, tmp = new V();

/** A roof over the front door on four posts, with a bench under it. */
function porch(k, c, h, R) {
  const w = h.w - 0.25, z0 = h.d, z1 = h.d + 1.75, y0 = 2.62, y1 = 2.3, l = Math.hypot(z1 - z0 + 0.15, y0 - y1), post = R() < 0.5 ? c.trim : c[h.shut]; k.box(c.concrete, 2 * w, 0.76, 1.8, 0, -0.5, z0 + 0.9); k.box(c.concrete, 1.5, 0.63, 0.4, 0, -0.5, z0 + 1.95);
  k.add(c[h.roof] === c.roof ? c.tinWhite : c[h.roof], boxGeo(2 * w + 0.3, 0.03, l), 0, (y0 + y1) / 2, (z0 + z1) / 2 + 0.05, Math.atan2(y0 - y1, z1 - z0)); k.solid(2 * w + 0.3, z1 - z0 + 0.15, 0, (z0 + z1) / 2 + 0.05, [y0 + 0.02, y1 + 0.02], y1 - 0.14); k.beam(post, [-w, y1 - 0.09, z1 - 0.05], [w, y1 - 0.09, z1 - 0.05], 0.1, 0.13);
  for (const x of [-w + 0.05, -0.85, 0.85, w - 0.05]) { k.box(post, 0.1, y1 - 0.4, 0.1, x, 0.25, z1 - 0.05, { tag: 'nocam' }); k.add(post, boxGeo(0.05, 0.3, 0.05), x, y1 - 0.24, z1 - 0.16, 0.78); } if (h.w > 4.25) for (const s of [-1, 1]) railing(k, post, [s * 0.9, z1 - 0.05], [s * (w - 0.1), z1 - 0.05], 0.26, { h: 0.72, every: 0.17, post: 9 });
  const s = R() < 0.5 ? -1 : 1, bx = s * (w - 1.1), bz = z0 + 0.42; k.box(c.brown, 1.3, 0.05, 0.36, bx, 0.66, bz); for (const e of [-1, 1]) k.box(c.brown, 0.07, 0.4, 0.32, bx + e * 0.52, 0.26, bz, { solid: false }); k.add(c.brown, boxGeo(1.3, 0.2, 0.035, 1, true), bx, 1.02, bz - 0.2, -0.12); for (const e of [-1, 1]) k.beam(c.brown, [bx + e * 0.5, 0.68, bz - 0.15], [bx + e * 0.5, 1.12, bz - 0.21], 0.05);
}
/** Water is precious here: a tank that takes the rain from the roof. */
function tank(k, c, h) {
  const x = h.w + 1.15, z = -h.d + 0.95, r = 0.66, y = 0.22; k.box(c.concrete, 1.6, 0.72, 1.6, x, -0.5, z); k.add(c.plastic, new THREE.CylinderGeometry(r, r, 1.42, 30, 1), x, y + 0.71, z); for (let i = 0; i < 6; i++) k.add(c.plastic, new THREE.TorusGeometry(r, 0.022, 6, 30), x, y + 0.14 + i * 0.23, z, HALF); k.add(c.plastic, new THREE.SphereGeometry(r, 30, 8, 0, TAU, 0, HALF).scale(1, 0.38, 1), x, y + 1.42, z); k.add(c.plastic, new THREE.CylinderGeometry(0.2, 0.22, 0.12, 18), x, y + 1.7, z); k.cylinder(x, z, r, y + 1.62, -0.4);
  k.beam(c.trim, [h.w + 0.1, 2.64, z], [x, 2.52, z], 0.07); k.beam(c.trim, [x, 2.55, z], [x, y + 1.7, z], 0.07); k.add(c.iron, new THREE.CylinderGeometry(0.02, 0.02, 0.12, 8), x, y + 0.12, z + r + 0.04, HALF);
}
const gas = (k, c, h) => { const z = -h.d + 1.3; k.box(c.concrete, 0.42, 0.6, 1.0, -h.w - 0.32, -0.5, z); for (const s of [-1, 1]) { const x = -h.w - 0.33, q = z + s * 0.23; k.add(c.chrome, new THREE.CylinderGeometry(0.17, 0.17, 0.86, 20), x, 0.55, q); k.add(c.chrome, new THREE.SphereGeometry(0.17, 20, 6, 0, TAU, 0, HALF).scale(1, 0.6, 1), x, 0.98, q); k.add(c.chrome, new THREE.CylinderGeometry(0.1, 0.1, 0.14, 14, 1, true), x, 1.14, q); } k.solid(0.36, 0.86, -h.w - 0.33, z, 1.1, 0); k.beam(c.iron, [-h.w - 0.3, 1.1, z], [-h.w + 0.02, 1.35, z], 0.02); };
/** Fish pots of wire, waiting for the season. */
const pots = (k, c, h, R) => { const x0 = h.w + 0.9, z0 = 0.3; for (const [dx, y, dz, a] of [[0, 0, 0, 0.1], [0.05, 0, 1.0, -0.15], [0.0, 0.42, 0.45, 0.3]]) { const x = x0 + dx, z = z0 + dz, cs = Math.cos(a), sn = Math.sin(a), at = (p, q) => [x + p * cs + q * sn, z - p * sn + q * cs], bar = (A, B, t = 0.012) => k.beam(c.rust, A, B, t); for (const s of [-1, 1]) { for (let i = 0; i <= 8; i++) { const p = -0.45 + i * 0.1125, [ax, az] = at(p, s * 0.42); bar([ax, y, az], [ax, y + 0.4, az]); } for (let i = 0; i <= 7; i++) { const q = -0.42 + i * 0.12, [ax, az] = at(s * 0.45, q); bar([ax, y, az], [ax, y + 0.4, az]); } for (const v of [0, 0.13, 0.27, 0.4]) { const [a0, a1] = at(-0.45, s * 0.42), [b0, b1] = at(0.45, s * 0.42), [c0, c1] = at(s * 0.45, -0.42), [d0, d1] = at(s * 0.45, 0.42); bar([a0, y + v, a1], [b0, y + v, b1]); bar([c0, y + v, c1], [d0, y + v, d1]); } } for (let i = 0; i <= 8; i++) { const [a0, a1] = at(-0.45 + i * 0.1125, -0.42), [b0, b1] = at(-0.45 + i * 0.1125, 0.42); bar([a0, y + 0.4, a1], [b0, y + 0.4, b1]); } for (let i = 1; i < 7; i++) { const [a0, a1] = at(-0.45, -0.42 + i * 0.12), [b0, b1] = at(0.45, -0.42 + i * 0.12); bar([a0, y + 0.4, a1], [b0, y + 0.4, b1]); } k.solid(0.9, 0.84, x, z, y + 0.42, y - 0.3, a); } k.add(c.boatRed, new THREE.SphereGeometry(0.13, 14, 10), x0 + 0.1, 0.95, z0 + 0.4); k.solid(0.2, 0.2, x0 + 0.1, z0 + 0.4, 1.06, 0.8); };
/** A picket fence along the front, with a gap for the path. */
function pickets(k, c, h, z, gap, R) {
  const m = R() < 0.5 ? c.board : c.weathered, H = 0.82; for (const [a, b] of [[-h.w - 1.7, gap - 0.7], [gap + 0.7, h.w + 1.7]]) { const l = b - a, n = Math.round(l / 0.155); for (let i = 0; i <= n; i++) { if (R() < 0.03) continue; const x = lerp(a, b, i / n), t = (R() - 0.5) * 0.05, q = H - R() * 0.03; k.add(m, boxGeo(0.085, q, 0.02, 1, true), x, q / 2 + 0.02, z + 0.035, 0, 0, t); } for (const y of [0.22, 0.62]) k.beam(m, [a, y, z], [b, y, z], 0.035, 0.07); const p = Math.max(1, Math.round(l / 2)); for (let i = 0; i <= p; i++) k.box(m, 0.09, H + 0.5, 0.09, lerp(a, b, i / p), -0.45, z - 0.04, { solid: false }); k.solid(l, 0.12, (a + b) / 2, z, H, -0.4); }
}
/** Four walls, a doorway, and what the hurricanes have left of the roof. */
function ruin(k, c, h, R, seed) {
  const { w, d } = h, m = seed % 2 ? c.ruin : c.ruinPale, side = (a, b, open, s, lo = 1.4, hi = 2.9) => ruinWall(k, m, a, b, { lo, hi, seed: seed * 5 + s, t: 0.42, open }), L = 2 * w, D = 2 * d; side([-w, d], [w, d], [[w - 0.6, w + 0.55, -0.2, 2.05], [0.9, 1.8, 0.9, 2.0], [L - 1.8, L - 0.9, 0.9, 2.0]], 1); side([w, d], [w, -d], [[D / 2 - 0.45, D / 2 + 0.45, 0.9, 1.95]], 2, 1.6, 3.2); side([w, -d], [-w, -d], [[1.4, 2.3, 0.9, 2.0], [L - 3.2, L - 1.4, 0.5, 9]], 3, 0.9, 2.5); side([-w, -d], [-w, d], [[D / 2 - 0.5, D / 2 + 0.4, 0.9, 1.95]], 4);
  rubble(k, m, R, 34, 0, 0, L - 0.6, D - 0.6, 0.02, { max: 0.36 }); rubble(k, m, R, 26, -w + 2.2, -d - 0.7, 3.4, 1.6, 0.0, { max: 0.42 }); rubble(k, m, R, 12, w + 0.7, 0.5, 1.2, 4, 0.0, { max: 0.3 }); for (const [a, b] of [[[-w + 0.4, 2.0, 0.6], [1.0, 0.1, -0.9]], [[0.5, 0.12, 1.4], [w - 0.7, 0.28, -1.2]], [[-w + 0.7, 0.1, -1.4], [-0.4, 0.16, 0.2]]]) k.beam(c.weathered, a, b, 0.12, 0.09); k.box(c.weathered, 1.35, 0.14, 0.4, -0.02, 2.06, d, { solid: false }); for (let i = 0; i < 2; i++) k.add(c.tinRust, boxGeo(0.8, 0.012, 1.7), -1.6 + i * 1.1, 0.12 + i * 0.05, -0.5 + i * 0.4, 0.08, 0.5 + i, 0.06);
}

/** Takes down the solid things of a plan, so that every house of that plan can have them. */
class Notes { constructor() { this.list = []; } addBox(o) { this.list.push(o); return o; } addCylinder(o) { this.list.push(o); return o; } }
/** One plan: its shape as meshes, its solid things, and where its washing lines hang. The yard in front is a shape of its own, because not everybody has room for one. `open`: the one house of this plan that can be gone into, hollow and with its door ajar. */
function plan(mats, c, h, n, open) {
  const P = [new Notes(), new Notes()], k = new TownKit(P[0], {}), y = new TownKit(P[1], {}), R = rng(300 + n * 17), { w, d } = h, lines = [], doors = []; let gate = 0;
  if (h.ruin) ruin(k, c, h, R, n);
  else if (h.shed) {
    doors.push([w > 2.6 ? -0.8 : 0, d, 0]); const H = 2.15 + 0.1 * (n % 3), mat = h.plank ? c.weathered : c[h.paint]; box(k, mats, { w, d, h: H + 0.25, wall: mat, roof: c[h.roof], rise: 0.55, gable: false, ridge: w - d > 0.4 ? w - d : 0, over: 0.2, shut: c[h.shut], front: [[w > 2.6 ? -0.8 : 0, 'door', 0.95], ...(w > 2.6 ? [[1.3, 'win', 0.8, 0.8]] : [])], back: [], ends: [] });
  } else {
    const door = h.porch || R() < 0.4 ? 0 : (R() < 0.5 ? -1 : 1) * 0.7, rise = R.range(1.15, 1.6) * (d > 4 ? 1.25 : 1), far = w - 1.25, wide = R() < 0.35 ? 1.25 : 0.95, front = [[-far, 'win', wide], [door, 'door', 0.95], [far, 'win', wide]], back = [[-w * 0.45, 'win'], [w * 0.5, 'win', 0.8, 1.0]], ends = d > 3.7 ? [[-d * 0.42, 'win', 0.85, 1.05], [d * 0.42, 'win', 0.85, 1.05]] : [[R.range(-0.5, 0.5), 'win', 0.85, 1.05]]; gate = door; doors.push([door, d, 0]);
    if (w > 5.6) front.push([(door - far) / 2, 'win', 0.95], [(door + far) / 2, 'win', 0.95]); if (w > 6.5) { back.push([0, 'door', 0.9]); doors.push([0, -d, Math.PI]); }
    box(k, mats, { w, d, h: 2.75, wall: c[h.paint], roof: c[h.roof], rise, ridge: h.gable ? 0 : Math.max(0.6, w - d * 0.9), gable: h.gable, shut: c[h.shut], front, back, ends, hollow: open && hollow(open) });
    if (h.porch) porch(k, c, h, R); if (h.tank) tank(k, c, h); if (h.gas) gas(k, c, h); if (n % 9 === 6) pots(k, c, h, R); const z = d + 2.65, m = -d - 1.9;
    if (h.wall === 'plaster') gardenWall(y, c, -w - 1.7, w + 1.7, z, gate, 0.78, { gateMat: c[h.shut], stone: R() < 0.6, R }); else if (h.wall === 'picket') pickets(y, c, h, z, gate, R); else if (h.wall === 'stone') for (const [a, b] of [[-w - 1.7, gate - 0.75], [gate + 0.75, w + 1.7]]) ruinWall(y, c.coral, [a, z], [b, z], { lo: 0.45, hi: 0.72, t: 0.42, seed: n * 3 + (a > 0 ? 1 : 0), piece: 0.6 });
    // A row of shells or stones along the path to the door
    for (const s of [-1, 1]) for (let q = d + (h.porch ? 2.25 : 0.95); q < z - 0.3; q += 0.3) { const g = new THREE.IcosahedronGeometry(0.09, 1); g.scale(1, 0.6, 1.1); y.add(c.white, g, gate + s * 0.72, 0.03, q, 0, q * 9); }
    if (h.line) { const a = [-w + 0.4, m], b = [Math.min(w - 0.6, -w + 9), m]; for (const [x, q] of [a, b]) { k.box(c.weathered, 0.1, 2.35, 0.1, x, -0.5, q, { tag: 'nocam' }); k.beam(c.weathered, [x, 1.78, q - 0.34], [x, 1.78, q + 0.34], 0.07); } for (const s of [-0.28, 0.28]) lines.push([[a[0], a[1] + s], [b[0], b[1] + s]]); }
  }
  k.finish(); y.finish(); const parts = (q) => q.group.children.map((m) => { m.geometry.computeBoundingSphere(); return { geometry: m.geometry, material: m.material, cast: m.castShadow }; }); return { h, house: parts(k), yard: parts(y), solid: P[0].list, fence: P[1].list, eye: k.eye || [], lines, doors, r: Math.hypot(w + 2.6, d + 3.2, 2.5) };
}
/** For far away: four walls with dark windows, and a roof. White, so that every house can have its own colours. */
function distant() {
  const walls = new THREE.BoxGeometry(2, 1, 2).translate(0, 0.5, 0).toNonIndexed(), P = [], tri = (...p) => P.push(...p.flat()), e = 1.06, a = [-e, 1, e], b = [e, 1, e], c = [e, 1, -e], d = [-e, 1, -e], l = [-0.42, 1.52, 0], r = [0.42, 1.52, 0]; tri(a, b, r); tri(a, r, l); tri(c, d, l); tri(c, l, r); tri(b, c, r); tri(d, a, l); const roof = new THREE.BufferGeometry(); roof.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); roof.computeVertexNormals(); walls.deleteAttribute('uv');
  const win = [], quad = (x, y, z, w, h, s) => { const q = [[x - w, y, z], [x + w, y, z], [x + w, y + h, z], [x - w, y + h, z]]; if (s < 0) q.reverse(); for (const i of [0, 1, 2, 0, 2, 3]) win.push(...q[i]); }; for (const s of [-1, 1]) for (const x of [-0.62, 0, 0.62]) quad(x, x ? 0.38 : 0.08, s * 1.004, 0.10, x ? 0.4 : 0.7, s); const glass = new THREE.BufferGeometry(); glass.setAttribute('position', new THREE.Float32BufferAttribute(win, 3)); glass.computeVertexNormals(); return { walls, roof, glass };
}
const TONE = { kerb: 0xf4f3ee, white: 0xf6f4ec, lilacWall: 0xd9cfe0, roof: 0xe9e8e3, tinWhite: 0xe6e6e2, tinOld: 0xb0705c, tinRust: 0x8a4a30, tinFaded: 0xb23c32 }, NEAR = 190;

/** All of them. Those near the camera and in view are drawn with every slat, the rest as plain boxes. */
class Village {
  constructor(level, plans, own) {
    const planOf = (h) => own.get(h.id) || plans[h.plan]; this.level = level; this.list = HOMES.map((h) => { const y = SEA + h.y, m = new THREE.Matrix4().makeRotationY(h.yaw).setPosition(h.x, y, h.z), p = PLANS[h.plan]; return { h, m, p: planOf(h), c: new V(h.x, y + 1.6, h.z), r: planOf(h).r, wall: new THREE.Color(TONE[p.paint] || 0xf0eee6), roof: new THREE.Color(TONE[p.roof] || 0xe0e0dc), far: m.clone().multiply(new THREE.Matrix4().makeScale(h.w, 2.75, h.d)) }; });
    this.group = new THREE.Group(); level.scene.add(this.group); const all = [...plans, ...own.values()], cap = all.map((p) => this.list.filter((o) => o.p === p).length), inst = (g, mat, n, cast) => { const m = new THREE.InstancedMesh(g, mat, Math.max(1, n)); m.count = 0; m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; this.group.add(m); return m; };
    this.sets = all.map((p, i) => ({ p, house: p.house.map((q) => inst(q.geometry, q.material, cap[i], q.cast)), yard: p.yard.map((q) => inst(q.geometry, q.material, cap[i], q.cast)) })); const D = distant(), n = HOMES.length, flat = (o) => new THREE.MeshStandardMaterial({ roughness: 0.92, ...o }); this.away = [inst(D.walls, flat({}), n, true), inst(D.roof, flat({ side: THREE.DoubleSide }), n, true), inst(D.glass, flat({ color: 0x3c4347, roughness: 0.5 }), n, false)]; for (const m of this.away.slice(0, 2)) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    this.F = new THREE.Frustum(); this.M = new THREE.Matrix4(); this.S = new THREE.Sphere(); this.key = '';
  }
  /** For the camera, see core/walls.js: where each one stands and what it looks like. */
  copies() { const all = (list) => { const g = new THREE.Group(); for (const q of list) g.add(new THREE.Mesh(q.geometry, q.material)); return g; }, G = new Map(this.sets.map(({ p }) => [p, [all([...p.house, ...p.eye]), all([...p.house, ...p.yard, ...p.eye])]])); return this.list.map(({ h, p, c }) => ({ x: h.x, y: c.y - 1.6, z: h.z, yaw: h.yaw, r: p.r, group: G.get(p)[h.yard ? 1 : 0] })); }
  /** Which ones are near enough and in view. Their shadows reach further than they do themselves. */
  update(cam) {
    const near = [], far = []; let key = ''; this.F.setFromProjectionMatrix(this.M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (let i = 0; i < this.list.length; i++) { const o = this.list[i], d = Math.hypot(o.c.x - cam.position.x, o.c.z - cam.position.z) - o.r; if (o.p.h.ruin && d > NEAR) continue; if (d > NEAR) { far.push(o); continue; } this.S.center.copy(o.c); this.S.radius = o.r + 2.5; if (d < 42 || this.F.intersectsSphere(this.S)) { near.push(o); key += i + ','; } }
    key += far.length; if (key === this.key) return; this.key = key;
    for (const s of this.sets) { let a = 0, b = 0; for (const o of near) { if (o.p !== s.p) continue; for (const m of s.house) m.setMatrixAt(a, o.m); a++; if (o.h.yard) { for (const m of s.yard) m.setMatrixAt(b, o.m); b++; } } for (const m of s.house) { m.count = a; m.visible = a > 0; m.instanceMatrix.needsUpdate = true; } for (const m of s.yard) { m.count = b; m.visible = b > 0; m.instanceMatrix.needsUpdate = true; } }
    const [w, r, g] = this.away; far.forEach((o, i) => { for (const m of this.away) m.setMatrixAt(i, o.far); w.setColorAt(i, o.wall); r.setColorAt(i, o.roof); }); for (const m of this.away) { m.count = far.length; m.instanceMatrix.needsUpdate = true; } w.instanceColor.needsUpdate = r.instanceColor.needsUpdate = true;
  }
}

/** Builds them all. What hangs on the washing lines is in `wash`. */
export function buildHomes(level, mats) {
  const c = { ...mats.c, plastic: mats.paint(0x141517, 0.55) }, plans = PLANS.map((h, n) => plan(mats, c, h, n)), own = new Map(HOMES.filter((h) => h.open).map((h) => [h.id, plan(mats, c, PLANS[h.plan], h.plan, h.open)])), lines = [], roofs = {}, doors = [], ph = level.physics, p = new V();
  HOMES.forEach((h, n) => {
    const P = own.get(h.id) || plans[h.plan], y0 = SEA + h.y, cs = Math.cos(h.yaw), sn = Math.sin(h.yaw), at = (x, z) => [h.x + x * cs + z * sn, h.z - x * sn + z * cs], up = (t) => (Array.isArray(t) ? [t[0] + y0, t[1] + y0] : t + y0);
    for (const o of h.yard ? [...P.solid, ...P.fence] : P.solid) { const [x, z] = at(o.x, o.z), q = o.r ? ph.addCylinder({ x, z, r: o.r, top: up(o.top), bottom: up(o.bottom), tag: o.tag }) : ph.addBox({ x, z, hx: o.hx, hz: o.hz, yaw: (o.yaw || 0) + h.yaw, top: up(o.top), bottom: up(o.bottom), tag: o.tag }); q.foot = o.foot; }
    for (const [u, v, turn] of P.doors) { if (h.open && !turn) continue; const [x, z] = at(u, v); doors.push({ id: h.id, x, y: y0 + (P.h.porch && !turn ? 0.26 : 0.02), z, yaw: h.yaw + turn }); }
    if (!P.h.shed && !P.h.ruin) { const [x, z] = at(0, P.h.d); roofs[h.id] = p.clone().set(x, y0 + 2.7, z); } P.lines.forEach(([a, b], i) => { const [ax, az] = at(...a), [bx, bz] = at(...b); lines.push({ a: new V(ax, y0 + 1.8, az), b: new V(bx, y0 + 1.8, bz), yaw: h.yaw, seed: n * 2 + i }); });
  });
  const village = new Village(level, plans, own); return { village, roofs, doors, wash: new Wash(level, lines, c) };
}

/** One piece of washing as a grid that hangs down from y = 0, about 1 wide and 1 long. `bend(u, v)` moves the corners, so that a sheet becomes a shirt. */
function cloth(pieces) {
  const P = [], U = [], I = []; for (const [x0, x1, y0, y1, nx, ny, bend] of pieces) { const b = P.length / 3; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = i / nx, v = j / ny, [dx, dy] = bend?.(u, v) || [0, 0], x = lerp(x0, x1, u) + dx, y = lerp(y0, y1, v) + dy; P.push(x, -y, 0); U.push(x + 0.5, y); if (i < nx && j < ny) { const q = b + j * (nx + 1) + i; I.push(q, q + nx + 1, q + 1, q + 1, q + nx + 1, q + nx + 2); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
/** How far cloth sinks between two pegs. */
const dip = (u, k) => k * Math.sin(Math.min(1, Math.max(0, (u - 0.1) / 0.8)) * Math.PI);
/** Wide, long, shape, colours: a sheet, a towel, a shirt held by the shoulders, trousers held by the waist. */
const KINDS = [
  { w: 1.5, h: 1.2, geo: () => cloth([[-0.5, 0.5, 0, 1, 20, 12, (u, v) => [0, dip(u, 0.055) * (1 - v * 0.6)]]]), colors: [0xe9e6dc, 0xd3dfe6, 0xe8d6bf] }, { w: 0.62, h: 1.0, geo: () => cloth([[-0.5, 0.5, 0, 1, 8, 12, (u, v) => [0, dip(u, 0.03) * (1 - v * 0.6)]]]), colors: [0x4a959b, 0xc97a4c, 0xdcc265, 0xa33f3a, 0xe6e2d6] },
  { w: 0.62, h: 0.78, /** with its sleeves */ span: 1.5, geo: () => { const arm = (s) => [s > 0 ? 0.36 : -0.74, s > 0 ? 0.74 : -0.36, 0, 0.30, 5, 4, (u, v) => { const o = s > 0 ? u : 1 - u; return [-s * o * v * 0.10, o * 0.24 + 0.02]; }]; return cloth([[-0.40, 0.40, 0, 1, 10, 12, (u, v) => [(u - 0.5) * 0.12 * v, (Math.abs(u - 0.5) < 0.2 ? 0.075 * Math.cos((u - 0.5) * 7.85) : 0) * (1 - v) ** 6 + 0.02 * Math.abs(u - 0.5) * (1 - v)]], arm(1), arm(-1)]); }, colors: [0xd9e2e6, 0x7499b6, 0xb96d52, 0x8fa57a, 0xd8bc60] },
  { w: 0.5, h: 1.0, geo: () => cloth([[-0.42, 0.42, 0, 0.30, 8, 4, (u, v) => [0, dip(u, 0.02) * (1 - v)]], [-0.45, -0.015, 0.30, 1, 5, 9, (u, v) => [(1 - u) * 0.03 * v, 0]], [0.015, 0.45, 0.30, 1, 5, 9, (u, v) => [-u * 0.03 * v, 0]]]), colors: [0x34445f, 0xa28c66, 0x4f534c] },
];
const BACK = 100;
/** Washing on the lines behind the houses. It moves in the wind, and three good swats bring a piece down. Somebody hangs it up again while she is away. */
class Wash extends Toy {
  constructor(level, lines, c) {
    super(level, 'wash'); this.items = []; const k = new TownKit(null, {}), sets = KINDS.map(() => []);
    for (const l of lines) {
      const R = rng(700 + l.seed * 13), len = l.a.distanceTo(l.b), dir = l.b.clone().sub(l.a).normalize(), at = (d) => l.a.clone().addScaledVector(dir, d).setY(l.a.y - 0.10 * 4 * (d / len) * (1 - d / len)); for (let i = 0; i < 8; i++) k.beam(c.trim, at((i / 8) * len).toArray(), at(((i + 1) / 8) * len).toArray(), 0.008);
      for (let d = R.range(0.3, 0.8); ;) { const n = [0, 1, 1, 2, 2, 3][(R() * 6) | 0], K = KINDS[n], w = K.w * R.range(0.9, 1.1), h = K.h * R.range(0.92, 1.05), room = w * (K.span || 1); if (d + room > len - 0.2) break; const p = at(d + room / 2), o = { kind: n, w, h, x: p.x, y: p.y, z: p.z, yaw: Math.atan2(-dir.z, dir.x), color: K.colors[(R() * K.colors.length) | 0], a: 0, v: 0, hits: 0, down: 0, off: null, i: sets[n].length }; o.ground = level.heightAt(p.x, p.z); sets[n].push(o); this.items.push(o); for (const s of [-1, 1]) k.beam(c.pine, [p.x + dir.x * s * w * 0.4, p.y - 0.05, p.z + dir.z * s * w * 0.4], [p.x + dir.x * s * w * 0.4, p.y + 0.045, p.z + dir.z * s * w * 0.4], 0.016); d += room + R.range(0.08, 0.6); }
    }
    k.finish(level.scene); level.fade(k.group, 0, 110); this.meshes = KINDS.map((K, n) => {
      const g = K.geo(), list = sets[n], m = patch(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.92, envMapIntensity: 0.7 }), { key: 'washing', uniforms: { uTime: shared.uTime, uNoise: shared.uNoise, uSun: shared.uSun }, vertHead: GLSL_WIND + ' uniform vec3 uSun; attribute vec4 aHang; varying vec2 vC;', vert: { beginnormal_vertex: 'float wsD = -position.y*aHang.w; vec2 wsAt = (instanceMatrix*vec4(0.,0.,0.,1.)).xz; vec2 wsW = windAt(wsAt); float wsA = (dot(wsW, vec2(instanceMatrix[2].x, instanceMatrix[2].z))*.55*aHang.y + aHang.x), wsR = (sin(position.x*5.+uTime*3.3+wsAt.x)*.6+sin(position.y*7.-uTime*4.1+wsAt.y))*.035*wsD*(aHang.y*(.4+length(wsW))+.35*(1.-aHang.y)); objectNormal = normalize(vec3(-cos(position.x*5.+uTime*3.3+wsAt.x)*.16*aHang.y, sin(wsA), cos(wsA)));', begin_vertex: 'transformed = vec3(position.x*aHang.z, -cos(wsA)*wsD + sin(wsA)*wsR, sin(wsA)*wsD + cos(wsA)*wsR); vC = uv + fract(wsAt*3.7);' }, vertReplace: { shadowmap_vertex: '#ifdef USE_SHADOWMAP\n worldPosition.xyz += uSun*.25;\n#endif\n#include <shadowmap_vertex>' }, fragHead: 'varying vec2 vC; uniform sampler2D uNoise; uniform vec3 uSun; float folds;' + GLSL_BUMP, frag: { color_fragment: 'vec4 cA = texture2D(uNoise, vC*vec2(.31,.17)+.3), cB = texture2D(uNoise, vC*vec2(1.7,.45)); float fd = (sin(vC.x*21. + cA.r*9. + vC.y*1.5)*.5+.5)*(.35+.65*vC.y); folds = fd*.016 + (cB.g-.5)*.007 + (cA.g-.5)*.05; diffuseColor.rgb *= .88 + .12*fd;', lights_fragment_end: 'if (wsT) { reflectedLight.directDiffuse *= (.35 + .35*diffuseColor.rgb); reflectedLight.directSpecular *= 0.; }', normal_fragment_maps: 'normal = bumpN(-vViewPosition, normal, folds); vec3 wsS = normalize((viewMatrix*vec4(uSun,0.)).xyz); bool wsT = dot(normal, wsS) < 0.; if (wsT) normal = reflect(normal, wsS);' } }); // the sun comes through thin cloth
      const q = new THREE.InstancedMesh(g, m, list.length), hang = (q.hang = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 4), 4)), C = new THREE.Color(); g.setAttribute('aHang', hang); list.forEach((o, i) => { o.mesh = q; hang.setXYZW(i, 0, 1, o.w, o.h); q.setMatrixAt(i, new THREE.Matrix4().makeRotationY(o.yaw).setPosition(o.x, o.y, o.z)); q.setColorAt(i, C.set(o.color)); }); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; level.scene.add(q); return q;
    }); this.near = [];
  }
  markers() { return this.near.map((o) => ({ pos: new V(o.x, o.y - o.h * 0.8, o.z), label: 'Washing' })); }
  target(p) {
    if (p.host) return null; let best = null, bd = 1.5; for (const o of this.near) { if (o.off) continue; const d = Math.hypot(o.x - p.pos.x, o.z - p.pos.z); if (d < bd && p.pos.y < o.y) { bd = d; best = o; } } if (!best) return null;
    return { pos: tmp.set(best.x, Math.min(best.y - 0.2, best.y - best.h + 0.15), best.z).clone(), label: 'Bat at it', range: 1.8, act: () => { p.yaw = Math.atan2(best.x - p.pos.x, best.z - p.pos.z); p.swat(); this.level.later(0.1, () => this.#hit(best, p)); } };
  }
  #hit(o, p) {
    if (o.off) return; const s = Math.sign((o.x - p.pos.x) * Math.sin(o.yaw) + (o.z - p.pos.z) * Math.cos(o.yaw)) || 1; o.v += s * 5.5; o.hits++; this.game.audio.hiss({ f0: 900, f1: 500, t: 0.12, g: 0.05 }); if (o.hits < 3) return;
    o.off = { t: 0, s, x: o.x, z: o.z, vx: Math.sin(o.yaw) * s * 0.7, vz: Math.cos(o.yaw) * s * 0.7 }; this.game.audio.tone({ f: 1500, f1: 700, t: 0.05, g: 0.04, type: 'square' }); this.earn(3, 'Off the line', new V(o.x, o.y - o.h / 2, o.z));
  }
  #put(o, x, y, z, still) { const M = (this.m ||= new THREE.Matrix4()); M.makeRotationY(o.yaw).setPosition(x, y, z); o.mesh.setMatrixAt(o.i, M); o.mesh.instanceMatrix.needsUpdate = true; o.mesh.hang.setY(o.i, still ? 0 : 1); }
  update(dt) {
    const p = this.cat.pos; if ((this.wait = (this.wait || 0) - dt) < 0) { this.wait = 0.4; this.near = this.items.filter((o) => Math.hypot(o.x - p.x, o.z - p.z) < 24); const far = this.near.length === 0 && this.items.every((o) => Math.hypot(o.x - p.x, o.z - p.z) > 150); for (const m of this.meshes) m.visible = !far; }
    for (const o of this.items) {
      if (o.off) {
        const f = o.off; f.t += dt; if (f.t < 1.4) { const u = clamp(f.t / 0.75), y = lerp(o.y, o.ground + 0.035, u * u); f.x = o.x + f.vx * u; f.z = o.z + f.vz * u; o.a = lerp(o.a, f.s * (HALF - 0.05), smooth(0.35, 0.95, u) * Math.min(1, dt * 14)); this.#put(o, f.x, y, f.z, u > 0.6); o.mesh.hang.setX(o.i, o.a); o.mesh.hang.needsUpdate = true; }
        else if (f.t > BACK && Math.hypot(o.x - p.x, o.z - p.z) > 45) { o.off = null; o.hits = 0; o.a = o.v = 0; this.#put(o, o.x, o.y, o.z, false); o.mesh.hang.setX(o.i, 0); o.mesh.hang.needsUpdate = true; } continue;
      }
      if (Math.abs(o.a) < 0.002 && Math.abs(o.v) < 0.01) continue; o.v += (-o.a * 16 - o.v * 1.5) * dt; o.a = clamp(o.a + o.v * dt, -1.15, 1.15); o.mesh.hang.setX(o.i, o.a); o.mesh.hang.needsUpdate = true;
    }
  }
}
