import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, damp, dampAngle, rng, smooth, wrapAngle } from '../../../core/util.js';
import { makeTurtle } from '../../../entities/reptiles.js';
import { Toy } from '../../toy.js';
import { SEA } from '../layout.js';

// Sargassum: a golden brown weed that floats on the open sea all its life, with small round bladders full of gas. Young green turtles spend their first years in it. Here is a raft of it, and one of them lives there. It comes out for a board that lies still, swims round it once and goes back.

const V = THREE.Vector3, tmp = new V(), AT = [-66, -96], WIDE = 1.7, O = new THREE.Object3D();
let sprig0; const weedM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: THREE.DoubleSide });
/** One sprig: a stem with narrow toothed leaves and small bladders */
function sprig() {
  if (sprig0) return sprig0; const R = rng(8), parts = [], put = (g, r, gr, b) => { const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const k = 0.85 + R() * 0.3; c[i * 3] = r * k; c[i * 3 + 1] = gr * k; c[i * 3 + 2] = b * k; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); parts.push(g.index ? g.toNonIndexed() : g); };
  put(new THREE.CylinderGeometry(0.0022, 0.003, 0.24, 5).rotateZ(Math.PI / 2), 0.30, 0.16, 0.035); for (let i = 0; i < 13; i++) { const x = -0.11 + i * 0.018, a = i * 2.4 + R(), l = 0.05 + R() * 0.035, w = 0.0065, g = new THREE.BufferGeometry(), P = [0, 0, 0]; for (const [t, k] of [[0.3, 1], [0.6, 0.9], [0.85, 0.5]]) P.push(t * l, 0.10 * l * Math.sin(t * 3), w * k, t * l, 0.10 * l * Math.sin(t * 3), -w * k); P.push(l, 0, 0); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6, 5, 7, 6]); g.rotateZ(0.3 + R() * 0.5); g.rotateY(a); g.translate(x, 0, 0); g.computeVertexNormals(); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(16), 2)); put(g, 0.56, 0.345, 0.07); if (i % 2) put(new THREE.IcosahedronGeometry(0.0062, 1).translate(x + Math.cos(a) * 0.012, 0.011, -Math.sin(a) * 0.012), 0.62, 0.42, 0.11); }
  return (sprig0 = mergeGeometries(parts));
}
/** Many of them on a heap. `at(i, R)` gives [x, y, z, how flat, size] */
export function weeds(n, at, seed = 5) { const R = rng(seed), m = new THREE.InstancedMesh(sprig(), weedM, n); for (let i = 0; i < n; i++) { const [x, y, z, s = 1] = at(R, i); O.position.set(x, y, z); O.rotation.set((R() - 0.5) * 0.9, R() * 6.28, (R() - 0.5) * 0.7); O.scale.setScalar(s * (0.8 + R() * 0.6)); O.updateMatrix(); m.setMatrixAt(i, O.matrix); } m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); return m; }

export class Weed extends Toy {
  constructor(level, board) {
    super(level, 'weed'); this.board = board; this.g = new THREE.Group(); this.g.add(weeds(420, (R) => { const a = R() * 6.28, r = WIDE * Math.pow(R(), 0.62) * (0.8 + 0.2 * Math.sin(a * 3 + 1)); return [Math.cos(a) * r, 0.05 * (1 - r / WIDE) + R() * 0.03 - 0.02, Math.sin(a) * r * 0.7]; })); this.g.position.set(AT[0], SEA, AT[1]); this.g.visible = false; level.scene.add(this.g);
    this.t = makeTurtle(); this.t.group.scale.setScalar(0.24); this.t.group.rotation.order = 'YXZ'; this.t.group.visible = false; level.scene.add(this.t.group); this.pos = new V(AT[0], SEA, AT[1]); this.yaw = 0; this.state = 'hide'; this.calm = 0; this.k = 0; this.up = 0; this.v = 0;
  }
  update(dt) {
    const B = this.board, cam = this.game.camera.position, far = Math.hypot(AT[0] - cam.x, AT[1] - cam.z); this.g.visible = far < 110; if (far > 110) { this.t.group.visible = false; this.state = 'hide'; return; } const L = this.level, t = L.time, G = this.g, P = this.pos, T = this.t.group; G.position.y = damp(G.position.y, B.water(AT[0], AT[1]), 8, dt); G.rotation.set(Math.sin(t * 0.9) * 0.02, 0.4 + Math.sin(t * 0.05) * 0.2, Math.cos(t * 0.8) * 0.02);
    const on = this.cat.host === B, d = Math.hypot(B.pos.x - AT[0], B.pos.z - AT[1]), edge = Math.atan2(B.pos.x - AT[0], B.pos.z - AT[1]), ex = AT[0] + Math.sin(edge) * WIDE * 0.62, ez = AT[1] + Math.cos(edge) * WIDE * 0.5; this.calm = on && d < 4.4 && B.v < 0.55 ? this.calm + dt : Math.max(0, this.calm - dt * 2); this.k += dt; const fright = on && d < 4.6 && B.v > 1.9; let goal = null, v = 0, low = 0;
    if (this.state === 'hide') { T.visible = false; P.set(ex, 0, ez); this.yaw = edge; if (this.calm > 1.3) { this.state = 'peek'; this.k = 0; this.rise = 0; } return; }
    T.visible = true; const swim = (this.state === 'round' || this.state === 'back');
    if (this.state === 'peek') { this.rise = damp(this.rise, 1, 1.5, dt); low = 0.05 * (1 - this.rise); this.yaw = dampAngle(this.yaw, edge, 2, dt); if (this.k > 2.6 && this.calm > 3) { this.state = 'round'; this.a = Math.atan2(P.x - B.pos.x, P.z - B.pos.z); this.done = 0; L.water.ripple(P.x, P.z, 0.25); } }
    else if (this.state === 'round') { const r = 1.05 + 0.75 * Math.abs(Math.cos(this.a - B.yaw)); this.a += dt * 0.42; this.done += dt * 0.42; goal = tmp.set(B.pos.x + Math.sin(this.a + 0.35) * r, 0, B.pos.z + Math.cos(this.a + 0.35) * r); v = 0.75; if (this.done > 6.1) { this.state = 'back'; if (!this.game.noted('ad_weed')) { this.game.note('ad_weed'); this.game.treat(5, 'A very young green turtle', P); this.cat.happy = 3; } } if (!on) this.state = 'back'; }
    else if (this.state === 'back') { goal = tmp.set(ex, 0, ez); v = 0.6; if (Math.hypot(P.x - ex, P.z - ez) < 0.25) { this.state = 'rest'; this.k = 0; } }
    else if (this.state === 'rest') { this.yaw = dampAngle(this.yaw, edge, 1.2, dt); if (!on && d > 7) this.state = 'hide'; } else if (this.state === 'dive') { low = this.k * 0.35; v = 0.9; goal = tmp.set(AT[0], 0, AT[1]); if (this.k > 1.1) { this.state = 'hide'; this.calm = 0; } }
    if (fright && this.state !== 'dive') { this.state = 'dive'; this.k = 0; L.water.ripple(P.x, P.z, 0.3); }
    if (goal) this.yaw = dampAngle(this.yaw, Math.atan2(goal.x - P.x, goal.z - P.z), 3.4, dt); this.v = damp(this.v, v, 3, dt); P.x += Math.sin(this.yaw) * this.v * dt; P.z += Math.cos(this.yaw) * this.v * dt; const w = B.water(P.x, P.z), wet = swim ? -0.032 : 0.028; this.h = damp(this.h ?? wet, wet, 3, dt); P.y = w + this.h - low; T.position.copy(P); T.rotation.set(swim ? -0.05 : -0.12, this.yaw, 0);
    const seat = B.seat(tmp), look = on ? clamp(wrapAngle(Math.atan2(seat.x - P.x, seat.z - P.z) - this.yaw), -1.1, 1.1) : 0; this.t.pose(dt, { v: this.v, yaw: look, up: swim ? 0.35 : 0.9 * smooth(0, 1.2, this.k), swim: swim ? 1 : 0 });
  }
}
