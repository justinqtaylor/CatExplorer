import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, rng, smooth, TAU } from '../../../core/util.js';
import { heightAt, noise, ROCK, rockMaps } from './ground.js';
import { Life } from './life.js';
import { rest } from './pace.js';
import { wet } from './water.js';

// Where the dive boat goes: further along the reef than she gets from the dock. The boat lies over it, and one sees it from below. Its line leads down to an old anchor that some salt ship had to leave here, two hundred years ago.
// All of this is only there when she has come with the boat.

const V3 = THREE.Vector3, v = new V3(), w = new V3(), ANCHOR = { x: -26.5, z: 17.5, yaw: 0.75 }, HULL = { x: -30, z: 30.5, yaw: Math.PI / 2 };
const tube = (pts, r, n, rad = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => (p.isVector3 ? p : new V3(...p)))), n, r, rad);

/** The ladder at the gap in the side, in the measures of the boat. The same one hangs there above the water. */
export function ladder() { const l = []; for (const z of [-4.38, -4.02]) l.push(tube([[1.62, 0.60, z], [1.80, 0.72, z], [1.99, 0.62, z], [2.02, 0.3, z], [2.03, -0.5, z], [2.03, -1.1, z]], 0.017, 26)); for (let i = 0; i < 6; i++) l.push(new THREE.BoxGeometry(0.07, 0.022, 0.36).translate(2.03, 0.28 - i * 0.26, -4.2)); return mergeGeometries(l.map((g) => (g.index ? g.toNonIndexed() : g))); }

/** The line to the anchor, as far as it is above the water: from the cleat over the edge of the bow. Under water it goes on, see Site.build(). */
export const line = () => tube([[1.02, 1.45, 3.9], [0.66, 1.51, 4.8], [0.34, 1.56, 5.6], [0.37, 1.2, 5.80], [0.52, 0.2, 5.86], [0.80, -0.9, 5.92]], 0.019, 48, 7);

/** One closed skin: a tube has a seam along its side that would else open when it is dented. */
const weld = (g) => { for (const n of Object.keys(g.attributes)) if (n !== 'position') g.deleteAttribute(n); const q = mergeVertices(g, 1e-4); q.computeVertexNormals(); return q; };
/** Iron that has been down here for two hundred years: thicker than it was, and uneven. */
function crust(geo, k = 0.03) { const P = geo.attributes.position, N = geo.attributes.normal; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), d = k * (0.5 + noise(x * 5, y * 5, z * 5) + 0.6 * noise(x * 13, y * 13, z * 13 + 4)); P.setXYZ(i, x + N.getX(i) * d, y + N.getY(i) * d, z + N.getZ(i) * d); } geo.computeVertexNormals(); return geo; }
/** An anchor as the salt ships had them. The shank lies along z, the ring is at the far end; the arms stand upright. */
function anchorGeo() {
  const all = [], bar = (pts, r0, r1, n = 60, rad = 14) => { const c = new THREE.CatmullRomCurve3(pts.map((p) => new V3(...p))), g = new THREE.TubeGeometry(c, n, 1, rad), P = g.attributes.position, o = new V3(); for (let i = 0; i <= n; i++) { const t = i / n, r = typeof r1 === 'function' ? r1(t) : lerp(r0, r1, t); c.getPointAt(t, o); for (let j = 0; j <= rad; j++) { const q = i * (rad + 1) + j; P.setXYZ(q, o.x + (P.getX(q) - o.x) * r, o.y + (P.getY(q) - o.y) * r, o.z + (P.getZ(q) - o.z) * r); } } g.computeVertexNormals(); all.push(g); return c; };
  bar([[0, 0, 0], [0, 0, 1.2], [0, 0, 2.4], [0, 0, 3.5]], 0.125, 0.08); bar([[0, -1.28, 0.62], [0, -0.86, 0.2], [0, 0, -0.08], [0, 0.86, 0.2], [0, 1.28, 0.62]], 0, (t) => lerp(0.055, 0.135, smooth(0, 0.42, Math.min(t, 1 - t))), 80); bar([[-1.35, 0, 3.12], [-0.5, 0, 3.12], [0.5, 0, 3.12], [1.35, 0, 3.12]], 0.05, 0.05, 40); for (const s of [-1, 1]) all.push(new THREE.SphereGeometry(0.105, 18, 12).translate(s * 1.36, 0, 3.12)); all.push(new THREE.SphereGeometry(0.084, 14, 10).translate(0, 0, 3.5), new THREE.TorusGeometry(0.21, 0.036, 10, 34).rotateY(1.2).translate(0, -0.05, 3.68));
  // The two hands of it: broad plates like the blades of a spade
  for (const s of [-1, 1]) { const g = new THREE.SphereGeometry(1, 26, 16).scale(0.27, 0.36, 0.045), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i) / 0.36; P.setX(i, P.getX(i) * lerp(1.15, 0.55, smooth(-0.4, 1, y))); } all.push(g.rotateX(s > 0 ? 0.80 : Math.PI - 0.80).translate(0, s * 1.03, 0.30)); }
  const g = mergeGeometries(all.map((k) => { const q = k.index ? k.toNonIndexed() : k; for (const n of Object.keys(q.attributes)) if (n !== 'position' && n !== 'normal') q.deleteAttribute(n); return q; })); return weld(g);
}
/** His glove: yellow rubber, black at the wrist. */
export function gloveGeo() {
  const l = [], add = (g, c) => { const q = g.index ? g.toNonIndexed() : g, n = q.attributes.position.count, C = new Float32Array(n * 3); for (let i = 0; i < n; i++) C.set(c, i * 3); q.setAttribute('color', new THREE.BufferAttribute(C, 3)); q.deleteAttribute('uv'); l.push(q); }, Y = [0.92, 0.60, 0.03], K = [0.03, 0.035, 0.04]; add(new THREE.SphereGeometry(1, 20, 14).scale(0.047, 0.020, 0.056), Y); [[-0.034, 0.055, 0.22], [-0.012, 0.066, 0.06], [0.011, 0.063, -0.08], [0.033, 0.048, -0.24]].forEach(([x, len, a], i) => add(tube([[x, 0.002, 0.03], [x - Math.sin(a) * len * 0.5, 0.010, 0.03 + len * 0.6], [x - Math.sin(a) * len, 0.002 - (i % 2) * 0.006, 0.032 + len * 1.1]], 0.0115, 10), Y)); for (const [x, len, a] of [[-0.034, 0.055, 0.22], [-0.012, 0.066, 0.06], [0.011, 0.063, -0.08], [0.033, 0.048, -0.24]]) add(new THREE.SphereGeometry(0.0117, 10, 8).translate(x - Math.sin(a) * len, 0, 0.032 + len * 1.1), Y); add(tube([[0.036, 0, -0.022], [0.064, 0.006, -0.004], [0.078, 0.002, 0.026]], 0.0125, 10), Y); add(new THREE.SphereGeometry(0.0127, 10, 8).translate(0.078, 0.002, 0.026), Y);
  add(new THREE.CylinderGeometry(0.036, 0.042, 0.085, 20, 3, true).rotateX(Math.PI / 2).scale(1, 0.62, 1).translate(0, 0, -0.085), K); return mergeGeometries(l);
}

/** Ballast: round stones, each worn into another shape. */
function pebble(R) { const g = weld(new THREE.IcosahedronGeometry(1, 4)), P = g.attributes.position, o = R() * 60, x = R.range(0.85, 1.35), y = R.range(0.52, 0.85); for (let i = 0; i < P.count; i++) { const a = P.getX(i), b = P.getY(i), c = P.getZ(i), k = 1 + 0.30 * noise(a * 0.9 + o, b * 0.9, c * 0.9) + 0.13 * noise(a * 2.3, b * 2.3 + o, c * 2.3); P.setXYZ(i, a * k * x, b * k * y, c * k); } g.computeVertexNormals(); return g; }

export class Site {
  constructor(dive) {
    this.dive = dive; this.game = dive.game; const g = (this.group = new THREE.Group()), H = (this.hull = new THREE.Group()); this.start = { x: HULL.x - 3.7, y: -1.15, z: HULL.z - 4.4, yaw: Math.PI, go: new V3(-0.2, -1.5, -1.3) }; this.taken = false; this.t = 0; H.rotation.order = 'YXZ'; H.position.set(HULL.x, 0, HULL.z); H.rotation.y = HULL.yaw; g.add(H); dive.scene.add(g); g.visible = false;
  }
  /** Everything of it, in small pieces (pace.js). boat: the real one, whose hull is drawn here as well. F: the files of the dive. */
  async build(boat, F) {
    const g = this.group, H = this.hull, R = rng(12), dive = this.dive;
    for (const m of boat.base.group.children) { m.geometry.boundingBox || m.geometry.computeBoundingBox(); if (m.geometry.boundingBox.min.y > -0.02) continue; await rest(); const o = new THREE.Mesh(m.geometry, wet(new THREE.MeshStandardMaterial(m.material === boat.skin ? { map: m.material.map, roughness: 0.6, side: THREE.DoubleSide } : { vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }), { key: m.material === boat.skin ? 'hull' : 'paint' })); o.castShadow = o.receiveShadow = true; H.add(o); }
    const steel = wet(new THREE.MeshStandardMaterial({ color: 0xa9b0b4, roughness: 0.4 }), { key: 'steel' }), rope = wet(new THREE.MeshStandardMaterial({ color: 0x9c8a62, roughness: 0.95 }), { key: 'steel' }); { await rest(); const o = new THREE.Mesh(ladder(), steel); o.castShadow = true; H.add(o); }
    // The anchor lies on its stock, one hand in the sand and one up in the water
    const y = heightAt(ANCHOR.x, ANCHOR.z), A = (this.anchor = new THREE.Group()), iron = wet(new THREE.MeshStandardMaterial({ roughness: 0.95 }), { key: 'anchor', uniforms: rockMaps(F.ground), vert: 'varying vec3 vNw;', bend: 'vNw = mat3(modelMatrix)*normal;', frag: `varying vec3 vNw; ${ROCK}`, paint: '{ vec4 rn; vec3 n0 = whole(vNw, vec3(0.,1.,0.)), r = rock(vUW, sides(n0), .62, rn); float up = smoothstep(-.6, .7, n0.y); diffuseColor.rgb = mix(vec3(.16,.085,.045)*(.6 + rn.w), r, smoothstep(.30, .62, rn.w*.7 + up*.35)); }' });
    await rest(); const raw = anchorGeo(); await rest(); const o = new THREE.Mesh(crust(raw), iron); o.castShadow = o.receiveShadow = true; A.add(o); A.position.set(ANCHOR.x, y + 0.62, ANCHOR.z); A.rotation.set(0.17, ANCHOR.yaw, 0.12, 'YXZ'); g.add(A); A.updateMatrixWorld(true);
    // Its line comes down from the bow, slack, and ends at the ring
    await rest(); H.updateMatrixWorld(true); const top = H.localToWorld(new V3(0, 0.35, 5.55)), ring = A.localToWorld(new V3(0, 0.12, 3.72)); { const l = new THREE.Mesh(tube([top, w.copy(top).lerp(ring, 0.35).add(v.set(0.3, -1.6, 0)).clone(), w.copy(top).lerp(ring, 0.72).add(v.set(0.2, -1.5, 0.1)).clone(), ring], 0.021, 90, 7), rope); l.castShadow = true; g.add(l); }
    // Round it a heap of stones that were ballast once, and among them a hole in which somebody lives (life.js). Where: x, z in the measures of the anchor, how high, how big, how flat
    const turn = new V3(0, 1, 0), on = (x, z, h = 0) => { const p = new V3(x, 0, z).applyAxisAngle(turn, ANCHOR.yaw).add(A.position); return p.setY(heightAt(p.x, p.z) + h); }, hx = -0.98, hz = 0.62; this.hole = { p: on(hx, hz), f: new V3(-1, 0, 0).applyAxisAngle(turn, ANCHOR.yaw) };
    const list = [[hx + 0.02, hz + 0.37, 0.09, 0.27], [hx + 0.06, hz - 0.36, 0.08, 0.25], [hx + 0.42, hz + 0.05, 0.12, 0.30], [hx + 0.17, hz + 0.02, 0.36, 0.34, 0.62], [hx + 0.42, hz - 0.45, 0.07, 0.20], [hx + 0.36, hz + 0.58, 0.06, 0.22]]; for (let i = 0; i < 400 && list.length < 62; i++) { const z = R.range(-0.5, 2.5), x = (R() + R() - 1) * lerp(1.5, 0.75, smooth(0.6, 2.4, z)), s = R.range(0.07, 0.23) * (R() < 0.2 ? 1.25 : 1); if ((x < hx + 0.25 + s && Math.abs(z - hz) < 0.34 + s) || Math.hypot(x - 0.95, z - 0.5) < 0.24 + s || Math.hypot(x - 1.15, z - 1.55) < 0.30 + s) continue; const near = list.filter((q) => Math.hypot(q[0] - x, q[1] - z) < (q[3] + s) * 0.62), up = near.length ? Math.max(...near.map((q) => q[2] + q[3] * 0.62)) : 0; if (up > 0.34 || (near.length === 0 && R() < 0.5 && i > 60)) continue; list.push([x, z, up ? up + s * 0.18 : s * 0.12, s]); }
    const stone = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(); for (const [x, z, h, s, flat] of list) { await rest(); const p = on(x, z, h); stone.push(crust(pebble(R).applyMatrix4(m.compose(p, q.setFromEuler(e.set(R.range(-0.35, 0.35), R() * 6.3, R.range(-0.35, 0.35))), w.set(s * (flat ? 1.05 : 1), s * (flat || 1), s))), 0.02)); } await rest(); { const l = new THREE.Mesh(mergeGeometries(stone), iron); l.castShadow = l.receiveShadow = true; g.add(l); }
    await rest(); const gl = (this.glove = new THREE.Mesh(gloveGeo(), wet(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: THREE.DoubleSide }), { key: 'paint' }))); gl.castShadow = true; gl.scale.setScalar(1.25); this.lie = A.localToWorld(new V3(0.95, 0, 0.5)); this.lie.y = heightAt(this.lie.x, this.lie.z) + 0.05; gl.position.copy(this.lie); gl.rotation.set(0.12, 2.1, 0.2); g.add(gl);
    // What she bumps into: balls along the iron
    await rest(); this.balls = []; const row = (a, b, r, n) => { for (let i = 0; i <= n; i++) { const p = A.localToWorld(new V3(...a).lerp(v.set(...b), i / n)); this.balls.push(p.x, p.y, p.z, r); } }; row([0, 0, 0], [0, 0, 3.5], 0.15, 22); row([0, 0, -0.05], [0, 0.86, 0.2], 0.16, 6); row([0, 0.86, 0.2], [0, 1.28, 0.62], 0.2, 4); row([0, 0, -0.05], [0, -0.86, 0.2], 0.16, 6); row([-1.35, 0, 3.12], [1.35, 0, 3.12], 0.08, 20); for (const [x, z, h, s] of list) if (s > 0.15) { const p = on(x, z, h); this.balls.push(p.x, p.y, p.z, s * 0.72); } this.at = A.localToWorld(new V3(0, 0, 1.6)); this.back = new THREE.Matrix4().copy(H.matrixWorld).invert(); this.mark = { pos: new V3(HULL.x, -0.4, HULL.z), label: 'The boat' }; await rest(); this.life = await new Life(this).build(F); return this;
  }
  /** How far it is to the hull or to the anchor. */
  far(x, y, z) {
    let d = 9; if (y > -4) { v.set(x, y, z).applyMatrix4(this.back); const e = Math.max(0.12, 1.72 * (v.z > 0 ? Math.max(0, 1 - (v.z / 5.7) ** 2.5) ** 0.62 : 1)), X = Math.abs(v.x) - e, Y = -0.5 - v.y, Z = Math.abs(v.z) - 5.7; d = Math.hypot(Math.max(X, 0), Math.max(Y, 0), Math.max(Z, 0)) + Math.min(Math.max(X, Y, Z), 0); }
    if (Math.abs(x - this.at.x) < 4 && Math.abs(z - this.at.z) < 4) { const B = this.balls; for (let i = 0; i < B.length; i += 4) d = Math.min(d, Math.hypot(x - B[i], y - B[i + 1], z - B[i + 2]) - B[i + 3]); } else d = Math.min(d, Math.max(1.2, Math.hypot(x - this.at.x, y - this.at.y, z - this.at.z) - 3.4)); return d;
  }
  show(on) { this.group.visible = on; if (on) { this.life.saw.clear(); this.glove.visible = !this.game.noted('glove'); this.taken = false; this.glove.position.copy(this.lie); this.glove.rotation.set(0.12, 2.1, 0.2); } }
  /** As a thing to do, among those of the dive. */
  get toy() {
    const S = this, F = S.dive.float; return (this.own ||= { id: 'divers', markers: () => [...(S.taken || !S.glove.visible ? [] : [{ pos: S.lie, label: 'A glove' }]), ...S.life.marks()], target: () => (S.glove.visible && !S.taken && F.c.distanceTo(S.lie) < 1.7 ? { pos: S.lie, label: 'Take the glove', act: () => S.#take() } : null), update: (dt) => S.update(dt) });
  }
  #take() { const G = this.game; this.taken = true; this.k = 0; G.audio.drip(1); G.audio.gain(2); G.hud.pop(0, 'His yellow glove', this.lie); }
  /** She has seen one of those who live here. The first time it is worth something, and he asks about it when she is back. */
  #told(k, text, at) { this.life.saw.add(k); if (this.game.noted('s_' + k)) return; this.game.note('s_' + k); this.game.treat(3, text, at); }
  update(dt) {
    this.life.update(dt, this.dive.float, this.game.camera.position, this.dive.sway, (...a) => this.#told(...a)); const t = (this.t += dt), H = this.hull, F = this.dive.float; H.position.y = 0.05 * Math.sin(t * 0.7); H.rotation.set(0.008 * Math.sin(t * 0.8), HULL.yaw, 0.014 * Math.sin(t * 0.62));
    if (this.taken) { this.k = Math.min(1, this.k + dt * 1.6); const u = smooth(0, 1, this.k); v.set(0.05 + 0.02 * Math.sin(t * 0.9), -0.30, 0.30).applyQuaternion(F.Q).add(F.c); this.glove.position.lerpVectors(this.lie, v, u); this.glove.rotation.set(0.12 + t * 0.21 * u, 2.1 + t * 0.35 * u, 0.2); }
  }
}
